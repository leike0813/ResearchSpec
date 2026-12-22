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
3. Choose **local-only (`127.0.0.1`)** or **trusted LAN** once per task. Submit or download notes before changing versions. Drafts stay with their snapshot. Refresh the same link after publication or restart. LAN uses unencrypted HTTP. Anyone on the network with the link can read future versions and submit feedback. Revoke access on completion and before changing the scope or address.
4. **Advisory Results Only**: Browser drafts stay in `localStorage` per workspace snapshot. Submitting sends results to the task-local receiver (`result.json` + `results/<submission-id>.json`), and the offline HTML also remains usable independently. Applying feedback, calling `decide`, or running `advance` always happens afterwards through the Agent and CLI.

The general reader embeds referenced local images automatically. Drag either end of a highlight or reselect text within a block. Open a figure to add a point, rectangle, arrow or freehand note. The browser saves unfinished edits locally. Only an explicit submission can notify a waiting Agent on supported hosts.
