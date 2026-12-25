# Procedure Material Inspection Specification

## Purpose

Provide bounded, optional material facts for standalone Procedure inputs and deliverables while preserving ordinary research as stateless, open-world Agent work.

## Requirements

### Requirement: Explicit Optional Material Bindings

Standalone instructions SHALL accept an optional YAML/JSON payload with optional inputs and outputs arrays. Inputs SHALL contain a role with either a project-relative ordinary file path or an inline value; outputs SHALL contain a role and ordinary file path. Omitted arrays SHALL remain uninspected, and explicit empty arrays SHALL be inspected for declared missing roles.

#### Scenario: Inline material is supplied

- **WHEN** instructions receive an inline input and a planned output path
- **THEN** the packet carries that explicit context without requiring a material file or checking that a planned output already exists

#### Scenario: No material payload is supplied

- **WHEN** a caller requests standalone instructions without a payload
- **THEN** activation remains available without a material-check prerequisite

### Requirement: Material Inspection Reports Facts Without Permission

Material inspection SHALL report declared missing, duplicate and undeclared roles, path safety, file kind and readability. Findings SHALL be non-blocking by default, and strict checking SHALL affect only the requested check's exit result. Inspection SHALL NOT certify semantic adequacy, authorize execution or create standalone workflow state.

#### Scenario: Required material is absent

- **WHEN** explicit inputs omit a declared required role
- **THEN** inspection identifies that role and preserves the ability to load standalone instructions

#### Scenario: No manifest declares roles

- **WHEN** the Procedure has no input/output manifest
- **THEN** inspection reports that the declaration scope is unknown and still inspects explicitly supplied paths

### Requirement: Inspection Is Bounded And Static

Inspection SHALL inspect only explicit bindings and reuse existing project path protections. It SHALL NOT traverse directory contents, hash or lifecycle-manage deliverables, execute validators or tools, contact services, or write project files. Output inspection SHALL verify actual returned files; activation SHALL treat output bindings as planned locations.

#### Scenario: Unsafe or missing output is returned

- **WHEN** an explicit output escapes the project, contains a symlink, or is absent
- **THEN** inspection reports the affected role/path without reading outside the safe project scope or writing state

### Requirement: Location guidance preserves explicit bounded inspection

For explicitly supplied bindings, the CLI SHALL distinguish planned destinations from delivered file facts and reuse project-relative safety and symlink protections. Nonstandard safe directory names alone SHALL NOT block work. Normal standalone inspection SHALL remain optional and advisory. A coordinator SHALL NOT describe missing, inaccessible, out-of-scope or unsafe required outputs as verified complete.

#### Scenario: Planned path is new

- **WHEN** an ordinary output is planned in an authorized existing project subtree
- **THEN** planning permits a future file, delivery checks the actual returned file, and neither action scans siblings or confers permission

#### Scenario: Unsafe or missing output

- **WHEN** an explicitly inspected required output is missing at delivery, traverses a symlink, escapes the project or points into researchspec
- **THEN** ordinary inspection identifies the role and error, strict mode fails the requested check, and the coordinator reports partial results or repairs the issue
- **AND** formal advance retains required-role, safe-path and capability validation without treating an ordinary inspection as graph completion
