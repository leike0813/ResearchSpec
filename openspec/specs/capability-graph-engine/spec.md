# capability-graph-engine Specification

## Purpose
Define ResearchSpec as the sole execution-flow authority: version 2 graph profiles, frozen run
instances, node lifecycle, deterministic frontier, Gate/Decision authority, validators, revision
rounds, subgraphs and extensible presets.

## Requirements

### Requirement: Graph Profile Schema Version 2

A graph profile SHALL parse as graph profile schema `"2"` and SHALL include `schema_version: "2"`,
`profile_id`, `profile_version`, `capability_registry_version`, `entries`, `nodes`,
`parallel_groups`, `gates`, `decisions`, `subgraphs`, `revision_round_template` and
`override_policy`. Node definitions SHALL include a unique `node_id`, kind
(`capability`, `subgraph`, `gate`, `decision` or `observer`), optional `capability_id`, bound
parameters, input bindings, expected output roles, prerequisites, required Gate/Decision IDs and
multiplicity (`one`, `optional` or `repeatable`).

#### Scenario: Minimal graph is valid

- **WHEN** a graph contains one entry and one capability node with resolvable inputs and outputs
- **THEN** the profile parses and passes structural validation

#### Scenario: Duplicate node or gate ID is rejected

- **WHEN** a profile repeats a node, gate, decision or parallel-group ID
- **THEN** validation fails with a duplicate-ID diagnostic

#### Scenario: Repeatable node lacks round role

- **WHEN** a node declares `multiplicity: repeatable` without a round role
- **THEN** validation fails

#### Scenario: Unknown capability reference is rejected

- **WHEN** a capability node references a capability ID absent from the capability registry
- **THEN** validation fails with an unknown-capability diagnostic

### Requirement: Graph Edges And Presets Are Data, Not Prose

Every dependency, branch unlock, parallel-join policy and revision-round rule SHALL be declared in the
graph profile. No Skill, Companion or host-Agent guidance SHALL reconstruct, override or invent an
edge at runtime.

#### Scenario: Skill claims a next step

- **WHEN** a capability Skill or Companion names a successor node not declared by the profile
- **THEN** the engine ignores that claim and `status` SHALL continue to expose only graph-derived
  eligible nodes

### Requirement: Run Start Freezes The Graph

`start profile:<profile-id>` SHALL require a human-confirmed summary of entry nodes, expected outputs,
declared Gates, cost and boundary paths, and SHALL create exactly one run with a frozen graph
projection, profile identity, profile version and content hash.

#### Scenario: Run is created

- **WHEN** a user confirms a valid profile entry
- **THEN** the CLI atomically creates `run.yaml`, the frozen graph projection and an empty node state
  directory
- **AND** no node is eligible before entry dependencies and any entry Decision are satisfied

#### Scenario: Profile changes after run start

- **WHEN** a projected graph profile changes after a run was created
- **THEN** the active run continues to evaluate its frozen graph
- **AND** status reports a profile-version difference without altering the run

### Requirement: Node Lifecycle Has One Owner

Every node instance SHALL own exactly one state file under its run. Valid states are `pending`,
`eligible`, `complete`, `blocked`, `cancelled` and `skipped`. Only the engine SHALL compute
`eligible`; only a validated `advance node:<run>/<node>` SHALL write `complete`.

#### Scenario: Out-of-order node is advanced

- **WHEN** an Agent attempts to advance a node that is not currently eligible
- **THEN** the CLI returns a stable not-eligible diagnostic and leaves all run bytes unchanged

#### Scenario: Node completes atomically

- **WHEN** all submitted outputs and validators pass
- **THEN** the owning node file is updated to `complete`
- **AND** any resulting run completion is committed in the same write plan

### Requirement: Deterministic Frontier

For identical current workspace bytes, `status --json` SHALL produce an identical frontier, including
selector order. Legal alternatives SHALL arise only from declared parallel groups, optional nodes,
branch Decisions or repeatable rounds.

#### Scenario: Status is read twice

- **WHEN** no workspace mutation occurs between two status calls
- **THEN** the serialized frontier bytes are identical

#### Scenario: Ambiguous successor is blocked

- **WHEN** a node has multiple possible successors and no declared Decision or join policy selects one
- **THEN** status SHALL expose the required Decision selector and SHALL NOT expose any successor as
  immediately eligible

### Requirement: Bounded Node Cards

`instructions node:<run>/<node>[@round]` SHALL return exactly one node card containing the
node ID, capability ID or subgraph reference, bound input roles and paths, expected output
roles, validators, required Gate/Decision IDs, human confirmation requirements and the
instruction to return to `status` after submission.

#### Scenario: Node instructions are requested

- **WHEN** a caller requests instructions for an eligible node
- **THEN** the card names only that node and its declared dependencies
- **AND** it does not contain a next-node plan

#### Scenario: Non-eligible node instructions are requested

- **WHEN** a caller requests instructions for a non-eligible node
- **THEN** the CLI returns a stable blocker identifying the applicable constraint or the available round of that node
- **AND** it reports unmet prerequisites only when actual dependencies remain unsatisfied

### Requirement: Node Submission Runs All Declared Validators

`advance node:<run>/<node>` SHALL accept declared output role evidence, run every declared validator,
and mark the node complete only when all validators pass. A failed submission SHALL return stable
diagnostics and SHALL NOT write node state, run state or external files.

#### Scenario: Submission fails validation

- **WHEN** a submitted output fails a declared schema or script validator
- **THEN** the CLI returns the validator diagnostic and the node remains eligible

#### Scenario: Dry-run submission

- **WHEN** `--dry-run` is supplied
- **THEN** the same validation runs and no workspace file changes

### Requirement: Gate And Decision Authority

Formal Gate attempts and branch Decisions SHALL be recorded in the owning run/node files through
`decide gate:<run>/<node>` and `decide decision:<run>/<node>`. Confirmation SHALL NOT implicitly
advance. A failed-Gate override SHALL be embedded under that Gate with approver, timestamp and reason.

#### Scenario: Gate passes but is not advanced

- **WHEN** a human confirms a pass verdict for a Gate
- **THEN** the downstream node is not eligible until the graph prerequisites and the Gate pass are
  both satisfied through normal evaluation

#### Scenario: Failed Gate is overridden

- **WHEN** a failed Gate is overridden with a separate human-approved reason
- **THEN** the override is recorded only in the owning node file
- **AND** any resulting run completion is committed in the same write plan

### Requirement: Run Completion Is Persisted By Legal Mutations

A successful node advance, Gate verdict, failed-Gate override or Decision choice SHALL evaluate
completion against the candidate state using the frozen graph. When an active run satisfies the
existing completion conditions, the mutation SHALL persist its status as `complete` in the same
write plan as the owning record. Gate and Decision records SHALL NOT complete execution nodes.
The write plan SHALL check the scanned contents of the affected runtime records and completion
dependencies before writing, and SHALL roll back writes on a handled commit failure. This does not
provide cross-process crash recovery.

#### Scenario: Final capability or control point completes a run

- **WHEN** the last required capability, Gate, override or Decision is legally satisfied
- **THEN** a fresh CLI process reads `run.yaml.status: complete`, an empty frontier and no active entry for that run
- **AND** subsequent execution-state mutations are rejected

#### Scenario: Child completion satisfies its ancestors

- **WHEN** a child mutation completes the child run with the required handoff output mappings
- **THEN** active ancestors satisfying their frozen graphs are marked complete in the same write plan
- **AND** parent subgraph node state remains derived rather than written

#### Scenario: Child handoff is completed after execution

- **WHEN** a legal handoff update supplies missing output mappings for an already complete child
- **THEN** the handoff and any newly complete active ancestors are committed in the same write plan
- **AND** editing a completed run's handoff does not reopen that run

#### Scenario: Completion submission conflicts or is a dry run

- **WHEN** a completion mutation encounters a stale runtime record or runs with `--dry-run`
- **THEN** it leaves all run, node and handoff files unchanged

#### Scenario: Inspection remains read-only

- **WHEN** status, instructions or checking reads an active run whose completion conditions are satisfied
- **THEN** it does not rewrite the persisted lifecycle

### Requirement: Parallel Groups, Subgraphs And Mid-Entry Nodes

Parallel groups SHALL declare a join policy of `all` or `any`. A `subgraph` node SHALL bind another
validated profile by input/output role mapping and derive child state without copying child files into
the parent run. Mid-entry profiles SHALL declare explicit entry node IDs and SHALL NOT use synthetic
entry checkpoints.

#### Scenario: All join waits

- **WHEN** an `all` group has an incomplete required member
- **THEN** dependents of the group remain blocked

#### Scenario: Any join unlocks

- **WHEN** an `any` group reaches its declared completed-member count
- **THEN** the successor becomes eligible exactly once

#### Scenario: Mid-entry node is declared

- **WHEN** a mid-entry profile is parsed
- **THEN** each entry ID resolves to a node in the same profile and duplicate entry IDs are rejected

### Requirement: ARSU Entries Bind Routing Meaning Without Owning Runtime Selection

Each converter-owned ARSU profile entry SHALL carry one `route_ref` that resolves to the converter-owned routing catalog. The binding SHALL provide semantic prerequisites, likely inputs and outputs, risk, and cost for confirmation while the profile entry and frozen graph remain the only runtime selection authority.

#### Scenario: Bound entry instructions are requested

- **WHEN** instructions are requested for a converter-owned ARSU profile
- **THEN** every executable entry resolves exactly one routing record and one graph entry node
- **AND** the returned confirmation context is derived without copying routing risk or cost into the profile

#### Scenario: Entry binding is invalid

- **WHEN** a converter-owned ARSU profile entry omits `route_ref` or references an unknown route
- **THEN** profile validation fails before projection or run start

### Requirement: Formatting And Final Integrity Are Graph-Owned Boundaries

The academic pipeline profile SHALL declare formatting and final-integrity nodes and their ordering as graph data. Every converter-declared end-to-end or mid-entry route SHALL resolve to an explicit entry node, and no Skill or runtime handler SHALL synthesize an entry checkpoint.

#### Scenario: Formatting path is selected

- **WHEN** the academic pipeline reaches formatting after accepted writing or revision work
- **THEN** the formatting node becomes eligible before final integrity
- **AND** final integrity remains blocked until formatting completes and its declared Gate conditions are satisfied

#### Scenario: Mid-entry route is selected

- **WHEN** a user starts any converter-declared academic-pipeline mid-entry
- **THEN** the frozen graph begins at that entry's explicit node and exposes only graph-derived frontier items

### Requirement: Revision Rounds Are Template-Bound

The profile's `revision_round_template` SHALL pair revision and review. Each review Decision
SHALL select the next round or the declared exit. The engine SHALL enforce review executions,
repeatable Gates and Decisions per round. It SHALL allow the first revision once its declared
conditions are met and start a review-first entry at review round one. No other implicit loop
or global round limit is permitted.

#### Scenario: A graph reaches its first revision

- **WHEN** a run starts before revision and satisfies the initial revision node's prerequisites and controls
- **THEN** revision round 1 SHALL be eligible without a round 0 Decision
- **AND** round 2 SHALL remain unavailable until the first round's continue Decision

#### Scenario: Continue option is accepted

- **WHEN** a completed review chooses the continue option
- **THEN** only the next revision round is exposed with its declared round role

#### Scenario: Exit option is accepted

- **WHEN** a completed review chooses the exit option
- **THEN** the revision template closes and only exit successors are eligible

#### Scenario: The first step is re-review

- **WHEN** the confirmed entry is the template review execution
- **THEN** review starts at round one with supplied materials, and only a continue choice opens revision round two
- **AND** no first-round revision or earlier approval is synthesized

#### Scenario: The first re-review exits directly

- **WHEN** a review-first run exits after its first review and has no revision outputs
- **THEN** citation recheck uses the supplied manuscript, revision response and initial citation report
- **AND** a later run that actually produces revisions uses its own latest outputs for the corresponding roles

### Requirement: Human And Model Boundaries

The engine SHALL invoke deterministic validators but SHALL NOT invoke model APIs, LLM tools or
host-specific runtimes. LLM capability nodes SHALL be executed by the host Agent from the node card,
and the CLI SHALL validate only submitted outputs and evidence.

#### Scenario: LLM work is outside the CLI

- **WHEN** a capability node has `execution_type: llm`
- **THEN** no CLI command calls a model or external Agent runtime
- **AND** the node can only complete through a validated submission

### Requirement: Recovery Is Status-Based

A new session SHALL recover a run solely from current files by requesting `status` and the instructions
for the first eligible node or pending Gate/Decision. No chat history, receipt or hidden index SHALL be
required.

#### Scenario: New session resumes a run

- **WHEN** status exposes one eligible node after a prior session stopped
- **THEN** the same node card is returned and the Agent may continue without reconstructing past work

### Requirement: Extensible Profiles Require No Engine Change

A user or plugin SHALL be able to add a graph profile that composes registered capabilities, gates,
decisions and subgraphs without changing the engine. The new profile SHALL pass the same structural,
registry and validator checks as preset profiles.

#### Scenario: Custom profile is added

- **WHEN** a valid custom profile is placed in the profile source location and re-projected
- **THEN** status exposes its entry and nodes exactly as declared

#### Scenario: Custom profile hard-codes new semantics

- **WHEN** a custom profile attempts to add a node kind, edge semantics or validator policy outside
  the schema
- **THEN** validation rejects it without changing the engine

### Requirement: Selected Plugin Capability Registry Overlay

The graph CLI SHALL resolve runnable capabilities from a base bundled capability registry plus capabilities assigned to the workspace's selected plugin domains. The combined registry SHALL use the same capability package shape and validator execution rules as the base registry.

#### Scenario: Plugin profile is validated before run start

- **WHEN** `start profile:<plugin-profile-id>` selects a projected plugin profile
- **THEN** the CLI SHALL validate every capability reference against the base-plus-selected-extension registry
- **AND** an unknown capability SHALL block run creation

#### Scenario: Plugin capability node returns its manifest contract

- **WHEN** `instructions node:<run>/<node>` targets a capability node backed by a selected plugin capability
- **THEN** the node card SHALL include the capability manifest's title, class, node kind, execution type, typed inputs/outputs, validators, and knowledge refs

#### Scenario: Plugin capability validators run on advance

- **WHEN** an eligible plugin capability node is advanced
- **THEN** the CLI SHALL run the declared validators from the selected plugin capability manifest
- **AND** a failed validator SHALL leave the node eligible without writing node state

### Requirement: Script-Validated Plugin Capabilities

A selected plugin capability SHALL be allowed to declare script validators with the same runner
contract as bundled capabilities. The CLI SHALL invoke only the declared interpreter and argument
template during `advance`; install, update, status, and check SHALL NOT execute plugin scripts.

#### Scenario: Plugin script validator rejects incomplete evidence

- **WHEN** an eligible mixed-execution plugin capability node is advanced with an output that fails
  its declared script validator
- **THEN** `advance` SHALL return a validator diagnostic
- **AND** the node SHALL remain eligible without a state-file write

#### Scenario: Plugin script validator accepts complete evidence

- **WHEN** the same node is advanced after the output satisfies the declared script validator
- **THEN** `advance` SHALL mark the node complete through the normal atomic write path

#### Scenario: Static commands never execute plugin validators

- **WHEN** install, update, status, or check processes a plugin capability with script validators
- **THEN** those commands SHALL read manifests, paths, and hashes only
- **AND** they SHALL NOT invoke the validator interpreter

### Requirement: Control Records Never Complete Execution Nodes

Gate verdicts and Decision choices SHALL be stored as records owned by the declared control point. A control record SHALL satisfy the corresponding frontier condition but SHALL NOT write an execution node's lifecycle state; only a successful validated node advance SHALL mark an execution node complete.

#### Scenario: Gate verdict is confirmed

- **WHEN** a user confirms a Gate verdict
- **THEN** the Gate record is persisted without marking an execution node complete
- **AND** downstream eligibility is derived from the verdict and the frozen graph

#### Scenario: Decision choice is confirmed

- **WHEN** a user confirms a declared Decision option
- **THEN** the Decision record is persisted without marking an execution node complete
- **AND** the selected graph edge becomes the only eligible branch

### Requirement: Subgraphs Bind Deterministic Child Runs

A child-profile declaration SHALL identify a child profile and entry. Starting an eligible child-profile node SHALL create or return exactly one child run whose frozen graph matches that declaration, whose authorization origin is the parent run, and whose parent binding identifies the parent run, node, graph binding and optional round. The parent node SHALL NOT be directly advanceable and SHALL derive its completion and boundary outputs from the bound child run.

#### Scenario: Eligible child profile is started

- **WHEN** the Agent starts `node:<parent-run>/<child-profile-node>` for an eligible unbound child profile
- **THEN** the engine creates one child run at the declared entry without another run-level confirmation
- **AND** status records the typed parent binding on the child run

#### Scenario: Bound child profile is started again

- **WHEN** the same parent node selector is started after its child run exists
- **THEN** the engine returns the existing matching child run without creating a duplicate

#### Scenario: Child binding is inconsistent

- **WHEN** a child run has a missing, duplicate, version-mismatched or otherwise inconsistent parent binding
- **THEN** the parent node remains blocked and the engine reports a structured integrity failure

#### Scenario: Child run finishes

- **WHEN** the bound child run reaches its declared completion with a valid handoff
- **THEN** the parent node derives completion and mapped output roles from that child run

### Requirement: Runtime Validation Fails Closed

Every node submission SHALL resolve its capability through the active capability registry and execute every declared validator through a supported validator registry. Missing registries, unknown validator IDs or kinds, unresolved schemas, and unsupported policy rules SHALL fail before any run, node or handoff file is modified.

#### Scenario: Validator registry is unavailable

- **WHEN** an execution-node submission cannot resolve its capability or validator registry
- **THEN** validation fails with zero workflow-state writes

#### Scenario: Validator is unsupported

- **WHEN** a manifest declares an unknown policy, schema or validator kind
- **THEN** validation fails closed and the node remains incomplete

### Requirement: Runtime File Paths Are Safe And Bounded

All handoff, input-binding, output and validator file paths SHALL be normalized project-relative paths outside `researchspec/`. Absolute paths, traversal segments, empty or current-directory paths, backslash ambiguity and paths resolving inside workflow state SHALL be rejected before writes.

#### Scenario: Unsafe output is submitted

- **WHEN** a node submission names an absolute, traversing or `researchspec/` output path
- **THEN** the submission fails without modifying the run or handoff

### Requirement: Active Runs Report Current Profile Drift

Status SHALL compare each run's frozen profile identity and hash with the currently projected profile while keeping the frozen graph authoritative.

#### Scenario: Projected profile changed after start

- **WHEN** status inspects a run whose current profile version or hash differs from its frozen graph
- **THEN** status reports a bounded drift diagnostic
- **AND** it does not rewrite or reinterpret the run

### Requirement: Capability Input Contracts Are Enforced

Profile admission, root and child run creation, profile/run checking, node instructions and node submission SHALL reject
missing required input bindings, undeclared roles, disallowed sources and
unresolvable producer output-role mappings. Diagnostics SHALL identify the affected node and role.
Only an explicit from_role SHALL rename a node-output role. Static inspection SHALL not read external
material contents or run validators. Existing frozen graphs SHALL not be repaired automatically.

#### Scenario: Required role is omitted

- **WHEN** a graph binds rq_brief to a report capability requiring synthesis_report and methodology_blueprint
- **THEN** admission and submission fail with input-contract diagnostics before any state writes

#### Scenario: Producer role is explicitly renamed

- **WHEN** a binding selects an existing producer output using from_role
- **THEN** that output is resolved under the consumer's declared role
- **AND** an unknown producer output role is rejected

### Requirement: Node Inputs Resolve Before Consumption

Instructions and execution SHALL use the same role and source resolution. Submission SHALL require
all bound inputs to resolve from declared stable specs, handoff descriptors, completed node outputs
of the applicable round, or explicit parameter values before running output validators. Actual
consumption SHALL check external materials through the existing safe path and readability contract,
including supported directory inputs. A failure, including dry-run failure, SHALL leave workflow
state and external files unchanged.

#### Scenario: Upstream material disappears

- **WHEN** a completed upstream node references a file that is absent at downstream submission
- **THEN** submission fails without marking the downstream node complete

#### Scenario: Required material is available

- **WHEN** every bound input resolves and all output validations pass
- **THEN** the node completes through the existing runtime write plan

### Requirement: Presets Supply Their Capability Inputs

The minimal profile SHALL compose research-question formulation, methodology design, literature
search, source grading, evidence synthesis and report compilation without formal Gates. Both minimal
and research-main SHALL supply synthesis and methodology to report compilation. Writing SHALL receive
bibliography and synthesis, including explicit research-to-writing child handoffs. Specialist and
editorial review SHALL receive manuscript and declared reviewer configuration. Route metadata SHALL
describe the resulting work and outputs.

#### Scenario: Minimal run completes

- **WHEN** a user completes the minimal research chain through public CLI commands
- **THEN** report instructions expose both required input roles and the completed run is persisted

#### Scenario: Writing consumes research outputs

- **WHEN** the pipeline starts the writing child after research
- **THEN** bibliography and synthesis are available under the writing capability's declared roles

### Requirement: Recovery Summaries Share Current Graph Derivation

Status and run instructions SHALL derive run summaries from current run, frozen graph, handoff, node and frontier records. Summaries SHALL identify entry, expected delivery, eligible selectors, pending controls and structured blockers with applicable round and material details. They SHALL NOT select a run by recency, create authority, scan task notes, or probe external material readability.

#### Scenario: Several unfinished runs exist

- **WHEN** status is requested
- **THEN** each unfinished run has its own deterministic summary without an automatically selected task

#### Scenario: A revision input cannot resolve

- **WHEN** a round's input role is unresolved
- **THEN** the recovery summary identifies the exact round/selector and available role/path detail with a legal inspection suggestion

### Requirement: Branch selection governs execution and completion

The engine SHALL use the recorded choice on the owning control instance for both eligibility
and completion. A one-shot control can satisfy a repeatable consumer without a round number.
An execution node still requires its own validated submission. Completion SHALL include selected
optional targets and exclude work reachable only through rejected branches.

#### Scenario: A one-shot Decision opens a repeatable target

- **WHEN** a one-shot Decision selects the initial revision and all other conditions are met
- **THEN** status and instructions expose round one and advance accepts a valid submission
- **AND** the raw control state may remain `pending` without making the Decision pending again

#### Scenario: Branches converge at a shared exit

- **WHEN** the choice bypasses revision and leads to a shared exit Gate
- **THEN** passing that Gate completes the selected path without requiring a revision
- **AND** the exit Gate remains required even though an unselected branch also points to it

#### Scenario: Optional work is selected

- **WHEN** a choice selects several optional targets
- **THEN** the run remains active until all selected targets are satisfied

### Requirement: Mid-entry inputs respect the confirmed slice

For a declared mid-entry, the engine SHALL resolve a producer outside the executed slice from
explicit handoff inputs under the consuming role, subject to the capability's source policy.
This applies to both the entry and downstream consumers. Planned outputs SHALL NOT substitute
for these inputs. The engine SHALL preserve in-scope prerequisites, failed Gate checks, required
controls and the applicable round's outputs.

#### Scenario: Materials are supplied for a downstream check

- **WHEN** the pipeline starts at `review` or `revision` and reaches `citation-recheck`
- **THEN** the initial citation report comes from the explicit input if the writing stage lies outside the slice
- **AND** the manuscript and revision response come from the latest completed revision in the slice

#### Scenario: The final check is the entry

- **WHEN** the confirmed entry is `final-integrity` and the formatted manuscript is supplied as `manuscript_draft`
- **THEN** that capability can consume the input without creating a synthetic format child
- **AND** the final integrity Gate still requires its own verdict

#### Scenario: A planned destination is the only evidence

- **WHEN** a required external role has a planned output path but no supplied input
- **THEN** the affected node reports `node_input_unresolved` with its role and cannot consume the planned path

#### Scenario: A revision entry continues

- **WHEN** a confirmed `revision` entry completes review and chooses to continue
- **THEN** the next revision can use its explicit entry inputs without fabricating a preceding review Gate outside the slice
