## MODIFIED Requirements

### Requirement: Ordinary Task Notes Carry Continuity

Sustained ordinary work SHALL use a plain local work record (task note) beside the activity, normally README.md or an equivalent existing document outside `researchspec/`. It SHALL preserve the goal, delivery expectations, relevant inputs, outputs and purpose, progress, evidence limits, open choices, next step and any related run. Update affected facts at a milestone, blockage or handover. No registry, manifest, status scan, CLI validation or task selector owns these notes.

#### Scenario: Sustained task is recorded
- **WHEN** ordinary work spans more than a single exchange or is expected to continue
- **THEN** the Agent maintains a task note with the materials for that activity describing goal, inputs and outputs, completed work, open questions, and next step

#### Scenario: One-off request needs no note
- **WHEN** a request is a single self-contained exchange without continuing work
- **THEN** the Agent does not create a task note

#### Scenario: Task note is not workflow authority
- **WHEN** a caller inspects a workspace with existing task notes
- **THEN** `status` and `check` ignore the notes and report no task state
- **AND** no CLI selector addresses a task note

### Requirement: Continuing Ordinary Work Does Not Require A Graph

Continuity alone SHALL NOT require a graph. Restore ordinary work from project context, its work record and actual materials. An unfinished related run SHALL take precedence over ordinary continuation. A completed historical run SHALL NOT take over new work. Formal Gates, Decisions, parallel or joined scheduling, revision rounds or auditable workflow state SHALL use a graph.

#### Scenario: Ordinary task continues in a new session
- **WHEN** a user returns in a new session to continue ordinary work
- **THEN** the Agent restores context from the task note and the current materials
- **AND** it does not require the user to enter a graph run

#### Scenario: Formal run resume stays separate
- **WHEN** a workspace contains an unfinished confirmed run
- **THEN** the Agent reads `status --json` and exact node instructions before acting on that run
- **AND** it does not substitute a task note for run state

#### Scenario: Related confirmed run is not bypassed
- **WHEN** ordinary work relates to an unfinished confirmed run
- **THEN** the Agent continues that work through the run using status and exact node instructions
- **AND** it does not treat the work as standalone task-note continuation

#### Scenario: Completed historical run does not block a new task
- **WHEN** ordinary work is new and relates only to a completed run
- **THEN** the Agent may continue it standalone with a task note
- **AND** it does not require re-entering the completed run

### Requirement: Coordinators Retain Preparation Across Delegation

The coordinating Agent SHALL own user discussion and preparation before worker dispatch, pass required confirmed context through existing material bindings or resolved inputs, and keep work inline when the packet cannot carry necessary context. Local work records SHALL retain confirmed preferences, evidence limits and unresolved choices without becoming workflow authority.

#### Scenario: Worker lacks delivery context
- **WHEN** a worker packet cannot express necessary confirmed manuscript requirements
- **THEN** the coordinator executes the work inline or supplies the missing context through the existing packet contract
- **AND** a worker does not choose missing user preferences or conduct the interview

#### Scenario: Ordinary work resumes
- **WHEN** the user continues manuscript work documented in a local work record
- **THEN** the coordinator checks that recorded preferences and materials remain applicable and reuses them
- **AND** changed commitments follow the existing project change lifecycle
