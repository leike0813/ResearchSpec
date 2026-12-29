## ADDED Requirements

### Requirement: Patent branch choices determine the remaining work

The `patent-intelligence-branch` Decision SHALL select the exact set of analyses to complete.
The `patent-disclosure-layout` Decision SHALL determine whether the disclosure requires a
protection plan and its conditional Gate. The run SHALL wait for every selected deliverable
and control, including when a selected analysis lacks an input.

#### Scenario: Interpretation alone is sufficient

- **WHEN** search and reading are complete and the human chooses `interpret-only`
- **THEN** the run completes without a claim chart, patent map or examination policy brief

#### Scenario: One or more analyses are selected

- **WHEN** the human chooses an individual analysis, a pair or `all`
- **THEN** the run stays active until all selected analyses complete
- **AND** for `chart-and-map`, completing the map alone cannot close the run and `exam-policy` remains unavailable

#### Scenario: Protection layout is included

- **WHEN** the disclosure Gate is satisfied and the human chooses `include-layout`
- **THEN** `protection-layout` must deliver its plan before `layout-gate` can be decided
- **AND** disclosure completion waits for that Gate to be satisfied

#### Scenario: Protection layout is omitted

- **WHEN** the disclosure Gate is satisfied and the human chooses `omit-layout`
- **THEN** the disclosure can complete without a protection plan or a layout Gate verdict
