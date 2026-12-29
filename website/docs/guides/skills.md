---
sidebar_position: 2
title: Skills, Procedures & Agents
description: Single Navigate entry, hidden 436-Procedure catalog, 39 integration targets, and managed workers
---

# Skills, Procedures & Agents

ResearchSpec keeps your AI host clean by installing **one fixed entry** (`researchspec-navigate`) and discovering everything else on demand.

## One Entry: `researchspec-navigate`

`researchspec-navigate` is the only base Skill or command wrapper projected into your host catalog. It checks context and current status, maintains nearby records and offers a matching Graph for complete workflows. For broad requests, the Skill consults its route reference. A command can compare Procedures and `list profiles` directly. Both verify actual profile instructions before proposing an entry.

On reviewed hosts, `researchspec init` also installs:
- **Project entry rules** (e.g., `AGENTS.md` region for Codex/OpenCode, `.claude/rules/researchspec.md` for Claude Code, `.cursor/rules/researchspec.mdc` for Cursor) so the host notices ResearchSpec in new sessions.
- **Default writing guard** (`researchspec/hooks/paper-humanizer/`), which can be toggled with `--paper-humanizer-guard on|off`.

## The On-Demand Procedure Inventory (436 Procedures)

Rather than bloating your agent's context with hundreds of skills, ResearchSpec derives a runtime **Procedure catalog** from built-in and plugin registries:

```bash
researchspec list procedures --query "systematic review screening" --json
researchspec show procedure:sr-screener --json
researchspec instructions procedure:sr-screener --json
```

This inventory includes:
- **5 ARSU Workflows**:
  - `deep-research` — systematic literature discovery, acquisition, and evidence synthesis
  - `academic-paper` — progressive paper drafting from research questions to chapters
  - `academic-paper-reviewer` — structured manuscript review with traceable comments
  - `academic-pipeline` — cross-stage orchestration across research, writing, review, and revision
  - `sr-screener` — systematic review screening, exclusion audit, and PRISMA reporting *(requires POSIX file locking; use WSL on Windows)*
- **Companion Workflows** (`propose`, `decide`, `verify`) & **77 core capabilities** (literature grading, claim audit, citation checks, `paper-humanizer`, `review-response`, patent workflows, etc.)
- **Domain Plugin Procedures** (activated only after explicit domain installation and manifest-hash verification)

## Supported AI Hosts (39 Targets)

Run `researchspec list tools` to inspect all **39 registered targets**, including `codex`, `claude`, `cursor`, `antigravity`, `gemini`, `github-copilot`, `opencode`, `cline`, `kilocode`, `kimi`, `trae`, `qoder`, `qwen`, `devin` (`windsurf` alias), `continue`, `factory`, `hermes`, `junie`, `kiro`, `lingma`, `vibe`, `oh-my-pi`, `pi`, `rovodev`, `roocode`, `zcode`, `agents`, and more.

## Managed Worker Profiles

Check `native_roles` with `researchspec list tools --limit 50 --json`. Codex, Cursor, CodeArts, iFlow, ForgeCode, Rovo Dev and Kiro currently use inline execution because role permissions remain unverified. Updates retire unchanged managed profiles and preserve local edits.

Hosts with reviewed project-local role permissions also receive two non-entry profiles:
- `researchspec-executor` — executes eligible pure-LLM producer packets
- `researchspec-reviewer` — executes eligible pure-LLM checker/observer packets

Workers never talk to the user or mutate ResearchSpec CLI state directly; they return a structured brief to Navigate, which validates outputs before running any CLI mutation.

## Optional Zotero Adapter Skills

Selecting `--literature-adapters zotero-library` adds seven dedicated Skills (`zotero-library-agent`, `zotero-library-query`, `zotero-literature-acquisition`, `zotero-literature-analysis`, `zotero-research-synthesis`, `zotero-library-curation`, `zotero-bridge-cli`). See [Literature Adapters](/guides/literature).
