## MODIFIED Requirements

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
