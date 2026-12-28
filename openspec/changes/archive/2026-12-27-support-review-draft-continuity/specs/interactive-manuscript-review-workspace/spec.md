## MODIFIED Requirements

### Requirement: Browser review is local and authority-neutral
The browser SHALL load retained v2 JSON from the session or explicit offline import, keep editable local drafts by workspace and snapshot, and sync only under separate task consent. It SHALL require no model service, database, remote assets or external network and never mutate manuscripts, researchspec/, handoffs or workflow state. Explicit export alone SHALL submit a complete review, keep drafts editable and increase revision on later exports.

#### Scenario: Reviewer changes a draft
- **WHEN** a reviewer edits or deletes a user comment or changes an Agent-item disposition
- **THEN** the local draft updates without altering any project file

#### Scenario: Reviewer records dispositions
- **WHEN** a reviewer changes Agent-item dispositions or notes
- **THEN** the source manuscript and all files below `researchspec/` remain unchanged

#### Scenario: Reviewer exports a handoff
- **WHEN** the reviewer explicitly exports the current review
- **THEN** the local receiver acknowledges a complete v2 result at the agreed fixed path and in immutable history; an independent explicit download remains available offline

#### Scenario: Reviewer exports twice
- **WHEN** a reviewer exports, edits the same workspace, and exports again
- **THEN** both files are independently valid complete results for the same frozen snapshot with distinct increasing export revisions

#### Scenario: Browser storage is unavailable
- **WHEN** local draft storage fails
- **THEN** the page reports that drafts will not persist and still offers explicit result export before closure

#### Scenario: 本地与主机分离
- **WHEN** 同步草稿后继续编辑并多次显式提交
- **THEN** 每次提交完整、修订号递增，主机暂存不改变稿件、项目状态、已提交证据或回执游标
