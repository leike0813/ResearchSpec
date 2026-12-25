---
sidebar_position: 99
title: FAQ
description: Common questions about ResearchSpec setup, workflows, AI agents, plugins, and licenses
---

# Frequently Asked Questions

### What does ResearchSpec actually do?

It gives AI Agents a portable, file-based system for academic research, paper writing, peer review, revision, patent workflows, and Chinese software copyright registration. Instead of locking instructions inside one platform or flooding context with hundreds of skills, it installs one entry (`researchspec-navigate`) and loads the right capability on demand.

### Which AI Agents are supported?

ResearchSpec supports **36 Agent tool targets** (`codex`, `claude`, `cursor`, `antigravity`, `gemini`, `github-copilot`, `opencode`, `cline`, `kilocode`, `kimi`, `trae`, `qoder`, `qwen`, `devin`/`windsurf`, and more). Run `researchspec list tools` to see the complete list and how each host discovers `researchspec-navigate`.

### Does ResearchSpec call LLM APIs or cost extra tokens on its own?

No. The ResearchSpec CLI has **no LLM API integration and sends no telemetry**. Your own AI coding/research Agent runs the reasoning using the compact procedures and contracts loaded from files.

### Do I have to learn CLI commands before using it?

No. After running `researchspec init`, just talk to your AI Agent in plain language. The CLI commands mainly matter when you want to inspect state (`status`), validate (`check` / `doctor`), browse domain plugins (`plugin list`), or confirm a formal Gate/Decision yourself.

### How do I install ResearchSpec?

Install the published npm package globally with `npm install --global researchspec` (requires Node.js 22 or 24). Source builds (`pnpm install:stable`) are only needed for development or unreleased branches. See [Installation](/installation).

### Does `researchspec init` start a research project?

No. `init` creates `researchspec/` (specs, profiles, config, writing guard) and projects `researchspec-navigate` into your selected Agent host(s). Research starts only when you ask your Agent to work on a task—and graph runs start only after you confirm a profile entry summary.

### Do I need a Graph run for every task?

No. Literature synthesis, drafting, polishing and single-pass patent or copyright work can continue across sessions in **Standalone mode**. Keep a README or report with the materials. Use a Graph for formal Gates, branch Decisions, parallel joins, revision rounds or auditable state.

### Where are manuscripts, reports, and patent files saved?

Outside `researchspec/` in ordinary project directories (for example `work/`, `manuscript/`, `work/patents/`). ResearchSpec does not copy, hash-bind, or take ownership of your deliverable files; graph handoffs only reference their safe project-relative paths and roles.

### Does confirming a Gate advance the workflow?

No. `decide gate:<run>/<gate>` records your Gate verdict (`pass`, `pass_with_conditions`, or `fail`). Completing the execution node and advancing the frontier requires a separate `advance node:<run>/<node> --input ...` after outputs are ready.

### How do I enable domain plugins, hybrid search, or Zotero?

- **Domain plugins (63 curated domains)**: Run `researchspec plugin list --summary`, inspect with `plugin show <id>`, and install with `plugin install <id> --yes`.
- **Hybrid semantic search**: Run `researchspec update --procedure-search hybrid` (downloads ~140 MB model + CPU runtime to the shared OS user cache).
- **Zotero integration**: Install Zotero + [Zotero-Agents](https://github.com/leike0813/zotero-agents), then run `researchspec init . --tools <id> --literature-adapters zotero-library` (or `update`).

### Can I edit ResearchSpec files directly?

You can edit spec content, change descriptions, run `handoff.md` files and external deliverables. Record first confirmed facts directly and validate them. A material revision to an existing commitment needs an accepted project change. Use the CLI for change status, decisions and all workflow state in `run.yaml`, `graph.yaml` and `nodes/*.yaml`.

### What happens if `doctor` finds issues, or if I have an older workspace?

`researchspec doctor` is read-only. For an older project, preview [workspace migration](./cli/update) with `researchspec update --migrate-workspace --dry-run`. Review the scope before running it with `--yes` in place of `--dry-run`. The original stays in `.researchspec-backup/legacy/`. Unknown layouts stay untouched. For a schema "2" workspace, ask Navigate to organize existing materials and recover research notes.
