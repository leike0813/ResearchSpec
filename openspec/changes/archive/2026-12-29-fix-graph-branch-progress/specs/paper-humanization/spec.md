## MODIFIED Requirements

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
