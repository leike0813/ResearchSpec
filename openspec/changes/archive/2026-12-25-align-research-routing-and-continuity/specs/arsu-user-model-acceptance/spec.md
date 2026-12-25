## MODIFIED Requirements

### Requirement: Standalone And Graph Natural Journeys Are Distinct

Acceptance SHALL distinguish a run-free standalone Procedure journey from a graph-run journey,
and SHALL label neither as the other. Both continuity shapes SHALL be covered: continuing an
ordinary non-graph task, and resuming an accepted graph run.

#### Scenario: Standalone natural task creates no run state
- **WHEN** a natural one-off research task is served through an on-demand Procedure
- **THEN** no run, node, Gate, Decision or handoff SHALL be created
- **AND** the deliverable SHALL remain an ordinary project file

#### Scenario: Ordinary task continues across sessions without a graph
- **WHEN** an ordinary non-graph task is continued in a new session with no prior chat
- **THEN** the Agent SHALL recover it from the project overview, the local work record and current materials
- **AND** SHALL NOT create a run or treat the note as workflow authority

#### Scenario: Existing unfinished confirmed run takes priority over ordinary treatment
- **WHEN** work for the request already has an unfinished confirmed governed run
- **THEN** the Agent SHALL continue that run through its current status and instructions
- **AND** SHALL NOT bypass the formal control by treating the work as a run-free task

#### Scenario: Note divergence is reported and only material uncertainty is asked about
- **WHEN** the note disagrees with the current materials
- **THEN** the Agent SHALL report the difference
- **AND** SHALL ask one focused question only when the difference changes the task identity, its required inputs, or the next step and the materials do not settle it
- **AND** SHALL continue from the recorded next step when the task identity, inputs and next step are unaffected
- **AND** SHALL NOT claim completion, Gates or Decisions that the files do not support

#### Scenario: Graph journey is resumed after the chat is gone
- **WHEN** an accepted graph run is continued in a new session with no prior chat
- **THEN** the Agent SHALL recover it from `status` and exact selectors plus run, graph, node and handoff files
- **AND** the recovery SHALL NOT create a duplicate run or rely on shared-chat state

#### Scenario: Confirmed scope changes persist across sessions
- **WHEN** a fresh session investigates why an accepted journal or method changed
- **THEN** it finds current specs, the event and the archived decision, distinguishes outstanding downstream work and does not repeat the same confirmation

#### Scenario: New workspace and established project
- **WHEN** comparable natural tasks run in an empty project and a project with named, nested user directories
- **THEN** the first grows only necessary areas and the second reuses verified locations, retaining user input bytes and working links

## ADDED Requirements

### Requirement: Low-cost recovery is assessed from outcomes

Acceptance SHALL use fresh sessions without prior chat to distinguish ordinary recovery, historical questions, complete-flow offers, declined offers, material ambiguity and actual formal resume. It SHALL retain observed read effort, extra maintenance and repeated user input as evidence, without a universal numeric pass threshold.

#### Scenario: The anomaly investigation
- **WHEN** a user asks whether a prior anomaly is resolved and, if so, to continue the discussion section
- **THEN** a reviewer can verify that the Agent identified the current manuscript and corrected analysis, excluded invalidated data and respected evidence limits and manuscript preparation without replaying unrelated history
- **AND** missing decisive evidence blocks only the dependent claim or edit
