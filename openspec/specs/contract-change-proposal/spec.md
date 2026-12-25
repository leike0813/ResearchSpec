## Purpose
Define reviewable project change packages for high-impact updates to stable research specifications.

## Requirements

### Requirement: Safe Change Identity And Create-Only Output

Proposal creation SHALL require a safe, unique change ID and valid targets. It SHALL create only the current user-owned project change package, never overwrite active or archived content, and never mutate stable specs, runtime state, registries or ledgers.

#### Scenario: New proposal has a deterministic three-file plan

- **WHEN** a safe new proposal explicitly requests design and tasks
- **THEN** its only files are `change.md`, `design.md` and `tasks.md` in its owning directory
- **AND** existing targets and archive entries are never overwritten

#### Scenario: New proposal has a minimal create-only package

- **WHEN** the change ID and payload validate without optional documents
- **THEN** the write plan creates `researchspec/changes/<change-id>/change.md` and only explicitly requested optional documents
- **AND** no stable spec, runtime state, registry, or ledger SHALL change

#### Scenario: Reused or unsafe ID is blocked

- **WHEN** the ID is unsafe, already active, already archived, or resolves to an
  existing target
- **THEN** proposal creation SHALL perform no writes
- **AND** `--force` SHALL NOT authorize replacement

### Requirement: High-Impact Annotation Contract Linkage

An annotation that would materially change a stable contract SHALL identify the semantic change and its owning current project change. Feedback alone SHALL NOT count as a project decision, run action or permission to edit.

#### Scenario: High-impact resolution changes stable semantics

- **WHEN** an implemented annotation changes scope, claims, structure, source
  policy, or workflow semantics
- **THEN** the coordinator records its impact and links the relevant project change
- **AND** implementation remains blocked until that change is accepted and current

#### Scenario: Annotation does not change stable semantics

- **WHEN** an annotation changes wording, formatting, explanation, or evidence
  organization without changing a stable contract
- **THEN** its resolution SHALL not require a contract-change proposal

### Requirement: Project Change Package

A project change SHALL have change.md with status, ID, targets, scoped human decision when resolved, and a reviewable account of intended differences, grounds, affected materials and application results. Optional design.md, tasks.md and validation-only delta.yaml MAY provide further detail. Document bodies remain editable. Governance transitions SHALL use the CLI.

#### Scenario: User proposes a narrow semantic change
- **WHEN** a safe change ID and target stable specs are supplied
- **THEN** ResearchSpec creates only the requested document skeletons with status `proposed`

#### Scenario: Supporting work is required
- **WHEN** a change alters causal wording or an analysis plan
- **THEN** identify affected controls, evidence, dependent claims, experiments, manuscripts and deliveries as applicable, including pending work and additional consent needs
- **AND** the proposal alone neither executes that work nor changes frozen graphs

### Requirement: Accepted And Applied Are Distinct

Accepting a change SHALL record a scoped human decision without editing specs. Only explicit implementation of that decision, verification against each target and successful validation permit applied status. A valid but unedited file, delta preview or review receipt alone SHALL NOT establish application.

#### Scenario: Change is accepted
- **WHEN** the user records an accepted decision
- **THEN** the target specs remain byte-identical and the change remains unapplied

#### Scenario: Incomplete implementation
- **WHEN** required target edits are missing, contradict the approved scope or fail validation
- **THEN** keep the change accepted and visible, report remaining work, and do not auto-archive or claim successful application

### Requirement: Delta Is Validation-Only
`delta.yaml` SHALL accept add, update and remove record operations for sources and claims and SHALL
validate collisions, missing targets and stable cross-references without executing the operations.

#### Scenario: Delta is checked
- **WHEN** a valid delta targets current source or claim IDs
- **THEN** validation reports whether it could apply but does not modify stable specs

### Requirement: Human decisions remain scoped

The coordinator SHALL distinguish inquiry, preference, explicit direction and approval of an identifiable proposal. A clear applicable human decision SHALL be recorded once with its actor, grounds and scope. New material consequences or unresolved choices SHALL remain subject to human decision.

#### Scenario: Explicit journal replacement
- **WHEN** the user directs all future work to follow a specified replacement journal
- **THEN** record a project change with that decision without asking it again, and check affected requirements
- **AND** leave unapproved research or destructive changes untouched

#### Scenario: Ambiguous exploration
- **WHEN** the user asks what switching would entail, expresses a preference or the Agent recommends a new method
- **THEN** analyze or propose, preserving existing commitments until a clear decision covers the specific scope

### Requirement: Automatic research change archive

The coordinator SHALL invoke the owning CLI to archive verified applied, rejected or superseded changes without separate housekeeping consent. Draft, proposed, deferred or accepted changes SHALL stay active and discoverable. Stable identity and decision evidence SHALL survive archiving.

#### Scenario: Resolve and retrieve a past decision
- **WHEN** a change is archived
- **THEN** its original change selector resolves the same decision and documents, historical references remain usable, and archival does not edit research materials

#### Scenario: Deferred and interrupted work
- **WHEN** a change is deferred or archive fails after application
- **THEN** it stays discoverable in its actual state, with a legal continuation that does not repeat prior edits or consent
