## ADDED Requirements

### Requirement: Bounded discovery of project context

`status --json` SHALL report availability of the two conventional root context documents using only bounded safe file metadata. It SHALL NOT follow links, load or summarize the prose, scan work directories, index history, authorize writes or expose context as workflow state. Missing or unsafe optional context alone SHALL NOT invalidate the workspace.

#### Scenario: A project has long history and nested work
- **WHEN** status runs before research
- **THEN** the coordinator can distinguish present, absent and unavailable context for each role without receiving the files, external paths or their history in the status payload

#### Scenario: The overview is a symlink
- **WHEN** a context file is unsafe or inaccessible
- **THEN** status reports unavailability without reading its target, changing any files or masking independent workspace errors
