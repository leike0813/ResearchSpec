import path from "node:path";
import { Command, CommanderError, InvalidArgumentError } from "commander";
import { handleSearchCache, type SearchCacheOptions } from "./handlers/search-cache.js";
import { readPackageVersion } from "../utils/package-version.js";

import {
  handleGraphAdvance,
  handleGraphCheck,
  handleGraphDecide,
  handleGraphDoctor,
  handleGraphInstructions,
  handleProcedureCheck,
  handleGraphStart,
  handleGraphStatus,
  type GraphAdvanceOptions,
  type GraphDecideOptions,
  type GraphDoctorOptions,
  type GraphStartOptions,
  type GraphInstructionsOptions,
  type ProcedureCheckOptions,
} from "./handlers/graph.js";
import { handleGraphInit, handleGraphUpdate, type GraphInitOptions, type GraphUpdateOptions } from "./handlers/graph-bootstrap.js";
import {
  handleGraphChange,
  handleGraphHandoff,
  handleGraphList,
  handleGraphPack,
  handleGraphPropose,
  handleGraphShow,
  type GraphHandoffOptions,
  type GraphListOptions,
  type GraphPackOptions,
  type GraphProposeOptions,
} from "./handlers/graph-context.js";
import {
  handleGraphPluginInstall,
  handleGraphPluginList,
  handleGraphPluginShow,
  handleGraphPluginUninstall,
  handleGraphPluginUpdate,
  type PluginListOptions,
  type PluginShowOptions,
} from "./handlers/graph-plugins.js";
import { applyGlobalCliOptions, cliHelpTarget, registerCliCommand } from "./command-catalog.js";
import { resolveInitTarget } from "../core/workspace/layout.js";
import type { CurrentCheckTarget } from "../core/validation/types.js";
import { presentResult } from "./presenter.js";
import { CliError, failure, type CommandContext, type CommandResult } from "./types.js";

export interface CliResult { exitCode: number }

export async function main(argv = process.argv.slice(2)): Promise<CliResult> {
  const jsonRequested = argv.includes("--json");
  let program: Command;
  try { program = createProgram(); }
  catch (error) {
    const startup = failure("cli", new CliError("startup_error", error instanceof Error ? error.message : String(error), 4));
    presentResult(startup, jsonRequested);
    return { exitCode: 4 };
  }
  let result: CommandResult | undefined;
  program.exitOverride();
  program.configureOutput({
    writeOut: (text) => { if (!jsonRequested) process.stdout.write(text); },
    writeErr: (text) => { if (!jsonRequested) process.stderr.write(text); },
  });

  const run = async (command: string, commandObject: Command, action: () => Promise<CommandResult>) => {
    const context = commandContext(command, commandObject);
    try { result = await action(); }
    catch (error) {
      const cliError = error instanceof CliError ? error : isFileSystemError(error)
        ? new CliError("write_error", error.message, 3)
        : new CliError("internal_error", error instanceof Error ? error.message : String(error), 4);
      result = failure(command, cliError);
    }
    presentResult(result, context.json, context.quiet);
  };

  registerCommands(program, run);
  try {
    await program.parseAsync(argv, { from: "user" });
    return { exitCode: result?.exitCode ?? 0 };
  } catch (error) {
    if (error instanceof CommanderError && (error.code === "commander.helpDisplayed" || error.code === "commander.version")) return { exitCode: 0 };
    const message = error instanceof Error ? error.message : String(error);
    const usage = failure(argv[0] ?? "cli", new CliError("usage_error", message, 2, `Run ${cliHelpTarget(argv)} for usage.`));
    if (jsonRequested) presentResult(usage, true);
    return { exitCode: 2 };
  }
}

type Runner = (command: string, commandObject: Command, action: () => Promise<CommandResult>) => Promise<void>;

function registerCommands(program: Command, run: Runner): void {
  registerCliCommand(program, "init", { delivery: parseDeliveryMode })
    .action(async (target: string | undefined, options: GraphInitOptions, command: Command) => run("init", command, () => handleGraphInit(target, options, commandContext("init", command))));
  registerCliCommand(program, "update", { delivery: parseDeliveryMode })
    .action(async (target: string | undefined, options: GraphUpdateOptions, command: Command) => run("update", command, () => {
      const context = commandContext("update", command);
      if (options.migrateWorkspace) resolveUpdateMigrationTarget(target, options, context);
      return handleGraphUpdate(options, context);
    }));
  registerCliCommand(program, "status")
    .action(async (_options: Record<string, never>, command: Command) => run("status", command, () => handleGraphStatus(commandContext("status", command))));
  registerCliCommand(program, "instructions")
    .action(async (selector: string, options: GraphInstructionsOptions, command: Command) => run("instructions", command, () => handleGraphInstructions(selector, commandContext("instructions", command), options)));
  registerCliCommand(program, "start")
    .action(async (selector: string, options: GraphStartOptions, command: Command) => run("start", command, () => handleGraphStart({ input: options.input, selector, confirmedBy: options.confirmedBy }, commandContext("start", command))));
  registerCliCommand(program, "advance")
    .action(async (selector: string, options: GraphAdvanceOptions, command: Command) => run("advance", command, () => handleGraphAdvance(selector, { input: options.input, actorName: options.actorName }, commandContext("advance", command))));
  registerCliCommand(program, "check")
    .action(async (target: string | undefined, options: ProcedureCheckOptions, command: Command) => run("check", command, () => {
      const context = commandContext("check", command);
      if (target?.startsWith("procedure:")) return handleProcedureCheck(target, options, context);
      if (options.input !== undefined) throw new CliError("procedure_material_option_invalid", "Material bindings apply only to a Procedure check target.", 2);
      return handleGraphCheck(Boolean(options.strict), context, requireCheckTarget(target));
    }));
  const doctor = registerCliCommand(program, "doctor")
    .action(async (_options: GraphDoctorOptions, command: Command) => run("doctor", command, () => handleGraphDoctor(commandContext("doctor", command))));
  registerCliCommand(doctor, "doctor-search-cache")
    .action(async (options: SearchCacheOptions, command: Command) => run("doctor", command, () => handleSearchCache(options, commandContext("doctor", command))));
  registerCliCommand(program, "list")
    .action(async (type: string | undefined, options: GraphListOptions, command: Command) => run("list", command, () => handleGraphList(type, options, commandContext("list", command))));
  registerCliCommand(program, "show")
    .action(async (item: string, _options: Record<string, never>, command: Command) => run("show", command, () => handleGraphShow(item, commandContext("show", command))));
  registerCliCommand(program, "handoff")
    .action(async (selector: string, options: GraphHandoffOptions, command: Command) => run("handoff", command, () => handleGraphHandoff(selector, options, commandContext("handoff", command))));
  registerCliCommand(program, "pack")
    .action(async (options: GraphPackOptions, command: Command) => run("pack", command, () => handleGraphPack(options, commandContext("pack", command))));
  registerCliCommand(program, "propose")
    .action(async (changeId: string, options: GraphProposeOptions, command: Command) => run("propose", command, () => handleGraphPropose(changeId, options, commandContext("propose", command))));
  registerCliCommand(program, "decide", { decision: parseDecision, verdict: parseVerdict, kind: parseLocalDecisionKind })
    .action(async (item: string | undefined, options: GraphDecideOptions, command: Command) => run("decide", command, async () => {
      const context = commandContext("decide", command);
      if (options.markApplied) {
        if (!item?.startsWith("change:") || Object.keys(options).some(key => key !== "markApplied")) {
          throw new CliError("change_options_invalid", "Use --mark-applied alone with change:<id>.", 2);
        }
        return handleGraphChange(item.slice("change:".length), { action: "mark-applied" }, context);
      }
      if (item?.startsWith("change:")) {
        if (options.verdict !== undefined || options.override || options.choice !== undefined || options.evidenceRole !== undefined) {
          throw new CliError("change_options_invalid", "Graph controls do not apply to a project change.", 2);
        }
        const changeId = item.slice("change:".length);
        if (!options.decision) throw new CliError("change_decision_required", "Project change Decide requires --decision.", 2);
        const actor = options.actorName?.trim();
        if (!actor) throw new CliError("human_actor_required", "Decide requires --actor-name.", 2);
        const reason = options.reason?.trim();
        if (!reason) throw new CliError("change_reason_required", "Project change Decide requires --reason.", 2);
        return handleGraphChange(changeId, { action: "decide", decision: options.decision, actor, reason }, context);
      }
      if (options.decision) throw new CliError("change_options_invalid", "--decision requires change:<id>.", 2);
      return handleGraphDecide(item ?? "", options, context);
    }));
  registerCliCommand(program, "archive")
    .action(async (changeId: string, _options: Record<string, never>, command: Command) => run("archive", command, () => handleGraphChange(changeId, { action: "archive" }, commandContext("archive", command))));
  const plugin = registerCliCommand(program, "plugin");
  registerCliCommand(plugin, "plugin-list")
    .action(async (options: PluginListOptions, command: Command) => run("plugin", command, () => handleGraphPluginList(options, commandContext("plugin", command))));
  registerCliCommand(plugin, "plugin-show")
    .action(async (pluginId: string, options: PluginShowOptions, command: Command) => run("plugin", command, () => handleGraphPluginShow(pluginId, options, commandContext("plugin", command))));
  registerCliCommand(plugin, "plugin-install")
    .action(async (pluginIds: string[], _options: Record<string, never>, command: Command) => run("plugin", command, () => handleGraphPluginInstall(pluginIds, commandContext("plugin", command))));
  registerCliCommand(plugin, "plugin-uninstall")
    .action(async (pluginIds: string[], _options: Record<string, never>, command: Command) => run("plugin", command, () => handleGraphPluginUninstall(pluginIds, commandContext("plugin", command))));
  registerCliCommand(plugin, "plugin-update")
    .action(async (pluginIds: string[], _options: Record<string, never>, command: Command) => run("plugin", command, () => handleGraphPluginUpdate(pluginIds, commandContext("plugin", command))));
}

function createProgram(): Command {
  const program = new Command()
    .name("researchspec")
    .description("Agent-neutral framework for academic research, paper writing, peer review, and patent/IP workflows")
    .version(readPackageVersion(), "-v, --version")
    .addHelpText("after", [
      "",
      "Quick start:",
      "  1. researchspec init . --tools codex        # Initialize workspace and project researchspec-navigate",
      "  2. Open your AI agent and describe your research goal in plain language.",
      "  3. researchspec check all --strict          # Verify workspace health at any time",
      "",
      "Common workflows:",
      "  Research specifications researchspec show schema:academic-research -> instructions spec:<id>",
      '  Discover capabilities   researchspec list procedures --query "<your goal>"',
      "  Supported AI tools      researchspec list tools",
      "  Domain plugins          researchspec plugin list --summary",
      "  Governed graph loop     status -> instructions <selector> -> start | decide | advance -> status",
      "",
      "Exit codes:",
      "  0  success   1  workspace/item error   2  usage/validation   3  write conflict   4  internal/startup",
      "",
      "Full documentation: https://leike0813.github.io/ResearchSpec/",
      "中文文档: https://leike0813.github.io/ResearchSpec/zh-Hans/",
      "",
    ].join("\n"));
  return applyGlobalCliOptions(program).showHelpAfterError();
}

function commandContext(command: string, commandObject: Command): CommandContext {
  const rawOptions: unknown = commandObject.optsWithGlobals();
  const options = isRecord(rawOptions) ? rawOptions : {};
  const cwd = typeof options.cwd === "string" ? path.resolve(process.cwd(), options.cwd) : process.cwd();
  return {
    command, cwd,
    workspace: typeof options.workspace === "string" ? options.workspace : undefined,
    json: options.json === true, dryRun: options.dryRun === true, force: options.force === true,
    yes: options.yes === true, quiet: options.quiet === true,
    interactive: process.stdin.isTTY && process.stdout.isTTY && !options.json,
  };
}

function resolveUpdateMigrationTarget(target: string | undefined, options: GraphUpdateOptions, context: CommandContext): void {
  if ([options.tools, options.delivery, options.literatureAdapters, options.procedureSearch, options.paperHumanizerGuard].some((value) => value !== undefined)) {
    throw new CliError("migration_options_invalid", "--migrate-workspace cannot be combined with workspace selection options.", 2);
  }
  if (target !== undefined) {
    if (context.workspace !== undefined) {
      throw new CliError("migration_options_invalid", "--migrate-workspace accepts either [path] or --workspace, not both.", 2);
    }
    context.workspace = resolveInitTarget(target, context.cwd);
  }
}

const CHECK_TARGETS = new Set<CurrentCheckTarget>([
  "all", "specs", "profiles", "runs", "changes", "handoffs", "tools", "plugins", "literature-adapters",
]);

function requireCheckTarget(value: string | undefined): CurrentCheckTarget {
  const target = (value ?? "all") as CurrentCheckTarget;
  if (!CHECK_TARGETS.has(target)) throw new CliError("check_target_invalid", `Unknown check target: ${value ?? ""}. Valid targets: ${[...CHECK_TARGETS].join(", ")}.`, 2);
  return target;
}

function parseDecision(value: string): "accept" | "reject" | "defer" | "supersede" {
  if (value === "accept" || value === "reject" || value === "defer" || value === "supersede") return value;
  throw new InvalidArgumentError("decision must be accept, reject, defer, or supersede");
}

function parseVerdict(value: string): "pass" | "pass_with_conditions" | "fail" {
  if (value === "pass" || value === "pass_with_conditions" || value === "fail") return value;
  throw new InvalidArgumentError("verdict must be pass, pass_with_conditions, or fail");
}

function parseLocalDecisionKind(value: string): "scope" | "claim" | "structure" | "branch" {
  if (value === "scope" || value === "claim" || value === "structure" || value === "branch") return value;
  throw new InvalidArgumentError("kind must be scope, claim, structure, or branch");
}

function parseDeliveryMode(value: string): "skills" | "commands" | "both" {
  if (value === "skills" || value === "commands" || value === "both") return value;
  throw new InvalidArgumentError("delivery must be skills, commands, or both");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isFileSystemError(value: unknown): value is NodeJS.ErrnoException {
  return value instanceof Error && typeof (value as NodeJS.ErrnoException).code === "string";
}
