# Spec Delta

## ADDED Requirements

### Requirement: Zotero installation source reporting

Bootstrap SHALL report the resolved source, release set and component versions for a selected Zotero adapter in text and JSON.

#### Scenario: Fallback after a failed lookup
- **WHEN** the packaged snapshot replaces a failed online candidate
- **THEN** the result SHALL distinguish fallback from a matching packaged release and include a bounded reason

#### Scenario: Interactive lookup
- **WHEN** init fetches an online bundle
- **THEN** progress SHALL be visible without corrupting machine-readable output
