---
sidebar_position: 2
title: Glossary
description: Key ResearchSpec terms explained plainly
---

# Glossary

**Boundary deliverable** — An ordinary project file outside `researchspec/` (manuscript, report, review, patent package, dataset) referenced from a handoff by role and safe path.

**Companion workflow** — Framework-level Procedures (`navigate`, `propose`, `decide`, `verify`). Only `researchspec-navigate` is projected into the host Skill catalog; the others live in the on-demand Procedure inventory.

**Decision** — A human-confirmed scope, claim, structure, branch, or failed-Gate override choice stored in the owning node instance, or a project-change resolution stored in that change.

**Domain plugin** — An optional, static, reviewed bundle of domain Skills organized by ANZSRC 2020 Fields of Research Groups or tool domains.

**Formal Gate** — A profile-declared academic checkpoint whose verdict (`pass`, `pass_with_conditions`, or `fail`) requires human confirmation.

**Frozen graph** — The run-local `graph.yaml` snapshot copied at run start, serving as the authoritative schedule for that run.

**Graph profile** — A reusable workflow template under `researchspec/profiles/`.

**Handoff** — A directly editable `handoff.md` file inside a run directory recording boundary input/output roles, paths, purposes, sources, consumers, and limits.

**Navigate (`researchspec-navigate`)** — The single user-visible Agent entry that routes natural-language requests, searches Procedures, and enforces confirmation rules.

**Procedure** — A loadable capability with declared input and output roles, activated on demand via `researchspec instructions procedure:<id>`.

**Project change** — A proposal under `researchspec/changes/` to alter an existing commitment. After acceptance, edit and verify the affected specs, then run `decide change:<id> --mark-applied` and `archive <id>`. Rejected and superseded changes can be archived directly. Deferred changes remain active.

**Run** — One frozen graph execution under `researchspec/runs/<run-id>/`.

**Stable specs** — The four authoritative files under `researchspec/specs/` (`project.md`, `sources.yaml`, `claims.yaml`, `manuscript.yaml`) holding confirmed research commitments.

**Standalone mode** — Ordinary research work that produces project files outside `researchspec/` without creating a run, node, handoff, Gate, or Decision.

**Task note** — A local record of ongoing work, such as a README or report beside the materials. It describes what was tried, what the evidence supports and what to do next.
