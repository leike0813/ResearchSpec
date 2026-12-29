# Spec Delta

## ADDED Requirements

### Requirement: ARSU parity follows maintained capabilities

ARSU SHALL bind the reviewed parity rows for its maintained capabilities and
the shared thresholds. Repeating records and baseline generation for an
unchanged anchor SHALL preserve its bytes and creation time.

#### Scenario: Independent parity changes

- **WHEN** only a capability outside the maintained set changes in the parity report
- **THEN** the ARSU records and manifest SHALL remain unchanged

#### Scenario: A maintained row changes without affecting average coverage

- **WHEN** an audited parity row changes or disappears
- **THEN** the current anchor check SHALL fail
