import { Command, Option } from "commander";

import { ProjectChangeTargetSchema } from "../core/contracts/project-change.js";
import { getCliPayloadDefinition, type CliPayloadDefinition } from "./payload-catalog.js";

export type CliCommandGroup =
  | "bootstrap"
  | "control-plane"
  | "inspection"
  | "recovery"
  | "context"
  | "governance"
  | "plugins";

export type CliWorkspaceRequirement = "none" | "optional" | "required";
export type CliEffect = "read" | "write" | "conditional-write";

export interface CliOptionDefinition {
  key: string;
  flags: string;
  description: string;
  required?: boolean;
}

export interface CliCommandDefinition {
  id: CliCommandId;
  path: readonly string[];
  syntax: string;
  group: CliCommandGroup;
  description: string;
  whenToUse: string;
  examples: readonly string[];
  workspace: CliWorkspaceRequirement;
  effect: CliEffect;
  options: readonly CliOptionDefinition[];
  payload: CliPayloadDefinition;
  related: readonly CliCommandId[];
}

export type CliCommandId =
  | "init"
  | "update"
  | "status"
  | "instructions"
  | "start"
  | "advance"
  | "check"
  | "doctor"
  | "doctor-search-cache"
  | "list"
  | "show"
  | "handoff"
  | "pack"
  | "propose"
  | "decide"
  | "archive"
  | "plugin"
  | "plugin-list"
  | "plugin-show"
  | "plugin-install"
  | "plugin-uninstall"
  | "plugin-update";

export interface CliGlobalOptionDefinition {
  key: string;
  flags: string;
  description: string;
}

export const CLI_GLOBAL_OPTIONS: readonly CliGlobalOptionDefinition[] = [
  { key: "cwd", flags: "--cwd <path>", description: "project working directory" },
  { key: "workspace", flags: "--workspace <path>", description: "explicit researchspec workspace" },
  { key: "json", flags: "--json", description: "emit one machine-readable envelope" },
  { key: "dryRun", flags: "--dry-run", description: "plan writes without modifying files" },
  { key: "force", flags: "--force", description: "refresh manifest-owned generated files" },
  { key: "yes", flags: "--yes", description: "skip low-risk confirmations" },
  { key: "quiet", flags: "--quiet", description: "suppress nonessential human output" },
];

const definitions: readonly CliCommandDefinition[] = [
  command("init", ["init"], "init [path]", "bootstrap", "Initialize or reconfigure a ResearchSpec workspace", "none", "write", [
    option("tools", "--tools <ids>", "fresh default agents (.agents/skills), or replace with all, none, or host IDs for native integration"),
    option("delivery", "--delivery <mode>", "skills, commands, or both"),
    option("literatureAdapters", "--literature-adapters <ids>", "replace with all, none, or comma-separated literature Adapter IDs"),
    option("procedureSearch", "--procedure-search <mode>", "offline or hybrid; explicit hybrid prepares optional local search resources"),
    option("paperHumanizerGuard", "--paper-humanizer-guard <mode>", "on or off; omitted preserves the configured preference"),
  ], ["update", "status"], {
    whenToUse: "Run once in a project folder to set up researchspec/ and project the researchspec-navigate entry into your AI agent(s). Does not start any research task.",
    examples: [
      "researchspec init .",
      "researchspec init . --tools codex",
      "researchspec init . --tools claude,cursor --procedure-search hybrid",
      "researchspec init . --tools codex --literature-adapters zotero-library",
    ],
  }),
  command("update", ["update"], "update [path]", "bootstrap", "Refresh selected generated agent files", "required", "write", [
    option("tools", "--tools <ids>", "add host IDs and refresh selected tools, or clear with none"),
    option("delivery", "--delivery <mode>", "skills, commands, or both"),
    option("literatureAdapters", "--literature-adapters <ids>", "replace selected literature Adapters"),
    option("procedureSearch", "--procedure-search <mode>", "offline or hybrid; explicit hybrid prepares or refreshes optional local search resources"),
    option("paperHumanizerGuard", "--paper-humanizer-guard <mode>", "on or off; omitted preserves the configured preference"),
    option("migrateWorkspace", "--migrate-workspace", "preview or explicitly convert a recognized historical workspace"),
  ], ["init", "status", "doctor"], {
    whenToUse: "Run after upgrading the CLI, or to switch delivery mode, Zotero Adapter, hybrid search, or writing guard without touching research files. Use --migrate-workspace to preview conversion of a recognized historical workspace; --yes executes and --dry-run takes precedence.",
    examples: [
      "researchspec update",
      "researchspec update --procedure-search hybrid",
      "researchspec update --literature-adapters none",
      "researchspec update --migrate-workspace --dry-run",
      "researchspec update --migrate-workspace --yes",
    ],
  }),
  command("status", ["status"], "status", "control-plane", "Show workspace state, active runs, and next valid selectors", "required", "read", [], ["instructions", "show", "list"], {
    whenToUse: "Start research with status --json. data.research_context reports availability of RESEARCH.md (overview) and RESEARCH-HISTORY.md (history) without reading their contents. Check active runs, frontier nodes, pending Gates/Decisions and installed tools or plugins here.",
    examples: [
      "researchspec status",
      "researchspec status --json",
    ],
  }),
  command("instructions", ["instructions"], "instructions <selector>", "control-plane", "Read stable spec guidance or a procedure, profile, run, node, Gate, Decision or change contract", "required", "read", [
    option("input", "--input <materials.yaml|json>", "optional standalone Procedure input and planned output bindings"),
  ], ["status", "start", "advance", "decide"], {
    whenToUse: "Use `spec:<id>` in a current workspace for guidance and an empty template. Read the project file for actual commitments. For Procedure and graph actions, inspect prerequisites, roles, blockers and confirmations before execution.",
    examples: [
      "researchspec instructions spec:claims --json",
      "researchspec instructions procedure:deep-research --json",
      "researchspec instructions profile:academic-paper --json",
      "researchspec instructions node:run-01/draft --json",
    ],
  }),
  command("start", ["start"], "start <profile-id|node-selector>", "control-plane", "Start a confirmed root graph run or an authorized child subgraph", "required", "write", [
    option("input", "--input <start.yaml|json>", "schema 2 root Start input"),
    option("confirmedBy", "--confirmed-by <name>", "human who confirmed this exact root run"),
  ], ["status", "instructions"], {
    whenToUse: "Start a matching complete workflow or required formal controls after explicit confirmation of the root profile entry. Start bound children under the frozen graph authorization.",
    examples: [
      'researchspec start profile:academic-paper --input start.yaml --confirmed-by "Alice"',
      "researchspec start node:run-01/literature_child",
    ],
  }),
  command("advance", ["advance"], "advance <node-selector>", "control-plane", "Validate outputs and complete an eligible graph node", "required", "write", [
    option("input", "--input <advance.yaml|json>", "output role submission payload", true),
    option("transition", "--transition <id>", "reserved for run-level transitions"),
    option("actorName", "--actor-name <name>", "action executor name"),
  ], ["status", "instructions"], {
    whenToUse: "Run after a graph node's deliverables and any required Gate/Decision confirmations are recorded, to mark the node complete and advance the frontier.",
    examples: [
      'researchspec advance node:run-01/draft --input advance.yaml --actor-name "Alice"',
    ],
  }),
  command("check", ["check"], "check [target]", "inspection", "Validate workspace contracts, projections, or Procedure material bindings", "required", "read", [
    option("strict", "--strict", "treat warnings as failures"),
    option("input", "--input <materials.yaml|json>", "explicit input and delivered output bindings for procedure:<id>"),
  ], ["status", "doctor", "show"], {
    whenToUse: "Run after init, before archiving/packing, or with procedure:<id> --input to verify role/path contracts without mutating files.",
    examples: [
      "researchspec check all --strict",
      "researchspec check literature-adapters",
      "researchspec check procedure:academic-paper --input materials.yaml --json",
    ],
  }),
  command("doctor", ["doctor"], "doctor", "recovery", "Run read-only diagnostics on workspace files, entries, hooks, and plugins", "required", "read", [], ["check", "status", "doctor-search-cache"], {
    whenToUse: "Run when agent projections, entry rules, hooks, or workspace files seem missing, drifted, or shadowed; never repairs files automatically.",
    examples: [
      "researchspec doctor",
      "researchspec doctor --json",
    ],
  }),
  command("doctor-search-cache", ["doctor", "search-cache"], "search-cache", "recovery", "Inspect or explicitly clear the shared local semantic search cache", "none", "conditional-write", [
    option("clear", "--clear", "clear all recognized search resources; affects every project sharing this cache"),
  ], ["doctor", "update"], {
    whenToUse: "Run from any directory to check how much space the optional local embedding cache uses, or to clear it cleanly.",
    examples: [
      "researchspec doctor search-cache",
      "researchspec doctor search-cache --clear --dry-run",
      "researchspec doctor search-cache --clear --yes",
    ],
  }),
  command("list", ["list"], "list [type]", "inspection", "List procedures, supported tools, profiles, runs, nodes, changes, or diagnostics", "optional", "read", [
    option("limit", "--limit <count>", "page size from 1 to 50"),
    option("cursor", "--cursor <cursor>", "opaque cursor returned by the prior page"),
    option("query", "--query <text>", "original natural-language request for Procedure discovery"),
  ], ["show", "status"], {
    whenToUse: "Run to discover matching capabilities by natural-language query (works even outside a workspace), list the available Agent integration targets, or browse runs.",
    examples: [
      'researchspec list procedures --query "systematic review screening" --json',
      "researchspec list tools",
      "researchspec list profiles",
    ],
  }),
  command("show", ["show"], "show <selector>", "inspection", "Inspect the built-in research schema or one procedure, profile, run, node or change", "optional", "read", [], ["list", "check"], {
    whenToUse: "Discover which stable specs apply, even outside a project, or inspect a candidate's roles, eligibility or current state before loading instructions.",
    examples: [
      "researchspec show schema:academic-research --json",
      "researchspec show procedure:academic-paper --json",
      "researchspec show profile:deep-research",
      "researchspec show run:run-01",
    ],
  }),
  command("handoff", ["handoff"], "handoff <run-selector>", "context", "View or replace a run handoff mapping boundary deliverables", "required", "conditional-write", [
    option("input", "--input <handoff.yaml|json>", "semantic inputs, outputs, and optional Markdown body"),
  ], ["pack", "status"], {
    whenToUse: "Run to inspect or update the external deliverable paths and semantic roles recorded for a graph run.",
    examples: [
      "researchspec handoff run:run-01",
      "researchspec handoff run:run-01 --input handoff.yaml",
    ],
  }),
  command("pack", ["pack"], "pack", "context", "Export a deterministic bounded workspace context bundle as a ZIP", "required", "write", [
    option("output", "--output <zip>", "output ZIP path", true),
    option("scope", "--scope <scope>", "all, specs, profiles, runs, changes, run:<id>, or change:<id>"),
  ], ["handoff", "check"], {
    whenToUse: "Run when sharing or archiving bounded workflow context (excludes run-private work and external deliverable file bytes).",
    examples: [
      "researchspec pack --output context.zip",
      "researchspec pack --scope run:run-01 --output run-01-context.zip",
    ],
  }),
  command("propose", ["propose"], "propose <change-id>", "governance", "Propose a high-impact update to confirmed stable specs", "required", "write", [
    option("targets", "--targets <specs>", `comma-separated ${new Intl.ListFormat("en", { type: "disjunction" }).format(ProjectChangeTargetSchema.options)}`, true),
    option("with", "--with <documents>", "optional comma-separated design,tasks,delta documents"),
  ], ["decide", "show", "check"], {
    whenToUse: "Run when confirmed research questions, accepted sources, core claims, or manuscript structure need a reviewable change before editing specs.",
    examples: [
      "researchspec propose refine-scope --targets project.md,claims.yaml --with delta",
    ],
  }),
  command("decide", ["decide"], "decide <selector>", "governance", "Record a human decision or mark an accepted project change as applied", "required", "write", [
    option("decision", "--decision <choice>", "accept, reject, defer, or supersede"),
    option("markApplied", "--mark-applied", "record verified application of an accepted change, preserving its decision"),
    option("actorName", "--actor-name <name>", "human actor name"),
    option("reason", "--reason <text>", "decision rationale (required with --verdict)"),
    option("verdict", "--verdict <verdict>", "Gate verdict: pass, pass_with_conditions, or fail"),
    option("choice", "--choice <choice>", "confirmed local Decision choice"),
    option("override", "--override", "approve an override of the current failed Gate"),
    option("evidenceRole", "--evidence-role <role>", "owning handoff role used as Gate evidence"),
  ], ["instructions", "show", "archive"], {
    whenToUse: "Record an explicit human choice for a Gate, override, graph branch or project change. Acceptance leaves specs untouched. After editing and verifying every approved target, use `--mark-applied` alone.",
    examples: [
      'researchspec decide gate:run-01/review-gate --verdict pass --actor-name "Alice" --reason "Evidence meets the review criteria"',
      'researchspec decide decision:run-01/layout --choice option-a --actor-name "Alice"',
      'researchspec decide change:refine-scope --decision accept --actor-name "Alice" --reason "Approved updated scope"',
      "researchspec decide change:refine-scope --mark-applied",
    ],
  }),
  command("archive", ["archive"], "archive <change-id>", "governance", "Archive a finalized project change after resolution", "required", "write", [], ["list", "show"], {
    whenToUse: "Archive the current verified applied, rejected or superseded change. Deferred changes remain active. Use the original change selector to inspect history.",
    examples: [
      "researchspec archive refine-scope",
    ],
  }),
  command("plugin", ["plugin"], "plugin", "plugins", "Discover, inspect, install, and update domain Skill plugins", "optional", "conditional-write", [], [
    "plugin-list", "plugin-show", "plugin-install", "plugin-uninstall", "plugin-update",
  ], {
    whenToUse: "Use subcommands to browse the 63 curated discipline/tool domains and project selected domains into your workspace.",
    examples: [
      "researchspec plugin list --summary",
      "researchspec plugin show intellectual-property-materials",
      "researchspec plugin install intellectual-property-materials --yes",
    ],
  }),
  command("plugin-list", ["plugin", "list"], "list", "plugins", "List available or workspace-installed domain Skill plugins", "optional", "read", [
    option("installed", "--installed", "show only workspace-selected plugins"),
    option("summary", "--summary", "emit compact discovery metadata"),
  ], ["plugin-show", "plugin-install"], {
    whenToUse: "Run to browse available discipline and tool domains (works without a workspace) or check currently installed domains.",
    examples: [
      "researchspec plugin list --summary",
      "researchspec plugin list --installed",
    ],
  }),
  command("plugin-show", ["plugin", "show"], "show <plugin-id>", "plugins", "Show metadata, included Skills, and provenance for one domain plugin", "optional", "read", [
    option("summary", "--summary", "emit compact Skill descriptions without full provenance"),
  ], ["plugin-list", "plugin-install"], {
    whenToUse: "Run before installing a domain plugin to inspect its Procedures, upstream source, and license boundary.",
    examples: [
      "researchspec plugin show intellectual-property-materials --summary",
      "researchspec plugin show bioinformatics",
    ],
  }),
  command("plugin-install", ["plugin", "install"], "install <plugin-ids...>", "plugins", "Select and project domain plugins into the current workspace", "required", "write", [
    option("summary", "--summary", "emit aggregate write-plan impact"),
  ], ["plugin-list", "plugin-show", "plugin-uninstall", "plugin-update"], {
    whenToUse: "Run after previewing (--dry-run) and confirming domain selection; non-interactive calls require --yes.",
    examples: [
      "researchspec plugin install intellectual-property-materials --dry-run --yes",
      "researchspec plugin install intellectual-property-materials --yes",
    ],
  }),
  command("plugin-uninstall", ["plugin", "uninstall"], "uninstall <plugin-ids...>", "plugins", "Remove selected domain plugins from the current workspace", "required", "write", [], ["plugin-list", "plugin-install"], {
    whenToUse: "Run when a domain plugin is no longer needed in the workspace.",
    examples: [
      "researchspec plugin uninstall intellectual-property-materials",
    ],
  }),
  command("plugin-update", ["plugin", "update"], "update [plugin-ids...]", "plugins", "Refresh selected plugins, or all when IDs are omitted", "required", "write", [], ["plugin-list", "plugin-show"], {
    whenToUse: "Run after upgrading ResearchSpec to refresh installed domain plugin manifests and projections.",
    examples: [
      "researchspec plugin update",
      "researchspec plugin update intellectual-property-materials",
    ],
  }),
];

export const CLI_COMMAND_CATALOG: readonly CliCommandDefinition[] = definitions;
export const CLI_TOP_LEVEL_COMMANDS = definitions.filter((item) => item.path.length === 1);
export const CLI_PLUGIN_COMMANDS = definitions.filter((item) => item.path[0] === "plugin" && item.path.length === 2);

export type CliOptionParser = (value: string, previous: unknown) => unknown;

export function getCliCommandDefinition(id: CliCommandId): CliCommandDefinition {
  const definition = definitions.find((item) => item.id === id);
  if (!definition) throw new Error(`Unknown CLI command catalog ID: ${id}`);
  return definition;
}

export function registerCliCommand(
  parent: Command,
  id: CliCommandId,
  parsers: Readonly<Partial<Record<string, CliOptionParser>>> = {},
): Command {
  const definition = getCliCommandDefinition(id);
  const registered = parent.command(definition.syntax).description(definition.description);
  for (const optionDefinition of definition.options) {
    const registeredOption = new Option(optionDefinition.flags, optionDefinition.description);
    if (optionDefinition.required) registeredOption.makeOptionMandatory();
    const parser = parsers[optionDefinition.key];
    if (parser) registeredOption.argParser(parser);
    registered.addOption(registeredOption);
  }
  registered.addHelpText("after", `\n${renderCliPayloadHelp(definition)}`);
  return registered;
}

export function renderCliPayloadHelp(definition: CliCommandDefinition): string {
  const payload = definition.payload;
  const lines: string[] = [];
  if (definition.whenToUse) {
    lines.push("When to use:", `  ${definition.whenToUse}`, "");
  }
  lines.push("Input shape:", `  ${payload.summary}`);
  if (payload.schema) lines.push(`  Runtime schema: ${payload.schema}`);
  for (const field of payload.fields) {
    lines.push(`  ${field.name} (${field.type}${field.required ? ", required" : ", optional"}): ${field.description}`);
  }
  if (payload.constraints.length > 0) {
    lines.push("  Constraints:");
    for (const constraint of payload.constraints) lines.push(`    - ${constraint}`);
  }
  if (definition.examples.length > 0) {
    lines.push("", "Examples:", ...definition.examples.map((example) => `  $ ${example}`));
  }
  return `${lines.join("\n")}\n`;
}

export function applyGlobalCliOptions(program: Command): Command {
  for (const definition of CLI_GLOBAL_OPTIONS) {
    program.addOption(new Option(definition.flags, definition.description));
  }
  return program;
}

export function cliHelpTarget(argv: readonly string[]): string {
  const positional = cliPositionalTokens(argv);
  const target = [...CLI_COMMAND_CATALOG]
    .sort((left, right) => right.path.length - left.path.length)
    .find((definition) => definition.path.every((part, index) => positional[index] === part));
  return target ? `researchspec ${target.path.join(" ")} --help` : "researchspec --help";
}

function cliPositionalTokens(argv: readonly string[]): string[] {
  const optionDefinitions = [
    ...CLI_GLOBAL_OPTIONS,
    ...CLI_COMMAND_CATALOG.flatMap((definition) => definition.options),
  ];
  const valueOptions = new Set(
    optionDefinitions
      .filter((definition) => /[<[].+[>\]]/.test(definition.flags))
      .flatMap((definition) => definition.flags.match(/--[a-z0-9-]+/gi) ?? []),
  );
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? "";
    if (token === "--") {
      positional.push(...argv.slice(index + 1));
      break;
    }
    if (token.startsWith("--")) {
      const optionName = token.split("=", 1)[0] ?? token;
      if (!token.includes("=") && valueOptions.has(optionName)) index += 1;
      continue;
    }
    if (token.startsWith("-")) continue;
    positional.push(token);
  }
  return positional;
}

function command(
  id: CliCommandId,
  path: readonly string[],
  syntax: string,
  group: CliCommandGroup,
  description: string,
  workspace: CliWorkspaceRequirement,
  effect: CliEffect,
  options: readonly CliOptionDefinition[],
  related: readonly CliCommandId[],
  guidance: { whenToUse: string; examples: readonly string[] },
): CliCommandDefinition {
  return {
    id, path, syntax, group, description,
    whenToUse: guidance.whenToUse,
    examples: guidance.examples,
    workspace, effect, options, payload: getCliPayloadDefinition(id), related,
  };
}

function option(key: string, flags: string, description: string, required = false): CliOptionDefinition {
  return { key, flags, description, ...(required ? { required: true } : {}) };
}
