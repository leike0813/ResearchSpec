import path from "node:path";
import { ExitPromptError } from "@inquirer/core";
import { confirm, select } from "@inquirer/prompts";
import { stringify } from "yaml";

import { detectTools, orderTools, parseToolExpression, type DeliveryMode } from "../../adapters/tools.js";
import { planWorkspaceDelivery } from "../../adapters/workspace-delivery.js";
import { renderToolInstallationManifest, type ManagedInstallation } from "../../adapters/installations.js";
import { GraphWorkspaceConfigSchema } from "../../core/contracts/graph-workspace.js";
import { STABLE_SPECS } from "../../core/contracts/research-schema.js";
import { domainIsAvailable, loadPluginRegistry } from "../../plugins/registry.js";
import { handleWorkspaceMigration, guardPendingMigration } from "./workspace-migration.js";
import { inspectGraphWorkspaceFormat, loadGraphWorkspaceIndex } from "../../core/runtime/graph-workspace-index.js";
import { resolveInitTarget } from "../../core/workspace/layout.js";
import { executeWritePlan, planDirectFileEdit, planFile, type PlannedWrite } from "../../core/workspace/write-plan.js";
import { fetchZoteroBundle, resolveCatalogRuntime, restoreZoteroBundle, type ZoteroBundle } from "../../literature-adapters/zotero-release.js";
import { resolveLiteratureAdapterPlatform } from "../../literature-adapters/platform.js";
import { assertLiteratureAdapterSelection, getLiteratureAdapter, ZOTERO_LITERATURE_ADAPTER_ID, LITERATURE_ADAPTER_CATALOG, parseLiteratureAdapterExpression } from "../../literature-adapters/index.js";
import { fileExists } from "../../utils/fs.js";
import { readPackageVersion } from "../../utils/package-version.js";
import { loadProcedureCatalog } from "../../procedures/catalog.js";
import { buildSearchDocuments } from "../../procedures/search.js";
import { prepareSemanticSearch, semanticCacheRoot, semanticErrorCode } from "../../procedures/runtime.js";
import type { ProcedureSearchMode, SemanticPreparation } from "../../procedures/search-contracts.js";
import type { Diagnostic } from "../../core/validation/types.js";
import { searchableMultiSelect, type SearchableChoice } from "../prompts/searchable-multi-select.js";
import { createSemanticSearchProgress, semanticPreparationFailure, semanticSearchSetupDisclosure } from "../prompts/semantic-search.js";
import { CliError, success, type CommandContext, type CommandResult } from "../types.js";

export interface GraphInitOptions { tools?: string; literatureAdapters?: string; delivery?: DeliveryMode; procedureSearch?: string; paperHumanizerGuard?: string }
export interface GraphUpdateOptions extends GraphInitOptions { migrateWorkspace?: boolean }
export interface GraphBootstrapPromptPort {
  multiSelect(config: { id: "agent-tools" | "literature-adapters"; message: string; choices: SearchableChoice[] }): Promise<string[]>;
  confirm(config: { id: "procedure-search"; message: string; default: boolean }): Promise<boolean>;
  select(config: { id: "procedure-search-recovery"; message: string; default: "offline"; choices: Array<{ name: string; value: "retry" | "offline"; description?: string }> }): Promise<"retry" | "offline">;
}

const DEFAULT_BOOTSTRAP_PROMPTS: GraphBootstrapPromptPort = { multiSelect: searchableMultiSelect, confirm, select };

async function resolveZotero(
  projectRoot: string, context: CommandContext, online: boolean, installations: ManagedInstallation[],
  index?: Awaited<ReturnType<typeof loadGraphWorkspaceIndex>>,
) {
  const snapshot = getLiteratureAdapter(ZOTERO_LITERATURE_ADAPTER_ID);
  if (!snapshot) throw new CliError("invalid_literature_adapters", "Missing Zotero adapter definition.", 3);
  const previous = index?.manifest.literature_adapter_resolutions.find(item => item.adapter_id === snapshot.adapter_id);
  let bundle: ZoteroBundle | undefined;
  let source = "packaged";
  let fallback: string | undefined;
  const { runtime } = resolveLiteratureAdapterPlatform(snapshot);
  const acquire = online && !context.dryRun && !!runtime;
  const progress = (stage: string) => {
    if (!context.json && !context.quiet) process.stderr.write(`${stage}…\n`);
  };
  if (acquire) {
    try {
      if (context.command === "init") bundle = await fetchZoteroBundle(snapshot, progress);
      if (bundle) source = "github";
      else {
        progress(`Preparing zotero-bridge for ${runtime.platform}`);
        bundle = { adapter: snapshot, runtime: await resolveCatalogRuntime(snapshot, projectRoot, installations, true) };
        source = context.command === "init" ? "packaged-current" : "packaged";
      }
    } catch (error) {
      fallback = error instanceof Error && /^(http_\d{3}|oversized_response)$/.test(error.message) ? error.message
        : error instanceof Error && error.name === "TimeoutError" ? "timeout"
        : error instanceof TypeError ? "download_failed" : "invalid_release";
    }
  }
  if (!bundle && previous?.origin === "github" && previous.bundle_commit !== snapshot.source.bundle_commit) {
    try {
      bundle = await restoreZoteroBundle(snapshot, projectRoot, previous, installations);
      source = "retained";
    } catch {
      throw new CliError("literature_adapter_cache_invalid", "The retained Zotero bundle is missing, damaged or incompatible with this platform.", 3,
        "Run init --literature-adapters zotero-library to resolve the release again.");
    }
  }
  if (!bundle && runtime) {
    const bytes = await resolveCatalogRuntime(snapshot, projectRoot, installations, false);
    if (!bytes && !context.dryRun) {
      throw new CliError("literature_adapter_runtime_unavailable",
        `No verified zotero-bridge for ${runtime.platform} (${fallback ?? "offline"}).`, 3,
        "Check GitHub access and retry init --literature-adapters zotero-library.");
    }
    bundle = { adapter: snapshot, runtime: bytes };
    source = bytes ? "retained" : "planned";
  }
  const adapter = bundle?.adapter ?? snapshot;
  const report = {
    source, release_set_id: adapter.identity.release_set_id, bundle_version: adapter.versions.bundle,
    cli_version: adapter.versions.cli, bundle_commit: adapter.source.bundle_commit, fallback_reason: fallback,
  };
  return { bundle, report };
}

async function applyGraphWorkspaceProjection(input: {
  workspace: string;
  tools: string[];
  adapters: string[];
  delivery: DeliveryMode;
  selectedPlugins: string[];
  procedureSearch: ProcedureSearchMode;
  paperHumanizerGuard: PaperHumanizerGuard;
  index?: Awaited<ReturnType<typeof loadGraphWorkspaceIndex>>;
  context: CommandContext;
  onlineZotero?: boolean;
  migration?: { stage: string; specs: Map<string, string>; installations: ManagedInstallation[] };
}) {
  if (input.index?.manifestStatus === "invalid") throw new CliError("invalid_current_contract", "The installation manifest is invalid; existing files were left unchanged.", 3, undefined, input.index.diagnostics);
  const projectRoot = path.dirname(input.workspace);
  const existingInstallations = input.index?.manifest.installations ?? input.migration?.installations ?? [];
  const priorTools = input.index?.config.agent_tools.selected ?? [];
  const existingPluginResolutions = input.index?.manifest.plugin_resolutions ?? [];
  const hasPluginOwners = input.selectedPlugins.length > 0
    || existingPluginResolutions.length > 0
    || existingInstallations.some((installation) => installation.source.kind === "domain-skill"
      || installation.source.kind === "plugin-capability"
      || installation.source.kind === "plugin-profile");
  const pluginRegistry = hasPluginOwners ? await loadPluginRegistry(undefined, false) : undefined;
  if (input.migration) {
    for (const id of input.selectedPlugins) {
      if (!domainIsAvailable(pluginRegistry?.domains.get(id))) throw new CliError("workspace_unsupported", `Cannot preserve plugin selection: ${id}`, 1);
    }
  }
  const zotero = input.adapters.includes(ZOTERO_LITERATURE_ADAPTER_ID)
    ? await resolveZotero(projectRoot, input.context, Boolean(input.onlineZotero), existingInstallations, input.index)
    : undefined;
  const deliveryPlan = await planWorkspaceDelivery({
    zoteroBundle: zotero?.bundle,
    projectRoot,
    workspaceRoot: input.workspace,
    delivery: input.delivery,
    selectedToolIds: input.tools,
    reconciledToolIds: [...new Set([...priorTools, ...input.tools])],
    selectedLiteratureAdapterIds: input.adapters,
    existingInstallations,
    force: input.context.force,
    ...(pluginRegistry === undefined ? {} : { pluginRegistry }),
    selectedPluginIds: input.selectedPlugins,
    existingPluginResolutions,
    preserveSkillIds: [],
    operation: input.index ? "update" : "init",
    paperHumanizerGuard: input.paperHumanizerGuard,
  });
  if (zotero?.report.fallback_reason) {
    deliveryPlan.diagnostics.push({
      severity: "warning", blocking: false, code: "literature_adapter_fallback",
      message: `Zotero Agents lookup failed (${zotero.report.fallback_reason}). Reusing the verified local installation.`,
      details: zotero.report,
    });
  }
  const destination = input.migration?.stage ?? input.workspace;
  if (input.migration) {
    // Keep manifest and hook paths relative to the final project while staging new profiles privately.
    for (const [i, op] of deliveryPlan.operations.entries()) {
      if (op.path.startsWith(input.workspace + path.sep) && op.content !== undefined) {
        deliveryPlan.operations[i] = await planFile({
          boundaryRoot: projectRoot, path: path.join(destination, path.relative(input.workspace, op.path)),
          scope: "project", ownership: "generated", content: op.content, mode: op.nextMode,
        });
      }
    }
  }
  const blocking = deliveryPlan.diagnostics.filter((diagnostic) => diagnostic.blocking);
  if (blocking.length > 0 || deliveryPlan.operations.some((operation) => operation.action === "conflict")) {
    throw new CliError("workspace_projection_conflict", blocking.map((item) => item.message).join("; ") || "Workspace projection contains ownership conflicts.", 3, "Resolve unowned targets or manifest drift before retrying.", deliveryPlan.diagnostics);
  }
  const configContent = stringify(GraphWorkspaceConfigSchema.parse({
    schema_version: "2",
    agent_tools: { selected: input.tools, delivery: input.delivery, paper_humanizer_guard: input.paperHumanizerGuard },
    literature_adapters: { selected: input.adapters },
    plugins: { selected: input.selectedPlugins },
    procedure_search: { mode: input.procedureSearch },
  }));
  const configPath = path.join(destination, "config.yaml");
  const projectOperations: PlannedWrite[] = [input.index
    ? planDirectFileEdit({ boundaryRoot: projectRoot, path: configPath, relativePath: "researchspec/config.yaml", content: configContent, previousContent: input.index.files.get("config.yaml")?.text, scope: "project", reason: "update graph workspace configuration" })
    : await planFile({ boundaryRoot: projectRoot, path: configPath, relativePath: "researchspec/config.yaml", content: configContent, scope: "project", ownership: "user" })];
  if (!input.index) {
    for (const spec of STABLE_SPECS) {
      const content = input.migration ? input.migration.specs.get(spec.workspacePath) : spec.template;
      if (content === undefined) throw new CliError("migration_invalid", `Missing converted ${spec.workspacePath}`, 1);
      projectOperations.push(await planFile({
        boundaryRoot: projectRoot, path: path.join(destination, spec.workspacePath),
        relativePath: spec.projectPath, content, scope: "project", ownership: "user",
      }));
    }
  }
  const manifestPath = path.join(destination, "tool-installation-manifest.json");
  const manifestContent = renderToolInstallationManifest({
    package_version: readPackageVersion(),
    plugin_resolutions: deliveryPlan.pluginResolutions,
    literature_adapter_resolutions: deliveryPlan.literatureAdapterResolutions,
    installations: deliveryPlan.installations,
  });
  const manifestOperation = input.index
    ? planDirectFileEdit({ boundaryRoot: projectRoot, path: manifestPath, relativePath: "researchspec/tool-installation-manifest.json", content: manifestContent, previousContent: input.index.files.get("tool-installation-manifest.json")?.text, scope: "project", reason: "commit workspace ownership manifest" })
    : await planFile({ boundaryRoot: projectRoot, path: manifestPath, relativePath: "researchspec/tool-installation-manifest.json", content: manifestContent, scope: "project", ownership: "generated" });
  const operations = [...projectOperations, ...deliveryPlan.operations, manifestOperation];
  if (operations.some((operation) => operation.action === "conflict")) throw new CliError("workspace_projection_conflict", "Workspace files conflict with the projection.", 3);
  if (!input.context.dryRun) await executeWritePlan({ boundaryRoot: projectRoot, operations, ensureDirectories: [input.workspace, path.join(input.workspace, "profiles"), path.join(input.workspace, "specs"), path.join(input.workspace, "runs"), path.join(input.workspace, "changes")] });
  const report = zotero?.report;
  const shared = deliveryPlan.installations.some((item) => item.source.kind === "shared-skill-target");
  const summary = (shared ? "Shared Skills: .agents/skills/ (visible to any host scanning this project directory)\n" : "")
    + (report ? `Zotero Agents ${report.bundle_version} (CLI ${report.cli_version}, ${report.release_set_id}, ${report.source})\n` : "");
  return { zotero: report, summary, projected: deliveryPlan.installations.filter((item) => item.source.kind === "framework-capability").length, operations, diagnostics: deliveryPlan.diagnostics };
}

export async function handleGraphInit(
  inputPath: string | undefined,
  options: GraphInitOptions,
  context: CommandContext,
  prompts: GraphBootstrapPromptPort = DEFAULT_BOOTSTRAP_PROMPTS,
  prepareSearch: typeof prepareSemanticSearch = prepareSemanticSearch,
): Promise<CommandResult> {
  const workspace = context.workspace ? path.resolve(context.cwd, context.workspace) : resolveInitTarget(inputPath, context.cwd);
  await guardPendingMigration(workspace);
  if (await fileExists(workspace)) {
    const format = await inspectGraphWorkspaceFormat(workspace);
    if (!format.current) throw new CliError("unsupported_workspace", `Initialization target is not a current schema 2 workspace: ${workspace}`, 1, "Existing files were left unchanged. From the project root preview with researchspec update --migrate-workspace --dry-run.");
    const index = await loadGraphWorkspaceIndex(workspace);
    return handleGraphReinit(workspace, index, options, context, prompts, prepareSearch);
  }
  const paperHumanizerGuard = resolvePaperHumanizerGuard(options.paperHumanizerGuard, undefined);
  const detected = await detectTools(path.dirname(workspace));
  const tools = await selectTools({ configured: [], detected, expression: options.tools, context, fresh: true, prompts });
  const literatureAdapters = await selectLiteratureAdapters({ configured: [], expression: options.literatureAdapters, context, prompts });
  const delivery = options.delivery ?? "skills";
  const search = await selectProcedureSearch(options.procedureSearch, "offline", context, prompts);
  const applied = await applyGraphWorkspaceProjection({ workspace, tools, onlineZotero: context.interactive || options.literatureAdapters !== undefined, adapters: literatureAdapters, delivery, selectedPlugins: [], procedureSearch: search.mode, paperHumanizerGuard, context });
  const searchResult = await prepareSelectedSearch(search, context, prepareSearch, prompts);
  return success("init", { workspace, schema_version: "2", dry_run: context.dryRun, selected_tools: tools, delivery, selected_literature_adapters: literatureAdapters, selected_plugins: [], projected_capability_files: applied.projected, paper_humanizer_guard: paperHumanizerGuard, procedure_search: searchResult, zotero_adapter: applied.zotero }, { stdout: `${context.dryRun ? "Would initialize" : "ResearchSpec schema 2 workspace initialized"}: ${workspace}\n${applied.summary}`, stderr: bootstrapWarningText(applied.diagnostics, searchResult) }, [...applied.diagnostics, ...preparationDiagnostics(searchResult)]);
}

async function handleGraphReinit(
  workspace: string,
  index: Awaited<ReturnType<typeof loadGraphWorkspaceIndex>>,
  options: GraphInitOptions,
  context: CommandContext,
  prompts: GraphBootstrapPromptPort,
  prepareSearch: typeof prepareSemanticSearch,
): Promise<CommandResult> {
  const configured = index.config.agent_tools.selected;
  const paperHumanizerGuard = resolvePaperHumanizerGuard(options.paperHumanizerGuard, index.config.agent_tools.paper_humanizer_guard);
  const detected = await detectTools(index.projectRoot);
  const tools = await selectTools({ configured, detected, expression: options.tools, context, fresh: false, prompts });
  const literatureAdapters = await selectLiteratureAdapters({ configured: index.config.literature_adapters.selected, expression: options.literatureAdapters, context, prompts });
  const delivery = options.delivery ?? index.config.agent_tools.delivery;
  const search = await selectProcedureSearch(options.procedureSearch, index.config.procedure_search?.mode ?? "offline", context);
  const applied = await applyGraphWorkspaceProjection({ workspace, tools, onlineZotero: context.interactive || options.literatureAdapters !== undefined, adapters: literatureAdapters, delivery, selectedPlugins: index.config.plugins.selected, procedureSearch: search.mode, paperHumanizerGuard, index, context });
  const searchResult = await prepareSelectedSearch(search, context, prepareSearch, prompts);
  const projected = applied.projected;
  return success("init", { workspace, schema_version: "2", dry_run: context.dryRun, selected_tools: tools, delivery, selected_literature_adapters: literatureAdapters, previous_tools: configured, projected_capability_files: projected, paper_humanizer_guard: paperHumanizerGuard, procedure_search: searchResult, zotero_adapter: applied.zotero }, { stdout: `${context.dryRun ? "Would reconfigure" : "Reconfigured"} schema 2 workspace: ${workspace}\n${applied.summary}`, stderr: bootstrapWarningText(applied.diagnostics, searchResult) }, [...applied.diagnostics, ...preparationDiagnostics(searchResult)]);
}

export async function handleGraphUpdate(options: GraphUpdateOptions, context: CommandContext, prepareSearch: typeof prepareSemanticSearch = prepareSemanticSearch, prompts: GraphBootstrapPromptPort = DEFAULT_BOOTSTRAP_PROMPTS): Promise<CommandResult> {
  if (options.migrateWorkspace) {
    return handleWorkspaceMigration(context, async (workspace, legacy, stage, installations) => {
      assertLiteratureAdapterSelection(legacy.adapters);
      return applyGraphWorkspaceProjection({
        workspace, tools: legacy.tools, adapters: legacy.adapters, delivery: legacy.delivery, selectedPlugins: legacy.plugins,
        procedureSearch: "offline", paperHumanizerGuard: "on", context: { ...context, dryRun: true, force: false },
        migration: { stage, specs: legacy.specs, installations },
      });
    });
  }
  const workspace = await requireGraphWorkspaceForUpdate(context);
  await guardPendingMigration(workspace);
  const index = await loadGraphWorkspaceIndex(workspace);
  const configured = index.config.agent_tools.selected;
  const paperHumanizerGuard = resolvePaperHumanizerGuard(options.paperHumanizerGuard, index.config.agent_tools.paper_humanizer_guard);
  const requested = options.tools === undefined ? undefined : parseToolExpression(options.tools);
  const tools = requested?.length ? [...new Set([...configured, ...requested])] : requested ?? configured;
  const adapters = options.literatureAdapters === undefined
    ? index.config.literature_adapters.selected
    : parseLiteratureAdapterExpression(options.literatureAdapters);
  const delivery = options.delivery ?? index.config.agent_tools.delivery;
  const search = await selectProcedureSearch(options.procedureSearch, index.config.procedure_search?.mode ?? "offline", context);
  const onlineZotero = options.literatureAdapters !== undefined && !index.config.literature_adapters.selected.includes(ZOTERO_LITERATURE_ADAPTER_ID);
  const applied = await applyGraphWorkspaceProjection({ workspace, tools, adapters, onlineZotero, delivery, selectedPlugins: index.config.plugins.selected, procedureSearch: search.mode, paperHumanizerGuard, index, context });
  const searchResult = await prepareSelectedSearch(search, context, prepareSearch, prompts);
  const projected = applied.projected;
  return success("update", { workspace, schema_version: "2", dry_run: context.dryRun, selected_tools: tools, delivery, selected_literature_adapters: adapters, projected_capability_files: projected, paper_humanizer_guard: paperHumanizerGuard, procedure_search: searchResult, zotero_adapter: applied.zotero }, { stdout: `${context.dryRun ? "Would update" : "Updated"} schema 2 workspace: ${workspace}\n${applied.summary}`, stderr: bootstrapWarningText(applied.diagnostics, searchResult) }, [...applied.diagnostics, ...preparationDiagnostics(searchResult)]);
}

type PaperHumanizerGuard = "on" | "off";

function resolvePaperHumanizerGuard(expression: string | undefined, configured: PaperHumanizerGuard | undefined): PaperHumanizerGuard {
  if (expression === undefined) return configured ?? "on";
  if (expression === "on" || expression === "off") return expression;
  throw new CliError("invalid_paper_humanizer_guard", "--paper-humanizer-guard accepts on or off.", 2);
}

function bootstrapWarningText(diagnostics: readonly Diagnostic[], searchResult: Record<string, unknown>): string | undefined {
  const lines = diagnostics
    .filter(({ severity, code }) => severity === "warning" || code === "shared_agent_visibility" || code === "agent_profile_withheld")
    .map((diagnostic) => `- [${diagnostic.code}] ${diagnostic.path ?? ""} ${diagnostic.message}`);
  const preparation = preparationWarning(searchResult);
  if (preparation) lines.push(preparation.trimEnd());
  return lines.length ? `${lines.join("\n")}\n` : undefined;
}

async function selectProcedureSearch(expression: string | undefined, configured: ProcedureSearchMode, context: CommandContext, prompts?: GraphBootstrapPromptPort): Promise<{ mode: ProcedureSearchMode; prepare: boolean }> {
  if (expression !== undefined) {
    if (expression !== "offline" && expression !== "hybrid") throw new CliError("invalid_procedure_search", "--procedure-search accepts offline or hybrid.", 2);
    return { mode: expression, prepare: expression === "hybrid" };
  }
  if (!prompts || !context.interactive) return { mode: configured, prepare: false };
  try {
    process.stderr.write(semanticSearchSetupDisclosure());
    const enabled = await prompts.confirm({ id: "procedure-search", default: true, message: "Enable local semantic search?" });
    return { mode: enabled ? "hybrid" : "offline", prepare: enabled };
  } catch (error) {
    if (error instanceof ExitPromptError) throw new CliError("cancelled", "Initialization cancelled.", 1);
    throw error;
  }
}

async function prepareSelectedSearch(selection: { mode: ProcedureSearchMode; prepare: boolean }, context: CommandContext, prepareSearch: typeof prepareSemanticSearch, prompts: GraphBootstrapPromptPort): Promise<Record<string, unknown>> {
  if (!selection.prepare) return { mode: selection.mode, preparation: "skipped" };
  if (context.dryRun) return { mode: selection.mode, preparation: "planned", cache_root: semanticCacheRoot() };
  let documents: ReturnType<typeof buildSearchDocuments> | undefined;
  for (;;) {
    const progress = createSemanticSearchProgress(context);
    let result: SemanticPreparation;
    try {
      documents ??= buildSearchDocuments(await loadProcedureCatalog());
      result = await prepareSearch(documents, { onProgress: progress.onProgress });
    } catch (error) {
      result = { ready: false, prepared: false, cache_root: semanticCacheRoot(), reason: semanticErrorCode(error), detail: error instanceof Error ? error.message : String(error) };
    } finally {
      progress.stop();
    }
    if (result.ready) return { mode: selection.mode, preparation: "ready", effective_mode: "hybrid", ...result };
    const failure = { mode: selection.mode, preparation: "failed", effective_mode: "offline", ...result };
    if (!context.interactive || context.json) return failure;
    process.stderr.write(`${result.stage ? `Preparation stopped during ${result.stage}. ` : ""}${semanticPreparationFailure(result.reason, result.detail)}\n`);
    let choice: "retry" | "offline";
    try {
      choice = await prompts.select({
        id: "procedure-search-recovery",
        message: "Retry local semantic setup or continue with offline search?",
        default: "offline",
        choices: [
          { name: "Retry setup", value: "retry" },
          { name: "Continue with offline search", value: "offline", description: "Keep hybrid enabled for a later update", },
        ],
      });
    } catch (error) {
      if (!(error instanceof ExitPromptError)) throw error;
      choice = "offline";
    }
    if (choice === "offline") return failure;
  }
}

function preparationDiagnostics(result: Record<string, unknown>): Diagnostic[] {
  const warning = preparationWarning(result);
  return warning ? [{ severity: "warning", blocking: false, code: "procedure_search_fallback", message: warning.trim(), path: typeof result.cache_root === "string" ? result.cache_root : undefined }] : [];
}

function preparationWarning(result: Record<string, unknown>): string | undefined {
  return result.preparation === "failed"
    ? `Local semantic preparation failed: ${semanticPreparationFailure(typeof result.reason === "string" ? result.reason : undefined, typeof result.detail === "string" ? result.detail : undefined)} Offline discovery remains available. Retry update --procedure-search hybrid when ready.\n`
    : undefined;
}

async function requireGraphWorkspaceForUpdate(context: CommandContext): Promise<string> {
  const { requireGraphWorkspace } = await import("../../core/workspace/graph-discover.js");
  try {
    return await requireGraphWorkspace(context.cwd, context.workspace);
  } catch (error) {
    throw new CliError("workspace_unsupported", error instanceof Error ? error.message : String(error), 1);
  }
}

async function selectTools(input: {
  configured: string[];
  detected: string[];
  expression?: string;
  context: CommandContext;
  fresh: boolean;
  prompts: GraphBootstrapPromptPort;
}): Promise<string[]> {
  try {
    if (input.expression !== undefined) return parseToolExpression(input.expression);
    const defaults = input.fresh ? ["agents"] : input.configured;
    if (input.context.interactive) {
      const selected = await input.prompts.multiSelect({
        id: "agent-tools",
        message: "Share Skills via .agents/skills. Select hosts for native integration.",
        choices: orderTools(defaults, input.detected).map((tool) => ({
          name: tool.name,
          value: tool.id,
          configured: input.configured.includes(tool.id),
          detected: input.detected.includes(tool.id),
          preSelected: defaults.includes(tool.id),
        })),
      });
      return sameSelection(selected, input.configured) ? input.configured : selected;
    }
    return defaults;
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw selectionError("invalid_tools", error);
  }
}

async function selectLiteratureAdapters(input: {
  configured: string[];
  expression?: string;
  context: CommandContext;
  prompts: GraphBootstrapPromptPort;
}): Promise<string[]> {
  try {
    if (input.expression !== undefined) return parseLiteratureAdapterExpression(input.expression);
    assertLiteratureAdapterSelection(input.configured);
    if (!input.context.interactive) return input.configured;
    const selected = await input.prompts.multiSelect({
      id: "literature-adapters",
      message: "Select optional literature Adapters",
      choices: LITERATURE_ADAPTER_CATALOG.filter((adapter) => adapter.install_policy === "optional").map((adapter) => ({
        name: `${adapter.display.name} (${adapter.adapter_id})`,
        value: adapter.adapter_id,
        description: `${adapter.display.description} Checks GitHub for the latest stable release and downloads the bridge for this platform. Setup: ${adapter.display.setup_url}`,
        configured: input.configured.includes(adapter.adapter_id),
        preSelected: input.configured.includes(adapter.adapter_id),
      })),
    });
    return sameSelection(selected, input.configured) ? input.configured : selected;
  } catch (error) {
    throw selectionError("invalid_literature_adapters", error);
  }
}

function sameSelection(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value) => right.includes(value));
}

function selectionError(code: "invalid_tools" | "invalid_literature_adapters", error: unknown): CliError {
  return error instanceof ExitPromptError
    ? new CliError("cancelled", "Initialization cancelled.", 1)
    : new CliError(code, error instanceof Error ? error.message : String(error), 2);
}
