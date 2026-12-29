## ADDED Requirements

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

## MODIFIED Requirements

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
