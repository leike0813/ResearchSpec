## MODIFIED Requirements

### Requirement: Local sessions are bounded and recoverable
Sessions SHALL reject unexpected hosts, origins, tokens, paths and oversized submissions. They SHALL expose only the prepared review, result and version-check endpoints and, for local generic sessions only, a publication-bound discussion channel with separate coordinator authority. Restarting a session SHALL reuse its retained origin to preserve browser-local drafts and report port conflicts instead of silently changing the origin.

#### Scenario: Unrelated page attempts a write
- **WHEN** a request lacks the session's exact origin and token or attempts to choose another output path
- **THEN** it is rejected and no project file changes

#### Scenario: Session restarts
- **WHEN** the Agent restarts the same retained snapshot
- **THEN** its original origin is reused, or a port conflict is reported without discarding drafts

#### Scenario: Browser tries to answer as coordinator
- **WHEN** a browser uses its review token to read a pending question as coordinator or supply an answer
- **THEN** the session rejects the request without changing the discussion
