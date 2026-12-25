## ADDED Requirements

### Requirement: Location guidance preserves explicit bounded inspection

For explicitly supplied bindings, the CLI SHALL distinguish planned destinations from delivered file facts and reuse project-relative safety and symlink protections. Nonstandard safe directory names alone SHALL NOT block work. Normal standalone inspection SHALL remain optional and advisory. A coordinator SHALL NOT describe missing, inaccessible, out-of-scope or unsafe required outputs as verified complete.

#### Scenario: Planned path is new
- **WHEN** an ordinary output is planned in an authorized existing project subtree
- **THEN** planning permits a future file, delivery checks the actual returned file, and neither action scans siblings or confers permission

#### Scenario: Unsafe or missing output
- **WHEN** an explicitly inspected required output is missing at delivery, traverses a symlink, escapes the project or points into researchspec
- **THEN** ordinary inspection identifies the role and error, strict mode fails the requested check, and the coordinator reports partial results or repairs the issue
- **AND** formal advance retains required-role, safe-path and capability validation without treating an ordinary inspection as graph completion
