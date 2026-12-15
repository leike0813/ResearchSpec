# Spec Delta

## MODIFIED Requirements

### Requirement: Immutable Zotero Bundle Admission

The offline package converter SHALL convert only the approved immutable Zotero bundle at commit
`ab2b3a7132e6192275aeb3816ab8d66738f53886` and tag
`host-bridge/hbrs-4941ab678f4af83ec61ecda8`. Admission SHALL validate the
complete source tree, release set, seven Skill identities, runtime assets,
runner/output-schema assets, dependencies, licenses, provenance and reviewed
hashes before generation.

#### Scenario: Approved release is admitted

- **WHEN** the local submodule exactly matches the approved commit and release
- **THEN** admission SHALL validate all release, Host Bridge v2 protocol, CLI
  schema v5, build, command-catalog, content, dependency, runtime and
  runtime-metadata identities
  recorded by the immutable audit
- **AND** component-local bundle, CLI and Skill versions SHALL remain
  independent identities

#### Scenario: Source or published bytes drift

- **WHEN** the pinned source is dirty or any admitted identity, file, tree,
  content digest, binary, runner, schema, checksum, license, notice or
  derivation value differs
- **THEN** conversion SHALL fail before committing generated output

#### Scenario: Upstream publication metadata differs

- **WHEN** external release publication metadata differs from the admitted Git
  commit and reviewed release set
- **THEN** admission SHALL rely only on the checked-in immutable audit
- **AND** it SHALL NOT contact the network during normal checking


## ADDED Requirements

### Requirement: Consistent Zotero adaptation

Both sources SHALL preserve the same project-local runtime guidance, licenses, provenance, opaque metadata and catalog authority.

#### Scenario: A new stable bundle is selected
- **WHEN** an online release passes validation
- **THEN** the projected Skills SHALL exclude upstream installers and provider settings and identify the actual release without claiming local manual review
