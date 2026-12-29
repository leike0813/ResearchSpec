## Purpose
Define package, runtime, licensing, vendor, and current-contract release gates.

## Requirements

### Requirement: Distribution And Acceptance Claims Match Their Evidence

The npm package SHALL exclude compiled vendor converter maintenance modules while retaining
the runtime import closure and reviewed resources. Guidance SHALL explain domain and
Adapter selection, offline plugins and optional bridge download during explicit setup.
Declared `operational` maturity and static parity results
SHALL NOT be presented as successful real-Agent academic acceptance.

#### Scenario: Release package is verified

- **WHEN** the release verifier inspects and installs the tarball
- **THEN** compiled vendor converter modules SHALL be absent
- **AND** the installed public CLI SHALL complete the existing minimal and academic pipeline technical journeys

#### Scenario: Academic acceptance has no signed evidence

- **WHEN** only static checks and fixture-based technical journeys have completed
- **THEN** manual academic acceptance SHALL remain unsigned
- **AND** its evidence template SHALL record human corrections, resume attempts and successes, evidence quality and deliverable usability

#### Scenario: Duplicate resources are excluded

- **WHEN** npm packs the CLI
- **THEN** it SHALL include each review template once and omit ARSU conversion reports and conversion manifest
- **AND** it SHALL publish the assembled plugin registry with extensions and attribution while excluding raw Skill bodies, vendor bundles, conversion manifests and reports
- **AND** installed review instructions and integrity checks SHALL resolve the shared templates

### Requirement: Clean Production Package

ResearchSpec SHALL build its npm distribution from a clean production-only
TypeScript output and SHALL reject development or retired output in the tarball.

#### Scenario: Package is built after deleted source output exists

- **GIVEN** a prior build output contains files no longer produced by current source
- **WHEN** the production package is built
- **THEN** only current production JavaScript and its type declarations SHALL remain under `dist`
- **AND** the tarball SHALL NOT contain compiled tests, source maps, or non-current workflow modules

#### Scenario: Cleanup target is not a known build output

- **WHEN** the cleanup helper receives a path outside its fixed output allowlist
- **THEN** it SHALL fail without deleting that path

### Requirement: Installed Tarball Verification

ResearchSpec SHALL provide a cross-platform release verifier that derives the fixed Agent surface from packaged Companion and Adapter registries, inspects and exercises a real npm tarball, and verifies the optional literature Adapter in isolated temporary directories.

#### Scenario: Release tarball is verified

- **WHEN** a maintainer runs release verification
- **THEN** it SHALL pack, validate, install and execute the installed CLI without running Adapter or packaged capability assets

#### Scenario: Default installed delivery is smoke tested

- **WHEN** the installed tarball initializes with explicit Codex selection and no Adapter
- **THEN** the project receives exactly one base Skill, `researchspec-navigate`, with its generated CLI-handbook and ARSU-route references
- **AND** the project receives no `.zotero-bridge` files
- **AND** no independent handbook Skill or hidden procedure is projected

#### Scenario: Opted-in Codex delivery is smoke tested

- **WHEN** the installed tarball initializes with Codex and `zotero-library`
- **THEN** the project receives Navigate plus seven Adapter Skills and the current-platform Adapter runtime/profile
- **AND** the installed CLI SHALL expose sixteen top-level commands and pass strict checking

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

### Requirement: Mixed-License Distribution Disclosure

The package SHALL state the applicable MIT, CC BY-NC 4.0, and AGPL-3.0 boundaries and SHALL retain upstream attribution in every distributed context that contains ARSU-derived or Zotero Adapter runtime content.

#### Scenario: User inspects the npm tarball

- **WHEN** the package contents are listed
- **THEN** root license, notice, changelog, security, README, and Zotero AGPL license and derivation documents SHALL be present
- **AND** the README and notice SHALL disclose ARSU's CC BY-NC 4.0 boundary and the Zotero Adapter's AGPL-3.0 boundary

#### Scenario: User inspects an installed Skill copy

- **WHEN** ResearchSpec delivers an ARSU, Companion, or Zotero Adapter Skill into an Agent tool directory
- **THEN** that independent Skill directory SHALL contain its applicable license and attribution information

### Requirement: Explicit Release Authorization

Automated technical readiness SHALL NOT by itself authorize the v0.1 tag or npm publication.

#### Scenario: Technical implementation is complete but external evidence is absent

- **WHEN** local release gates pass but the hosted matrix or required dogfood journeys lack signed evidence
- **THEN** the technical change MAY be verified and archived
- **AND** the release checklist SHALL remain blocked and SHALL prohibit tag and publish actions

#### Scenario: Maintainer prepares an actual release

- **WHEN** a maintainer considers tagging or publishing v0.1.0
- **THEN** the package name SHALL be rechecked, hosted CI SHALL be green, repository and npm account controls SHALL be configured, and all required dogfood journeys SHALL be signed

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

### Requirement: Second-Vendor Release Assets

The npm release SHALL contain the reviewed Scientific Agent Skills extension payloads, vendor metadata, applicable licenses, notices, derivations and documentation. Source trees, conversion inputs and test fixtures stay in the maintainer checkout.

#### Scenario: Installed package verifies second vendor
- **WHEN** the release verifier inspects the installed tarball
- **THEN** the approved extension resources and attribution SHALL match the reviewed checkout
- **AND** the package SHALL support offline domain discovery and activation without duplicate vendor Skill bodies or unreviewed resources

### Requirement: Third-Vendor Release Assets

The npm release SHALL contain the reviewed Materials-Science-Skills-For-LLM extension payloads, vendor metadata, applicable licenses, notices, derivations and documentation. Source trees, conversion inputs and test fixtures stay in the maintainer checkout.

#### Scenario: Installed package verifies third vendor
- **WHEN** the release verifier inspects the installed tarball
- **THEN** the approved extension resources and attribution SHALL match the reviewed checkout
- **AND** the package SHALL support offline domain discovery and activation without duplicate vendor Skill bodies or unreviewed resources

### Requirement: Fourth-Vendor Runtime Assets SHALL Be Published Without Maintainer Inputs

The npm release SHALL contain the reviewed FinRobot extension payloads, vendor metadata, applicable licenses, notices, derivations and documentation. Source trees, conversion inputs and test fixtures stay in the maintainer checkout.

#### Scenario: Installed package verifies the fourth vendor
- **WHEN** the release verifier inspects the installed tarball
- **THEN** the approved extension resources and attribution SHALL match the reviewed checkout
- **AND** the package SHALL support offline domain discovery and activation without duplicate vendor Skill bodies or unreviewed resources

### Requirement: Fifth-Vendor Skills SHALL Publish Only Approved Complete Trees

The npm release SHALL contain the reviewed HistAgent extension payloads, vendor metadata, applicable licenses, notices, derivations and documentation. Source trees, conversion inputs and test fixtures stay in the maintainer checkout.

#### Scenario: Installed fifth vendor is verified
- **WHEN** the release verifier inspects the installed tarball
- **THEN** the approved extension resources and attribution SHALL match the reviewed checkout
- **AND** the package SHALL support offline domain discovery and activation without duplicate vendor Skill bodies or unreviewed resources

### Requirement: Sixth-Vendor Assets SHALL Publish Without Maintainer Inputs

The npm release SHALL contain the reviewed Education Agent Skills extension payloads, vendor metadata, applicable licenses, notices, derivations and documentation. Source trees, conversion inputs and test fixtures stay in the maintainer checkout.

#### Scenario: Installed sixth vendor is verified
- **WHEN** the release verifier inspects the installed tarball
- **THEN** the approved extension resources and attribution SHALL match the reviewed checkout
- **AND** the package SHALL support offline domain discovery and activation without duplicate vendor Skill bodies or unreviewed resources

### Requirement: Fixed Zotero Release Assets

The npm release SHALL contain the approved generated seven-Skill Zotero Adapter
tree and supported runtime identities while treating their workspace installation as
optional and excluding maintainer-only and unconsumed upstream surfaces.

#### Scenario: Installed package verifies Zotero assets

- **WHEN** the release verifier packs and installs the npm tarball
- **THEN** all seven Zotero Adapter Skills, reviewed runtime metadata, profile template, supported platform mappings, checksums, release identities, licenses, notices and derivations SHALL be present and valid
- **AND** bridge binaries, global installers, unreviewed agents, vendor checkout, audits, converter sources and test fixtures SHALL be absent
- **AND** default delivery SHALL expose the registry-derived fixed base surface while explicit selection adds seven Adapter Skills

### Requirement: Release Surface And Guidance Are Converged

The release SHALL contain one host-visible Navigate Companion Skill with its generated references, hidden procedure packages derived from current registries, the optional seven-Skill Zotero surface, sixteen-command CLI, current graph profiles, and current graph-only guidance.

#### Scenario: Package is verified

- **WHEN** the packed tarball is installed and exercised
- **THEN** default init SHALL project only Navigate and omit Adapter files, while explicit Adapter opt-in SHALL additionally install seven Adapter Skills
- **AND** Navigate's handbook and ARSU-route references SHALL match their canonical renderers
- **AND** no public Skill, wrapper, payload catalog or handbook contains retired runtime selector or state-file guidance

### Requirement: Authored Whitespace Is Checked Without Rewriting Reviewed Bytes

Release verification SHALL reject whitespace errors in authored files while exempting only exact files enumerated as byte-preserved and whose current SHA-256 matches their reviewed registry or catalog evidence. An unverified exemption SHALL fail the gate.

#### Scenario: Authored file has trailing whitespace

- **WHEN** a changed authored text file fails the whitespace check
- **THEN** release verification fails with the file and location

#### Scenario: Byte-preserved resource has upstream whitespace

- **WHEN** a changed resource is explicitly registered as byte-preserved and its current hash is verified
- **THEN** the authored-whitespace gate does not require normalization of that resource

### Requirement: Stable-contract release verification
Release verification SHALL validate package structure, schemas, hashes, links, licenses, safety boundaries, approved bytes, fixed public interfaces, and generated equality without treating documentation prose or diagram text as executable contracts.

#### Scenario: Stable product contract drifts
- **WHEN** a fixed command, Skill, wrapper, tool count, vendor admission, reviewed hash, approved tree, schema, license, safety exclusion, or generated artifact drifts
- **THEN** release verification SHALL fail

#### Scenario: Non-contract prose changes
- **WHEN** documentation headings, wording, Markdown IDs, diagram labels, or unordered field presentation change without altering a structured contract
- **THEN** release verification SHALL NOT fail solely because of that prose or ordering change

### Requirement: Current Contract Release Gate
A release SHALL be blocked until fresh packaged CLI journeys, generated Skills, Companion guidance,
canonical documentation and package verification all use the same current workspace contract.

#### Scenario: Legacy control-plane behavior remains published
- **WHEN** release verification finds a public `submit`, strict/adaptive runtime, migration, registry,
  ledger, receipt, Passport or generic Draft Patch authority
- **THEN** the release fails


### Requirement: Manual Acceptance Evidence Requires Natural Host Sessions

Manual release acceptance SHALL be produced by real Agent sessions on registered targets using
natural task prompts and SHALL satisfy the release gate's own evidence rules before it is
recorded. The dogfooding gate SHALL additionally require the init projection matrix to pass for
every registered target in `skills`, `commands` and `both` modes, including shared `agents`.
The natural behavior suite SHALL run on one selected runnable host, with two independent
human-reviewed passes per scenario. Technical readiness and fixture-based journeys SHALL NOT
satisfy a natural behavior item. A single-host result SHALL NOT certify untested hosts.

#### Scenario: Manual items stay unsigned without host evidence
- **WHEN** only automated technical journeys have completed
- **THEN** every manual dogfooding item SHALL remain unchecked
- **AND** the existing release gate SHALL continue to block authorization

#### Scenario: Static matrix and selected-host behavior satisfy the dogfooding gate
- **WHEN** every registered target passes all three init modes and the selected host passes the complete human-reviewed natural suite
- **THEN** this dogfooding release gate SHALL be satisfied
- **AND** no behavior verdict SHALL be inferred for other hosts

#### Scenario: Items may be recorded once the gate's evidence rules are met
- **WHEN** a manual item has host evidence that satisfies the release gate's rules
- **THEN** the item and the authorization state SHALL be updated according to those rules
- **AND** no fixed wording SHALL be required to remain unchanged merely to satisfy this requirement

#### Scenario: Manual evidence identifies its host, model and sessions
- **WHEN** a manual item is recorded
- **THEN** its evidence SHALL identify the target, host and model versions, the independent sessions, human corrections, resume attempts and successes, and the quality scores
- **AND** the checklist SHALL link the item to its declared scenario slug

#### Scenario: Checklist references resolve to declared scenarios
- **WHEN** the manual release checklist is validated
- **THEN** every manual item slug SHALL resolve to a scenario declared in `playbooks/dogfooding/scenarios.yaml`
- **AND** an unresolved slug SHALL fail validation

### Requirement: Stable Installation Does Not Preemptively Remove The CLI

Stable installation SHALL obtain the packed filename from npm metadata, replace without pre-uninstalling, handle supported platform executable conventions, and verify the actual installed CLI. Failure SHALL retain real diagnostics and SHALL NOT be represented as rollback or successful replacement.

#### Scenario: Replacement installation fails

- **WHEN** npm cannot install the new package
- **THEN** the installer fails without having issued an earlier uninstall and does not announce a successful installation

### Requirement: Pre-Live Reliability Acceptance Is Deterministic

Pre-live verification SHALL exercise material inspection, eligibility, recovery and distribution through existing tests, package journeys and all-target projection checks. Natural behaviour scenarios SHALL cover the new advisory paths without treating static checks as academic or live-host acceptance.

#### Scenario: Only deterministic acceptance has run

- **WHEN** package and static projection verification succeeds
- **THEN** real-host behaviour and academic acceptance remain unsigned

### Requirement: Shared review templates are framework resources

The framework SHALL own both review templates independently of vendor package
trees. CI SHALL verify reproducible browser builds. The installed registry
SHALL verify each shared template against a single SHA-256 digest.

#### Scenario: Browser-only change

- **WHEN** an author rebuilds a changed review page without changing a handoff
- **THEN** capability packages, registry entries and vendor audit records SHALL remain unchanged

#### Scenario: Pull request changes only the review frontend

- **WHEN** the merged pull request differs from its base only under `review-workspace/`
- **THEN** CI MAY omit converter checks and the documentation workflow MAY omit the website build
- **AND** CI SHALL still check template reproducibility, browser behavior and the installed package

#### Scenario: Template outputs are stale

- **WHEN** either assembled page differs from its committed HTML or recorded SHA-256
- **THEN** the template build check SHALL fail without rewriting the checkout

#### Scenario: Revision Master recovery

- **WHEN** board, strategy or round instructions expose the generic page for recovery
- **THEN** the active session asset SHALL remain `revision-master.html`
- **AND** the generic `index.html` SHALL remain available for existing workspaces

#### Scenario: Review resource integrity

- **WHEN** standalone or graph instructions expose a shared review resource
- **THEN** its path and digest SHALL identify the same installed file

#### Scenario: Installed template verification fails

- **WHEN** the digest file is missing or invalid, a template is missing or its bytes disagree with its digest
- **THEN** bundled registry validation SHALL fail

#### Scenario: External capability supplies its own page

- **WHEN** a capability outside the bundled registry declares a package-local review page
- **THEN** its resource path and integrity check SHALL use that package's file and manifest

### Requirement: Vendor-specific integration coverage runs once

CI SHALL run vendor-specific conversion, staging and profile combinations
once per candidate requiring vendor checks. Runtime tests SHALL retain
generic plugin behavior and representative CLI journeys.

#### Scenario: Runtime job runs without vendor maintenance

- **WHEN** a matrix cell runs only runtime or platform tests
- **THEN** its test suite SHALL work with only its own pinned inputs
- **AND** the full local suite SHALL still include the vendor tests

#### Scenario: Vendor profile and staging checks run

- **WHEN** the designated Linux job verifies vendors
- **THEN** it SHALL exercise the supported profile cases and real validators
- **AND** committing staged output SHALL preserve unrelated vendors' files

#### Scenario: Patent packages include their own offline pages

- **WHEN** the converter regenerates packages with local HTML tools
- **THEN** those tools SHALL retain their advisory, workflow-independent role
- **AND** generated packages SHALL match the reviewed deliveries
