## ADDED Requirements

### Requirement: Local inference over inherited pipes

A local CPU encoder SHALL exchange bounded requests and results via inherited pipes without requiring network access, workspace writes, or additional host permissions. The existing deadline and structured fallback SHALL still apply.

#### Scenario: Standard descriptors are available
- **WHEN** the host permits reads and writes on the inherited descriptors but the runtime cannot use socket-backed standard streams
- **THEN** a query with a working local model and index returns a hybrid result

### Requirement: Preserve strong Chinese lexical evidence

For requests containing Han characters without Latin script, hybrid discovery SHALL retain the first nine available lexical candidates and a leading semantic candidate within the default ten. For requests containing Han characters, a decisive lexical lead SHALL be eligible for first place even when several incidental matches occur in both branches. Evidence and explicit identity priority SHALL be preserved.

#### Scenario: Strong lexical lead with incidental overlap
- **WHEN** a Chinese request has a clear lexical leader and weaker terms match many semantic results
- **THEN** the strong lexical candidate can lead the page while the semantic leader remains visible

#### Scenario: No lexical evidence
- **WHEN** only semantic results are available
- **THEN** the hybrid result preserves their similarity ordering

#### Scenario: Two strong offline alternatives
- **WHEN** both leading offline matches have substantially stronger lexical evidence than the highest ranked overlapping match
- **THEN** hybrid discovery SHALL prioritize the stronger lexical alternatives without dropping the semantic leader from the default page
