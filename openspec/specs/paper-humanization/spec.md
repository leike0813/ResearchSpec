# Paper Humanization

## Purpose

Define deterministic humanization analysis, capability-node review, graph-owned full revision flow,
and agent-neutral packaged Python tools.

## Requirements

### Requirement: Document analysis is deterministic

The packaged `document_pipeline.py` tool SHALL parse plain Markdown, Quarto, and LaTeX documents
while preserving protected code, math, links, citations, and front matter. It SHALL return stable
JSON-compatible analysis with sentence counts and diagnostic error codes.

#### Scenario: Analysis output is stable

- **WHEN** the same document is analyzed twice without edits
- **THEN** the returned sentence statistics, protected spans, and diagnostic codes are identical

### Requirement: Review is a read-only capability node

`check-paper-humanization-review` SHALL accept a boundary manuscript file and emit a review
report and revision plan without changing the manuscript.

#### Scenario: Review leaves inputs unchanged

- **WHEN** review processes a manuscript boundary file
- **THEN** the input bytes are unchanged and no ResearchSpec control file is mutated

### Requirement: Full humanization is graph-owned

The `paper-humanizer` profile SHALL declare review, a plan Gate, a plan Decision, revision,
verification, acceptance and an exit Gate. Revision requires both a satisfied
`paper-humanizer-plan` Gate and a separate `approve` choice for `paper-humanizer-plan-decision`.
The approved path SHALL require human acceptance of the verified candidate before the exit Gate.
The deferred path SHALL reach that Gate without a candidate. Both paths require the exit Gate
to be satisfied before completion.

#### Scenario: Revision waits for plan approval

- **WHEN** review has completed and only the plan Gate has passed
- **THEN** the plan Decision remains pending and revision is unavailable

#### Scenario: The plan is approved

- **WHEN** the plan Gate has passed and the human records `approve`
- **THEN** the next frontier exposes `revision@1` with the manuscript source and the reviewed plan
- **AND** neither acceptance nor the exit Gate is available at that point

#### Scenario: The plan is deferred

- **WHEN** the human chooses `defer`
- **THEN** the pending control is `paper-humanizer-exit`
- **AND** passing that Gate completes the run without revision, verification or a candidate acceptance record

#### Scenario: Verification replays the approved paragraph operations

- **WHEN** verification receives a candidate manuscript artifact
- **THEN** it receives the same review plan as revision and replays included moves, merges and splits against the original manuscript
- **AND** a pending disposition, an unapproved structural difference or a wording change under paragraph-only approval prevents acceptance

#### Scenario: Acceptance waits for the Decision

- **WHEN** a candidate passes verification
- **THEN** the exit Gate remains unavailable until the human chooses `accept` for the current `paper-humanizer-acceptance` Decision

#### Scenario: A candidate is revised again

- **WHEN** a run using profile 0.3.0 records `revise` for round one and completes `revision@2`
- **THEN** `verification@2` consumes the second candidate and the shared reviewed plan
- **AND** the first verification cannot unlock `paper-humanizer-acceptance@2`

#### Scenario: An approved frozen plan resumes

- **WHEN** an active 0.2.0 run already contains the plan Gate pass and the approval
- **THEN** the CLI exposes `revision@1` without another approval and retains the frozen unqualified `verification` selector after revision
- **AND** inspection leaves the graph and the two control records unchanged

### Requirement: Humanization capabilities preserve manuscript boundaries

The review capability SHALL be read-only. The revision capability SHALL write only ordinary boundary
deliverables and candidate artifacts outside `researchspec/`, while the graph engine remains the only
workflow-state authority.

#### Scenario: Start review

- **WHEN** a user confirms a manuscript input for the `paper-humanizer` graph
- **THEN** the review node emits a report and plan without editing the input or creating a Gate
  attempt

#### Scenario: Accept full revision

- **WHEN** a candidate passes protected-content and information-unit verification
- **THEN** the candidate remains pending until a human records the acceptance Decision

### Requirement: Humanization plans support interactive review projection
A paper-humanizer review procedure SHALL be able to project its bounded plan items and exact manuscript into the shared review-workspace contract. The projection SHALL preserve plan item identity, locators, operation, expected effect, preservation constraints, risk, recommendation, and current disposition.

#### Scenario: User reviews a humanization plan
- **WHEN** a valid humanization plan is projected
- **THEN** each plan item is independently reviewable and the exported result identifies include, exclude, revise, or defer intent without editing the source manuscript

#### Scenario: Candidate requires another revision
- **WHEN** a user requests changes after candidate verification
- **THEN** the exported result is advisory input for a new plan/revision round and does not bypass verification or the acceptance Decision

### Requirement: Humanization authority remains graph-owned
Interactive review SHALL NOT approve a humanization plan, accept a candidate, or mark a graph node complete. Current Gate and Decision instructions SHALL remain the only legal source for those mutations.

#### Scenario: User approves all displayed items
- **WHEN** every workspace item is marked included
- **THEN** revision remains blocked until the `paper-humanizer-plan` Gate and plan Decision are separately recorded through the existing CLI

### Requirement: Plan and candidate have distinct browser reviews
Paper-humanizer plan review SHALL expose the bounded plan, risk and preservation constraints against one frozen manuscript. After candidate verification, an optional comparison review SHALL show the current round's direct base and verified candidate side by side, while retaining the plan item decisions as advisory intent. A candidate review SHALL NOT be presented as verified before the owning verification step succeeds.

#### Scenario: User reviews the plan
- **WHEN** no verified candidate exists
- **THEN** the browser shows the original manuscript and plan items without a fabricated before/after comparison

#### Scenario: User reviews a verified candidate
- **WHEN** the current candidate passed verification
- **THEN** the browser can compare it with its direct base and return comments on either side for a new round or acceptance discussion
