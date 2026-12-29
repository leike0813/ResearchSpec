# Design

## Context

`resolveDeliveryTargets` already separates native hosts from Skill consumers. The consumer map still derives compatibility roots from the directory also used for default detection. The role renderer emits a shared list of tool names literally. Both assumptions break for some clients in the [audit](../../../audits/agent-harness/2026-12-29/README.md).

## Goals / Non-Goals

**Goals** — Add three integrations, make native delivery reflect client capabilities, preserve old installations and reduce verified duplicate projections.

**Non-goals** — No picker redesign, blanket OpenSpec parity, host API, runtime probing, automatic trust, model selection, symlink delivery or user-directory installation.

## Decisions

### Keep selection and delivery independent

Keep the typed catalog in `src/adapters/tools.ts`. Derive supported role IDs from reviewed mappings where feasible. Separate host detection evidence from the Skill destination used by the existing consumer map. Never infer a native host from AGENTS.md or a shared root. Expand all to 39 choices. Keep existing explicit arrays unchanged on ordinary update.

MiniMax Code and Amp use shared Skills. Command Code uses shared Skills and a flat Markdown wrapper at `.commandcode/commands/researchspec-navigate.md`. Verify its command syntax against upstream before shipping. No dedicated Skill copies for these new integrations.

### Reuse existing rule and ownership mechanisms

Use one managed AGENTS.md region for MiniMax Code, Amp, Codex and OpenCode consumers. Resolve a common delivered entry before rendering, preserve surrounding bytes and avoid duplicate ownership on deselection. Report precedence conflicts without editing CLAUDE.md or AGENT.md. Project scopes include the following.

| Client | Preferred rule |
| --- | --- |
| Kimi CLI | .kimi-code/AGENTS.md managed region |
| Qwen CLI | QWEN.md managed region |
| Kiro | .kiro/steering/researchspec.md always included for the coordinator |
| Auggie | .augment/rules/researchspec.md always applied |
| Devin | .devin/rules/researchspec.md always applied |

Document secondary loaders and limits, including Kiro custom-agent resources. Only inspect bounded project metadata for conflict hints. Never expand discovery into user homes. Represent cross-loading as a limitation on the installed asset, including Antigravity roles under .agents/agents. A generic selection alone produces no native files or native warnings.

### Map permissions and hooks by actual protocol

Reuse renderers only for matching schemas. Record the minimum native operations for reading, scoped editing and permitted retrieval. Check allow/deny semantics, case, wildcard defaults, inherited tools and delegation aliases. For example, Auggie uses find and web-fetch, Antigravity and Gemini use read_file, and Kiro groups shell operations. A prompt cannot enforce a missing permission boundary. Withhold unsupported pairs and surface inline execution guidance. Preserve drifted roles and flag residual discovery. Never grant broader tool groups merely to make a role load.

Check Devin CLI and Bob first for per-turn context, then Command Code. Require project scope, reviewable enablement, complete model-visible guard output and preservation of unrelated settings. MiniMax V2 project hooks default off. Do not enable them. Recheck Cursor's version-limited injection separately from its documented post-tool event.

### Verify before changing roots

Review Antigravity workflows, CoStrict CSC versus IDE, Kilo CLI versus extension and Cline CLI versus VS Code separately. Keep existing paths when the corresponding client cannot be verified. Use the audit's two candidate groups of ten and eight for shared-root verification. Record client, version, trust settings, discovery source, collision order, relative assets, reload and Zotero behavior. Unavailable clients retain copies with an explicit unverified result.

## Risks / Trade-offs

A reduced role set can interrupt delegation. Surface the affected host and fallback before applying changes. Shared discovery can expose files to unselected clients. The CLI controls writes only. Preserve Amazon Q with a limitation to avoid silently changing user intent.

## Migration and rollback

Use existing v1 provenance, transaction, dry-run and inspection paths. Retain exact historical owner/source/path combinations for retirement only, including disabled profiles. Validate before reading, project replacements before removing obsolete files, protect shared consumers, local edits and unrelated settings. Roll back on failure. Reverting a root decision reprojects the reviewed dedicated copy through normal reconciliation without deleting shared consumers. No schema migration.
