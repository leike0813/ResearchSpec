# Spec Delta

## ADDED Requirements

### Requirement: Model Downloads Have A Verified Backup

During explicit hybrid preparation, ResearchSpec SHALL initially prefer the pinned upstream over a project-owned backup of the same revision. It SHALL verify byte counts and SHA-256 digests before publishing a model to the shared cache. Each file MAY be attempted once per source within the same preparation deadline.

#### Scenario: The upstream route fails

- **WHEN** a source returns an HTTP or transport error, stalls without data, or delivers a file that fails verification
- **THEN** preparation discards the incomplete file and attempts the other source within the remaining budget
- **AND** later files prefer the source that last delivered a verified file

#### Scenario: Neither source delivers a verified file

- **WHEN** both sources fail within the shared preparation deadline
- **THEN** preparation reports the affected file and the failure categories for the sources attempted
- **AND** the workspace retains hybrid preference and uses offline discovery without publishing the incomplete model

#### Scenario: The shared deadline expires during transfer

- **WHEN** the preparation deadline expires during a model transfer
- **THEN** preparation reports the affected file and the deadline failure, and the workspace uses offline discovery without publishing the incomplete model

#### Scenario: The pinned model is already prepared

- **WHEN** the shared cache already contains a usable model for the current revision
- **THEN** preparation reuses the cached model without downloading it from either source
