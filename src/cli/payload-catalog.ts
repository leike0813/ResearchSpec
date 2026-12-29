import { ProjectChangeTargetSchema } from "../core/contracts/project-change.js";

export type CliPayloadKind = "none" | "options" | "selector-options" | "yaml-json" | "positional-list";

export interface CliPayloadFieldDefinition {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface CliPayloadDefinition {
  kind: CliPayloadKind;
  summary: string;
  schema?: string;
  fields: readonly CliPayloadFieldDefinition[];
  constraints: readonly string[];
}

const handoffDescriptor = [
  field("role", "non-empty string", true, "Unique semantic role within its input or output list."),
  field("type", "non-empty string", true, "Artifact or information type."),
  field("path", "safe project-relative path", true, "External boundary file or directory; never a researchspec authority file."),
  field("purpose", "non-empty string", true, "Why the producer or consumer needs this role."),
  field("format", "qmd | html | docx | pdf | latex | latex-project", false, "Declared manuscript/render format when applicable."),
  field("renderer", "quarto", false, "Requires format when present."),
  field("path_kind", "file | directory", false, "Directory is allowed only for latex-project."),
  field("entry_path", "relative .tex path", false, "Required for latex-project."),
  field("limits", "string[]", false, "Known limitations or exclusions."),
  field("notes", "string", false, "Additional role-specific context."),
] as const;

export const CLI_PAYLOADS = {
  init: payload("options", "Optional complete bootstrap selections; the path positional argument defaults to the current directory.", [
    field("path", "directory path", false, "Project root to initialize or reconfigure."),
    field("--tools", "all | none | comma-separated tool IDs", false, "Complete desired Agent-tool selection."),
    field("--delivery", "skills | commands | both", false, "Generated Agent surface mode; omission preserves an existing value."),
    field("--literature-adapters", "all | none | comma-separated Adapter IDs", false, "Complete desired optional literature Adapter selection."),
    field("--procedure-search", "offline | hybrid", false, "Choose retrieval mode; explicit hybrid authorizes optional user-cache runtime/model preparation."),
    field("--paper-humanizer-guard", "on | off", false, "Enable or disable the project-level writing guard (defaults to on for fresh workspaces)."),
  ]),
  update: payload("options", "Optional replacement or extension selections for an existing current workspace, or explicit conversion of a recognized historical workspace.", [
    field("path", "directory path", false, "Project root containing the workspace, or the workspace directory itself when migrating."),
    field("--tools", "all | none | comma-separated tool IDs", false, "Refresh or add this tool subset."),
    field("--delivery", "skills | commands | both", false, "Replace the generated delivery mode; omission preserves current intent."),
    field("--literature-adapters", "all | none | comma-separated Adapter IDs", false, "Replace the selected Adapter set."),
    field("--procedure-search", "offline | hybrid", false, "Preserve selection when omitted; explicit hybrid prepares or refreshes local search resources."),
    field("--paper-humanizer-guard", "on | off", false, "Enable or disable the project-level writing guard; omission preserves current intent."),
    field("--migrate-workspace", "boolean", false, "Preview or explicitly convert a recognized historical workspace; preview is the default, --yes executes and --dry-run takes precedence."),
  ], [
    "--migrate-workspace cannot be combined with --tools, --delivery, --literature-adapters, --procedure-search or --paper-humanizer-guard.",
    "When migrating, [path] and --workspace are mutually exclusive.",
  ]),
  status: none("No command payload. Reads the nearest current workspace and returns a bounded snapshot."),
  instructions: payload("selector-options", "One stable spec, procedure or graph selector.", [
    field("selector", "spec:<id> | procedure:... | profile:... | run:... | node:<run>/<node>[@round] | gate:... | decision:... | change:...", true, "Spec guidance is read-only and grants no action. Use the exact selector for an execution contract."),
    field("--input", "YAML/JSON material bindings", false, "Standalone Procedure context only: inputs[{role,path}|{role,value}], planned outputs[{role,path}]. Omitted arrays are uninspected; empty arrays inspect declared omissions."),
  ]),
  start: payload("yaml-json", "A confirmed root profile selector with --input, or an eligible node selector for an inherited child run.", [
    field("selector", "<profile-id> | profile:<profile-id> | node:<run>/<subgraph>[@round]", true, "Root profile or exact pending subgraph start."),
    field("schema_version", 'literal "2"', true, "Graph run command schema."),
    field("confirmed_at", "RFC 3339 timestamp with offset", true, "Time of the exact root-run confirmation."),
    field("entry_id", "stable ID", true, "Graph entry ID."),
    field("entry_node_id", "graph node ID", true, "Confirmed entry node."),
    field("prerequisites", "non-empty string[]", true, "Confirmed prerequisites, including an empty array when none apply."),
    field("handoff_inputs", "RunHandoffInputEntry[]", true, "Confirmed input roles; each uses the descriptor fields below plus optional source_run_id."),
    field("planned_outputs", "HandoffOutput[]", true, "Confirmed output roles; each uses the descriptor fields below plus optional intended_consumer."),
    field("formal_gates", "stable ID[]", true, "Confirmed formal Gate IDs."),
    field("route_ref", "converter-owned route reference", false, "Binds a root start to the confirmed route summary when the profile entry declares one."),
    field("manuscript_delivery", "ManuscriptDeliveryContext", false, "Child format-run snapshot supplied only when its node requires confirmed QMD/Quarto delivery context."),
    field("cost", "{ effort, interaction }", true, "Non-empty effort and interaction summaries."),
    ...handoffDescriptor.map((item) => ({ ...item, name: `handoff descriptor.${item.name}` })),
    field("--confirmed-by", "non-empty human name", false, "Required only for a root profile selector."),
  ], [
    "Root profile selectors require --input and --confirmed-by.",
    "Node selectors inherit the parent run authorization and reject --confirmed-by; a delivery-sensitive child may accept --input.",
    "handoff input roles and planned output roles must each be unique.",
  ], "GraphRunStartCommandSchema"),
  advance: payload("selector-options", "An eligible graph node selector and its output submission.", [
    field("node-selector", "node:<run>/<node>[@round]", true, "Exact eligible node instance."),
    field("--input", "YAML/JSON with outputs[]", true, "Declared output role/path submissions."),
    field("--actor-name", "non-empty string", false, "Action executor."),
  ]),
  check: payload("options", "An optional workspace validation target, or explicit advisory Procedure material inspection.", [
    field("target", "all | specs | profiles | runs | changes | handoffs | tools | plugins | literature-adapters | procedure:<id>", false, "Validation scope; defaults to all."),
    field("--strict", "boolean", false, "Treat warnings as failures."),
    field("--input", "YAML/JSON material bindings", false, "Required only for procedure:<id>; inputs[{role,path}|{role,value}], outputs[{role,path}]."),
  ]),
  doctor: none("No command payload. Runs the full current-workspace diagnostic report."),
  "doctor-search-cache": payload("options", "Inspect the shared semantic search cache without requiring a workspace; explicit --clear requests cleanup.", [
    field("--clear", "boolean", false, "Delete recognized model, runtime, index and staging entries across versions; retain unknown files and project preferences."),
    field("--yes", "boolean", false, "Confirm explicit cleanup without an interactive prompt; required for non-interactive cleanup."),
    field("--dry-run", "boolean", false, "Preview cleanup without confirmation, deletion, lock creation or directory creation."),
  ], [
    "The cache is shared across projects; clearing it makes hybrid discovery fall back to offline until resources are explicitly prepared again.",
    "Inspection is read-only. Cleanup never downloads, runs inference, installs dependencies or changes workspace configuration.",
  ]),
  list: payload("options", "An optional collection type with cursor pagination.", [
    field("type", "procedures | profiles | runs | nodes | changes | diagnostics", false, "Collection to list; defaults to runs."),
    field("--limit", "integer 1..50", false, "Page size; procedures default to 10, other collections to 20."),
    field("--cursor", "opaque base64url cursor", false, "Cursor returned by the immediately preceding page for the same unchanged collection."),
    field("--query", "string", false, "Original Chinese, English or mixed natural-language request, used only with procedures."),
  ]),
  show: payload("selector-options", "One research schema, procedure, profile, run, node or project change selector.", [
    field("selector", "schema:academic-research | procedure:... | profile:... | run:... | node:... | change:...", true, "The schema lists spec purposes and usage cues without project values or templates."),
  ]),
  handoff: payload("yaml-json", "Optional YAML or JSON replacement payload supplied through --input; without it the command renders the current handoff.", [
    field("inputs", "HandoffInput[]", true, "Input role descriptors; each may add source_instance_id."),
    field("outputs", "HandoffOutput[]", true, "Output role descriptors; each may add intended_consumer."),
    field("body", "Markdown string", false, "Body written after generated frontmatter."),
    ...handoffDescriptor,
  ], [
    "Input roles and output roles must each be unique.",
    "qmd paths end in .qmd; single-file latex paths end in .tex; latex-project requires a directory and .tex entry_path.",
  ], "RunHandoffSchema"),
  pack: payload("options", "A required ZIP output and an optional bounded context scope.", [
    field("--output", "ZIP path", true, "Destination archive path."),
    field("--scope", "all | specs | profiles | runs | changes | run:<id> | change:<id>", false, "Bundle scope; defaults to all."),
  ]),
  propose: payload("options", "A safe change ID, target stable specs, and optional supporting documents.", [
    field("change-id", "safe unique ID", true, "Unused across active and archived changes. The name archive is reserved."),
    field("--targets", `comma-separated ${ProjectChangeTargetSchema.options.join(" | ")}`, true, "Stable specs whose meaning may change."),
    field("--with", "comma-separated design | tasks | delta", false, "Optional supporting documents; duplicates are ignored."),
  ]),
  decide: payload("selector-options", "Choose one decision or application action for the selector.", [
    field("change:<id>", "--decision + --actor-name + --reason", false, "Project change outcome: accept, reject, defer, or supersede."),
    field("change:<id>", "--mark-applied", false, "Attest that the accepted scope matches the current specs after verifying references and delta results."),
    field("gate:<run>/<gate>", "--verdict + --actor-name + --reason", false, "Record pass, pass_with_conditions, or fail with a reason."),
    field("gate:<run>/<gate>", "--override + --actor-name + --reason", false, "Approve the current failed Gate override."),
    field("decision:<run>/<decision>", "--choice + --actor-name + optional --reason", false, "Record the confirmed branch choice."),
  ], [
    "Exactly one selector-specific option group is valid.",
    "--override cannot be combined with --verdict.",
  ]),
  archive: payload("options", "One project change ID.", [field("change-id", "safe change ID", true, "Applied, rejected or superseded change to archive.")]),
  plugin: none("No direct payload. Select one of the plugin subcommands."),
  "plugin-list": payload("options", "Optional discovery filters.", [
    field("--installed", "boolean", false, "Show only workspace-selected domains."),
    field("--summary", "boolean", false, "Use compact discovery metadata."),
  ]),
  "plugin-show": payload("options", "One domain plugin ID.", [
    field("plugin-id", "domain ID", true, "Available or recoverable installed domain."),
    field("--summary", "boolean", false, "Omit full provenance."),
  ]),
  "plugin-install": payload("positional-list", "One or more explicit domain IDs.", [
    field("plugin-ids", "domain ID[]", true, "Exact domains to select and project."),
    field("--summary", "boolean", false, "Emit aggregate write-plan impact."),
  ], ["Non-interactive execution also requires the global --yes flag."]),
  "plugin-uninstall": payload("positional-list", "One or more installed domain IDs.", [field("plugin-ids", "domain ID[]", true, "Exact selections to remove.")]),
  "plugin-update": payload("positional-list", "Zero or more installed domain IDs.", [field("plugin-ids", "domain ID[]", false, "Specific selections to refresh; omission updates all selected domains.")]),
} as const satisfies Record<string, CliPayloadDefinition>;

export function getCliPayloadDefinition(id: string): CliPayloadDefinition {
  const definition = CLI_PAYLOADS[id as keyof typeof CLI_PAYLOADS];
  if (!definition) throw new Error(`Missing CLI payload definition: ${id}`);
  return definition;
}

function none(summary: string): CliPayloadDefinition {
  return payload("none", summary, []);
}

function payload(
  kind: CliPayloadKind,
  summary: string,
  fields: readonly CliPayloadFieldDefinition[],
  constraints: readonly string[] = [],
  schema?: string,
): CliPayloadDefinition {
  return { kind, summary, fields, constraints, ...(schema ? { schema } : {}) };
}

function field(name: string, type: string, required: boolean, description: string): CliPayloadFieldDefinition {
  return { name, type, required, description };
}
