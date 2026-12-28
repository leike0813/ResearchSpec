## ADDED Requirements

### Requirement: Read-only discovery replay

The maintainer runner SHALL replay original prompts from the development partition offline by default. Holdout selection and hybrid comparison MUST each be explicit. It SHALL validate the selected dataset against current identifiers before searching. It MUST NOT start a host, install or repair resources, or write workspace state.

#### Scenario: Invalid target
- **WHEN** a selected group names an unknown Procedure or invalid profile entry
- **THEN** evaluation fails before producing a score and identifies the invalid group

#### Scenario: Behavior-only case
- **WHEN** a group describes only a host action
- **THEN** no search is performed for it and its behavior remains unobserved

### Requirement: Auditable scores and paired comparison

The runner SHALL expose a summary and machine-readable records with catalog identity, partition, prompt identity and text, requested and effective modes, fallback reason when present, first page, target ranks and timing. Only single-step retrieval cases SHALL contribute to top-k scores, including empty lists as misses. Profile and composition clues SHALL remain separate.

#### Scenario: Unequal group sizes
- **WHEN** single-step groups have different numbers of prompts
- **THEN** the report distinguishes per-expression hit rates at 1, 3, 5 and 10 from equal-weight group averages and breaks out expression variants

#### Scenario: Partial semantic outage
- **WHEN** some hybrid requests fall back
- **THEN** the paired comparison includes only successful pairs, lists first-page gains and losses, and separately reports fallback reasons and first-page agreement with offline results
