## ADDED Requirements

### Requirement: Distinguish a requested action from its subject

Offline and hybrid Procedure discovery SHALL use complete bilingual action cues to distinguish an operation from a topic-only match. Explicit Procedure identity SHALL retain first priority. A single shared topic or input SHALL NOT establish a complete action match.

#### Scenario: Collect existing figures
- **WHEN** a user asks to relocate existing figures while preserving manuscript links
- **THEN** workspace organization ranks ahead of generating new figures in both modes

#### Scenario: Write up existing methods
- **WHEN** a user requests drafting the Methods section from lab notes
- **THEN** manuscript drafting ranks ahead of designing a new methodology in both modes

#### Scenario: A topic alone is insufficient
- **WHEN** a request asks to generate a new figure or design a research method
- **THEN** mentioning figures or methods alone does not promote file relocation or manuscript drafting as a complete action
