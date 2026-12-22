## ADDED Requirements

### Requirement: Task-scoped review access
The coordinator SHALL obtain a network choice once per task grant, reuse the URL on restart and publication, and revoke it on completion or scope/address change. A local waiter SHALL return one durable submission per cursor.

#### Scenario: Publish and resume
- **WHEN** a reviewer refreshes the same URL after publication or restart
- **THEN** the current frozen snapshot is served and stale submissions cannot overwrite it

