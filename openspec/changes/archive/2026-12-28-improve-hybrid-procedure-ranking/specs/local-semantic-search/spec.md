## ADDED Requirements

### Requirement: Hybrid first-page representation

For natural language queries with successful hybrid retrieval, the default ten results SHALL include the first two available offline candidates and the highest ranked valid semantic candidate. A candidate appearing in both lists SHALL occur once and retain evidence from both. Explicit Procedure IDs and selectors SHALL retain first priority. Page size SHALL NOT affect the underlying order.

#### Scenario: Weak overlap would hide a leading result
- **WHEN** several lower-ranked matches appear in both lists and would displace the strongest single-source matches from the default page
- **THEN** the default page still includes the two leading offline matches and the leading valid semantic match, when available
- **AND** subsequent pages retain the displaced candidates without duplicates

#### Scenario: Shared and missing candidates
- **WHEN** the semantic leader also appears among the offline leaders or one list is empty
- **THEN** the remaining places are filled in fused order from available candidates
- **AND** a shorter page request returns a prefix of the same order
