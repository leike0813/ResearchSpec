---
sidebar_position: 1
title: User Usage Model
description: How users enter, confirm, run, resume, and finish ResearchSpec work
---

# User Usage Model

This page summarizes the canonical product specification in [`docs/user/usage-model.md`](https://github.com/leike0813/ResearchSpec/blob/main/docs/user/usage-model.md).

## Core Mental Model

```text
Research Goal
  -> researchspec-navigate checks the overview, workflow state and materials before selecting a Procedure
  -> Ordinary work (Standalone): delivers files outside researchspec/, continues via task notes
  -> Governed work (Graph): confirms entry & freezes graph -> CLI records run, nodes, Gates, and Decisions
```

## Entry & Discovery

- `researchspec init` prepares a schema `"2"` workspace, four empty stable specs, preset profiles, and the `researchspec-navigate` host projection. It never starts academic work.
- Only `researchspec-navigate` is projected into the host catalog by default (plus two non-entry worker profiles on supported hosts). The 5 ARSU workflows, 3 Companion workflows, core capabilities, and domain plugins stay in the runtime-derived Procedure catalog.
- Selecting `--literature-adapters zotero-library` explicitly adds 7 Zotero Skills.

## Authorization Boundaries

- Confirming a root profile entry authorizes only the frozen graph of that root run (and bound child runs declared inside it).
- Every **formal Gate**, **graph Decision**, **failed-Gate override**, **domain plugin installation**, **alternate-model subagent review**, and **Quarto script execution** requires its own explicit human confirmation.

## Files, State & Resumption

- Deliverables live outside `researchspec/`. Run `handoff.md` maps their semantic roles and safe project-relative paths without copying or hash-binding them.
- Only the CLI mutates `run.yaml`, `graph.yaml`, and `nodes/*.yaml`.
- The main Agent keeps current goals and material links in `RESEARCH.md`, significant events in `RESEARCH-HISTORY.md` and detailed progress beside the materials. These are user files. `status --json` reports only the availability of the two root files. A related unfinished Run takes precedence over ordinary continuation.
