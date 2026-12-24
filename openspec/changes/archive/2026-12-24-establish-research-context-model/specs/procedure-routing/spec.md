## MODIFIED Requirements

### Requirement: Standalone Activation Is Stateless And Open-World

Standalone activation SHALL require schema `"2"` and permit ordinary project files outside `researchspec/` without creating or mutating workflow state, profiles, nodes, runs, handoffs, Gates or Decisions. Procedures MAY compose by explicit paths. Only the coordinating Agent maintains shared context and local work records. If discovery finds no match, Navigate SHALL permit clearly identified host-native work outside a governed run.

#### Scenario: Bounded one-shot work is requested
- **WHEN** the request does not need formal controls, parallel joins, or audit state
- **THEN** Navigate may return one standalone procedure packet whose completion returns ordinary output paths to the caller

#### Scenario: Sustained ordinary work is recorded outside the workspace
- **WHEN** standalone work spans sessions
- **THEN** continuity is carried by an ordinary task note outside `researchspec/`
- **AND** no run, node, or handoff state is created for that continuity

#### Scenario: Standalone work reaches a formal Gate rule
- **WHEN** a directly activated procedure contains findings relevant to a formal Gate
- **THEN** it may produce working evidence but SHALL NOT claim that the Gate was completed or confirmed

#### Scenario: No procedure matches
- **WHEN** deterministic discovery returns no suitable procedure
- **THEN** Navigate may continue with native Agent capabilities
- **AND** it SHALL state that the work is not a governed ResearchSpec run
