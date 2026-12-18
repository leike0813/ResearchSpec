---
sidebar_position: 6
title: Interactive Review Workbench
description: Freeze manuscripts and annotate drafts or peer-review revisions in a local browser UI
---

# Interactive Review Workbench

Before handing over a draft, revision plan, or revised manuscript for review—or at the first substantive judgment point—`researchspec-navigate` proactively offers **browser annotation** alongside dialogue review. Browser annotation is always optional.

ResearchSpec ships two independent workbenches:

| Workbench | Contract | Used For |
| --- | --- | --- |
| **General Review Workbench** (`review-workspace/index.html`) | `review-workspace.v2` | Ordinary drafting/patching (`annotation-intake`), `paper-humanizer` plans, candidate draft comparisons, and bilingual side-by-side review |
| **Revision Master Workbench** (`review-workspace/revision-master.html`) | `revision-master-review-workspace.v1` | `review-response` semantic review across four stages: `coverage`, `board`, `strategy`, and `round` |

## Key Guarantees

1. **Frozen Snapshot**: Preparation copies your entry manuscript and resolved local assets (images, LaTeX includes) into a working directory outside `researchspec/` with sorted SHA-256 checksums. Even if source files change later, annotations remain bound to the frozen snapshot.
2. **Supported Formats**: Markdown, plain text, Quarto (QMD), HTML, DOCX, single-file/project LaTeX (via local Pandoc), and PDF (via local Poppler `pdftotext` / `pdftoppm`, no OCR). Unrendered formulas or missing figures are reported clearly before launch.
3. **Fresh Network Scope Prompt**: Before every launch or restart, the Agent asks you to choose **local-only (`127.0.0.1`)** or **trusted LAN** (one private IPv4 address with a fresh secret link; HTTP is unencrypted). Always close the session when finished.
4. **Advisory Results Only**: Browser drafts stay in `localStorage` per workspace snapshot. Submitting sends results to the task-local receiver (`result.json` + `results/<submission-id>.json`), and the offline HTML also remains usable independently. Applying feedback, calling `decide`, or running `advance` always happens afterwards through the Agent and CLI.
