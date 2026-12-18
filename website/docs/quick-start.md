---
sidebar_position: 3
title: Quick Start
description: Go from workspace initialization to your first standalone deliverable and governed graph run
---

# Quick Start

After [installing ResearchSpec](/installation), initialize a project folder and verify it:

```bash
mkdir my-research && cd my-research
researchspec init . --tools codex
researchspec check all --strict
```

If you want to connect your Zotero library (requires Zotero + [Zotero-Agents](https://github.com/leike0813/zotero-agents)):

```bash
researchspec init . --tools codex --literature-adapters zotero-library
```

## 1. Start in Natural Language (Standalone Mode)

Open your configured AI Agent (e.g., Codex, Claude Code, Cursor) in `my-research` and state your research goal directly—you do not need to memorize internal procedure IDs or CLI flags.

Example requests:

> "Survey recent studies on generative AI in university writing instruction. Summarize the main findings, evidence limitations, and open debates, then give me a revisable review outline."

> "Review `draft/manuscript.md` against target-venue clarity and citation standards, and propose a revision plan before editing."

> "Prepare Chinese software copyright registration (R11) general deposit materials for this codebase."

What happens behind the scenes:
1. Your Agent invokes `researchspec-navigate`.
2. Navigate searches `researchspec list procedures --query "<your request>" --json`, inspects candidates with `show`, and loads the matched contract with `instructions procedure:<id> --json`.
3. For ordinary tasks that do not need formal Gates or multi-stage orchestration, the Agent works in **Standalone mode**, saving outputs outside `researchspec/` (e.g., `work/`, `manuscript/`).
4. For multi-session ordinary tasks, the Agent keeps a plain Markdown note at `work/researchspec-notes/<task-id>.md` so you can pick up cleanly in a new chat.

## 2. Governed Workflows (Graph Mode)

When your work requires **formal human Gates**, **branch Decisions**, **parallel/join execution**, **multi-round peer-review revisions**, or **auditable state**, Navigate recommends a Graph profile and presents a **profile entry summary** first:

- route, entry ID, and first node;
- prerequisites and confirmed handoff inputs;
- expected boundary outputs;
- formal Gates and Decisions in the graph;
- expected effort and interaction load.

Only after you confirm does the Agent start the root run:

```bash
researchspec start profile:academic-paper --input start.yaml --confirmed-by "Your Name"
```

During execution:
1. Deliverables are written outside `researchspec/` and mapped by role in the run `handoff.md`.
2. Every formal Gate or Decision requires your explicit confirmation via `researchspec decide ...`.
3. Confirming a Gate records the verdict only—completing the node still requires a separate `researchspec advance node:<run>/<node> --input advance.yaml`.

## 3. Resume or Export Context

In any new session, inspect current workspace state first:

```bash
researchspec status --json
```

Use the exact returned selectors with `researchspec instructions <selector> --json`, then act with `start`, `decide`, or `advance`.

To share or archive bounded workflow context (excluding run-private scratch work and external deliverable bytes):

```bash
researchspec pack --output context.zip
```
