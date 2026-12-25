## MODIFIED Requirements

### Requirement: Companion Decisions Respect File Ownership

Verify SHALL propose findings. Propose SHALL prepare adaptable change packages. Decide SHALL record scoped human choices through the owning CLI, keeping project changes separate from run and node decisions. Navigate SHALL coordinate authorized direct spec maintenance, verify application and initiate eligible project archives. Semantic workers SHALL NOT perform these mutations.

#### Scenario: Formal Gate is reviewed
- **WHEN** Verify has prepared a recommendation and the user confirms a verdict
- **THEN** Decide updates only the Gate in the owning node/run file

#### Scenario: Node completion is requested
- **WHEN** a producer has submitted outputs
- **THEN** the Companion SHALL direct `advance node:<run>/<node>` through the CLI and SHALL NOT edit
  node state directly

#### Scenario: Application follows an already explicit choice
- **WHEN** a user has approved the current proposal within its exact scope
- **THEN** the coordinator uses that decision once and checks dependent effects without treating it as a Gate, branch choice or worker authorization
