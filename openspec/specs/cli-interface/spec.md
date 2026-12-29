## Purpose
Define the fixed public CLI, its machine contract, and current-workspace behavior.

## Requirements

### Requirement: Research Entry Mechanisms Are Inspectable

list tools SHALL expose each registered target's project-entry mechanism, applicable destination and documented limitations. doctor SHALL report missing, drifted, malformed or statically shadowed entry instructions without executing the host, contacting a service or modifying files. Static installation health SHALL NOT imply successful natural-language activation.

#### Scenario: Root instructions are shadowed
- **WHEN** a documented higher-priority local instruction file prevents the installed research agreement from loading
- **THEN** doctor reports the shadowing condition and leaves both files unchanged

#### Scenario: Entry content is damaged
- **WHEN** doctor encounters a safe regular entry file whose managed content is missing or modified
- **THEN** it returns a nonblocking entry diagnostic visible in structured and human output

#### Scenario: Discovery-only target is listed
- **WHEN** list tools includes a target without reviewed native-rule support
- **THEN** its entry metadata identifies the discovery fallback and does not claim verified automatic activation

### Requirement: Complete Public Command Surface
The packaged CLI SHALL expose exactly `init`, `update`, `status`, `instructions`, `start`, `advance`,
`check`, `list`, `show`, `handoff`, `pack`, `propose`, `decide`, `archive`, `doctor`, and `plugin` as
top-level commands.

#### Scenario: User requests top-level help
- **WHEN** the packaged CLI renders top-level help
- **THEN** all sixteen commands are listed exactly once
- **AND** `submit` is not exposed

### Requirement: Common Command Context

ResearchSpec SHALL apply `--cwd`, `--workspace`, `--json`, `--dry-run`,
`--force`, `--yes`, and `--quiet` consistently to commands that support those
behaviors.

#### Scenario: Explicit workspace takes precedence

- **WHEN** both cwd and an explicit workspace path are supplied
- **THEN** the CLI SHALL use the explicit workspace after validating it

#### Scenario: Machine mode never prompts

- **WHEN** a command is run with `--json` or without a TTY
- **THEN** the CLI SHALL NOT wait for interactive input
- **AND** missing required selections SHALL return exit code 2

#### Scenario: Dry run shares the write plan

- **WHEN** a writing command is run with `--dry-run`
- **THEN** it SHALL report the same planned operations that execution would use
- **AND** it SHALL NOT modify files

### Requirement: Versioned Machine Result Contract

Every command supporting `--json` SHALL return one `CliEnvelope` containing
`schema_version`, `command`, `ok`, `data`, `diagnostics`, and an optional
structured `error`.

#### Scenario: JSON success is isolated

- **WHEN** a JSON command succeeds
- **THEN** stdout SHALL contain exactly one valid envelope with
  `schema_version` equal to `1`
- **AND** human progress SHALL NOT be mixed into stdout

#### Scenario: JSON expected failure remains parseable

- **WHEN** a JSON command encounters a domain, usage, or write conflict
- **THEN** stdout SHALL contain exactly one valid failure envelope
- **AND** the process SHALL return the mapped exit class

### Requirement: Read Commands Use Current Workspace State
Status, list, show, instructions, check and doctor SHALL derive their results from current stable
specs, graph profiles, run files, node files, handoffs and changes without writing project files.

#### Scenario: Read command succeeds or reports a blocker
- **WHEN** any read command executes against a current or unsupported workspace
- **THEN** it produces no workspace mutation

### Requirement: Plugin Command Group

The `plugin` command group SHALL provide domain discovery, installation, status, and uninstall operations but SHALL NOT expose a plugin-specific instruction API.

#### Scenario: Retired plugin instructions are requested
- **WHEN** a caller invokes `plugin instructions`
- **THEN** the CLI returns catalog-backed guidance to use `instructions procedure:<id>` and performs no write

#### Scenario: Domain catalog is listed outside a workspace
- **WHEN** a caller lists plugin domains outside a workspace
- **THEN** static domain discovery remains available

#### Scenario: Empty domain is not installable
- **WHEN** a caller selects an empty domain
- **THEN** installation is rejected without writes

#### Scenario: Installed unavailable domain remains recoverable
- **WHEN** an installed domain becomes unavailable
- **THEN** status and uninstall retain its resolution evidence

#### Scenario: Domain details expose provenance
- **WHEN** a domain is shown
- **THEN** its reviewed vendors and procedure identities are reported from catalog metadata

#### Scenario: Machine output distinguishes intent and projection
- **WHEN** plugin status is requested as JSON
- **THEN** configured domains, availability, and activation eligibility remain distinct fields

#### Scenario: Compact catalog views are requested
- **WHEN** plugin domains or vendors are listed
- **THEN** results remain bounded and omit procedure bodies

#### Scenario: Exact installed instructions are requested
- **WHEN** a caller needs an installed plugin procedure body
- **THEN** it uses `instructions procedure:<id>` rather than the plugin command group

### Requirement: Init And Update Reconcile Generated Agent Projections

`init` and `update` SHALL use the same ownership-aware reconciliation for
desired and obsolete project-local Agent and literature-Adapter projections.

#### Scenario: Existing selection converges through update

- **WHEN** a current workspace records selected tools and literature Adapters
- **THEN** update SHALL project the Navigate Skill and every selected Adapter Skill
- **AND** it SHALL produce manifest ownership facts equivalent to fresh init with the same selections

#### Scenario: Reconciliation preserves user changes

- **WHEN** an obsolete projection is unmanifested or differs from its recorded hash
- **THEN** update SHALL leave it unchanged and report the applicable ownership or drift boundary
- **AND** repeated reconciliation SHALL be idempotent

#### Scenario: Public command surface is unchanged

- **WHEN** Adapter projection becomes optional
- **THEN** CLI help SHALL continue to expose exactly sixteen top-level commands
- **AND** no Adapter management command SHALL be added

### Requirement: Literature Adapter Status Is Static

The existing status and check command surface SHALL report catalog and selected
literature-adapter installation health without adding a top-level command or
live connection probe.

#### Scenario: Unselected Adapter is reported

- **WHEN** `zotero-library` is not selected
- **THEN** status SHALL report `not-selected` and check SHALL not treat absent Adapter files as missing
- **AND** neither command SHALL execute the runtime, connect to Host Bridge, access the network, or read credentials

#### Scenario: Selected Adapter files are inspected

- **WHEN** desired runtime or Skill files are missing, drifted, unsupported, or conflicted
- **THEN** status SHALL return the corresponding structured Adapter state and diagnostics
- **AND** the inspection SHALL remain static

### Requirement: Catalog-Backed Static CLI Discovery

The CLI SHALL expose bounded static procedure discovery through `list procedures [--query <text>]`, stable pagination, and `show procedure:<id>` without requiring a workspace. Discovery SHALL read packaged catalogs and files only and SHALL NOT execute procedure content.

#### Scenario: Procedures are listed globally
- **WHEN** a caller runs `list procedures` outside a workspace
- **THEN** the result returns compact cards with total, truncation, and opaque next cursor fields

#### Scenario: Procedure metadata is shown globally
- **WHEN** a caller runs `show procedure:<id>` outside a workspace
- **THEN** the result returns bounded metadata and supported modes without the full procedure body

#### Scenario: Root, command, and plugin help require no workspace
- **WHEN** help is requested for any public command path
- **THEN** catalog-backed usage remains available without workspace discovery or mutation

#### Scenario: Packaged handbook is derived static discovery
- **WHEN** the Navigate Skill tree is rendered
- **THEN** `references/cli-handbook.md` uses the same command and payload catalogs as static help

### Requirement: Static Discovery Does Not Authorize Runtime Actions

Global procedure discovery and generated handbook guidance SHALL remain read-only. `instructions procedure:<id>` SHALL require a current schema `"2"` workspace and SHALL validate plugin-domain selection before returning an executable packet.

#### Scenario: Activation is requested outside a workspace
- **WHEN** a caller requests procedure instructions without a current workspace
- **THEN** the CLI returns a workspace-required diagnostic without writing files

#### Scenario: Handbook precedes a runtime write
- **WHEN** generated handbook guidance leads to a requested graph mutation
- **THEN** the caller must still obtain current status and exact graph instructions

### Requirement: Contextual Usage And Complete Selector-Family Hints

Usage failures SHALL retain exit code 2 and provide a help target appropriate
to the invoked root command or plugin subcommand. Invalid runtime-action
selectors SHALL additionally identify the current profile, run, node, Gate,
Decision and change selector families.

#### Scenario: Invalid action selector is discoverable across profiles

- **WHEN** a caller supplies an invalid selector to `researchspec instructions`
- **THEN** the CLI SHALL return the stable invalid-selector usage error and
  exit code 2
- **AND** its hint SHALL direct the caller to `researchspec instructions --help`
  and identify the complete selector-family set
- **AND** the hint SHALL not imply that every family is currently available in
  the caller's workspace

#### Scenario: Plugin usage failure remains contextual

- **WHEN** a caller supplies invalid syntax to a `plugin` subcommand
- **THEN** the CLI SHALL direct the caller to the corresponding plugin help
  surface
- **AND** it SHALL not redirect the caller to an unrelated runtime selector or
  require a workspace merely to render usage guidance

### Requirement: Generated CLI Documentation Has One Durable Owner

The typed command and payload catalogs SHALL generate the canonical handbook at
`docs/user/cli-handbook.md` and the byte-identical Navigate reference at
`references/cli-handbook.md`. Package verification and user-facing links SHALL
resolve those generated projections; no hand-maintained handbook or handbook
procedure SHALL exist.

#### Scenario: The CLI catalog changes

- **WHEN** command or payload metadata changes
- **THEN** the handbook check compares the generated content with
  `docs/user/cli-handbook.md`
- **AND** Navigate delivery and package verification compare its local reference
  with the same generated content

### Requirement: Every CLI Input Has a Catalog-Backed Payload Contract

The typed CLI catalog SHALL define a payload contract for every public command and plugin subcommand. The contract SHALL identify whether input is absent, scalar, list, selector, or YAML/JSON, and SHALL document field shapes, requiredness, allowed values, and cross-field constraints. File payload documentation SHALL name the runtime schema that validates it.

#### Scenario: Agent reads a file-payload command

- **WHEN** an Agent inspects `start` or `handoff` handbook/help
- **THEN** it SHALL see the complete top-level object shape, nested field forms, required fields, and validation constraints
- **AND** the documented schema SHALL match the runtime Zod contract

#### Scenario: Agent reads a selector-specific command

- **WHEN** an Agent inspects `decide`, `instructions`, `advance`, `show`, or `check`
- **THEN** the help and handbook SHALL identify accepted selector families and selector-dependent options

### Requirement: Help And Handbook Share Payload Rendering

Commander `--help`, the packaged CLI handbook, and generated CLI command pages SHALL render payload descriptions from the same typed catalog. No command SHALL rely on a hand-maintained payload description.

#### Scenario: Help is requested outside a workspace

- **WHEN** a user runs any public command's `--help`
- **THEN** the payload contract SHALL be available without workspace discovery or mutation

### Requirement: Status Is A Bounded Current Snapshot

`status --json` SHALL return a bounded static snapshot containing workspace/schema identity,
stable-spec counts, projected profile identities, run and node counts, the deterministic frontier with
run/node selectors, pending Gate/Decision selectors, blockers, aggregate Agent-tool health, compact
literature-Adapter health, and diagnostic counts. Growing collections SHALL expose `total` and
`truncated` with a fixed item cap.

#### Scenario: Status is requested in a large workspace

- **WHEN** the workspace contains many tools, history events, diagnostics, changes, runs or frontier items
- **THEN** status SHALL omit full history, full run/node/change/control/tool/Adapter objects, per-tool
  projection arrays, file hashes/paths, and diagnostic details
- **AND** detailed records SHALL remain available through `list`, `show`, `check`, or `doctor`

#### Scenario: Status reports a degraded static surface

- **WHEN** load-time or static Adapter inspection finds blocking or warning conditions
- **THEN** status SHALL report aggregate diagnostic counts and preserve the corresponding non-zero
  status result
- **AND** the JSON envelope SHALL not include the unbounded diagnostic list

### Requirement: Bounded discovery of project context

`status --json` SHALL report availability of the two conventional root context documents using only bounded safe file metadata. It SHALL NOT follow links, load or summarize the prose, scan work directories, index history, authorize writes or expose context as workflow state. Missing or unsafe optional context alone SHALL NOT invalidate the workspace.

#### Scenario: A project has long history and nested work
- **WHEN** status runs before research
- **THEN** the coordinator can distinguish present, absent and unavailable context for each role without receiving the files, external paths or their history in the status payload

#### Scenario: The overview is a symlink
- **WHEN** a context file is unsafe or inaccessible
- **THEN** status reports unavailability without reading its target, changing any files or masking independent workspace errors

### Requirement: Catalog-aware contextual help
The CLI SHALL parse contextual help targets by skipping recognized option values and matching the longest catalog command path.

#### Scenario: Option value resembles a command
- **WHEN** a global option value equals a top-level command name in either separated or equals syntax
- **THEN** the value SHALL NOT be treated as the help target

#### Scenario: Plugin subcommand help
- **WHEN** the positional path identifies a registered plugin subcommand
- **THEN** the usage hint SHALL target that longest registered command path

### Requirement: Current Bootstrap Options

`init` and `update` SHALL accept `--literature-adapters <ids>` alongside tool
selection while exposing no runtime-profile, runtime-migration, rollback or runtime
plan-hash option.

#### Scenario: Adapter expression is supplied

- **WHEN** a caller supplies `--literature-adapters none`, `all`, or comma-separated catalog IDs
- **THEN** the CLI SHALL normalize and validate the selection
- **AND** `all` or `none` mixed with explicit IDs SHALL return a usage error

#### Scenario: Update option is omitted

- **WHEN** update runs without `--literature-adapters`
- **THEN** it SHALL preserve the configured Adapter selection

#### Scenario: Removed option is supplied

- **WHEN** a user supplies `--profile`, `--migrate-runtime`, `--rollback` or a runtime expected-plan option
- **THEN** the CLI SHALL reject the option without modifying the workspace

#### Scenario: Dedicated workspace conversion
- **WHEN** a user selects `update --migrate-workspace`
- **THEN** the CLI SHALL separate conversion from selection changes and reject conflicting options without writes
- **AND** `init` SHALL reject this option

### Requirement: Agent Delivery Selection

`init` and `update` SHALL accept `--delivery skills|commands|both`. A new
workspace SHALL default to `skills`; an existing current workspace SHALL retain
its configured value when the option is omitted. Init SHALL safely refresh or
extend an existing current workspace, while old or unknown workspaces remain
unchanged.

#### Scenario: Existing delivery is preserved

- **WHEN** update runs without `--delivery`
- **THEN** it SHALL preserve the configured delivery value
- **AND** an explicit `--delivery` SHALL reconcile obsolete generated surfaces

### Requirement: Bootstrap Summary And Preflight

Bootstrap preview and result data SHALL aggregate counts by project/global
directory and SHALL omit ordinary per-file lists. Drift and conflict
diagnostics MAY identify their exact paths. All blocking conflicts SHALL be
reported before config, manifest, or projection writes begin.

#### Scenario: Bootstrap reports an aggregate plan

- **WHEN** init, update, or dry-run reports its plan
- **THEN** human and JSON output SHALL include directories and create, refresh, remove, preserve, and conflict counts
- **AND** ordinary generated file paths SHALL not be listed outside drift or conflict diagnostics

### Requirement: Unsupported Workspace Is Zero-Write
Every ordinary command SHALL stop before planning or performing writes to old or unknown workspaces. Only explicit workspace conversion or recovery may handle a recognized historical source. Unknown formats always remain read-only.

#### Scenario: Update sees an old workspace
- **WHEN** ordinary `update` without explicit migration encounters old `runs/current` authority
- **THEN** it returns an unsupported-format error and leaves all bytes unchanged

#### Scenario: Ordinary confirmation does not opt into conversion
- **WHEN** an old project receives `update --yes`
- **THEN** it returns workspace_unsupported without touching the project

### Requirement: Bootstrap Delivery Option
`init` and `update` SHALL accept `--delivery <skills|commands|both>`. Current workspaces SHALL retain their configured value when omitted, and init SHALL safely extend an existing current workspace.

#### Scenario: Omitted delivery preserves current intent
- **WHEN** update runs without `--delivery`
- **THEN** the workspace's configured delivery mode SHALL remain unchanged

### Requirement: Aggregate Bootstrap Output
Preview, human output, JSON data, and dry-run output SHALL report roots and aggregate create/refresh/remove/preserve/conflict counts. Individual paths SHALL appear only in structured diagnostics.

#### Scenario: Summary omits file listings
- **WHEN** init or update returns human or JSON output
- **THEN** it SHALL include project root, selected tools, delivery, directories, and action counts without a per-file approval list

### Requirement: Preflight Atomicity
A bootstrap operation with a blocking tool-delivery or ownership conflict SHALL return before executing any write, including config and manifest updates.

#### Scenario: Conflict leaves workspace unchanged
- **WHEN** a selected projection conflicts during preflight
- **THEN** the command SHALL return a blocking error and leave all workspace bytes unchanged

### Requirement: Profile instructions expose executable entries
Instructions for a graph profile SHALL expose each legal entry as structured data with its entry ID, entry node, route reference, prerequisites, required input roles, expected output roles, formal Gates, risks, and cost. Routing meaning SHALL be resolved from the converter-owned routing catalog, while executable availability SHALL be resolved from the profile. The schema 2 Start template SHALL include the selected `entry_id` and `entry_node_id`.

#### Scenario: Mid-entry instructions are requested
- **WHEN** a caller requests instructions for `profile:academic-pipeline`
- **THEN** the packet lists every profile-declared executable entry point with its confirmation context
- **AND** its Start template identifies `entry_id` and `entry_node_id` as required

#### Scenario: End-to-end instructions are requested
- **WHEN** a caller selects the end-to-end entry
- **THEN** the Start payload binds that entry and its declared entry node

#### Scenario: Entry route binding is unavailable

- **WHEN** a converter-owned profile entry cannot resolve its route reference
- **THEN** instructions return a stable invalid-binding diagnostic and do not present a start payload

### Requirement: Runtime Inspection And Packing Match The Typed Catalog

`instructions` SHALL accept graph, change, procedure and `spec:<id>` selectors. `show` SHALL accept profile, run, node, change, procedure and `schema:academic-research` selectors. Research Schema and spec selectors are bounded read interfaces with no workflow mutation or activation authority. Pack scopes SHALL remain unchanged and exclude ordinary external deliverables.

#### Scenario: Procedure instructions are requested
- **WHEN** a caller requests `instructions procedure:<id>` in a current workspace
- **THEN** the CLI returns one standalone activation packet

#### Scenario: Procedure metadata is requested
- **WHEN** a caller requests `show procedure:<id>`
- **THEN** the CLI returns bounded catalog metadata without activating it

#### Scenario: Change instructions are requested
- **WHEN** a caller requests `instructions change:<id>`
- **THEN** the CLI returns one bounded read-only change action packet

#### Scenario: Unsupported show selector is supplied
- **WHEN** a caller supplies an unsupported selector to `show`
- **THEN** the CLI returns catalog-backed usage guidance and performs no write

#### Scenario: One owner is packed
- **WHEN** a caller packs `run:<id>` or `change:<id>`
- **THEN** the archive contains only ResearchSpec-owned files for that owner

#### Scenario: Discover then inspect a spec
- **WHEN** the caller requests `show schema:academic-research` then `instructions spec:claims`
- **THEN** the first response lists identities, purposes and usage cues for four specs, and the second returns only claims guidance, its path and template without bulk loading project content into the response

#### Scenario: Unknown research definition
- **WHEN** a schema or spec ID is unknown or contains a path
- **THEN** the CLI returns a structured selector error without reading a caller-specified definition, writing files or changing the active schema

### Requirement: Public Runtime Selectors Are Graph-Only

Workflow-state discovery and mutation SHALL remain graph-only. Procedure selectors SHALL authorize semantic work over ordinary files but SHALL NOT become runtime selectors or workflow mutation owners.

#### Scenario: Standalone procedure selector is used
- **WHEN** a caller obtains `instructions procedure:<id>`
- **THEN** no run, node, Gate, Decision, or handoff selector is created or mutated

#### Scenario: Run is started
- **WHEN** a user starts a confirmed profile entry
- **THEN** the CLI creates one graph run and returns its run selector

#### Scenario: Node selector is requested outside a run
- **WHEN** node instructions target a non-current run
- **THEN** the CLI returns a current-run diagnostic without writes

#### Scenario: Retired selector is supplied
- **WHEN** a retired runtime selector family is supplied
- **THEN** the CLI returns current graph and procedure selector guidance

### Requirement: List Pagination Uses A Stable Opaque Cursor

Bounded `list` collections SHALL use deterministic ordering and SHALL return an opaque `next_cursor` when more items remain. A cursor SHALL be bound to the collection kind and current workspace snapshot and SHALL never authorize a mutation.

#### Scenario: Collection spans multiple pages

- **WHEN** a caller follows `next_cursor` through a bounded collection
- **THEN** pages contain no duplicate or skipped items and the final page returns no cursor

#### Scenario: Cursor is invalid or stale

- **WHEN** a cursor is malformed, belongs to another collection, or no longer matches the workspace snapshot
- **THEN** the CLI returns a stable cursor diagnostic and leaves all workspace bytes unchanged

### Requirement: Static Health Commands Are Bounded And Non-Executing

`status` SHALL include bounded stable-spec, Agent-tool, literature-Adapter, profile, run, node, frontier, Gate/Decision, plugin, and diagnostic summaries. `check` SHALL dispatch the selected public target, and `doctor` SHALL aggregate owner-file and managed-projection diagnostics. These commands SHALL NOT execute projected tools, validators, Quarto, Zotero, vendor code, or network operations.

#### Scenario: Static health is requested

- **WHEN** status, check, or doctor inspects a current workspace
- **THEN** it derives bounded summaries from files and typed catalogs only
- **AND** repeated reads over identical bytes return identical structured results

#### Scenario: A check target is selected

- **WHEN** the caller selects specs, profiles, runs, changes, handoffs, tools, plugins, literature-adapters, or all
- **THEN** check reports diagnostics for that target and `all` returns their bounded union

### Requirement: Non-Interactive Plugin Installation Requires Explicit Confirmation

A non-interactive plugin installation SHALL require explicit domain IDs and global `--yes` before any projection or configuration write.

#### Scenario: Confirmation is absent

- **WHEN** plugin installation runs without a TTY and without `--yes`
- **THEN** the command returns a stable confirmation-required error and leaves all workspace bytes unchanged

#### Scenario: Confirmation is present

- **WHEN** explicit domain IDs and `--yes` are supplied in a valid current workspace
- **THEN** installation proceeds through the existing preview, validation, and projection contract

### Requirement: Workspace checks reject invalid graph bindings
Run checking SHALL verify frozen graph identity, parent bindings and node identities. An invalid binding SHALL produce a stable structured diagnostic and SHALL NOT be inferred or repaired.

#### Scenario: Legacy synthetic entry parent is checked
- **WHEN** a child run names a parent node or graph binding that does not exist
- **THEN** `check runs --json` reports the invalid binding
- **AND** the run and node files remain unchanged

### Requirement: Existing-workspace init has replacement semantics

`init` SHALL treat explicit or interactively confirmed Agent-tool and literature-Adapter selections as complete replacement selections for an existing current workspace. `update` SHALL retain its separately documented refresh and extension semantics.

#### Scenario: Explicit re-init selection is supplied

- **WHEN** a caller runs existing-workspace init with `--tools` or `--literature-adapters`
- **THEN** each supplied expression becomes the complete desired selection for that field
- **AND** an omitted field is prompted only when interactive
- **AND** omitted delivery and plugin configuration are preserved

#### Scenario: Machine re-init omits selection options

- **WHEN** existing-workspace init runs with `--json` or without a TTY and omits selection options
- **THEN** the current tool and Adapter selections are preserved
- **AND** the CLI performs no interactive read

#### Scenario: Unsupported workspace is targeted

- **WHEN** init finds an old or unknown ResearchSpec workspace
- **THEN** it fails before displaying configuration selectors or planning writes
- **AND** all existing bytes remain unchanged

### Requirement: Subgraph Nodes Start Bound Child Runs

`start node:<parent-run>/<child-profile-node>[@round]` SHALL start or resolve the unique child run declared by an eligible child-profile node. The operation SHALL inherit the confirmed parent authorization, freeze the child profile and return the child run identity and parent binding.

#### Scenario: Pending child is started

- **WHEN** status exposes an eligible pending child-profile start and the Agent invokes its node selector
- **THEN** the CLI creates or returns the matching child run without another run-level confirmation

### Requirement: Ineligible Node Instructions Return A Blocker

For a declared but ineligible node, `instructions node:<run>/<node>[@round]` SHALL return
`node_not_eligible` with the requested selector and structured blockers. It SHALL NOT return an
executable Node Card or mutate the run. A blocker for another round SHALL NOT be attributed
to the requested instance.

#### Scenario: Node prerequisites are unmet

- **WHEN** instructions are requested for a candidate whose prerequisites are only partly satisfied
- **THEN** `prerequisites_unmet` lists only missing prerequisites under the applicable join policy
- **AND** a satisfied control owner is omitted even if its raw node state is `pending`

#### Scenario: A repeatable node is requested without the eligible round

- **WHEN** `revision@1` is eligible and the caller requests `revision` or an unavailable `revision@2`
- **THEN** the blocker is `node_round_mismatch` and its references include the exact eligible selector

#### Scenario: A branch is pending or excluded

- **WHEN** the prerequisites are satisfied but a branch choice is still pending or has excluded the target
- **THEN** the blocker is respectively `branch_pending` or `branch_excluded` and references the relevant Decisions

#### Scenario: An independent control is missing

- **WHEN** a node satisfies its prerequisites and branch condition but still requires a missing Gate or Decision
- **THEN** `controls_unmet` identifies the outstanding controls
- **AND** a failed required Gate retains the specific `gate_failed` diagnostic until accepted or validly overridden

#### Scenario: There is no eligible instance

- **WHEN** the active run has no candidate for the requested node, no eligible alternative and no more specific blocker
- **THEN** the blocker is `node_not_in_frontier`
- **AND** an inactive run instead reports `run_not_active`

### Requirement: CLI File Inputs Use The Safe Path Contract

All graph CLI inputs that identify project files SHALL use the same safe project-relative path contract as runtime handoffs and outputs.

#### Scenario: File payload escapes the project contract

- **WHEN** a start, advance or decision payload contains an unsafe path
- **THEN** the CLI rejects it before any state mutation

### Requirement: Node Instructions Expose A Bounded Card

`instructions node:<run>/<node>` SHALL return the existing versioned node card plus a graph-mode activation packet for the node's capability procedure. The packet SHALL contain only the eligible node's executable contract and exact completion selector.

#### Scenario: Eligible node card is requested
- **WHEN** a caller requests instructions for a currently eligible capability node
- **THEN** the response includes the node card and the shared procedure packet in graph mode
- **AND** it does not embed a successor plan

#### Scenario: Node card is generated from the typed catalog
- **WHEN** help or the handbook renders node instructions
- **THEN** it documents the same card and activation-packet fields used at runtime

### Requirement: Advance Node Validates Before Writing

`advance node:<run>/<node>` SHALL validate the submitted output roles, evidence paths and all declared
validators before writing node state. A validation failure SHALL return stable diagnostics and SHALL
NOT modify run, node or external files. `--dry-run` SHALL perform the same validation without writing.

#### Scenario: Invalid node submission

- **WHEN** an Agent advances a node with missing output roles or a failing validator
- **THEN** the CLI returns exit class 1 or 2 with the owning validator/role diagnostic
- **AND** workspace bytes remain unchanged

#### Scenario: Valid node submission

- **WHEN** all declared validators pass
- **THEN** exactly the owning node file is atomically updated to `complete`

### Requirement: Decision Confirmation Never Implicitly Advances

`decide gate:<run>/<gate>[@round]` and `decide decision:<run>/<decision>[@round]` SHALL
record a human action on its owner with `--actor-name`. Verdicts require `--verdict` and a
nonempty `--reason`. Branches require `--choice`. Confirmation SHALL NOT complete an execution
node or execute its successor. A terminal control SHALL persist any resulting run completion
in the same write plan.

#### Scenario: Gate verdict is confirmed

- **WHEN** a human confirms a Gate verdict with a reason
- **THEN** the returned data identifies the updated Gate and the caller reads the current frontier from status

#### Scenario: A reason is omitted

- **WHEN** a caller supplies a Gate verdict and actor without a reason
- **THEN** the CLI rejects the request without recording the verdict
- **AND** the command help, handbook and verdict example all indicate that the reason is required

### Requirement: Relevant instructions expose review-workspace guidance
Instructions for paper-humanizer profiles, nodes, Gates, and Decisions SHALL include an optional bounded `review_workspace` object identifying the adapter, interaction boundary, and current selector. Relevant review-response instructions SHALL identify the independent revision-master workbench contract, the owning review stage, and the Agent's preparation and result-processing responsibilities. Navigate guidance generated from its canonical renderer SHALL describe the same optional handoffs and separate formal-confirmation boundary. The packet SHALL describe local-session startup, fixed result paths, optional waiting and separate result validation. A session tool path SHALL resolve inside the installed ResearchSpec runtime. Other concrete resource paths SHALL only be advertised when they resolve within the actual available capability package; profile, run, and control guidance SHALL otherwise refer to the owning node without inventing a package path. Generating instructions SHALL neither read a task database nor prepare HTML or mutate semantic or graph state. The existing generic adapters and delivered page assets SHALL remain available for earlier workspaces on their original contracts and paths. Other selectors SHALL retain their current response shape.

#### Scenario: Relevant node instructions are requested

- **WHEN** an eligible node belongs to the paper-humanizer profile
- **THEN** its instruction packet identifies the paper-humanizer review-workspace adapter and states that formal mutation remains CLI-only

#### Scenario: Review-response instructions are requested

- **WHEN** instructions target a review-response handoff node with an available workbench package
- **THEN** they identify the independent business contract, its actual package resources, and the review stage
- **AND** they leave snapshot preparation and semantic processing to the Agent

#### Scenario: Profile or control instructions are requested

- **WHEN** instructions target a review-response profile, run, Gate, or Decision without a concrete handoff package context
- **THEN** they provide bounded context and direct the Agent to the owning node
- **AND** formal confirmation remains in dialogue and no fabricated resource path is returned

#### Scenario: Procedure instructions resolve installed resources

- **WHEN** the Agent requests an available review-response procedure directly
- **THEN** its packet refers to workbench resources inside that procedure's actual package root without executing them

#### Scenario: Unrelated instructions are requested

- **WHEN** instructions target another profile or procedure
- **THEN** no review-workspace field is required and no new selector family or top-level command is introduced

#### Scenario: Navigate introduces a review-response handoff

- **WHEN** generated Navigate guidance describes review-response review
- **THEN** it identifies the optional independent workbench and owning handoff nodes consistently with their instruction packets
- **AND** it retains dialogue fallback and separate human confirmation for formal controls

#### Scenario: An earlier review artifact is reopened

- **WHEN** a user resumes an already delivered generic review workspace
- **THEN** its original adapter, page, draft, and result contract remain usable without conversion to the independent revision-master protocol

### Requirement: Existing Commands Expose Optional Procedure Inspection

The CLI SHALL expose optional standalone material context with `instructions procedure:<id> --input <file>` and explicit material checks with `check procedure:<id> --input <file>`. Payload options SHALL be rejected for unrelated selectors or check targets. All read commands SHALL retain one JSON envelope and no project mutation.

#### Scenario: Delivered outputs are checked

- **WHEN** check receives a Procedure selector and output bindings
- **THEN** it returns structured file and role observations without running scripts or completing a task

#### Scenario: Input is supplied for a graph selector

- **WHEN** optional standalone materials are supplied to graph instructions
- **THEN** the CLI reports a usage diagnostic rather than silently ignoring them or changing graph bindings

### Requirement: Doctor Exposes Shared Search Cache Maintenance

The CLI SHALL expose workspace-independent `doctor search-cache` read-only inspection and explicit `--clear` maintenance without adding a top-level command. Inspection SHALL report the cache root, managed entries, total bytes and retained paths. JSON SHALL use the existing doctor envelope. Interactive clearing SHALL disclose shared-project impact and default to refusal; non-interactive clearing SHALL require `--yes`.

#### Scenario: Cache is inspected outside a workspace

- **WHEN** a caller runs `doctor search-cache --json` from an ordinary directory
- **THEN** it returns a single doctor envelope describing the shared cache without installing, loading, downloading or writing anything

#### Scenario: Clearing lacks confirmation

- **WHEN** a non-interactive caller requests `doctor search-cache --clear` without `--yes`
- **THEN** it returns a stable confirmation-required error and leaves the cache unchanged

#### Scenario: Clearing is confirmed

- **WHEN** a user confirms the preview or supplies `--clear --yes`
- **THEN** the command clears only the managed search cache and reports completed and unfinished deletions
- **AND** no project preference or workflow state changes

#### Scenario: Clearing is declined

- **WHEN** the user declines the default-negative clearing confirmation
- **THEN** the command reports cancellation without deleting anything

#### Scenario: Cache is absent

- **WHEN** a caller inspects or confirms clearing an absent cache
- **THEN** it reports an empty cache without creating its directory

#### Scenario: Clearing is previewed

- **WHEN** a caller supplies `--clear --dry-run`
- **THEN** it reports the deletion plan without requiring confirmation or modifying files

### Requirement: Zotero installation source reporting

Bootstrap SHALL report the resolved source, release set and component versions for a selected Zotero adapter in text and JSON.

#### Scenario: Fallback after a failed lookup
- **WHEN** the packaged snapshot replaces a failed online candidate
- **THEN** the result SHALL distinguish fallback from a matching packaged release and include a bounded reason

#### Scenario: Interactive lookup
- **WHEN** init fetches an online bundle
- **THEN** progress SHALL be visible without corrupting machine-readable output

### Requirement: Current project change actions

`instructions change:<id>` SHALL describe the current scoped legal actions, edit and validation duties, blockers and recovery. The CLI SHALL enforce equivalent preconditions on actual commands, including a distinct way to mark verified application without replacing the original decision. Inspection and dry-run SHALL have no write effects.

#### Scenario: Accepted is not archivable
- **WHEN** the change is accepted
- **THEN** guidance directs explicit spec maintenance, verification and recording application, and direct archive is refused
- **AND** successful application preserves the accepting actor, decision, reason and time

#### Scenario: Archive is safe and bounded
- **WHEN** an eligible change has conflicting destination content, unsafe paths or stale preconditions
- **THEN** report the conflict and preserve user content without reporting a false archive

#### Scenario: Archived or deferred
- **WHEN** inspecting a historical change or a current deferral
- **THEN** archived records expose no mutation, current deferrals remain reachable for a later explicit decision and neither is automatically advanced by inspection

### Requirement: Explicit migration preview and execution
`update --migrate-workspace` SHALL preview by default, require explicit `--yes` for execution and give `--dry-run` precedence. Human and JSON results SHALL identify the source, destination, backup location, action counts, preserved history, blockers and next step, with individual file details confined to structured diagnostics.

#### Scenario: Preview without a functioning host
- **WHEN** a user passes `--migrate-workspace --dry-run --yes --json` to update on a recognized old workspace
- **THEN** one preview envelope is returned without installation, network access, staging, backup or other writes

#### Scenario: Confirmed conversion
- **WHEN** the user explicitly executes `update --migrate-workspace --yes` against a supported source
- **THEN** the CLI performs only the validated conversion and reports verified completion or actionable failure

#### Scenario: Already current
- **WHEN** explicit migration targets a valid schema "2" workspace without pending recovery
- **THEN** it reports that no conversion is needed and leaves all bytes unchanged
