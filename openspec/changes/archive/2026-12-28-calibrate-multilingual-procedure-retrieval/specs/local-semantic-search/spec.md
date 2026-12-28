## ADDED Requirements

### Requirement: Cross-script semantic discovery

For a request containing Han characters without support for the leading lexical matches in the raw semantic candidates, semantic retrieval SHALL reduce the effect of common background similarity in mixed-script catalogs. It SHALL use only the current public catalog, its vectors and the bounded local query embedding. Results SHALL remain comparable across groups within the query and independent of catalog input order.

#### Scenario: Existing agreement
- **WHEN** at least one of the first five available lexical matches appears among the raw semantic candidates
- **THEN** the original semantic ranking and similarity scores are preserved

#### Scenario: Unrelated entries share a script
- **WHEN** a group of unrelated entries shares a strong script component with a Han request and an entry in the other group carries the distinguishing task signal
- **THEN** the matching cross-script entry can outrank the unrelated entries without a lexical match or a second inference

#### Scenario: Insufficient comparison data
- **WHEN** either script group has fewer than two entries, a centered vector has no direction, or the query contains no Han characters
- **THEN** semantic search retains unadjusted cosine similarity and the existing deterministic tie break

#### Scenario: Existing cache
- **WHEN** a valid index has already been prepared for the same catalog and model
- **THEN** the query reuses it without modifying the index or fetching resources
