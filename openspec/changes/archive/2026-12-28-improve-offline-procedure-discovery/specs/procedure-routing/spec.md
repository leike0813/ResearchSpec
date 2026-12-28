## ADDED Requirements

### Requirement: Bilingual offline discovery of material and deliverable tasks

Offline Procedure discovery SHALL use bilingual concepts to surface matching candidates for research file inventory, relocation with link preservation and specialist deliverables without requiring internal identifiers. A mixed-language request MAY express the parts of a concept in different positions. A generic fragment alone SHALL NOT imply the whole compound.

#### Scenario: Trace and reorganize research files
- **WHEN** a user asks which experiment files a paper still uses or how to collect existing figures without breaking manuscript links
- **THEN** the default offline page includes workspace organization without requiring semantic search or an Agent rewrite

#### Scenario: Distinguish partial cues
- **WHEN** the query only mentions producing a new figure
- **THEN** the reference to a figure alone does not supply evidence of relocating files

#### Scenario: Discover a specific output
- **WHEN** a user requests a conference poster or a grading rubric in Chinese
- **THEN** the corresponding specialist Procedure appears on the default offline page with its existing selection conditions
