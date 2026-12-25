---
name: workspace-organization
description: 盘点、整理、清理和迁移既有研究项目，合并历史笔记、修复引用并在中断后续做。Use for workspace inventory, project organization, material reorganization, research record cleanup, historical note consolidation, or migrating an existing workspace.
metadata:
  capability_id: workspace-organization
  node_kind: observer
  execution_type: mixed
  gate_policy: none
  license: MIT
---

# Workspace Organization (工作区整理)

Execute in the coordinating Agent. This Procedure supports read-only inventory, contextual recovery, note consolidation, material reorganization, governance, and historical workspace migration. It never starts a Run or writes formal workflow state.

Read the activation packet before acting. Its `file_guidance` carries the shared path rules and its `authority` sets the writable boundary. Guidance in this file never grants permission to overwrite, delete, move, follow unsafe links, or execute unknown scripts. Exclude `.researchspec-backup/` and `.researchspec-interrupted-*` from discovery, organization, packaging, and normal inspection. Read historical evidence there only as needed for an explicitly requested research-record recovery.

## Inputs

- Optional `organization_request` (workspace-organization-request.v1): scope, known source or target materials, prior batch notes, or migration observations.

## Outputs

- Optional `organization_report` (workspace-organization-report.v1): completed scope, verified paths and references, retained items, risks, backups, and next step when a file deliverable is useful.

## Knowledge

- Read `knowledge/organization-guardrails.md` for examples of directory moves, frozen dependencies, duplicates, occupied targets, partial recovery, conflicting notes, and historical mid-entry.
- Use license ID `project-license` at `LICENSE` when reporting package licensing.

## Procedure

1. Confirm the project root and current workspace state before any inspection or change. Distinguish an ordinary directory without a managed workspace, a valid schema "2" workspace, a recognized historical workspace, and an unknown, mixed, damaged, or unsafe layout.
   - Without a managed workspace, explain the effect of `researchspec init`. After explicit confirmation of the project root and installation choices, initialize; do not automatically move materials or start research.
   - In a valid workspace, refreshing an entry or continuing writing does not start organization. Preserve existing Runs, specs, changes, and delivered entries unless their own scope authorizes a change.
   - When a known historical workspace cannot load this Procedure, point the user to the explicit CLI preview `researchspec update --migrate-workspace --dry-run`. Execute only after confirmation of the displayed conversion scope with `researchspec update --migrate-workspace --yes`, verify through current status and check, and only then return to organization.
   - Unknown, mixed, damaged, or unsafe formats remain read-only. Report the conflict. With authorization, a new empty destination may be initialized for readable materials, without overwriting the original.

2. Start with a read-only inventory inside the user's requested scope. Identify project notes, research records, confirmed specs, actual materials, their purpose, and relevant references. Classify original inputs, scripts, intermediate evidence, deliverables, and temporary material. Report suspected duplicates, stale versions, broken links, and uninspected areas. A scope that is only an inventory writes no files.

3. Present a batched plan before acting. For each batch, state required sources, intended targets, evidence, dependencies, reversibility, risks, and how completion will be verified. Separate information recovery, structural changes, and content governance so the user may approve or defer them independently. Execute only the approved scope. When a dependent batch is unapproved, skip it and continue independent batches.

4. List deletion, overwrite, and other irreversible actions separately by object, impact, and recoverability. Execute them only after explicit authorization for that exact scope and only when the current files still match the preview. Duplicate bytes, timestamps, a general request to organize, or an existing archive never imply deletion permission. Preserve every changed or still-referenced item and report the conflict. For approved cleanup, remove only unchanged items with no unresolved dependency.

5. Apply the shared path rules from the activation packet:
   - Follow `file_guidance.reorganization` for project boundaries, existing naming, target conflicts, related reference updates, frozen paths, unsafe links, and validation from consumers.
   - Follow `file_guidance.authorization` for scoped approval, destructive actions, duplicates, and changed previews.
   - Follow `file_guidance.delivery` for partial delivery and actual project-relative paths.
   Re-check sources, targets, references, and preview scope immediately before execution. Pair a move with its known reference fixes. Stop an occupied target and keep both copies. Keep material in place when a frozen handoff or unverifiable dynamic addressing prevents safe movement. Do not follow out-of-scope links or execute unknown scripts.

6. When information organization is approved, verify project notes, historical notes, actual materials, and valid specs before updating context. Merge verified current facts into `RESEARCH.md`; append only evidence-backed, lasting events to `RESEARCH-HISTORY.md`. Preserve user edits and evidence links. Keep verified results, evidence limits, historical claims, and unresolved questions distinct. When an event date or motive is unknown, record the inspection date and mark the original date and motive unknown. Reuse an existing nearby work record; merge old notes by research question or activity, and retain original notes until separately authorized. If records and evidence disagree, keep both and report the difference. Do not append history or recreate a record when nothing changed.

7. If organization exposes a change to confirmed scope, claims, or delivery commitments, record the difference and follow the project's change rules. Do not use organization authorization to rewrite commitments, accept a project change, or mark a change applied.

8. Preserve any current Run, frozen graph, node records, handoffs, and changes. When a related Run is active, resume research only through current `researchspec status --json` and its exact selector instructions. This Procedure itself never writes a Run, node, handoff, Gate, Decision, project-change state, or applied marker. When historical records mention review work and a readable draft exists, inspect current graph entries, required material roles, and actual gaps. Recommend an available mid-entry, disclose missing materials, and require a fresh entry summary and explicit confirmation before a new Run. Never inherit old Gates, Decisions, approvals, or model consent.

9. For sustained work, reuse an ordinary Markdown work record outside `researchspec/`, near the materials or as an existing equivalent. Keep the approved scope, evidence, authorization boundaries, each batch's actual result, unresolved items, and next step. The record never grants authority. After interruption, compare authorization, sources, targets, and references; distinguish unexecuted, completed, and partially completed work. Complete only verifiable and still-authorized missing steps. If source and target differ or the approved scope cannot be established, keep both, pause the affected work, and ask about the difference; continue only independent approved batches.

10. Verify materials, links from their consumers, updated records, and formal state as read-only observations. Report completed scope, actual paths, retained items, risks, backup paths when applicable, and what can continue next. Label partial completion and list unverified or preserved items. If validation shows no changes are needed, report that no operation is needed and do not repeat moves, archives, or history entries.

## Completion

Return the declared `organization_report` path only when a report file is actually produced and useful. Otherwise return the verified summary in Agent dialogue. Follow `packet.completion` without claiming or performing workflow completion; any later formal action belongs to the owning current CLI procedure.

Report actual project-relative paths, checks performed, preserved items, and next step. Do not include private raw data, credentials, or access links.
