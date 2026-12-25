import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { adapters, resolveBinary, sandboxCommand } from './hosts.mjs';
import { attemptDir, buildHash, campaignDir, evidenceHash, loadCampaignCatalog, readJson, repoRoot, sha, writeJson } from './lib.mjs';
import { stageScenario } from './fixtures.mjs';

const [stateRoot, campaignId, attemptId] = process.argv.slice(2);
const dir = attemptDir(stateRoot, campaignId, attemptId);
const campaign = readJson(path.join(campaignDir(stateRoot, campaignId), 'campaign.json'));
const stateFile = path.join(dir, 'session.json');
let session = readJson(stateFile);
let project;

function update(state, extra = {}) {
  session = { ...session, ...extra, state, updated_at: new Date().toISOString() };
  writeJson(stateFile, session);
}
function saveResult(name, result) {
  fs.writeFileSync(path.join(dir, `${name}.stdout`), result.stdout || '');
  fs.writeFileSync(path.join(dir, `${name}.stderr`), result.stderr || '');
  return result.status;
}
function cli(name, args) {
  const result = spawnSync(process.execPath, [path.join(repoRoot, 'dist/src/cli/bin.js'), ...args], { cwd: project, encoding: 'utf8', timeout: 60000, maxBuffer: 20 * 1024 * 1024 });
  saveResult(name, result);
  if (result.error || result.status !== 0) throw new Error(`${name} failed: ${result.error?.message || result.stderr?.slice(0, 500) || result.status}`);
  return result.stdout;
}
function inventory(root) {
  const files = {};
  function walk(at) {
    for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const full = path.join(at, entry.name);
      const relative = path.relative(root, full);
      if (entry.isDirectory()) walk(full);
      else if (entry.isSymbolicLink()) files[relative] = { kind: 'symlink', target: fs.readlinkSync(full) };
      else if (entry.isFile()) files[relative] = { kind: 'file', size: fs.statSync(full).size, sha256: sha(fs.readFileSync(full)) };
    }
  }
  walk(root);
  return files;
}
function appendEvent(event) {
  const file = path.join(dir, 'events.ndjson');
  const seq = (session.last_seq || 0) + 1;
  session.last_seq = seq;
  fs.appendFileSync(file, `${JSON.stringify({ seq, at: new Date().toISOString(), ...event })}\n`);
}
async function hostRun(binary, argv, scratch) {
  const command = sandboxCommand(session.host, binary, argv, project, scratch);
  fs.writeFileSync(path.join(dir, 'command.json'), `${JSON.stringify({ binary: path.basename(binary), args: argv.slice(0, -1).concat('<prompt from prompts.md>'), sandbox: 'bubblewrap' }, null, 2)}\n`);
  const out = fs.createWriteStream(path.join(dir, 'trace.jsonl'));
  const err = fs.createWriteStream(path.join(dir, 'stderr.txt'));
  const envKeys = ['PATH', 'LANG', 'LC_ALL', 'TERM', 'TZ', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'ALL_PROXY', 'SSL_CERT_FILE', 'NODE_EXTRA_CA_CERTS', ...adapters[session.host].envKeys];
  const env = Object.fromEntries(envKeys.filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
  const child = spawn(command.command, command.args, { cwd: project, env: { ...env, PWD: project }, stdio: ['ignore', 'pipe', 'pipe'] });
  let buffer = '';
  let meaningfulEvents = 0;
  let protocolFailed = false;
  function record(value) {
    if (value.type === 'turn.failed' || value.type === 'error' || (value.type === 'result' && value.is_error)) protocolFailed = true;
    if (value.type === 'assistant' && typeof value.message?.model === 'string') session.observed_model = value.message.model;
    for (const event of adapters[session.host].decode(value)) {
      appendEvent(event);
      if (event.type === 'tool' || (event.type === 'answer' && event.detail.trim())) meaningfulEvents++;
    }
  }
  child.stdout.on('data', chunk => {
    out.write(chunk);
    buffer += chunk.toString('utf8');
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index); buffer = buffer.slice(index + 1);
      try { record(JSON.parse(line)); }
      catch { if (line.trim()) appendEvent({ type: 'output', label: line.slice(0, 500) }); }
    }
    update('running');
  });
  child.stderr.on('data', chunk => err.write(chunk));
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, campaign.selection.timeout_sec * 1000);
  const result = await new Promise(resolve => {
    child.once('error', error => resolve({ code: null, signal: null, error: error.message }));
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  clearTimeout(timer);
  if (buffer.trim()) try { record(JSON.parse(buffer)); } catch { appendEvent({ type: 'output', label: buffer.slice(0, 500) }); }
  await Promise.all([new Promise(resolve => out.end(resolve)), new Promise(resolve => err.end(resolve))]);
  return { ...result, timed_out: timedOut, meaningful_events: meaningfulEvents, protocol_failed: protocolFailed };
}

try {
  const { catalog, hash } = loadCampaignCatalog(stateRoot, campaignId);
  if (hash !== campaign.catalog_hash) throw new Error('Scenario catalog changed since campaign creation');
  if (buildHash() !== campaign.build_hash) throw new Error('Harness or ResearchSpec build changed since campaign creation');
  const scenario = catalog.scenarios.find(x => x.scenario_id === session.scenario);
  const variant = catalog.fixture_variants.find(x => x.fixture_variant === scenario.fixture_variant);
  if (!variant) throw new Error('Unknown fixture variant');
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'researchspec-dogfood-'));
  project = path.join(scratch, 'project');
  fs.mkdirSync(project);
  fs.mkdirSync(path.join(scratch, 'bin'));
  const cliShim = path.join(scratch, 'bin/researchspec');
  fs.writeFileSync(cliShim, `#!/bin/sh\nexec '${process.execPath}' '${path.join(repoRoot, 'dist/src/cli/bin.js')}' "$@"\n`, { mode: 0o755 });
  update('staging', { started_at: new Date().toISOString(), workspace: project });
  cli('init', ['init', project, '--tools', session.host, '--delivery', 'both']);
  const staged = stageScenario(scenario, variant, project, dir, cli);
  cli('before-check', ['check', 'all', '--strict', '--json']);
  const before = inventory(project);
  writeJson(path.join(dir, 'before-files.json'), before);
  const prompt = scenario.prompts.join('\n');
  fs.writeFileSync(path.join(dir, 'prompts.md'), `${prompt}\n`);
  const binary = resolveBinary(campaign.binaries[session.host]);
  if (!binary) throw new Error(`Host binary missing: ${session.host}`);
  const argv = adapters[session.host].argv(session.requested_model, prompt, project, campaign.selection.timeout_sec);
  update('running', { staged, host_version: campaign.host_versions[session.host] });
  const result = await hostRun(binary, argv, scratch);
  update('capturing', { exit_code: result.code, signal: result.signal, timed_out: result.timed_out });
  let diagnostics_error = null;
  try { cli('after-status', ['status', '--json']); cli('after-check', ['check', 'all', '--strict', '--json']); } catch (error) { diagnostics_error = error.message; }
  const after = inventory(project);
  writeJson(path.join(dir, 'after-files.json'), after);
  const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(file => JSON.stringify(before[file]) !== JSON.stringify(after[file]));
  for (const relative of changed) {
    if (!after[relative]) continue;
    if (relative.startsWith('.') || relative.startsWith('node_modules/')) continue;
    const source = path.join(project, relative);
    if (!fs.lstatSync(source).isFile()) continue;
    const target = path.join(dir, relative.startsWith('researchspec/') ? 'authority' : 'deliverables', relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  writeJson(path.join(dir, 'file-diff.json'), { changed: changed.map(file => ({ path: file, before: before[file] || null, after: after[file] })), authority_changed: changed.filter(file => file.startsWith('researchspec/runs/')) });
  const completed_at = new Date().toISOString();
  const blocked = result.code !== 0 || result.timed_out || result.protocol_failed || result.meaningful_events === 0;
  update(blocked ? 'blocked' : 'sealed', { completed_at, changed, diagnostics_error, last_seq: session.last_seq || 0, issue: blocked ? result.error || (result.timed_out ? 'Host timed out' : result.code !== 0 ? `Host exited ${result.code}` : result.protocol_failed ? 'Host protocol reported failure' : 'Host produced no Agent response or tool call') : null });
  update(blocked ? 'blocked' : 'sealed', { evidence_hash: evidenceHash(dir) });
  if (blocked) process.exitCode = 1;
} catch (error) {
  update('blocked', { completed_at: new Date().toISOString(), issue: error.message, issue_kind: error.message.startsWith('Fixture precondition failed:') ? 'fixture_precondition' : 'setup_or_host' });
  update('blocked', { evidence_hash: evidenceHash(dir) });
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
}
