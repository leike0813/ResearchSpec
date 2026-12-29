# Design

## Context

Bootstrap currently preselects detected tools and returns tools_required on an empty machine. Both Codex and agents detect .agents/skills. The delivery planner drops agents when both are selected, then passes the remaining writers to literature delivery. This makes a physical path depend on which host wins selection. Manifest v1 checks registered paths and rejects symlink components.

## Goals / Non-Goals

Make basic discovery work without identifying the host. Preserve native features and safe updates across all three delivery modes. Keep the existing tool IDs, schema, renderer sources and research workflow. Exclude global installs, host probing, new MiniMax-specific integration and automatic trust changes.

## Decisions

1. **Selection expresses intent.** Reuse `agents` as the fresh default in both CLI paths. Keep the searchable TTY selector with that default, so users can change it without another wizard. Only host-specific evidence may suggest Codex. Existing re-init replacement, update subset semantics and explicit expressions remain in force. Show the shared destination and native effects before confirmation. A new project relying on detected native hooks must opt in by selecting the host.
2. **Compute destinations once.** Derive Skill consumers from the effective selection and delivery mode before deduplicating roots. If any consumer exists, start with the registered agents root. Append distinct required compatibility roots in catalog order. Keep existing native roots such as Kimi unless shared discovery alone is verified and allowed by the contract. Catalog metadata owns that distinction. Commands, entry rules, profiles and hooks consume the actual host selection independently. Shared files may be visible to other hosts, including a commands-only host in a mixed selection.
3. **Render from trusted sources.** Pass the same destination plan to Navigate and selected literature bundles. Fan out identical package contents, modes and licenses. Never read a user-editable shared copy as a template. Copies cost disk space but preserve the existing no-symlink boundary on all platforms. Do not mirror whole directories. Keep plugin Procedures hidden.
4. **Stable ownership.** Use the existing agents writer for shared Navigate files and the single .researchspec-target marker with value agents. Keep literature ownership and per-host compatibility ownership intact. Report actual configured tools separately from writers. The marker cannot reconstruct selections or authorize cleanup. Reuse config and manifest v1 instead of introducing a second host list.

## Migration and rollback

During init/update, validate old records against their original destinations before reconciling the full desired set. Recognize old Codex ownership and marker only at their exact registered paths. Transfer unchanged shared records in place without scheduling deletion at the same path. Preserve a required native copy. Retire redundant owned files only after replacement succeeds. Preflight drift and unowned collisions, report the affected paths and leave conflicting content intact. Never claim an unrelated matching file. Dry-run previews the same transition. Use the existing transaction and rollback, committing the manifest last. Inspection alone never migrates.

## Risks / Trade-offs

- Broader local visibility includes optional Zotero Skills. Explain it before migration and in usage guidance. Skill visibility grants no adapter, model or execution consent.
- A host scanning both roots may show duplicates. Verify discovery before dropping its compatibility root. Treat projection tests as filesystem evidence only.
- MiniMax Code defaults include [workspace-agents](https://github.com/MiniMax-AI/minimax-code/blob/main/packages/config/src/skills-config.ts). Users may disable external discovery. Document this limitation and explicit Navigate invocation without claiming native support.
