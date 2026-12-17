# Spec Delta

## MODIFIED Requirements

### Requirement: Review sessions deliver results to fixed task-local files
The system SHALL serve a retained frozen review through a local session or a trusted LAN session explicitly selected for this launch and publish explicit exports to `result.json` beside the retained workspace, with complete immutable history at `results/<submission-id>.json`. Results SHALL remain inside the project, outside `researchspec/`, and inside the owning review-response task when applicable.

#### Scenario: Browser cannot download
- **WHEN** the reviewer exports either current review protocol in a connected session
- **THEN** the complete result is saved without invoking browser download and the page shows the saved path only after acknowledgement

#### Scenario: Sources or workflow files exist nearby
- **WHEN** an export is saved
- **THEN** the receiver writes only its review result resources and never modifies source captures, manuscript, SQLite, handoff or graph files

## ADDED Requirements

### Requirement: Explicit network scope per launch
The coordinating Agent SHALL ask for this computer or trusted LAN before every start or restart of either review page. A LAN session SHALL bind one assigned private address and guard the frozen page with a fresh secret URL. Submission SHALL still require an independent token and exact origin.

#### Scenario: Prior approval
- **WHEN** a user selected browser review earlier or a retained session is reopened
- **THEN** the Agent asks for network scope again before listening and explains the exposure and lack of encryption for LAN

#### Scenario: LAN link is unknown
- **WHEN** a client requests the server root or a stale LAN URL
- **THEN** it receives neither manuscript nor submission credentials
