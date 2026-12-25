## ADDED Requirements

### Requirement: Current project change actions

`instructions change:<id>` SHALL describe the current scoped legal actions, edit and validation duties, blockers and recovery. The CLI SHALL enforce equivalent preconditions on actual commands, including a distinct way to mark verified application without replacing the original decision. Inspection and dry-run SHALL have no write effects.

#### Scenario: Accepted is not archivable
- **WHEN** the change is accepted
- **THEN** guidance directs explicit spec maintenance, verification and recording application, and direct archive is refused
- **AND** successful application preserves the accepting actor, decision, reason and time

#### Scenario: Archive is safe and bounded
- **WHEN** an eligible change has conflicting destination content, unsafe paths or stale preconditions
- **THEN** report the conflict and preserve user content without reporting a false archive

#### Scenario: Archived or deferred
- **WHEN** inspecting a historical change or a current deferral
- **THEN** archived records expose no mutation, current deferrals remain reachable for a later explicit decision and neither is automatically advanced by inspection
