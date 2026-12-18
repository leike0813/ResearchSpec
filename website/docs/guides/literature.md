---
sidebar_position: 5
title: Literature Adapters
description: Optional seven-Skill Zotero integration via Zotero-Agents
---

# Literature Adapters

ResearchSpec includes an optional **`zotero-library` Adapter** that connects your AI Agent to your Zotero library through seven bounded Skills. It requires Zotero with the [Zotero-Agents plugin](https://github.com/leike0813/zotero-agents).

## Included Skills

| Skill | Role |
| --- | --- |
| `zotero-library-agent` | Routes and coordinates bounded library research tasks |
| `zotero-library-query` | Retrieves current library content for source-grounded answers |
| `zotero-literature-acquisition` | Discovers, evaluates, and imports literature |
| `zotero-literature-analysis` | Analyzes literature with traceable source evidence |
| `zotero-research-synthesis` | Synthesizes literature into research context |
| `zotero-library-curation` | Plans and executes approved library maintenance |
| `zotero-bridge-cli` | Low-level Zotero operations and command discovery |

## Enable or Remove

Interactive `researchspec init` asks whether to enable `zotero-library` after tool selection (unselected by default). Non-interactive usage:

```bash
# Enable at init or add later
researchspec init . --tools codex --literature-adapters zotero-library
researchspec update --literature-adapters zotero-library

# Remove clean managed Adapter files
researchspec update --literature-adapters none

# Check static installation health
researchspec check literature-adapters
```

When explicitly selected during non-dry-run `init`, ResearchSpec checks GitHub for the latest compatible stable release of Zotero-Agents and falls back automatically to the packaged snapshot if the lookup or verification fails. `update` reuses the retained bundle offline.

## Authority & Licensing Boundaries

- Zotero remains the sole authority for library records; ResearchSpec remains the sole authority for workflow state.
- Runtime and profile files live only under `.zotero-bridge/`. ResearchSpec `status` and `check` stay static and never launch Zotero or install dependencies.
- The bundled Zotero Adapter snapshot is licensed under **AGPL-3.0-only**.
