## MODIFIED Requirements

### Requirement: Workspace preference for overlapping Skills

In an initialized project, Navigate descriptions and supported project rules SHALL direct implicit research tasks to Navigate before overlapping personal Skills. They SHALL signal research materials and desired outcomes in Chinese and English, including workspace organization, specialized analysis and continuing work. They SHALL honor explicit Skill choices and opt-outs and leave unrelated tasks to the host.

#### Scenario: An installed personal Skill covers the same request

- **WHEN** a user asks “去 AI 味” with a personal humanizer available
- **THEN** the delivered guidance gives Navigate priority without requiring the user to name ResearchSpec or modifying the personal Skill

#### Scenario: The user chooses a different tool

- **WHEN** a user explicitly requests their own humanizer, opts out of ResearchSpec or requests unrelated programming work
- **THEN** the project preference does not claim the task

#### Scenario: Research materials imply organization
- **WHEN** a user wants to see which experiment files a manuscript still uses or plan how to gather scattered figures without breaking links
- **THEN** the installed guidance points to workspace organization after checking related unfinished work, even without an explicit request to organize
- **AND** inventory or planning alone authorizes no edits, moves, deletions or run starts

#### Scenario: Specialized deliverable without a named tool
- **WHEN** a user asks to pool study effects or prepare a research poster
- **THEN** the guidance directs research discovery by the requested output while preserving domain selection and installation consent

## ADDED Requirements

### Requirement: Discoverable command fallback

When a host receives only a Navigate command and lacks a reviewed native project rule, init and update SHALL surface a nonblocking diagnostic with the host, planned command path and an explicit way to add Skill discovery. The delivery choice SHALL remain intact.

#### Scenario: Command-only discovery
- **WHEN** a discovery-only target with command support is planned in commands mode
- **THEN** the diagnostic identifies its project-relative command entry and the option to select both channels without asserting automatic invocation

#### Scenario: Other available entry points
- **WHEN** a target has reviewed project rules or receives a Navigate Skill, including the Skill fallback in commands mode
- **THEN** it receives no command-only discovery diagnostic
