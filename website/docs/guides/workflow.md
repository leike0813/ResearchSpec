---
sidebar_position: 1
title: Workflow Model
description: Understand standalone work, governed graph runs, handoffs, Gates, and Decisions
---

# Workflow Model

Ask for the deliverable you want. Editing a paragraph or preparing a response checklist can stay standalone across sessions. For a complete paper, systematic screening or full revision and response, Navigate offers a matching Graph. Formal checkpoints, branches, parallel joins and revision rounds require one.

## Choosing Standalone vs. Graph

| Criteria | Standalone Mode | Graph Mode |
| --- | --- | --- |
| **Best for** | Literature synthesis, drafting, polishing, single-pass patent/copyright prep | Full peer review, multi-round revision, systematic screening, formal multi-stage pipelines |
| **Control plane** | None (writes only outside `researchspec/`) | Frozen `graph.yaml`, `run.yaml`, `nodes/*.yaml`, `handoff.md` |
| **Cross-session resume** | Project overview in root `RESEARCH.md`, history in root `RESEARCH-HISTORY.md` as needed, and a `README.md` or equivalent beside the materials | `researchspec status --json` -> `instructions <selector>` |
| **Formal Gates / Decisions** | Not used | Human confirmation required via `decide` |

Resume a related unfinished run through `status --json` and its exact instructions. A completed run stays closed. Stopping leaves pending decisions in place.

---

## Standalone Mode

1. Describe your research goal to your AI Agent.
2. `researchspec-navigate` checks `status --json`, the project overview and relevant files. It then finds a Procedure (`list procedures --query`), inspects it (`show`) and loads its contract (`instructions procedure:<id>`).
3. Before writing substantive manuscript prose, the Agent reviews existing files, aligns scope/venue/format/citation requirements, and checks evidence limits.
4. Outputs are written to ordinary paths outside `researchspec/` (e.g., `work/` or `manuscript/`).
5. When work will continue, update the nearby README or report with the verified inputs, outputs, evidence limits, open questions and next step. Update the overview when the project changes and record lasting decisions in the history.

You can optionally check standalone material bindings with `instructions procedure:<id> --input materials.yaml` and `check procedure:<id> --input delivered.yaml`.

---

## Governed Graph Mode

When a task requires formal controls, ResearchSpec runs the deterministic file protocol:

```text
status --json -> instructions <selector> --json -> start / decide / advance -> status --json
```

### 1. Root Confirmation & Frozen Graph

The Agent checks for a supported entry that can reuse your materials. It explains the benefit, starting point, required inputs, outputs, human decisions, source policy, tools, risks and cost. You can decline and ask for just an independent part, without formal guarantees. Only explicit confirmation starts a new root run.

```text
researchspec/runs/<run-id>/
  run.yaml
  graph.yaml      # Frozen scheduling authority for this run
  handoff.md      # Directly editable boundary input/output mapping
  nodes/
    <node>.yaml   # Per-node execution & Gate/Decision records
```

Child-profile nodes create a uniquely bound child run that inherits the parent graph's run authorization without asking for a second run-level start confirmation, while still asking for every Gate and Decision inside the child.

### 2. Boundary Deliverables & Handoffs

Manuscripts, reports, reviews, figures, and datasets live outside `researchspec/`. ResearchSpec never copies, hash-binds, or owns those files. Instead, `handoff.md` maps each deliverable's `role`, `type`, safe project-relative `path`, `purpose`, and limits.

### 3. Gates, Decisions, and `advance`

- **Formal Gate**: An agent or checker may gather evidence, but only a human supplies the verdict (`pass`, `pass_with_conditions`, or `fail`) via `decide gate:<run>/<gate> --verdict ... --actor-name "..."`.
- **Failed-Gate Override**: Requires a separate confirmation with `--override`, `--actor-name`, and `--reason`.
- **Graph Decision**: Branch choices are confirmed one by one with `decide decision:<run>/<decision> --choice ... --actor-name "..."`.
- **Completing a Node**: Recording a Gate or Decision never completes the execution node—the Agent must still submit outputs and run `advance node:<run>/<node> --input advance.yaml`.

### 4. Stable Specs & Project Changes

Record first commitments and meaning-preserving corrections directly in the relevant file under `researchspec/specs/` (`project.md`, `sources.yaml`, `claims.yaml` or `manuscript.yaml`). Keep exploratory ideas with the working material.

For a material change, use `propose <id>` and `decide change:<id>`. Reuse a clear decision for that exact scope. After acceptance, edit the targets, run `check specs` and `check changes`, and verify the actual result against the approval. Then use `decide change:<id> --mark-applied` and `archive <id>` without another request. Keep deferred changes active.
