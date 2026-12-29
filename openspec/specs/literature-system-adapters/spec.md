## Purpose

Define the fixed literature adapter catalog, release-set compatibility, project-local runtime delivery, static inspection, and owner-aware reconciliation for literature adapters.

## Requirements

### Requirement: Fixed Literature Adapter Catalog

ResearchSpec SHALL define literature adapters in a plural catalog with `fixed`
or `optional` install policy. Fixed entries SHALL always be desired; optional
entries SHALL be desired only when their adapter IDs appear in
`config.yaml.literature_adapters.selected`. A
`LiteratureAdapterDefinition.skills[]` collection SHALL remain the sole catalog
authority for Skill identity, role, visibility, capabilities, authority and hard
dependencies.

#### Scenario: Optional Zotero adapter is discovered

- **WHEN** init or update evaluates the packaged literature-adapter catalog
- **THEN** it SHALL find exactly one optional entry named `zotero-library`
- **AND** that entry SHALL contain exactly `zotero-library-agent`,
  `zotero-library-query`, `zotero-literature-acquisition`,
  `zotero-literature-analysis`, `zotero-research-synthesis`,
  `zotero-library-curation`, and `zotero-bridge-cli`

#### Scenario: Skill roles are inspected

- **WHEN** the Zotero definition is validated
- **THEN** `zotero-library-agent` SHALL be the router, the five task-oriented
  Skills SHALL be tasks, and `zotero-bridge-cli` SHALL be the mechanism
  - **AND** primary/helper fields or a second membership list SHALL NOT exist

#### Scenario: Configuration is rendered

- **WHEN** a workspace config is initialized or updated
- **THEN** it SHALL contain a `literature_adapters.selected` array
- **AND** the catalog policy plus that selection SHALL be the only desired-installation authority

### Requirement: Exact Release-Set Compatibility
ResearchSpec SHALL resolve adapter compatibility and maintenance from release-set, protocol, schema, build, command-catalog, and binary identities while treating bundle, CLI, and Skill versions as independent components.

#### Scenario: Current fixed release is delivered
- **WHEN** init or update resolves the packaged Zotero adapter
- **THEN** it SHALL use release-set `hbrs-4941ab678f4af83ec61ecda8`, Host
  Bridge protocol v2, and CLI schema v5
- **AND** the project-local profile template SHALL target `/bridge/v2`

#### Scenario: Component patch versions differ
- **WHEN** an otherwise valid release set declares different bundle, CLI, or Skill patch versions
- **THEN** admission, delivery, status, check, and release verification SHALL accept the component versions
- **AND** no cross-component SemVer equality diagnostic SHALL be emitted

#### Scenario: Runtime identity changes without a version change
- **WHEN** the desired release-set or current-platform runtime checksum differs from the installed resolution while component versions and semantic content digests remain unchanged
- **THEN** update SHALL refresh the runtime and release identity
- **AND** it SHALL NOT report the adapter as already current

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

### Requirement: Owner-Aware Adapter Reconciliation

ResearchSpec SHALL commit a resolution only after every required Adapter-owned
write succeeds and SHALL safely retire deselected Adapter files under the common
managed-file policy.

#### Scenario: Clean selected release is updated

- **WHEN** every prior desired Adapter path is manifest-owned and matches its recorded bytes
- **THEN** update SHALL install the desired release and commit its resolution last

#### Scenario: Selected managed file has drifted

- **WHEN** a desired Adapter file differs from its recorded hash and `--force` is absent
- **THEN** ResearchSpec SHALL preserve the file, retain the prior ownership evidence and report degraded state
- **AND** a local edit to a managed Skill SHALL warn without blocking a same-release refresh
- **AND** an incomplete projection SHALL block a release switch before any writes

#### Scenario: Adapter is deselected

- **WHEN** a previously selected Adapter is removed from `literature_adapters.selected`
- **THEN** update SHALL remove every clean manifest-owned Adapter file and its resolution
- **AND** it SHALL preserve and diagnose any drifted file rather than deleting it

#### Scenario: Unowned target already exists

- **WHEN** a desired Adapter target exists without Adapter ownership evidence
- **THEN** ResearchSpec SHALL preserve the target even when `--force` is supplied
- **AND** it SHALL retain the prior resolution and report a conflict

### Requirement: Adapter Facts Have Three Distinct Layers

ResearchSpec SHALL keep static delivery, live readiness and operation results as
separate facts. Static commands SHALL report only catalog, release, runtime,
asset, hash and projection evidence and SHALL never claim live readiness.

#### Scenario: Static status is requested

- **WHEN** init, update, status, check, conversion, packaging or installation
  processes the Adapter
- **THEN** it SHALL NOT execute a binary or runner, contact Zotero or Host
  Bridge, access credentials or perform an operation

#### Scenario: Provider is selected for use

- **WHEN** an Agent needs an authorized Zotero operation
- **THEN** the relevant Adapter Skill SHALL inspect live readiness just in time
- **AND** the result SHALL be scoped to that invocation rather than persisted
  as ResearchSpec workflow authority

### Requirement: Provider Retrieval Handoff

Adapter task results SHALL reach ARSU producers through a provider-neutral
`ProviderRetrievalHandoff` that references provider, Skill, release, operation,
query or filter, library scope, time, paging, Zotero and external source
identities, evidence depth, duplicate/readiness diagnostics, result hash and
coverage limits.

#### Scenario: Producer receives Adapter evidence

- **WHEN** a Zotero task completes for Deep Research
- **THEN** the handoff SHALL reference the upstream result without copying an
  Adapter-specific output schema into ResearchSpec authority
- **AND** the bibliography producer SHALL own screening, deduplication,
  verification, coverage and durable artifact submission

### Requirement: Source Policy Controls Provider Priority

Ordinary literature research SHALL use ready Adapter task providers throughout
and supplement documented gaps externally. Systematic review SHALL follow its
multi-source protocol. Current web facts MAY be external-first or parallel.
Private collection/selection, library-only and offline routes SHALL be
library-bound.

#### Scenario: Ordinary library has a coverage gap

- **WHEN** existing-library query cannot cover a required source class
- **THEN** Acquisition or bounded external search SHALL address the recorded gap
- **AND** the producer SHALL disclose the provider choice and coverage limit

#### Scenario: Library-bound provider is unavailable

- **WHEN** a request depends on private or library-only state and live readiness
  fails
- **THEN** the task SHALL pause
- **AND** public search SHALL NOT masquerade as the requested library state

### Requirement: Managed Library Authorization Is Bounded

Managed-library acquisition SHALL require explicit route-time authorization
bound to a run, one specified collection, screened accepted items, allowed
acquisition effects, expiry and revocation. Without authorization, acquisition
SHALL remain candidate-only.

#### Scenario: Accepted item is imported

- **WHEN** the user has authorized managed-library acquisition and the producer
  accepts a screened item
- **THEN** the Adapter MAY import that item into the authorized collection and
  prepare only permitted attachments
- **AND** the authorization SHALL NOT permit library-wide metadata, tags,
  notes, merging, deletion or other Curation

### Requirement: Upstream Runner And Schema Assets Are Opaque

ResearchSpec SHALL audit, convert, project and publish every reviewed
`runner.json` and `output.schema.json` byte-for-byte as upstream runtime
metadata. It SHALL NOT execute them or promote their protocol to ResearchSpec
state, action or receipt contracts.

#### Scenario: Static delivery verifies runtime metadata

- **WHEN** the seven-Skill fixed bundle is checked
- **THEN** exactly seven runner files and seven output schema files SHALL match
  their admitted hashes
- **AND** no ResearchSpec static or runtime path SHALL invoke them

### Requirement: Bounded Static Adapter Health Appears In Status

Default status SHALL project only compact static health for each selected literature Adapter: identity, selection/state, connection state, projection state, diagnostic counts, and the directed `check:literature-adapters` selector. It SHALL not expose expected/projected/missing tool ID arrays or full diagnostic objects. Detailed Adapter inspection SHALL remain available through `check`.

#### Scenario: Adapter is not selected

- **WHEN** an optional Adapter is absent from the workspace selection
- **THEN** status SHALL expose `not-selected` with compact projection and diagnostic counts
- **AND** detailed inspection SHALL remain available without changing workspace authority

#### Scenario: Selected Adapter files are degraded

- **WHEN** static inspection finds missing, drifted, unsupported, or conflicted desired Adapter files
- **THEN** status SHALL expose the corresponding compact state and diagnostic counts
- **AND** detailed inspection SHALL remain available through the directed check selector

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
