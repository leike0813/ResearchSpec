## ADDED Requirements

### Requirement: Colloquial Chinese action discovery

Offline and hybrid Procedure retrieval SHALL recognize ordered Chinese cues for research tasks even when a cue spans multiple word segments. A word boundary introduced by the segmenter SHALL NOT alone suppress an otherwise complete Chinese action. Separate sentences SHALL NOT jointly establish such an action.

#### Scenario: Request evidence checking without technical terms
- **WHEN** a user asks whether the original source supports a particular statement
- **THEN** the first page includes a claim faithfulness check in both modes

#### Scenario: Distinguish screening from writing
- **WHEN** a user asks which titles and abstracts merit reading the full text
- **THEN** screening ranks ahead of abstract generation in both modes

#### Scenario: Do not combine unrelated requests
- **WHEN** separate Chinese sentences each supply only part of an operation
- **THEN** the fragments do not jointly trigger complete-action priority
