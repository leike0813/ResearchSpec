---
sidebar_position: 1
title: Introduction
description: ResearchSpec — Agent-neutral framework for academic research, paper writing, peer review, and patent/IP workflows
---

# ResearchSpec

**ResearchSpec lets any AI coding or research Agent execute academic research, paper writing, peer review, and patent/IP workflows through portable capabilities and ordinary project files.**

Instead of locking prompts inside one tool or stuffing dozens of skills into your agent's context window, ResearchSpec installs **one stable entry (`researchspec-navigate`)** into your agent host, discovers the right capability on demand from **436 Procedures** and **63 curated domain packs**, and stores all manuscripts, reports, and notes in ordinary project files.

> **Current release (`v0.1.3`):** Published on npm as [`researchspec`](https://www.npmjs.com/package/researchspec). Install globally with `npm install --global researchspec`, or see [Installation](/installation) for Agent-assisted setup.

## What You Can Do with ResearchSpec

| Area | Typical Tasks | Built-in / Optional Capabilities |
| --- | --- | --- |
| **Deep Literature Research** | Literature discovery, source grading, evidence synthesis, systematic review screening & PRISMA reports | `deep-research`, `sr-screener` |
| **Paper Writing & Polishing** | Question formulation, outlining, chapter drafting, citation/claim checks, default writing guard | `academic-paper`, `paper-humanizer` |
| **Peer Review & Revision** | Multi-perspective structured peer review, reviewer comment atomization, round-by-round response | `academic-paper-reviewer`, `review-response` |
| **Cross-Stage Pipeline** | Coordinating research -> writing -> review -> revision across stages | `academic-pipeline` |
| **Browser Review Workbench** | Annotate frozen Markdown, QMD, LaTeX, DOCX, or PDF drafts in a local or trusted-LAN browser UI | [Review Workbench](/guides/review-workspace) |
| **Patents & Software Copyright** | Patent search/intelligence, disclosure & CNIPA XML filing, OA response, Chinese R11 copyright materials | [Patents & IP](/guides/patents-and-ip) |
| **63 Domain Skill Packs** | Bioinformatics, pharmacology, chemistry, materials science, finance, history, education (ANZSRC 2020) | [Domain Plugins](/guides/plugins) |
| **Zotero Library (Optional)** | Source-grounded query, acquisition, analysis, synthesis, and curation via Zotero-Agents | [Literature Adapters](/guides/literature) |

## How It Works

1. **One fixed entry, 436 on-demand Procedures**: `researchspec init` projects only `researchspec-navigate` into your agent host (supporting **36 AI tools** including Codex, Claude Code, Cursor, Antigravity, Gemini CLI, and OpenCode). Matching capabilities are discovered at runtime via `list procedures --query` and loaded only when selected.
2. **Ordinary work stays lightweight**: Simple literature synthesis, drafting, or review tasks run in **Standalone mode**—your agent writes ordinary files outside `researchspec/` and maintains a plain Markdown task note (`work/researchspec-notes/<task-id>.md`) across sessions.
3. **Formal controls when you need them**: When a task needs **human-confirmed Gates**, **branch Decisions**, **parallel/join steps**, or **multi-round revisions**, ResearchSpec uses a **frozen Graph run** where the CLI is the sole authority for workflow state transitions.
4. **Files remain the interface**: ResearchSpec never calls LLM APIs, sends telemetry, or takes over your manuscripts. Confirmed commitments live in `researchspec/specs/`, while drafts and deliverables live in your normal project folders.

## Two Ways to Run

| Mode | When to Use | What It Records |
| --- | --- | --- |
| **Standalone** | Everyday literature review, drafting, polishing, single-pass patent or copyright prep | Ordinary files outside `researchspec/` plus optional task notes |
| **Graph Run** | Formal Gates or Decisions, parallel/join stages, revision rounds, or auditable workflow state | Frozen `graph.yaml`, `run.yaml`, per-node records, Gate verdicts, Decisions, and `handoff.md` |

## Core Concepts

| Concept | Meaning |
| --- | --- |
| **Navigate (`researchspec-navigate`)** | The single user-visible Skill/command installed into your AI agent host |
| **Procedure** | An on-demand capability with declared input/output roles (`procedure:<id>`) |
| **Stable Specs** | Four confirmed contracts under `researchspec/specs/` (`project.md`, `sources.yaml`, `claims.yaml`, `manuscript.yaml`) |
| **Boundary Deliverable** | An ordinary project file outside `researchspec/`, mapped by role and safe relative path |
| **Gate / Decision** | Explicit human-confirmed checkpoints recorded in the owning node instance |
| **Selector** | Exact identifier returned by `status --json` (e.g., `procedure:...`, `profile:...`, `node:...`, `gate:...`) |

## Next Steps

- **[Installation](/installation)** — install from source, let your AI agent install it, and initialize a workspace
- **[Quick Start](/quick-start)** — run your first standalone task and governed graph workflow
- **[Workflow Guide](/guides/workflow)** — understand standalone mode, graph runs, Gates, Decisions, and handoffs
- **[CLI Reference](/cli)** — full syntax, options, and examples for all 16 commands
