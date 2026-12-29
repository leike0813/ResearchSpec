# Spec Delta

## MODIFIED Requirements

### Requirement: Complete Agent Tool Registry

ResearchSpec SHALL maintain one registry of selectable project targets.

#### Scenario: All selects every registered tool

- **WHEN** a user supplies `--tools all`
- **THEN** the selection SHALL include exactly `amazon-q`, `antigravity`, `auggie`, `bob`, `claude`, `cline`, `codeartsagent`, `codex`, `devin`, `forgecode`, `codebuddy`, `continue`, `costrict`, `crush`, `cursor`, `factory`, `gemini`, `github-copilot`, `hermes`, `iflow`, `junie`, `kilocode`, `kimi`, `kiro`, `lingma`, `vibe`, `oh-my-pi`, `opencode`, `pi`, `qoder`, `qwen`, `rovodev`, `roocode`, `trae`, `zcode`, `minimax-code`, `command-code`, `amp`, and `agents`. `windsurf` resolves to `devin`

#### Scenario: Tool expressions are validated

- **WHEN** a user supplies a comma-separated tool expression
- **THEN** IDs SHALL be normalized and deduplicated
- **AND** `all` or `none` mixed with explicit IDs SHALL return a usage error

### Requirement: Current Tool Catalog
The catalog SHALL contain exactly 39 current tools, preserve `windsurf` as an alias for `devin`, and describe client scope, project Skill roots, legacy Skill roots, detection paths, and command capability from one source of truth.

#### Scenario: Catalog expressions resolve current IDs
- **WHEN** a user selects `windsurf` or `all`
- **THEN** `windsurf` SHALL resolve to `devin` and `all` SHALL resolve to exactly the 39 catalog IDs

### Requirement: Codex And Kimi Migration

Codex SHALL use `.agents/skills`. Kimi SHALL also receive `.kimi-code/skills` until verified for shared-only delivery.
Known ResearchSpec files under `.codex/skills` and `.kimi/skills` MAY be migrated
after replacement projection; custom files, configuration, drift, symlinks and
unknown paths SHALL be preserved. Allowlisted historical Codex prompts under
`$CODEX_HOME/prompts` MAY be removed only after the replacement Skill exists.

#### Scenario: Kimi moves to the shared root
- **WHEN** Kimi qualifies for shared-only delivery
- **THEN** `.kimi-code/skills` SHALL become a historical destination with the same migration protections as `.kimi/skills`

#### Scenario: Legacy prompt cleanup is explicit outside a TTY

- **WHEN** a non-interactive invocation would write Codex prompts
- **THEN** only allowlisted historical ResearchSpec prompt names SHALL be considered
- **AND** cleanup SHALL be deferred unless `init`, `--force`, `--yes`, or an interactive confirmation authorizes it

#### Scenario: Project deselection does not delete shared prompts

- **WHEN** one project removes Codex from its selected tools
- **THEN** shared-global Codex prompts SHALL NOT be deleted

### Requirement: Shared Project Skill Root
Whenever one or more selected targets require Skill delivery, ResearchSpec SHALL plan one project-local `.agents/skills` tree with one ResearchSpec marker and one managed copy of each required Skill per distinct compatibility root. Shared ownership SHALL remain independent of host selection order.

#### Scenario: Shared target is written once
- **WHEN** both Codex and `agents` are selected
- **THEN** one `.agents/skills` tree and one ownership marker SHALL be planned
- **AND** removing either selection SHALL preserve the shared Skill files while the other remains selected

#### Scenario: A host requires its own directory
- **WHEN** a Kimi installation that still requires a compatibility copy and a shared reader receive Skills with the Zotero Adapter selected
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

#### Scenario: A compatibility copy becomes unnecessary
- **WHEN** a client has verified project discovery of the complete shared package without its dedicated root
- **THEN** its selected identity and native files SHALL remain independent of its shared Skill destination
- **AND** a refresh SHALL retire only unchanged managed copies after successful replacement and preserve any root still required by another consumer
- **AND** an unverified client SHALL retain its compatibility copy

### Requirement: Supported Hosts Receive Managed Native Procedure Profiles

ResearchSpec SHALL install researchspec-executor and researchspec-reviewer together only for selected hosts with reviewed project role formats and tool permissions. Each profile SHALL use the host's project-local native format, SHALL omit a fixed model unless the host has a documented inherited-model value, and SHALL receive the strongest host-native restriction available against shell use, user questioning, and nested delegation.

#### Scenario: All supported adapters are selected
- **WHEN** installation reconciliation selects all supported adapters
- **THEN** it plans two managed role definitions per adapter
- **AND** Vibe additionally receives one managed prompt body per role
- **AND** each generated permission field uses the documented host syntax and tool identifiers

#### Scenario: Unsupported adapter is selected
- **WHEN** a selected adapter is outside the supported set
- **THEN** ResearchSpec installs no custom-agent profile for that adapter
- **AND** its existing Skill or command delivery is unchanged

#### Scenario: A managed profile drifts or becomes obsolete
- **WHEN** update encounters a modified profile or a clean profile that is no longer desired
- **THEN** the existing generated-file drift and safe-retirement rules apply
- **AND** an unmanaged same-path file is preserved as a blocking conflict

#### Scenario: Worker restrictions cannot be established
- **WHEN** the host ignores file permissions or the effective tool set cannot be established for a native role
- **THEN** delivery SHALL withhold both role definitions, diagnose the limitation and direct the coordinator to work inline
- **AND** existing managed roles SHALL follow safe retirement with modified copies reported as retained

## ADDED Requirements

### Requirement: Named integrations use reviewed project surfaces
ResearchSpec SHALL offer MiniMax Code, Command Code and Amp without changing universal defaults. ResearchSpec SHALL distinguish project file installation from client discovery and activation.

#### Scenario: MiniMax Code or Amp is selected
- **WHEN** either host is selected in any delivery mode
- **THEN** it SHALL consume shared Skills and use the managed AGENTS.md agreement with Skill fallback in commands mode
- **AND** no guessed command, user role, plugin or automatic hook enablement SHALL be installed
- **AND** the CLI SHALL report applicable rule precedence hazards, including MiniMax Code preferring a nonempty sibling CLAUDE.md and Amp potentially losing fallback instructions

#### Scenario: Command Code receives a command
- **WHEN** Command Code is selected with commands or both
- **THEN** ResearchSpec SHALL project one Navigate command in .commandcode/commands and include shared Skill delivery for both
- **AND** commands alone SHALL NOT cause this host to require a Skill

#### Scenario: An existing client supports project instructions
- **WHEN** Kimi Code, Qwen Code, Kiro, Auggie or Devin is selected
- **THEN** each SHALL receive the reviewed project agreement through its client-specific rule mechanism in every delivery mode
- **AND** identical shared regions SHALL be planned once and retained until their last consumer leaves

#### Scenario: A host may consume another target's files
- **WHEN** selected native assets use paths known to be read by other clients
- **THEN** installation and inspection SHALL describe the cross-client visibility limitation without inferring another selection, enabling another integration or claiming isolation

#### Scenario: Amazon Q remains configured
- **WHEN** Amazon Q is selected or refreshed
- **THEN** the CLI SHALL preserve its ID and explain the unverified CLI Skill discovery and Kiro alternative without substituting Kiro

### Requirement: Native protocol coverage is client scoped
ResearchSpec SHALL restrict native commands, roles and guard installation to reviewed project mechanisms for the documented client and expose limitations in inspection.

#### Scenario: A hook cannot inject prompt context
- **WHEN** only notifications, blocking, user settings or unverified injection are available
- **THEN** no new guard mapping SHALL be activated for that client
- **AND** project trust and user settings SHALL remain unchanged

#### Scenario: A client changes a native path
- **WHEN** a verified project destination supersedes a managed legacy path
- **THEN** the old destination SHALL remain recognized only for bounded reconciliation of its original owner and source
- **AND** a failed replacement SHALL leave the prior installation intact
