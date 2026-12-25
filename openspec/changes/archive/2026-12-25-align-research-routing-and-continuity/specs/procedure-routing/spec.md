## MODIFIED Requirements

### Requirement: Graph Activation Retains Closed-World Authority

Formal controls, parallel/join scheduling, revision rounds and auditable workflow state SHALL use graph activation. An explicitly declined or unavailable graph permits only independent ordinary work without those guarantees. Continuity alone SHALL NOT require a graph. Unfinished related runs take precedence over standalone notes, completed runs do not. Preserve frozen eligibility, role resolution, handoff, validation and exact advance rules.

#### Scenario: Governed work is requested
- **WHEN** the user's intent requires any graph-owned lifecycle feature
- **THEN** Navigate routes through profile and node selectors
- **AND** no procedure packet expands the frozen graph's legal frontier

#### Scenario: Continuity alone does not enter a graph
- **WHEN** the only reason to persist is that the user expects to continue the work later
- **THEN** Navigate keeps the work standalone with an ordinary task note
- **AND** it does not create a run

#### Scenario: User declines a recommended graph
- **WHEN** a user explicitly chooses ordinary assistance and no unfinished run owns the task
- **THEN** serve the authorized ordinary subset and identify any unavailable assurances, without recording formal outcomes or substituting an unconfirmed run

#### Scenario: Related control cannot be bypassed
- **WHEN** a user stops formal work with a related pending Gate
- **THEN** stop progression, leave the run untouched and never claim a passed Gate through an ordinary output or project note
