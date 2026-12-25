## MODIFIED Requirements

### Requirement: Project-Local Runtime Delivery

Init and update SHALL coordinate one project-owned current-platform runtime and
profile template for every desired literature adapter without executing
delivered programs or writing user configuration.

#### Scenario: Supported POSIX Adapter is selected

- **WHEN** `zotero-library` is selected and the host platform resolves to a supported POSIX runtime
- **THEN** ResearchSpec SHALL copy it once under `.zotero-bridge/bin/`
- **AND** it SHALL set the runtime mode to `0755`
- **AND** it SHALL create only `.zotero-bridge/profile.template.json`

#### Scenario: Supported Windows Adapter is selected

- **WHEN** `zotero-library` is selected and the host platform resolves to `win32-x64`
- **THEN** ResearchSpec SHALL copy the verified executable and generate a deterministic project-local `.cmd` shim
- **AND** the shim SHALL forward to the project-local executable without changing PATH

#### Scenario: Adapter is selected without an Agent tool

- **WHEN** `zotero-library` is selected but no Agent tool is selected on a supported platform
- **THEN** the shared runtime and profile template SHALL still be reconciled
- **AND** Skill projection SHALL be recorded as deferred

#### Scenario: Adapter is not selected

- **WHEN** `zotero-library` is absent from the workspace selection
- **THEN** its runtime, profile, Skill projections and resolution SHALL not be desired
- **AND** packaged assets SHALL remain available for a later explicit selection

#### Scenario: Selected Adapter platform is unsupported

- **WHEN** the host platform and architecture have no catalog runtime
- **THEN** ResearchSpec SHALL install no substitute runtime and SHALL report the selected Adapter as unsupported
- **AND** it MAY still project the static Adapter Skills to selected Agent tools

### Requirement: Static Adapter Inspection

Status and validation SHALL inspect catalog selection, resolution, file type,
hashes, executable mode, platform selection and Skill projections without
running or probing an Adapter.

#### Scenario: Adapter status is requested

- **WHEN** `status --json` inspects a workspace
- **THEN** it SHALL return every catalog entry with state `not-selected`, `installed`, `degraded`, `unsupported`, `missing`, or `conflict`
- **AND** every entry SHALL report `connection_state` as `unchecked`

#### Scenario: Unselected Adapter is inspected

- **WHEN** an optional Adapter is not selected and has no retained managed files
- **THEN** status SHALL report `not-selected` with no missing-resolution or missing-file diagnostic
- **AND** `check all` and `check literature-adapters` SHALL not fail for that absence

#### Scenario: Adapter check is requested

- **WHEN** `check literature-adapters` or `check all` runs
- **THEN** it SHALL emit structured diagnostics for invalid selections, catalog data, release identity, missing or drifted desired files, executable mode, incomplete projection and ownership conflicts
- **AND** strict checking SHALL fail on Adapter warnings

#### Scenario: Static commands execute
- **WHEN** init, update, status, check, conversion, packaging, or installation processes adapter assets
- **THEN** they SHALL NOT execute an adapter binary or helper, connect to Zotero or Host Bridge, install dependencies, or read credentials
- **AND** only explicit init resolution or explicit update adding Zotero outside dry-run MAY access GitHub for Adapter assets

### Requirement: Resolve latest stable Zotero release on explicit init

Explicit init SHALL consult the official stable Host Bridge completion receipt on supported hosts. Explicit update adding Zotero MAY acquire the catalog release. Both SHALL fetch only the current platform executable from an immutable release when required.

#### Scenario: Release differs from the packaged release
- **WHEN** the verified stable release differs
- **THEN** init SHALL validate its immutable commit, Git blobs, source license, release identities, supported protocol and schema, seven catalog Skills and host runtime checksum before projection

#### Scenario: Release is already packaged
- **WHEN** the verified receipt identifies the packaged release
- **THEN** init SHALL use the packaged Skills and verify the host binary against the catalog

#### Scenario: Acquisition or admission fails
- **WHEN** acquisition fails or upstream data is incompatible
- **THEN** the CLI SHALL reuse a verified local release with a warning or fail before committing changes with retry guidance
- **AND** local conflicts SHALL retain their ownership protections

#### Scenario: No explicit selection
- **WHEN** setup is a dry run, implicit re-init, ordinary update or excludes Zotero
- **THEN** no Adapter network request SHALL occur
- **AND** a valid retained release SHALL remain usable offline for an existing selection
