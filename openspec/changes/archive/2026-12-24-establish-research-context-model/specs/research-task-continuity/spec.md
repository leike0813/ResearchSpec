## MODIFIED Requirements

### Requirement: Ordinary Task Notes Are Main-Agent Owned

The main Agent SHALL maintain an ordinary local work record for sustained work, normally a README.md or equivalent near the materials, outside `researchspec/`. No installation registration, index, status scan, CLI validation or task selector applies. A worker SHALL return a brief without editing project context or task notes. The coordinator verifies results before updating the affected records.

#### Scenario: Sustained task gets a note

- **WHEN** ordinary work spans more than a single exchange or is expected to continue
- **THEN** the main Agent SHALL maintain that task's note beside the relevant materials or in an existing equivalent document

#### Scenario: One-shot exchange creates no note

- **WHEN** a request is a single self-contained exchange with no continuing deliverable
- **THEN** the Agent does not create a task note and does not claim a task identity

#### Scenario: Worker does not write the note

- **WHEN** a delegated worker completes one packet for an ongoing task
- **THEN** it returns its brief without touching the task note
- **AND** the main Agent owns any note update after validating the returned paths and outputs

#### Scenario: Existing research record is sufficient
- **WHEN** an existing report or note contains the necessary continuation facts
- **THEN** reuse it in place without creating a duplicate README, relocating user materials or requiring a new task ID

### Requirement: Resume Checks Real Materials And Resolves Scope

The coordinator SHALL check relevant records against actual inputs and outputs, never infer identity from modification order, report differences, and continue if task, required inputs and next step remain clear. If evidence leaves any of those unresolved it SHALL ask one focused question identifying the alternatives or affected material.

#### Scenario: New session continues a noted task

- **WHEN** the user returns to an ongoing non-graph task in a new session
- **THEN** the Agent checks the note's recorded materials and outputs and continues from the recorded next step

#### Scenario: Several candidate tasks

- **WHEN** more than one note could match the request and the materials do not identify the intended task
- **THEN** the Agent asks one focused question naming the candidates
- **AND** it does not default to the most recently modified note

#### Scenario: Material changed without changing the work

- **WHEN** a recorded material or output differs from the note but the task identity, required inputs, and next step are unaffected
- **THEN** the Agent reports the difference and continues without requesting confirmation

#### Scenario: Missing record or renamed input
- **WHEN** the working file moved or no local record exists
- **THEN** use the overview and bounded evidence from related materials to identify the current work, repair confirmed references and continue
- **AND** pause only dependent actions if the necessary material remains unavailable
