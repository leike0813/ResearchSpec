## ADDED Requirements

### Requirement: Task-scoped review access
The coordinator SHALL obtain a network choice once per task grant, reuse the URL on restart and publication, and revoke it on completion or scope/address change. A local waiter SHALL return one durable submission per cursor.

#### Scenario: Publish and resume
- **WHEN** a reviewer refreshes the same URL after publication or restart
- **THEN** the current frozen snapshot is served and stale submissions cannot overwrite it

### Requirement: Recoverable manuscript markup
The generic reader SHALL restore unfinished browser drafts, support reselecting and dragging text boundaries in one block, and offer point, rectangle, arrow and pen marks on automatically captured local images.

#### Scenario: Resume editing
- **WHEN** a reviewer reloads a compact manuscript while editing a mark
- **THEN** its draft is available only on the matching snapshot and no submission occurs
