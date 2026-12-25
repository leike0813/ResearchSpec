## MODIFIED Requirements

### Requirement: Current Bootstrap Options

`init` and `update` SHALL accept `--literature-adapters <ids>` alongside tool
selection while exposing no runtime-profile, runtime-migration, rollback or runtime
plan-hash option.

#### Scenario: Adapter expression is supplied

- **WHEN** a caller supplies `--literature-adapters none`, `all`, or comma-separated catalog IDs
- **THEN** the CLI SHALL normalize and validate the selection
- **AND** `all` or `none` mixed with explicit IDs SHALL return a usage error

#### Scenario: Update option is omitted

- **WHEN** update runs without `--literature-adapters`
- **THEN** it SHALL preserve the configured Adapter selection

#### Scenario: Removed option is supplied

- **WHEN** a user supplies `--profile`, `--migrate-runtime`, `--rollback` or a runtime expected-plan option
- **THEN** the CLI SHALL reject the option without modifying the workspace

#### Scenario: Dedicated workspace conversion
- **WHEN** a user selects `update --migrate-workspace`
- **THEN** the CLI SHALL separate conversion from selection changes and reject conflicting options without writes
- **AND** `init` SHALL reject this option

### Requirement: Unsupported Workspace Is Zero-Write
Every ordinary command SHALL stop before planning or performing writes to old or unknown workspaces. Only explicit workspace conversion or recovery may handle a recognized historical source. Unknown formats always remain read-only.

#### Scenario: Update sees an old workspace
- **WHEN** ordinary `update` without explicit migration encounters old `runs/current` authority
- **THEN** it returns an unsupported-format error and leaves all bytes unchanged

#### Scenario: Ordinary confirmation does not opt into conversion
- **WHEN** an old project receives `update --yes`
- **THEN** it returns workspace_unsupported without touching the project

## ADDED Requirements

### Requirement: Explicit migration preview and execution
`update --migrate-workspace` SHALL preview by default, require explicit `--yes` for execution and give `--dry-run` precedence. Human and JSON results SHALL identify the source, destination, backup location, action counts, preserved history, blockers and next step, with individual file details confined to structured diagnostics.

#### Scenario: Preview without a functioning host
- **WHEN** a user passes `--migrate-workspace --dry-run --yes --json` to update on a recognized old workspace
- **THEN** one preview envelope is returned without installation, network access, staging, backup or other writes

#### Scenario: Confirmed conversion
- **WHEN** the user explicitly executes `update --migrate-workspace --yes` against a supported source
- **THEN** the CLI performs only the validated conversion and reports verified completion or actionable failure

#### Scenario: Already current
- **WHEN** explicit migration targets a valid schema "2" workspace without pending recovery
- **THEN** it reports that no conversion is needed and leaves all bytes unchanged
