# Spec Delta

## ADDED Requirements

### Requirement: Prepare review from installed instructions
Review instructions SHALL expose a runnable preparation tool with a concise capability description, supported inputs, structured results and a separate launch step. Preparation SHALL work in a CLI-only project without package resolution by the caller or script authoring.

#### Scenario: An author chooses browser annotation
- **WHEN** a coordinator supplies a manuscript and relevant local sources after browser selection
- **THEN** preparation retains a fresh validated snapshot and reports its path, template and launch inputs without starting a service or assuming network consent
- **AND** a manuscript without proposed edits has no fabricated review items

#### Scenario: A reference is unavailable
- **WHEN** a converter keeps unrendered content
- **THEN** the preparation result identifies affected blocks and limitations without printing the full manuscript

#### Scenario: Invalid request
- **WHEN** input is unsupported, missing, outside the permitted root or incompatible with the selected mode
- **THEN** preparation returns a structured error without publishing a usable snapshot or overwriting prior work

### Requirement: Preserve explicit review material
Preparation SHALL support verified bilingual groups, annotation candidates, humanization plans and verified candidate comparisons through the existing contracts.

#### Scenario: Bilingual handoff
- **WHEN** the coordinator inspects block identities and supplies ordered groups for the two documents
- **THEN** the snapshot preserves both languages and the supplied alignment and rejects missing or duplicated blocks

#### Scenario: Candidate with existing feedback
- **WHEN** the coordinator supplies a typed candidate or plan
- **THEN** the prepared review retains the original item evidence and validates supplied display locations
