## MODIFIED Requirements

### Requirement: Dialogue Starts Academic Work

Navigate SHALL use project context and current status before research discovery. Resume a related unfinished run first, never a completed one. Prefer standalone for bounded work and ordinary continuity. For explicit end-to-end intent prefer an applicable graph, subject to confirmation and opt-out. Formal controls, parallel/join scheduling, revision rounds or audit state require a graph. Use the generated routing reference for vague or cross-capability requests.

#### Scenario: User asks for bounded work
- **WHEN** the request can be completed through ordinary files without workflow state
- **THEN** Navigate searches procedures and may activate one directly

#### Scenario: Ordinary work continues without a graph
- **WHEN** a local request needs persistence or continuation across sessions but no unfinished related run and no formal Gate, Decision, parallel join, revision round, or audit state
- **THEN** Navigate keeps the work standalone and represents progress with a task note outside `researchspec/`
- **AND** it does not start a graph run for continuity alone

#### Scenario: Bootstrap does not start work
- **WHEN** `researchspec init` completes
- **THEN** it prepares the workspace without activating a procedure or starting a run

#### Scenario: Vague goal enters Navigate
- **WHEN** the user provides a vague academic goal
- **THEN** Navigate loads its ARSU route reference, discovers candidate procedures, and chooses standalone or graph mode from lifecycle needs

#### Scenario: Expert request names a capability
- **WHEN** the user explicitly names a procedure or capability
- **THEN** Navigate validates its activation eligibility before returning instructions

#### Scenario: User asks for governed work
- **WHEN** the request needs a graph-owned lifecycle feature
- **THEN** Navigate reads status and graph instructions before requesting any mutation

#### Scenario: A complete workflow fits
- **WHEN** the user wants a complete paper, systematic screening process or full revision with point-by-point response and a matching graph is available
- **THEN** explain concrete coverage, review, prerequisites, delivery and costs through the profile entry summary before asking for root confirmation
- **AND** neither the request itself nor the preferred route starts a run

#### Scenario: A local request mentions a complete manuscript
- **WHEN** the user wants only a paragraph edit, evidence check or preparation of a response checklist
- **THEN** prefer ordinary work where eligible, without starting a run because of domain, file count, duration or multiple procedures

#### Scenario: Existing work can enter later
- **WHEN** a project with earlier findings now needs a formal workflow
- **THEN** check the exposed entry, accepted specs, roles and actual materials, and offer a valid mid-entry when available, without inventing completed nodes or duplicating work
