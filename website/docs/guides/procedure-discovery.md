---
sidebar_position: 3
title: Procedure Discovery & Search
description: Natural-language discovery across 436 Procedures, offline BM25 vs. hybrid semantic search, and cache management
---

# Procedure Discovery & Search

ResearchSpec discovers capabilities directly from your natural-language request—Chinese, English, or mixed—without requiring you to memorize internal IDs:

```bash
researchspec list procedures --query "synthesize recent studies and identify research gaps" --json
researchspec show procedure:<returned-id> --json
researchspec instructions procedure:<returned-id> --json
```

Discovery works **read-only outside a workspace** (`list` and `show`). Activating a Procedure with `instructions procedure:<id>` requires a current schema `"2"` workspace.

## Offline vs. Hybrid Search

| Mode | How It Works | Download / Runtime |
| --- | --- | --- |
| **`offline` (default)** | Unicode segmentation + built-in Chinese/English concept lexicon + weighted BM25 | Zero downloads; works immediately anywhere |
| **`hybrid` (optional)** | Combines lexical BM25 with local CPU embeddings (`Xenova/multilingual-e5-small`) | ~140 MB model + isolated CPU runtime stored in user OS cache |

- Interactive `researchspec init` explains the download size and cache path before asking whether to enable `hybrid`.
- Non-interactive `init` defaults to `offline` (`--yes` alone never authorizes downloading the model).
- Explicitly enable or switch modes anytime:

```bash
researchspec init . --tools codex --procedure-search hybrid
researchspec update --procedure-search hybrid
researchspec update --procedure-search offline
```

During preparation, `hybrid` checks Hugging Face first and can fall back to the ResearchSpec-hosted GitHub Release backup within its shared 10-minute budget, verifying all files by size and SHA-256. Queries never access the network; if the model or runtime is unavailable or inference times out, queries fall back cleanly to `offline` and report `effective_mode: "offline"`.

## Shared Cache Management

The model, runtime, and public-catalog vectors are shared across projects under your OS user cache (override with `RESEARCHSPEC_SEARCH_CACHE`) and never enter `researchspec/`. Inspect or clear the cache from any directory:

```bash
researchspec doctor search-cache
researchspec doctor search-cache --clear --dry-run
researchspec doctor search-cache --clear --yes
```

## Optional Material Checks for Standalone Work

When inputs or file handoffs are uncertain in standalone mode, you can optionally check bindings without executing scripts or mutating state:

```bash
researchspec instructions procedure:<id> --input materials.yaml --json
researchspec check procedure:<id> --input delivered.yaml --json
```
