## MODIFIED Requirements

### Requirement: Supported Release Runtime Matrix

ResearchSpec SHALL require Node.js 22 or newer and SHALL certify Node 22 and
Node 24 on Linux, macOS and Windows. The release verifier SHALL statically verify
every supported Zotero runtime mapping.

#### Scenario: Pull request verification

- **WHEN** a pull request targets the repository
- **THEN** Linux SHALL run core tests on both supported Node versions and the other hosts SHALL run platform-sensitive tests
- **AND** required checks SHALL propagate failures from shared static checks, browser acceptance and package smoke verification
- **AND** pull requests MAY omit converter work only for inputs known to be independent of conversion

#### Scenario: Read-only CI validates a supported matrix cell

- **WHEN** CI verifies a push to main
- **THEN** it SHALL run the full runtime suite on every supported cell with pinned inputs and locked dependencies
- **AND** lint, type checking, browser tests, converter and audit checks, idempotence, package verification and strict main-spec validation SHALL all pass for that commit and MAY run once each
- **AND** CI SHALL use read-only repository permissions and SHALL NOT publish, tag, mutate an external release or run the Zotero adapter

#### Scenario: Platform assets are verified

- **WHEN** release verification inspects the package
- **THEN** it SHALL require the approved Windows x64, macOS x64 and arm64, and Linux x86, x64, arm, and arm64 catalog mappings and checksums against maintenance assets
- **AND** unsupported platform resolution SHALL remain deterministic and offline

### Requirement: Release Artifact And Protected Publication

The manual release workflow SHALL require successful hosted CI and Docs checks
for the selected `main` commit. It SHALL retain the exact installed and verified
npm tarball with its package version, commit SHA, size and integrity.
The first release SHALL use maintainer-initiated manual publication. Later
versions MAY use npm Trusted Publishing through the protected release environment.

#### Scenario: Maintainer prepares a package

- **WHEN** the maintainer requests preparation for an eligible `main` commit
- **THEN** the workflow SHALL expose a downloadable verified tarball and metadata without publishing it
- **AND** it SHALL retrieve the verified package from successful main push CI for the selected commit and reject missing or mismatched artifacts

#### Scenario: Release candidate is ineligible

- **WHEN** the workflow runs off `main`, lacks passing hosted checks for its SHA, or has a mismatched or already published version
- **THEN** it SHALL fail before publication

#### Scenario: Maintainer publishes a later version through GitHub Actions

- **WHEN** the maintainer selects publication for a version after `0.1.0` and the protected environment approves the job
- **THEN** the job SHALL verify the artifact metadata and publish that tarball using npm Trusted Publishing
- **AND** the preparation job SHALL have no publishing permissions
