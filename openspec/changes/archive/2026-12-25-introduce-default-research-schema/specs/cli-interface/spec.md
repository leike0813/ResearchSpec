## MODIFIED Requirements

### Requirement: Runtime Inspection And Packing Match The Typed Catalog

`instructions` SHALL accept graph, change, procedure and `spec:<id>` selectors. `show` SHALL accept profile, run, node, change, procedure and `schema:academic-research` selectors. Research Schema and spec selectors are bounded read interfaces with no workflow mutation or activation authority. Pack scopes SHALL remain unchanged and exclude ordinary external deliverables.

#### Scenario: Procedure instructions are requested
- **WHEN** a caller requests `instructions procedure:<id>` in a current workspace
- **THEN** the CLI returns one standalone activation packet

#### Scenario: Procedure metadata is requested
- **WHEN** a caller requests `show procedure:<id>`
- **THEN** the CLI returns bounded catalog metadata without activating it

#### Scenario: Change instructions are requested
- **WHEN** a caller requests `instructions change:<id>`
- **THEN** the CLI returns one bounded read-only change action packet

#### Scenario: Unsupported show selector is supplied
- **WHEN** a caller supplies an unsupported selector to `show`
- **THEN** the CLI returns catalog-backed usage guidance and performs no write

#### Scenario: One owner is packed
- **WHEN** a caller packs `run:<id>` or `change:<id>`
- **THEN** the archive contains only ResearchSpec-owned files for that owner

#### Scenario: Discover then inspect a spec
- **WHEN** the caller requests `show schema:academic-research` then `instructions spec:claims`
- **THEN** the first response lists identities, purposes and usage cues for four specs, and the second returns only claims guidance, its path and template without bulk loading project content into the response

#### Scenario: Unknown research definition
- **WHEN** a schema or spec ID is unknown or contains a path
- **THEN** the CLI returns a structured selector error without reading a caller-specified definition, writing files or changing the active schema
