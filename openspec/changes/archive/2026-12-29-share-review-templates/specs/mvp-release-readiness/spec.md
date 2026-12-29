# Spec Delta

## ADDED Requirements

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
