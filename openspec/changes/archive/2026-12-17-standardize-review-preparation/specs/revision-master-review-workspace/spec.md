# Spec Delta

## ADDED Requirements

### Requirement: Prepare a workbench from task inputs
The installed preparation tool SHALL accept the owning task root, handoff context and manuscript and use the packaged read-only projection for that stage. It SHALL retain the independent workbench protocol.

#### Scenario: Prepare a handoff
- **WHEN** the task has an existing database, valid selector context and captured materials
- **THEN** preparation reports the retained snapshot, original template and offline page under the applicable package and task boundaries without starting a session

#### Scenario: Missing prerequisites
- **WHEN** the database or exact handoff context is missing
- **THEN** preparation fails without initializing or repairing task state or switching to a generic review
