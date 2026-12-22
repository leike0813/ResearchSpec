# Spec Delta

## MODIFIED Requirements

### Requirement: Review workspace uses one versioned portable contract
Generic review SHALL accept only strict `review-workspace.v2` and `review-workspace-result.v2` documents. Each result SHALL bind to the exact workspace and frozen snapshot, carry an export revision and preserve all item decisions separately from user comments. The system SHALL reject duplicate identities, invalid targets and unsupported versions before using review evidence.

#### Scenario: A frozen workspace is prepared
- **WHEN** an adapter prepares a generic workspace
- **THEN** it records unique workspace and snapshot identities, source adapter and format, ordered annotatable blocks, local assets, zero or more Agent items and workflow-authority guidance

#### Scenario: Review is exported again
- **WHEN** a reviewer exports another revision
- **THEN** the result contains a complete snapshot of the current review state

#### Scenario: Contract versions are mixed
- **WHEN** a result from another contract version is paired with a v2 workspace
- **THEN** validation rejects the pair without conversion or an alternate reader

#### Scenario: Workspace is reopened
- **WHEN** the same valid v2 workspace document is imported again
- **THEN** the same frozen body, assets, Agent items, and annotation targets are available with their original identities

#### Scenario: No Agent review item exists
- **WHEN** an Agent prepares a valid v2 workspace with an empty Agent-item list
- **THEN** the reviewer can create user comments and export a valid v2 result with an empty decision list

#### Scenario: Workspace input is invalid
- **WHEN** a v2 workspace omits required identities, contains duplicate block or item IDs, or refers to a missing block or asset
- **THEN** validation fails before the input can be treated as review evidence

#### Scenario: Result belongs to another workspace or snapshot
- **WHEN** a result names a different workspace or frozen snapshot
- **THEN** the system rejects the result before using it as review evidence

#### Scenario: Unsupported document version
- **WHEN** an unsupported generic workspace or result is supplied, even as a matching pair
- **THEN** the system rejects the input and leaves stored drafts and files untouched

## REMOVED Requirements

### Requirement: Legacy review artifacts stay on their original contract
**Reason**: The generic reader supports only v2.
**Migration**: Prepare a fresh v2 workspace from the manuscript. Leave existing files and local storage untouched.

## ADDED Requirements

### Requirement: Open the manuscript directly
The generic reader SHALL open a prepared v2 session without an intermediate welcome or import screen. It SHALL show delayed loading feedback for slow loads, respect reduced motion, and retain offline v2 import.

#### Scenario: Session is ready immediately
- **WHEN** the manuscript becomes available before the loading animation starts
- **THEN** the reader displays it immediately without waiting for the animation

#### Scenario: Session takes time to load
- **WHEN** a prepared review is loading
- **THEN** the user sees loading feedback until the manuscript or a loading error appears

#### Scenario: Reduced motion
- **WHEN** a reviewer requests reduced motion and a manuscript is loading
- **THEN** the loading status remains readable without animation

#### Scenario: Offline review
- **WHEN** the reviewer opens the standalone reader and selects a valid v2 workspace from the toolbar
- **THEN** the manuscript opens with any matching local draft and can be exported offline

#### Scenario: Unsupported input
- **WHEN** a reviewer imports an unsupported document
- **THEN** the reader rejects it without switching workspaces or offering another version of the reader

### Requirement: Distribute only the current generic reader
The release and capability packages SHALL omit the generic v1 reader, its recovery links and recovery instructions. Revision Master SHALL retain its independent workbench and protocol.

#### Scenario: Packaged workbenches
- **WHEN** the release and its capability assets are assembled
- **THEN** the generic manuscript reader is v2 only and the dedicated Revision Master reader remains available
