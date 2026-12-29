# Proposal

## Why

A new project can fail initialization without a detected host, while an unrelated .agents/skills directory can suggest Codex integration. A host such as MiniMax Code can already discover the shared Skill without a dedicated ResearchSpec adapter.

## What Changes

- **BREAKING** Fresh init defaults to `agents` when tools are omitted. Detection informs the picker only. Automation relying on automatic native setup must name the desired tools.
- Plan one project-local `.agents/skills` tree whenever Skill delivery is due. Generate bounded compatibility copies for hosts needing their own roots.
- Preserve explicit targets, delivery modes, native integrations and existing selections. Reconcile existing managed installations on refresh in the same change.
- Explain universal discovery and native support separately. Use MiniMax Code as a documented example without adding an ID.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-tool-delivery` — unify project Skill ownership, selection defaults, compatibility delivery and migration.

## Impact

Bootstrap selection, tool catalog, adapter and literature delivery, manifest validation and reconciliation, diagnostics, generated reference material, user guidance and projection tests change together. Existing projects may expose Skills to additional local hosts that scan the shared directory. No new dependency or workflow state change.
