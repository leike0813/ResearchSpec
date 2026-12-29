import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parse as parseYaml, stringify } from "yaml";
import { strToU8, zipSync, type Zippable } from "fflate";

import { GRAPH_WORKSPACE_SCHEMA_VERSION, renderRunHandoff, RunHandoffSchema } from "../../core/contracts/graph-workspace.js";
import { changeAction, ProjectChangeFrontmatterSchema, ProjectChangeIdSchema, renderChangeUpdate } from "../../core/contracts/project-change.js";
import { ResearchSchemaSelector } from "../../core/contracts/control-selector.js";
import { RESEARCH_SCHEMA, STABLE_SPECS } from "../../core/contracts/research-schema.js";
import { deltaProblems, loadGraphWorkspaceIndex, type GraphWorkspaceFile, type GraphWorkspaceIndex } from "../../core/runtime/graph-workspace-index.js";
import { GraphRunError, writeGraphHandoff } from "../../core/runtime/graph-run.js";
import { requireGraphWorkspace } from "../../core/workspace/graph-discover.js";
import { executeWritePlan, hashDirectoryEntries, planDirectFileEdit, sha256, type ReadPrecondition, type WritePlan } from "../../core/workspace/write-plan.js";
import { CliError, success, type CommandContext, type CommandResult } from "../types.js";
import { loadProcedureCatalog, procedureCard } from "../../procedures/catalog.js";
import { procedureReview } from "../../procedures/packet.js";
import { loadProcedureEligibilityContext, procedureEligibilityContextKey } from "../../procedures/eligibility.js";
import { DEFAULT_PROCEDURE_PAGE_SIZE, ProcedureQueryError, searchProcedures, type ProcedureSearchResult } from "../../procedures/search.js";
import type { ProcedureSearchMode } from "../../procedures/search-contracts.js";
import { TOOLS } from "../../adapters/tools.js";


const FIXED_DATE = new Date("1980-01-01T00:00:00.000Z");

export interface GraphListOptions { limit?: string; cursor?: string; query?: string }
export interface GraphHandoffOptions { input?: string }
export interface GraphPackOptions { output: string; scope?: string }
export interface GraphProposeOptions { targets: string; with?: string }

async function graphWorkspace(context: CommandContext): Promise<string> {
  try { return await requireGraphWorkspace(context.cwd, context.workspace); }
  catch (error) { throw new CliError("workspace_unsupported", error instanceof Error ? error.message : String(error), 1); }
}

export async function handleGraphList(type: string | undefined, options: GraphListOptions, context: CommandContext): Promise<CommandResult> {
  const resolved = type ?? "runs";
  let items: Array<Record<string, unknown>> = [];
  let retrieval: ProcedureSearchResult["retrieval"] | undefined;
  let selection: string | undefined;
  if (resolved === "procedures") {
    const eligibility = await loadProcedureEligibilityContext(context.cwd, context.workspace);
    selection = procedureEligibilityContextKey(eligibility);
    let mode: ProcedureSearchMode = "offline";
    if (options.query !== undefined) {
      if (eligibility.status === "unsupported_configuration") throw new CliError("workspace_unsupported", "Procedure search requires a current schema 2 configuration when a workspace is present.", 1, eligibility.reason);
      if (eligibility.status === "workspace") mode = eligibility.procedureSearchMode;
    }
    try {
      const result = await searchProcedures(await loadProcedureCatalog(), options.query, { mode: context.dryRun ? "offline" : mode });
      retrieval = result.retrieval;
      if (context.dryRun && mode === "hybrid") retrieval = { ...retrieval, requested_mode: mode, fallback_reason: "dry_run" };
      items = result.items.map(({ procedure, match }) => ({ ...procedureCard(procedure, eligibility), ...(options.query === undefined ? {} : { match }) }));
    } catch (error) {
      if (error instanceof ProcedureQueryError) throw new CliError(error.code, error.message, 2);
      throw error;
    }
  } else if (resolved === "tools") {
    items = TOOLS.map((tool) => ({
      selector: `tool:${tool.id}`, tool_id: tool.id, name: tool.name,
      entry: { ...tool.entry, runtime_status: "unverified" },
      prompt_guard: tool.promptGuard ? { ...tool.promptGuard, runtime_status: "unverified" } : { supported: false },
      delivery: { skills: true, commands: Boolean(tool.command) },
      ...(tool.setupNote ? { setup_note: tool.setupNote } : {}),
      native_roles: tool.agentProfile ? "available" : tool.retiredAgentProfile ? "withheld" : "unsupported",
    })).sort((left, right) => compareText(left.selector, right.selector));
  } else {
    const workspace = await graphWorkspace(context);
    const index = await loadGraphWorkspaceIndex(workspace);
    if (resolved === "profiles") items = [...index.profiles.values()].map((profile) => ({ selector: `profile:${profile.profile_id}`, profile_id: profile.profile_id, profile_version: profile.profile_version }));
    else if (resolved === "runs") items = index.runs.map((record) => ({ selector: `run:${record.run?.run_id ?? record.directoryName}`, run_id: record.run?.run_id, status: record.run?.status, node_count: record.nodeEntries.length }));
    else if (resolved === "nodes") items = index.runs.flatMap((record) => record.nodeEntries.flatMap((entry) => entry.node ? [{ selector: `node:${record.run?.run_id ?? ""}/${entry.node.node_id}${entry.node.round === undefined ? "" : `@${String(entry.node.round)}`}`, run_id: record.run?.run_id, node_id: entry.node.node_id, ...(entry.node.round === undefined ? {} : { round: entry.node.round }), state: entry.node.state }] : []));
    else if (resolved === "changes") items = [...index.changes, ...index.archivedChanges].map((record) => ({ selector: `change:${record.id}`, id: record.id, archived: record.archived, status: record.change.status }));
    else if (resolved === "diagnostics") items = index.diagnostics.map((item) => ({ selector: item.code, code: item.code, severity: item.severity, path: item.path, message: item.message }));
    else throw new CliError("invalid_list_type", `Unknown graph list type: ${resolved}`, 2);
    items.sort((left, right) => compareText(
      typeof left.selector === "string" ? left.selector : "",
      typeof right.selector === "string" ? right.selector : "",
    ));
  }
  const limit = options.limit === undefined ? (resolved === "procedures" ? DEFAULT_PROCEDURE_PAGE_SIZE : 20) : Number(options.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new CliError("list_limit_invalid", "List limit must be an integer from 1 to 50.", 2);
  const fingerprint = sha256(JSON.stringify(retrieval ? { query: options.query, catalog_id: retrieval.catalog_id, backend: retrieval.effective_mode, selection, ids: items.map((item) => item.selector) } : items));
  const offset = options.cursor === undefined ? 0 : decodeListCursor(options.cursor, resolved, fingerprint);
  if (offset > items.length) throw new CliError("list_cursor_stale", "List cursor no longer matches the current collection.", 2);
  const page = items.slice(offset, offset + limit);
  const nextOffset = offset + page.length;
  const nextCursor = nextOffset < items.length ? encodeListCursor({ type: resolved, fingerprint, offset: nextOffset }) : undefined;
  return success("list", {
    type: resolved,
    items: page,
    total: items.length,
    offset,
    ...(retrieval === undefined ? {} : { retrieval }),
    truncated: nextCursor !== undefined,
    ...(nextCursor === undefined ? {} : { next_cursor: nextCursor }),
  }, { stdout: page.map((item) => item.selector).join("\n") + (page.length ? "\n" : `No ${resolved}.\n`), ...(retrieval?.fallback_reason ? { stderr: `Procedure discovery used offline retrieval (${retrieval.fallback_reason}).\n` } : {}) });
}

export async function handleGraphShow(selector: string, context: CommandContext): Promise<CommandResult> {
  if (selector.startsWith("schema:")) {
    if (selector !== ResearchSchemaSelector) throw new CliError("selector_invalid", `Expected ${ResearchSchemaSelector}.`, 2);
    const specs = STABLE_SPECS.map(({ id, path, description, when_to_use, selector }) => ({
      id, path, description, when_to_use, selector, instructions: `instructions ${selector}`,
    }));
    const data = { selector, kind: "schema", ...RESEARCH_SCHEMA, specs };
    return success("show", data, { stdout: `${JSON.stringify(data, null, 2)}\n` });
  }
  if (selector.startsWith("procedure:")) {
    const procedure = (await loadProcedureCatalog()).get(selector.slice("procedure:".length));
    if (!procedure) throw new CliError("item_not_found", `Procedure not found: ${selector}`, 1);
    const card = procedureCard(procedure, await loadProcedureEligibilityContext(context.cwd, context.workspace));
    const review = procedureReview(procedure);
    const detail = review ? { ...card, review_workspace: {
      adapter: review.adapter, prompt: review.prompt, prepare_tool_path: review.prepare_tool_path,
      prepare_args: review.prepare_args, descriptor_schema: review.descriptor_schema,
    } } : card;
    return success("show", detail, { stdout: `${JSON.stringify(detail, null, 2)}\n` });
  }
  const workspace = await graphWorkspace(context);
  const index = await loadGraphWorkspaceIndex(workspace);
  if (selector.startsWith("profile:")) {
    const profile = index.profiles.get(selector.slice("profile:".length));
    if (!profile) throw new CliError("item_not_found", `Profile not found: ${selector}`, 1);
    return success("show", { selector, kind: "profile", profile }, { stdout: `${JSON.stringify(profile, null, 2)}
` });
  }
  if (selector.startsWith("run:")) {
    const run = index.runs.find((item) => item.run?.run_id === selector.slice("run:".length));
    if (!run) throw new CliError("item_not_found", `Run not found: ${selector}`, 1);
    return success("show", { selector, kind: "run", run: run.run, node_count: run.nodeEntries.length }, { stdout: `${JSON.stringify(run.run ?? {}, null, 2)}
` });
  }
  if (selector.startsWith("node:")) {
    const match = /^node:([^/]+)\/([^@]+)(?:@(\d+))?$/.exec(selector);
    if (!match) throw new CliError("selector_invalid", `Invalid node selector: ${selector}`, 2);
    const run = index.runs.find((item) => item.run?.run_id === match[1]);
    const node = run?.nodeEntries.find((entry) => entry.node?.node_id === match[2] && entry.node.round === (match[3] === undefined ? undefined : Number(match[3])))?.node;
    if (!node) throw new CliError("item_not_found", `Node not found: ${selector}`, 1);
    return success("show", { selector, kind: "node", node }, { stdout: `${JSON.stringify(node, null, 2)}
` });
  }
  if (selector.startsWith("change:")) {
    const { record } = changeContext(index, selector.slice("change:".length));
    const data = { selector, kind: "change", frontmatter: record.change, body: record.body, archived: record.archived, documents: [...record.documents.keys()] };
    return success("show", data, { stdout: `${JSON.stringify(data, null, 2)}\n` });
  }
  throw new CliError("selector_invalid", `Unsupported graph show selector: ${selector}`, 2);
}

export async function handleGraphHandoff(selector: string, options: GraphHandoffOptions, context: CommandContext): Promise<CommandResult> {
  const workspace = await graphWorkspace(context);
  const index = await loadGraphWorkspaceIndex(workspace);
  if (!selector.startsWith("run:")) throw new CliError("selector_invalid", "Graph handoff requires run:<run-id>.", 2);
  const runId = selector.slice("run:".length);
  const record = index.runs.find((item) => item.run?.run_id === runId);
  if (!record?.handoff) throw new CliError("handoff_not_found", `Run handoff not found: ${runId}`, 1);
  if (!options.input) {
    return success("handoff", { selector, path: record.handoffPath, handoff: record.handoff.frontmatter, body: record.handoff.body, content: record.handoffText ?? "" }, { stdout: record.handoffText ?? "" });
  }
  const inputPath = path.resolve(context.cwd, options.input);
  let semantic: unknown;
  try { semantic = parseYaml(await readFile(inputPath, "utf8")); }
  catch (error) { throw new CliError("handoff_input_unreadable", `Cannot read Handoff input: ${error instanceof Error ? error.message : String(error)}`, 2); }
  if (typeof semantic !== "object" || semantic === null) throw new CliError("handoff_input_invalid", "Handoff input must be an object.", 2);
  const { inputs, outputs, body } = semantic as { inputs?: unknown; outputs?: unknown; body?: string };
  const handoff = RunHandoffSchema.parse({ schema_version: "2", run_id: runId, updated_at: new Date().toISOString(), inputs: inputs ?? record.handoff.frontmatter.inputs, outputs: outputs ?? record.handoff.frontmatter.outputs });
  const content = renderRunHandoff(handoff, body ?? record.handoff.body);
  if (context.dryRun) return success("handoff", { selector, path: record.handoffPath, handoff, dry_run: true }, { stdout: content });
  try { await writeGraphHandoff(index, handoff, body ?? record.handoff.body); }
  catch (error) {
    if (error instanceof GraphRunError) throw new CliError(error.code, error.message, error.kind === "conflict" ? 3 : error.kind === "usage" ? 2 : 1);
    throw error;
  }
  return success("handoff", { selector, path: record.handoffPath, handoff }, { stdout: content });
}

export async function handleGraphPack(options: GraphPackOptions, context: CommandContext): Promise<CommandResult> {
  const workspace = await graphWorkspace(context);
  const index = await loadGraphWorkspaceIndex(workspace);
  const scope = options.scope ?? "all";
  const output = path.resolve(context.cwd, options.output);
  const files = selectPackFiles(index, scope);
  const content = new Map<string, Uint8Array>();
  for (const file of files) content.set(posix(file.relativePath), strToU8(file.text));
  const sourceEntries = [...content.entries()].sort(([left], [right]) => compareText(left, right)).map(([entryPath, bytes]) => ({ path: entryPath, bytes: bytes.length, sha256: sha256(bytes) }));
  const manifestBytes = strToU8(`${JSON.stringify({ schema_version: "2", scope, entries: sourceEntries }, null, 2)}\n`);
  content.set("manifest.json", manifestBytes);
  const zippable: Zippable = {};
  for (const [entryPath, bytes] of [...content.entries()].sort(([left], [right]) => compareText(left, right))) zippable[entryPath] = [bytes, { mtime: FIXED_DATE, level: 6 }];
  const bytes = zipSync(zippable, { level: 6 });
  if (context.dryRun) return success("pack", { path: output, scope, bytes: bytes.length, sha256: sha256(bytes), dry_run: true }, { stdout: `Would write context pack: ${output}\n` });
  const existing = await readFile(output).catch(() => undefined);
  if (existing !== undefined && !context.force) throw new CliError("output_exists", `Pack output already exists: ${output}`, 3, "Use --force to replace this derived bundle.");
  await writeFile(output, bytes);
  return success("pack", { path: output, scope, bytes: bytes.length, sha256: sha256(bytes), entries: sourceEntries }, { stdout: `Wrote context pack: ${output}\n` });
}

function requireChangeId(id: string): void {
  if (!ProjectChangeIdSchema.safeParse(id).success) throw new CliError("change_id_invalid", "Expected a safe, non-reserved project change ID.", 2);
}

async function writeChange(plan: WritePlan, context: CommandContext): Promise<void> {
  try {
    await executeWritePlan(plan, { dryRun: context.dryRun });
  } catch (error) {
    throw new CliError("change_write_conflict", error instanceof Error ? error.message : String(error), 3, "Re-read the package and its targets before retrying the outstanding action.");
  }
}

export async function handleGraphPropose(changeId: string, options: GraphProposeOptions, context: CommandContext): Promise<CommandResult> {
  requireChangeId(changeId);
  const workspace = await graphWorkspace(context);
  const targets = options.targets.split(",").map(item => item.trim());
  const change = ProjectChangeFrontmatterSchema.safeParse({ schema_version: GRAPH_WORKSPACE_SCHEMA_VERSION, id: changeId, status: "proposed", targets });
  if (!change.success) throw new CliError("change_target_invalid", "Supply distinct nonempty stable spec targets.", 2, undefined, change.error.issues);
  const documents = new Map([["change.md", `---\n${stringify(change.data)}---\n\n# Proposed change\n\n## Difference and grounds\n\n## Impact and decisions needed\n\n## Application and remaining work\n`]]);
  for (const name of commaSeparated(options.with ?? "")) {
    if (name === "design") documents.set("design.md", "# Design\n");
    else if (name === "tasks") documents.set("tasks.md", "## Tasks\n\n- [ ] Implement the change.\n");
    else if (name === "delta") documents.set("delta.yaml", stringify({ schema_version: GRAPH_WORKSPACE_SCHEMA_VERSION, operations: [] }));
    else throw new CliError("change_documents_invalid", "--with accepts only design,tasks,delta.", 2);
  }
  const index = await loadGraphWorkspaceIndex(workspace);
  const changeRoot = path.join(workspace, "changes");
  if (index.diagnostics.some(d => d.blocking && d.path === changeRoot && d.code !== "duplicate_change_id")) {
    throw new CliError("change_root_invalid", "Project changes require a regular changes directory.", 3);
  }
  if ([...index.changes, ...index.archivedChanges].some(record => record.id === changeId)) {
    throw new CliError("change_id_conflict", `Project change ID already in use: ${changeId}`, 3);
  }
  const directory = path.join(changeRoot, changeId);
  const boundaryRoot = index.projectRoot;
  await writeChange({
    boundaryRoot,
    createDirectories: [directory],
    readPreconditions: [{ path: path.join(changeRoot, "archive", changeId), expectedHash: null, reason: "unique project change ID" }],
    operations: [...documents].map(([name, content]) => planDirectFileEdit({ boundaryRoot, path: path.join(directory, name), content, reason: "create project change" })),
  }, context);
  return success("propose", { change_id: changeId, directory, documents: [...documents.keys()], dry_run: context.dryRun },
    { stdout: `${context.dryRun ? "Would create" : "Created"} project change change:${changeId}.\n` });
}

function changeContext(index: GraphWorkspaceIndex, id: string) {
  requireChangeId(id);
  const matches = [...index.changes, ...index.archivedChanges].filter(item => item.id === id);
  const record = matches[0];
  if (!record) throw new CliError("change_not_found", `Project change not found: ${id}`, 1);
  if (matches.length > 1) throw new CliError("duplicate_change_id", `Ambiguous change ID: ${id}`, 3);
  const action = changeAction(record.change.status, record.archived);
  const verify = !record.archived && (record.change.status === "applied" || action === "mark-applied");
  const destination = path.join(index.workspace, "changes", "archive", id);
  const specs = path.join(index.workspace, "specs");
  const relevant = index.diagnostics.filter(d => d.blocking && d.path && (
    d.path.startsWith(record.directoryPath + path.sep) || d.path.startsWith(destination + path.sep) ||
    d.path === destination || d.code === "change_root_invalid" ||
    (verify && (d.path === specs || d.path.startsWith(specs + path.sep)))
  ));
  const acceptBlockers = relevant.filter(d => d.code === "change_delta_conflict" || d.code === "change_delta_reference");
  const blockers = relevant.filter(d => !acceptBlockers.includes(d));
  if (action === "mark-applied") blockers.push(...deltaProblems(record, index));
  return { record, action, destination, blockers, acceptBlockers, verify };
}

export function changeInstructions(index: GraphWorkspaceIndex, id: string): CommandResult {
  const { record, action, blockers, acceptBlockers } = changeContext(index, id);
  const selector = `change:${id}`;
  const guidance = {
    decide: {
      command: `decide ${selector} --decision <${acceptBlockers.length ? "" : "accept|"}reject|defer|supersede> --actor-name <name> --reason <reason>`,
      accept_blockers: acceptBlockers,
      task: record.change.status === "deferred" ? "Keep the deferral visible until a new explicit decision." : "Review scope, impact and any delta. Record only a clear human choice for this version.",
    },
    "mark-applied": {
      command: `decide ${selector} --mark-applied`,
      task: "Edit only authorized spec content. Compare every target with the approval, verify references and delta results, and document actual changes and pending work. Passing checks alone cannot establish application.",
    },
    archive: {
      command: `archive ${id}`,
      task: record.change.status === "applied" ? "Recheck the approved results before archiving." : "Archive the decision without editing specs.",
    },
  };
  const data = {
    selector, kind: "change", change: record.change, archived: record.archived, documents: [...record.documents.keys()],
    allowed_actions: action && !blockers.length ? [action] : [], blockers,
    checks: action ? ["check changes --json", "check specs --json"] : [],
    ...(action ? guidance[action] : { task: "Read-only history. Propose a new change for any further revision." }),
    recovery: `Read show ${selector} and current targets. Retry only unfinished work without repeating a decision or an edit.`,
    mutation_authority: action ? "researchspec decide/archive" : null,
  };
  return success("instructions", data, { stdout: `${JSON.stringify(data, null, 2)}\n` });
}

const decisionOutcomes = { accept: "accepted", reject: "rejected", defer: "deferred", supersede: "superseded" } as const;

type ChangeRequest = { action: "decide"; decision: keyof typeof decisionOutcomes; actor: string; reason: string }
  | { action: "mark-applied" | "archive" };

export async function handleGraphChange(changeId: string, request: ChangeRequest, context: CommandContext): Promise<CommandResult> {
  const workspace = await graphWorkspace(context);
  const index = await loadGraphWorkspaceIndex(workspace);
  const { record, action, destination, blockers, acceptBlockers, verify } = changeContext(index, changeId);
  const selector = `change:${changeId}`;
  if (!action) throw new CliError("change_already_archived", `Project change is archived: ${changeId}`, 1);
  if (request.action !== action) {
    throw new CliError(request.action === "archive" ? "change_not_archivable" : "change_action_invalid",
      `Cannot ${request.action} a ${record.change.status} change.`, 1, `See instructions ${selector}.`);
  }
  const accepting = request.action === "decide" && request.decision === "accept";
  if (accepting) blockers.push(...acceptBlockers);
  if (blockers.length) throw new CliError("change_blocked", "Resolve blocking change diagnostics first.", 3, `See instructions ${selector}.`, blockers);
  const boundaryRoot = index.projectRoot;
  const readPreconditions: ReadPrecondition[] = [];
  const inputs = ["config.yaml"];
  if (verify || accepting) inputs.push(...STABLE_SPECS.map(spec => spec.workspacePath));
  for (const input of inputs) {
    const file = index.files.get(input);
    if (file) readPreconditions.push({ path: file.absolutePath, expectedHash: file.hash, reason: "change validation" });
  }
  const packageHash = hashDirectoryEntries(new Map([...record.documents].map(([name, file]) => [name, file.hash])));
  if (request.action === "archive") {
    await writeChange({ boundaryRoot, readPreconditions, operations: [{
      action: "move", ownership: "user", scope: "workspace", boundaryRoot, sourcePath: record.directoryPath,
      path: destination, previousHash: packageHash, reason: "archive resolved project change",
    }] }, context);
    return success("archive", { change_id: changeId, source: record.directoryPath, destination, dry_run: context.dryRun },
      { stdout: `${context.dryRun ? "Would archive" : "Archived"} ${selector}.\n` });
  }

  const updated = { ...record.change };
  let body = record.body;
  if (request.action === "decide") {
    const previous = updated.decision;
    if (previous) body += `\n\nDeferred by ${previous.decided_by} (${previous.decided_at})\n\n${previous.reason}\n`;
    updated.status = decisionOutcomes[request.decision];
    updated.decision = { outcome: updated.status, decided_by: request.actor, decided_at: new Date().toISOString(), reason: request.reason };
  } else {
    updated.status = "applied";
  }
  const content = renderChangeUpdate(record.changeText, updated, body);
  readPreconditions.push(
    { path: record.directoryPath, expectedHash: packageHash, reason: "current change package" },
    { path: destination, expectedHash: null, reason: "unarchived change" },
  );
  await writeChange({ boundaryRoot, readPreconditions, operations: [planDirectFileEdit({
    path: record.changePath, content, previousContent: record.changeText, boundaryRoot, reason: request.action,
  })] }, context);
  return success("decide", {
    selector, action: request.action === "decide" ? "change_decision" : "mark-applied", frontmatter: updated,
    path: record.changePath, stable_specs_modified: false, dry_run: context.dryRun,
  }, { stdout: `${context.dryRun ? "Would record" : "Recorded"} ${selector} as ${updated.status}.\n` });
}

function selectPackFiles(index: Awaited<ReturnType<typeof loadGraphWorkspaceIndex>>, scope: string): GraphWorkspaceFile[] {
  const files = [...index.files.values()];
  const fixed = (file: GraphWorkspaceFile) => ["config.yaml", "tool-installation-manifest.json"].includes(file.relativePath) || file.relativePath.startsWith("profiles/") || file.relativePath.startsWith("specs/");
  const run = (file: GraphWorkspaceFile) => /^runs\/[^/]+\/(run\.yaml|graph\.yaml|handoff\.md|nodes\/[^/]+\.yaml)$/.test(file.relativePath);
  const change = (file: GraphWorkspaceFile) => /^changes\/(?:archive\/)?[^/]+\/(change\.md|design\.md|tasks\.md|delta\.yaml)$/.test(file.relativePath);
  if (scope === "all") return files.filter((file) => fixed(file) || run(file) || change(file));
  if (scope === "specs") return files.filter((file) => file.relativePath.startsWith("specs/"));
  if (scope === "profiles") return files.filter((file) => file.relativePath.startsWith("profiles/") && file.relativePath.endsWith(".yaml"));
  if (scope === "runs") return files.filter(run);
  if (scope === "changes") return files.filter(change);
  if (scope.startsWith("run:")) {
    const runId = scope.slice("run:".length);
    const owner = index.runs.find((record) => record.run?.run_id === runId);
    if (!owner) throw new CliError("run_not_found", `Run not found: ${runId}`, 1);
    const prefix = `runs/${owner.directoryName}/`;
    return files.filter((file) => file.relativePath.startsWith(prefix) && run(file));
  }
  if (scope.startsWith("change:")) {
    const changeId = scope.slice("change:".length);
    const owner = [...index.changes, ...index.archivedChanges].find((record) => record.id === changeId);
    if (!owner) throw new CliError("change_not_found", `Project change not found: ${changeId}`, 1);
    const prefix = owner.archived ? `changes/archive/${owner.directoryName}/` : `changes/${owner.directoryName}/`;
    return files.filter((file) => file.relativePath.startsWith(prefix) && change(file));
  }
  throw new CliError("pack_scope_invalid", `Unknown graph pack scope: ${scope}`, 2);
}

interface ListCursorPayload { type: string; fingerprint: string; offset: number }

function encodeListCursor(payload: ListCursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeListCursor(cursor: string, type: string, fingerprint: string): number {
  let payload: unknown;
  try { payload = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")); }
  catch { throw new CliError("list_cursor_invalid", "List cursor is malformed.", 2); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new CliError("list_cursor_invalid", "List cursor is malformed.", 2);
  const value = payload as Partial<ListCursorPayload>;
  if (value.type !== type) throw new CliError("list_cursor_collection_mismatch", "List cursor belongs to another collection.", 2);
  if (value.fingerprint !== fingerprint) throw new CliError("list_cursor_stale", "List cursor no longer matches the current collection.", 2);
  if (!Number.isInteger(value.offset) || (value.offset ?? -1) < 0) throw new CliError("list_cursor_invalid", "List cursor is malformed.", 2);
  return value.offset as number;
}

function commaSeparated(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function posix(value: string): string { return value.split(path.sep).join("/"); }
function compareText(left: string, right: string): number { return left < right ? -1 : left > right ? 1 : 0; }
