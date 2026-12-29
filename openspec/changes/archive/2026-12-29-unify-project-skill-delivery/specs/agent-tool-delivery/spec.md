# Spec Delta

## REMOVED Requirements

### Requirement: Interactive And Detected Selection
**Reason**: Detection-based defaults can activate native integrations without an explicit host choice. Universal Project Selection retains interactive controls and Adapter selection.
**Migration**: Pass explicit tool IDs for fresh native setup. Keep existing workspace selections on refresh.

## ADDED Requirements

### Requirement: Universal Project Selection

Interactive initialization SHALL provide searchable Agent-tool selection
followed by optional literature-Adapter selection with catalog-backed guidance.

#### Scenario: First initialization offers universal delivery

- **WHEN** no tool configuration exists and a TTY is available
- **THEN** only `agents` SHALL be preselected for fresh init without an explicit tool expression
- **AND** the picker SHALL explain shared discovery and allow opting into native integrations or clearing the selection

#### Scenario: Optional Adapter choices are presented

- **WHEN** Agent-tool selection completes in an interactive init
- **THEN** the CLI SHALL present `zotero-library` unselected by default
- **AND** its description SHALL identify the seven-Skill bundle, require Zotero with `zotero-agents`, and link to `https://github.com/leike0813/zotero-agents`

#### Scenario: Interactive controls remain visible and cancellable

- **WHEN** an interactive selector is open
- **THEN** navigation, selection, confirmation, and cancellation controls SHALL be displayed below the choices
- **AND** `Ctrl+C` SHALL terminate initialization without writing workspace files

#### Scenario: Non-interactive selection is deterministic

- **WHEN** no TTY is available
- **THEN** explicit `--tools` SHALL take precedence, fresh init without it SHALL select only `agents` regardless of detection, and existing workspaces SHALL retain their selection including an empty selection
- **AND** Adapter selection SHALL default to none unless `--literature-adapters` is supplied

#### Scenario: Shared directories do not identify a host
- **WHEN** only a shared Skill directory exists
- **THEN** detection SHALL NOT infer Codex or another native host from that directory
- **AND** accepting the universal default SHALL install no native commands, rules, profiles or hooks
- **AND** strict inspection SHALL NOT warn about missing native guard support for the universal target

#### Scenario: Refresh adds a native integration
- **WHEN** a configured workspace runs update with explicit host IDs
- **THEN** the selection SHALL retain existing targets and add the requested hosts once
- **AND** explicit `--tools none` SHALL clear the selection

## MODIFIED Requirements

### Requirement: Shared Project Skill Root
Whenever one or more selected targets require Skill delivery, ResearchSpec SHALL plan one project-local `.agents/skills` tree with one ResearchSpec marker and one managed copy of each required Skill per distinct compatibility root. Shared ownership SHALL remain independent of host selection order.

#### Scenario: Shared target is written once
- **WHEN** both Codex and `agents` are selected
- **THEN** one `.agents/skills` tree and one ownership marker SHALL be planned
- **AND** removing either selection SHALL preserve the shared Skill files while the other remains selected

#### Scenario: A host requires its own directory
- **WHEN** Kimi and a shared reader receive Skills with the Zotero Adapter selected
- **THEN** both .agents/skills and .kimi-code/skills SHALL contain Navigate and the seven Adapter Skills with matching package contents and executable modes
- **AND** no other shared directory contents SHALL be copied or linked

#### Scenario: Commands and fallback coexist
- **WHEN** commands delivery selects a command-capable host and a Skill-only host
- **THEN** the former SHALL receive its wrapper and the latter SHALL trigger shared Skill delivery
- **AND** native integrations SHALL follow explicit host selection independently of shared file ownership

#### Scenario: No Skill consumer remains
- **WHEN** the selection is none or commands delivery selects only command-capable hosts
- **THEN** no shared or compatibility Skill files or marker SHALL be planned for installation
- **AND** only safely removable managed files no longer needed SHALL be retired

## ADDED Requirements

### Requirement: Shared Skill reconciliation
Refresh SHALL reconcile existing v1 installations by validated destination and source within the projection transaction, preserving configured intent and user files.

#### Scenario: Existing installations converge
- **WHEN** a workspace with unchanged Codex-owned shared files or host-specific Skills is refreshed
- **THEN** shared files and marker SHALL acquire stable agents ownership without changing selected tools
- **AND** required compatibility copies SHALL remain and obsolete unmodified managed copies SHALL retire only after replacement succeeds
- **AND** an identical second refresh SHALL require no Skill or marker changes

#### Scenario: Conflicting destination
- **WHEN** a required destination contains an unowned file or a locally modified managed file
- **THEN** ordinary refresh SHALL report the conflict and preserve that file and its prior working installation
- **AND** dry-run SHALL report the same conflict without making changes

#### Scenario: Replacement fails
- **WHEN** a write fails during the migration
- **THEN** rollback SHALL preserve the previous configuration, ownership evidence and managed files without following symlinks
