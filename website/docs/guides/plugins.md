---
sidebar_position: 4
title: Domain Plugins
description: Discover and install 63 curated ANZSRC 2020 discipline and tool Skill domains
---

# Domain Plugins

ResearchSpec bundles **63 non-empty domain plugins** (out of 213 ANZSRC 2020 Fields of Research Groups and 6 tool domains—empty domains stay hidden from discovery). Installing the CLI downloads the complete offline bundle; selecting plugins projects only the domains you need into your workspace.

## Key Boundaries

- **Static and reviewed**: Installing a plugin writes reviewed static content and manifest records—ResearchSpec never executes packaged Python/helper scripts or installs their dependencies.
- **Advisory**: Plugin Procedures assist semantic work (e.g., bioinformatics, pharmacology, materials modeling, finance, history, education, IP materials) and cannot modify stable specs, runs, nodes, Gates, or Decisions.
- **Separate consent**: At runtime, Navigate may suggest at most three relevant domains, always previewing the exact install separately from root-run confirmation.

## Commands

```bash
# Browse available domains (works outside a workspace)
researchspec plugin list --summary

# Show only domains selected in the current workspace
researchspec plugin list --installed

# Inspect metadata, included Skills, and provenance
researchspec plugin show intellectual-property-materials --summary

# Preview and install (non-interactive requires --yes)
researchspec plugin install intellectual-property-materials --dry-run --yes
researchspec plugin install intellectual-property-materials --yes

# Update or remove
researchspec plugin update
researchspec plugin uninstall intellectual-property-materials
```

Once installed, load a domain Procedure on demand via:

```bash
researchspec instructions procedure:<procedure-id>
```

Note: `intellectual-property-materials` supplies software copyright registration (R11), patent disclosure, patent application drafting, Chinese patent filing, patent docket, and `research-to-patent`. Patent intelligence and `patent-informed-paper` are available out of the box without installing a plugin.
