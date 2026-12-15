# Spec Delta

## ADDED Requirements

### Requirement: Offline reuse of an online Zotero release

Delivery SHALL retain verified inputs for a distinct online release under project-local managed ownership and record their identity in the installation manifest.

#### Scenario: Offline update adds an Agent tool
- **WHEN** update retains the online selection
- **THEN** the same release SHALL supply the runtime, profile and every selected Skill projection without network access

#### Scenario: Cached inputs are damaged
- **WHEN** retained inputs cannot be verified during offline reuse
- **THEN** update SHALL report the problem without silently downgrading or mixing releases

#### Scenario: Deselection
- **WHEN** the Adapter is deselected
- **THEN** clean managed retained assets SHALL be retired under the same ownership protections as other Adapter files
