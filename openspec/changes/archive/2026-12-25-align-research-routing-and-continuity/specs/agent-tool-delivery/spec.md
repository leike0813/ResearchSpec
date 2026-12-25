## MODIFIED Requirements

### Requirement: Project Research Entry Agreement

Every registered target SHALL describe its documented project-entry mechanism or an explicit discovery-only fallback. Selected targets with a supported mechanism SHALL receive a concise research task agreement independently of skills, commands or both delivery mode. The agreement SHALL reference only delivered entry assets and SHALL NOT add model configuration or runtime permissions.

#### Scenario: Commands mode receives an agreement
- **WHEN** a command-capable host selects commands delivery
- **THEN** its agreement references the delivered Navigate command rather than an absent Navigate Skill

#### Scenario: Commands-only work receives the current Navigate contract
- **WHEN** the selected host receives only the Navigate command entry
- **THEN** that entry exposes the canonical Navigate execution guidance including current continuity and collaboration rules
- **AND** it does not depend on an uninstalled Skill or unavailable Skill-relative reference

#### Scenario: Native rule support is not verified
- **WHEN** a registered target has no reviewed project-rule mapping
- **THEN** it retains its existing discovery entry and reports native-rule support as unverified without writing a guessed rule path

#### Scenario: Installed entry reaches current research guidance
- **WHEN** a supported host enters research through an installed Skill, command or supported fallback
- **THEN** it reaches the same context-first, scope-aware choice of ordinary work or confirmed graph, update duties and explicit opt-out
- **AND** installation does not create research content, confer consent or certify host invocation
