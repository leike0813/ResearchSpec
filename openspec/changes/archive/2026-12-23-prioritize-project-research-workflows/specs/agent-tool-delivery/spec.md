## ADDED Requirements

### Requirement: Workspace preference for overlapping Skills

In an initialized project, Navigate descriptions and supported project rules SHALL direct implicit research tasks to Navigate before overlapping personal Skills. They SHALL honor explicit Skill choices and opt-outs and leave unrelated tasks to the host.

#### Scenario: An installed personal Skill covers the same request
- **WHEN** a user asks “去 AI 味” with a personal humanizer available
- **THEN** the delivered guidance gives Navigate priority without requiring the user to name ResearchSpec or modifying the personal Skill

#### Scenario: The user chooses a different tool
- **WHEN** a user explicitly requests their own humanizer, opts out of ResearchSpec or requests unrelated programming work
- **THEN** the project preference does not claim the task
