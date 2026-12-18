---
sidebar_position: 7
title: Patents & Software Copyright
description: Patent search, disclosure, Chinese filing (CNIPA XML ZIP), OA response, and R11 software copyright materials
---

# Patents & Software Copyright

ResearchSpec supports end-to-end patent workflows and Chinese software copyright registration (软著 R11) materials in ordinary project directories (e.g., `work/patents/`, `work/software-copyright/`). China is the default patent jurisdiction unless you specify otherwise.

## What Works Out of the Box vs. Optional IP Domain

| Capability | Availability | Profile / Procedure |
| --- | --- | --- |
| Patent search, reading, claim charts, interactive maps, policy briefs | **Built-in** | `patent-intelligence` |
| Patent-informed academic paper | **Built-in** | `patent-informed-paper` |
| Office action (OA) response drafting & check | **Built-in** | `patent-oa` |
| Paper-vs-patent comparison | **Built-in** | `procedure:analysis-paper-patent-comparison` |
| Patent disclosure & invention mining | **Plugin (`intellectual-property-materials`)** | `patent-disclosure` |
| Patent application drafting & review | **Plugin (`intellectual-property-materials`)** | `patent-application` |
| Chinese patent filing (DOCX + CNIPA XML ZIP + forms) | **Plugin (`intellectual-property-materials`)** | `procedure:generation-chinese-patent-filing` |
| Coordinated docket & research-to-patent | **Plugin (`intellectual-property-materials`)** | `patent-docket`, `research-to-patent` |
| Chinese software copyright R11 deposit materials | **Plugin (`intellectual-property-materials`)** | `procedure:plugin-software-copyright-materials` |

## Installing the IP Materials Domain

```bash
researchspec plugin show intellectual-property-materials
researchspec plugin install intellectual-property-materials --dry-run --yes
researchspec plugin install intellectual-property-materials --yes
```

## Working Rules & Safety Boundaries

- **Natural-language entry**: Tell your Agent what you need (e.g., *"Mine patentable inventions from this technical report and draft a Chinese patent disclosure"* or *"Prepare R11 software copyright registration materials for this project"*).
- **Local dependencies**: Text/Markdown deliverables work natively; generating DOCX/CNIPA XML ZIP, formulas, or PDF exports uses your own Python 3.12 / Word / rendering tools without ResearchSpec installing dependencies automatically.
- **Browser filing & legal finality**: Any web portal draft checking requires separate explicit consent per site and case. Applicants always handle login, identity verification, declarations, seals, fee payment, and final submission. Draft outputs do not constitute legal advice or filing confirmation.
