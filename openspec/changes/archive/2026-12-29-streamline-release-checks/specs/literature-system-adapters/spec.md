## MODIFIED Requirements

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
