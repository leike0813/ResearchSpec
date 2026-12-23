## MODIFIED Requirements

### Requirement: Full humanization is graph-owned

The `paper-humanizer` graph profile SHALL declare review, plan approval, revision, verification, and
acceptance nodes. It SHALL require the `paper-humanizer-plan` Gate before revision and the
`paper-humanizer-acceptance` Decision before completion.

#### Scenario: Revision waits for plan approval

- **WHEN** review has completed
- **THEN** the revision node remains blocked until a human confirms `paper-humanizer-plan`

#### Scenario: Verification replays the approved paragraph operations

- **WHEN** verification receives a candidate manuscript artifact
- **THEN** it receives the same review plan as revision and replays included moves, merges and splits against the original manuscript
- **AND** a pending disposition, an unapproved structural difference or a wording change under paragraph-only approval prevents acceptance

#### Scenario: Acceptance waits for the Decision

- **WHEN** a candidate passes verification
- **THEN** final completion remains blocked until a human records
  `paper-humanizer-acceptance`
