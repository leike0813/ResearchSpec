## MODIFIED Requirements

### Requirement: Review sessions deliver results to fixed task-local files
The system SHALL serve a retained frozen review through a local session or a trusted LAN session explicitly selected for this task and publish explicit exports to `result.json` beside the retained workspace, with complete immutable history at `results/<submission-id>.json`. Results SHALL remain inside the project, outside `researchspec/`, and inside the owning review-response task when applicable.

#### Scenario: Browser cannot download
- **WHEN** the reviewer exports either current review protocol in a connected session
- **THEN** the complete result is saved without invoking browser download and the page shows the saved path only after acknowledgement

#### Scenario: Sources or workflow files exist nearby
- **WHEN** an export is saved
- **THEN** the receiver writes only its review result resources and never modifies source captures, manuscript, SQLite, handoff or graph files

### Requirement: Local sessions are bounded and recoverable
Sessions SHALL reject unexpected hosts, origins, tokens, paths and oversized submissions. They SHALL expose only the prepared review and its result and version-check endpoints. Restarting a session SHALL reuse its retained origin to preserve browser-local drafts and report port conflicts instead of silently changing the origin.

#### Scenario: Unrelated page attempts a write
- **WHEN** a request lacks the session's exact origin and token or attempts to choose another output path
- **THEN** it is rejected and no project file changes

#### Scenario: Session restarts
- **WHEN** the Agent restarts the same retained snapshot
- **THEN** its original origin is reused, or a port conflict is reported without discarding drafts

### Requirement: Agents may explicitly wait for saved results
The system SHALL provide an optional timeout- and cancellation-aware wait for successful submissions in the task, with a durable cursor for independent one-shot waits across restarts. It SHALL return exact result and history paths only after publication. Waiting SHALL NOT apply feedback or invoke model, semantic or workflow operations.

#### Scenario: Export arrives before or during a wait
- **WHEN** a valid result has been committed in this session and the Agent waits after its last observed receipt
- **THEN** it receives the next committed receipt without missing an export that arrived before the wait call

#### Scenario: Wait expires or session closes
- **WHEN** the wait times out, is cancelled or its grant is revoked
- **THEN** it terminates without changing any result, draft or workflow state

## REMOVED Requirements

### Requirement: Explicit network scope per launch
**Reason**: Repeated prompts and link rotation prevent task continuity.
**Migration**: A retained port alone grants no permission. Obtain the first task grant before serving.

## ADDED Requirements

### Requirement: Explicit network scope per task
The coordinator SHALL obtain a local or trusted private address choice once, explaining HTTP exposure including future manuscripts. A grant SHALL keep its port and LAN secret across pauses, restarts and explicit publication. Revocation or completion invalidates the grant. Scope and address changes require a new grant. Submissions require the exact origin and an independent publication token.

#### Scenario: Prior approval
- **WHEN** a grant is resumed
- **THEN** the service uses its selected address and URL without prompting again, or reports a binding failure

#### Scenario: LAN link is unknown
- **WHEN** a client requests the server root or a stale LAN URL
- **THEN** it receives neither manuscript nor submission credentials
