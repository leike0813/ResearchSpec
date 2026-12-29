# Spec Delta

## ADDED Requirements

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
