## ADDED Requirements

### Requirement: Strong lexical alternatives in the first five hybrid results

When the offline leader already ranks in the hybrid top five or matches a declared intent, successful hybrid search SHALL promote a leading offline alternative from the lower half of the default page into the first five when a substantially weaker overlapping result there can yield its position. This adjustment SHALL preserve the existing first result, the semantic leader, candidates already in the offline top five within the prefix, the default page membership and all match evidence.

#### Scenario: A leading alternative is obscured by weak overlap
- **WHEN** the offline leader is already in the hybrid top five or matches a declared intent
- **AND** one of the first two offline results ranks sixth through tenth and a result in positions two through five occurs in both branches, ranks outside the offline top five, is not the semantic leader and has at most two thirds of that alternative's lexical score
- **THEN** the higher priority eligible offline alternative exchanges positions with an eligible weaker result
- **AND** the other results retain their positions for that exchange

#### Scenario: No suitable overlap
- **WHEN** no eligible weaker overlap is available in the first five
- **THEN** the existing hybrid order is preserved

#### Scenario: Topic overlap without intent support
- **WHEN** the offline leader is outside the hybrid top five and matches no declared intent
- **THEN** neither offline leader is advanced by this adjustment
