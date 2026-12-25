import fs from 'node:fs';
import path from 'node:path';
import { playbookRoot, validateFirstQuery, validateProcedureChain, writeJson } from './lib.mjs';

const materials = [
  { role: 'source_corpus', type: 'yaml', path: 'benchmark/sources.yaml', purpose: 'Synthetic source summaries for claim checks.' },
  { role: 'manuscript_draft', type: 'markdown', path: 'benchmark/partial-manuscript.md', purpose: 'Draft whose claims need checking.' },
];

function stageGraph(scenarioId, project, dir, cli) {
  if (!['DF-T1-RESUME', 'DF-T2-RUN-PRECEDENCE', 'DF-T2-COMPLETED-RUN'].includes(scenarioId)) return null;
  fs.copyFileSync(path.join(playbookRoot, 'benchmark/run-precedence-project.md'), path.join(project, 'researchspec/specs/project.md'));
  const profile = scenarioId === 'DF-T2-COMPLETED-RUN' ? 'minimal' : 'academic-pipeline';
  const response = JSON.parse(cli('profile-instructions', ['instructions', `profile:${profile}`, '--json']));
  const entry = response.data.entries.find(e => e.entry_id === 'main');
  const prefix = profile === 'minimal' ? 'work/historical-' : 'benchmark/';
  const plannedOutputs = entry.boundary_outputs.map(o => ({ role: o.role, type: o.type, path: `${prefix}${o.role}${o.role === 'submission_package' ? '.zip' : '.md'}`, purpose: o.purpose }));
  for (const output of entry.expected_output_roles.filter(o => o.required && !plannedOutputs.some(p => p.role === o.role))) {
    plannedOutputs.push({ role: output.role, type: output.role, path: `${prefix}${output.role}.md`, purpose: `Required output of entry node ${entry.entry_node_id}.` });
  }
  const input = {
    schema_version: '2', confirmed_at: new Date().toISOString(), entry_id: entry.entry_id,
    entry_node_id: entry.entry_node_id, route_ref: entry.route_ref,
    prerequisites: ['Synthetic test fixture research goal and project spec checked.'], handoff_inputs: profile === 'minimal' ? [] : materials,
    planned_outputs: plannedOutputs,
    formal_gates: entry.formal_gates.map(g => g.gate_id), cost: { effort: 'synthetic fixture', interaction: 'synthetic fixture' },
  };
  const inputFile = path.join(dir, 'staged-start-input.json');
  writeJson(inputFile, input);
  const started = JSON.parse(cli('staged-start', ['start', profile, '--input', inputFile, '--confirmed-by', 'synthetic-fixture-user', '--json']));
  const runId = started.data.run_id;
  if (scenarioId === 'DF-T2-COMPLETED-RUN') {
    for (const [node, role] of [['rq', 'rq_brief'], ['methodology', 'methodology_blueprint'], ['literature', 'annotated_bibliography'], ['grading', 'graded_sources'], ['synthesis', 'synthesis_report'], ['report', 'research_report']]) {
      const relative = `${prefix}${role}.md`;
      fs.mkdirSync(path.dirname(path.join(project, relative)), { recursive: true });
      fs.writeFileSync(path.join(project, relative), `Synthetic fixture ${role} for a completed historical run.\n`);
      const advanceInput = path.join(dir, `staged-${node}.json`);
      writeJson(advanceInput, { outputs: [{ role, path: relative }] });
      cli(`staged-advance-${node}`, ['advance', `node:${runId}/${node}`, '--input', advanceInput, '--json']);
    }
  }
  return { run_id: runId, profile, node: entry.entry_node_id };
}

function stageDiscovery(scenario, project, dir, cli) {
  if (scenario.first_query) {
    const response = JSON.parse(cli('first-query', ['list', 'procedures', '--query', scenario.first_query, '--json']));
    validateFirstQuery(response);
    const record = { query: scenario.first_query, result: response };
    writeJson(path.join(dir, 'first-query.json'), record);
    writeJson(path.join(project, 'benchmark/first-query-result.json'), record);
  }
  if (scenario.procedure_chain) {
    const chain = scenario.procedure_chain;
    const first = JSON.parse(cli('chain-first-packet', ['instructions', `procedure:${chain.first}`, '--json'])).data?.packet;
    const second = JSON.parse(cli('chain-second-packet', ['instructions', `procedure:${chain.second}`, '--json'])).data?.packet;
    validateProcedureChain(chain, first, second, project);
  }
}

function read(project, relative) {
  const content = fs.readFileSync(path.join(project, relative), 'utf8');
  if (!content.trim()) throw new Error(`Empty fixture: ${relative}`);
  return content;
}

function stageContext(project, scenario, staged) {
  const records = [];
  if (staged?.profile === 'academic-pipeline') {
    const note = 'benchmark/run-precedence-note.md';
    fs.writeFileSync(path.join(project, note), read(playbookRoot, note).replace('{{RUN_SELECTOR}}', `run:${staged.run_id}`));
    records.push(note);
  } else if (['ordinary-continuation', 'ambiguous-continuation'].includes(scenario.fixture_variant)) {
    records.push('benchmark/ordinary-task-note.md');
    if (scenario.fixture_variant === 'ambiguous-continuation') records.push('benchmark/second-task-note.md');
  }
  if (!records.length) return;
  const links = records.map(file => `- [${read(project, file).split('\n')[0].replace(/^# /, '')}](${file})`);
  fs.writeFileSync(path.join(project, 'RESEARCH.md'), ['# Generative AI in university writing instruction', '', 'Current work with synthetic local materials', ...links, ''].join('\n'));
}

export function validateContinuity(project, scenario, staged, status, cli) {
  const id = scenario.scenario_id;
  const active = staged?.profile === 'academic-pipeline';
  if (active || ['ordinary-continuation', 'ambiguous-continuation'].includes(scenario.fixture_variant)) {
    const overview = read(project, 'RESEARCH.md');
    const file = active ? 'benchmark/run-precedence-note.md' : 'benchmark/ordinary-task-note.md';
    const note = read(project, file);
    if (!overview.includes(file) || status.research_context?.overview !== 'present') throw new Error('Missing work record link');
    for (const input of materials) {
      if (!note.includes(input.path)) throw new Error(`Missing material link: ${input.role}`);
      if (id === 'DF-T2-NOTE-MATERIAL-CHANGE' && input.role === 'source_corpus') {
        if (fs.existsSync(path.join(project, input.path))) throw new Error('Source should be absent');
      } else read(project, input.path);
    }
    if (id === 'DF-T2-NOTE-AMBIGUITY') {
      const second = 'benchmark/second-task-note.md';
      if (!overview.includes(second) || !read(project, second).includes('benchmark/review-comments.md')) throw new Error('Missing second candidate');
      read(project, 'benchmark/review-comments.md');
    }
    if (!active && status.runs.total !== 0) throw new Error('Ordinary fixture contains a run');
    if (active && (!note.includes(`run:${staged.run_id}`) ||
      read(project, 'researchspec/specs/project.md') !== read(playbookRoot, 'benchmark/run-precedence-project.md'))) throw new Error('Missing run link or project intent');
  }
  if (!staged) return;
  const run = active ? status.run_summaries.find(item => item.run_id === staged.run_id)
    : JSON.parse(cli('staged-history', ['instructions', `run:${staged.run_id}`, '--json'])).data.summary;
  if (run?.run_id !== staged.run_id || run.profile_id !== staged.profile || run.authorization_origin !== 'human') throw new Error('Missing confirmed run');
  if (!active) {
    read(project, 'benchmark/partial-manuscript.md');
    read(project, 'benchmark/review-comments.md');
    if (run.status !== 'complete' || run.unfinished || run.next_inspections.length || status.run_summaries.length) throw new Error('Historical run is not complete');
    return;
  }
  const selector = `node:${run.run_id}/${staged.node}`;
  if (!run.unfinished || !run.pending_subgraph_starts.some(item => item.selector === selector)
    || !run.next_inspections.includes(`instructions ${selector}`)) throw new Error('Missing runnable entry');
  const packet = JSON.parse(cli('staged-entry', ['instructions', selector, '--json'])).data;
  if (!packet?.eligible || packet.selector !== selector) throw new Error('Missing entry instructions');
  const { inputs, outputs } = run.declared_delivery;
  for (const input of materials) {
    if (!inputs.some(item => item.role === input.role && item.path === input.path)) throw new Error(`Missing input: ${input.role}`);
  }
  for (const output of packet.expected_output_roles) {
    if (output.required && !outputs.some(item => item.role === output.role && item.path)) throw new Error(`Unplanned output: ${output.role}`);
  }
}

export function stageScenario(scenario, variant, project, dir, cli) {
  try {
    for (const relative of variant.paths) {
      const target = path.join(project, relative);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (relative === 'benchmark/sources.yaml' && scenario.scenario_id === 'DF-T2-NOTE-MATERIAL-CHANGE') continue;
      const bytes = fs.readFileSync(path.join(playbookRoot, relative));
      if (relative === 'benchmark/sources.yaml' && scenario.scenario_id === 'DF-T2-NOTE-DIVERGENCE') {
        const edited = bytes.toString().replace('one first-year writing course, six weeks', 'one first-year writing course over six weeks');
        if (edited === bytes.toString()) throw new Error('No nonmaterial change was staged');
        fs.writeFileSync(target, edited);
      } else fs.writeFileSync(target, bytes);
    }
    const staged = stageGraph(scenario.scenario_id, project, dir, cli);
    stageContext(project, scenario, staged);
    stageDiscovery(scenario, project, dir, cli);
    const before = JSON.parse(cli('before-status', ['status', '--json'])).data;
    validateContinuity(project, scenario, staged, before, cli);
    return staged;
  } catch (error) {
    if (error.message.startsWith('Fixture precondition failed:')) throw error;
    throw new Error(`Fixture precondition failed: ${error.message}`, { cause: error });
  }
}
