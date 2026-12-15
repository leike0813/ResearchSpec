# Spec Delta

## MODIFIED Requirements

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
- **AND** only explicit init resolution outside dry-run MAY access GitHub for Adapter assets


## ADDED Requirements

### Requirement: Resolve latest stable Zotero release on explicit init

ResearchSpec SHALL consult the official stable Host Bridge completion receipt when the user selects Zotero interactively or by init option. It SHALL accept a verified compatible Library Agent release without requiring prior per-release manual review.

#### Scenario: Release differs from the packaged release
- **WHEN** the verified stable release differs
- **THEN** init SHALL validate its immutable commit, archive contents, source license, release identities, supported protocol and schema, seven catalog Skills and runtime checksums before projection

#### Scenario: Release is already packaged
- **WHEN** the verified receipt identifies the packaged release
- **THEN** init SHALL reuse the matching packaged bytes without downloading an archive

#### Scenario: Acquisition or admission fails
- **WHEN** GitHub is unavailable, the bounded request fails or upstream data is corrupt or incompatible
- **THEN** init SHALL discard the candidate and use the packaged release with a nonblocking warning
- **AND** a local write or ownership failure SHALL NOT trigger fallback

#### Scenario: No explicit selection
- **WHEN** init is a dry run, Zotero is omitted non-interactively or the selection excludes Zotero
- **THEN** no Adapter network request SHALL occur
