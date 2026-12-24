## MODIFIED Requirements

### Requirement: Companions Use Current File Contracts

Companions SHALL use stable specs, profiles, run/node records, handoffs and project changes. Navigate SHALL read project context, maintain local task notes for sustained ordinary work, and check them against real materials before resuming. Context never authorizes state. Companions SHALL use current CLI status and selectors for workflow claims and actions, never infer the frontier from prose.

#### Scenario: Navigate explains current work
- **WHEN** a user asks to understand a project
- **THEN** Navigate uses status and directed selectors, identifies known facts and unknowns, and does not start a run without a confirmed profile entry

#### Scenario: Frontier is requested
- **WHEN** an Agent asks which action is legal next
- **THEN** the Companion returns the graph-derived `status --json` frontier and the corresponding selector instructions
- **AND** it does not present a prose-derived next-step plan

#### Scenario: Navigate continues an ordinary task
- **WHEN** a user returns to continue sustained standalone work
- **THEN** Navigate reads the related task note and current materials to restore context
- **AND** it does not require or create graph state for that continuation

#### Scenario: Navigate distinguishes ordinary continuation from run resume
- **WHEN** both a task note and an unfinished confirmed run are present
- **THEN** Navigate keeps them separate and uses status plus exact node instructions to resume the run
- **AND** it does not substitute the task note for run state

#### Scenario: Ordinary task resume verifies materials
- **WHEN** Navigate resumes a noted ordinary task
- **THEN** it checks the recorded materials and outputs before continuing
- **AND** it asks one focused question only when a difference changes the task identity, its inputs, or the next step and the materials do not settle it
