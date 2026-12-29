---
sidebar_position: 2
title: Installation
description: Install ResearchSpec via npm or with an AI Agent, and initialize a workspace
---

# Installation

ResearchSpec (**`0.2.2`**) is published on npm. Install it globally with `npm` (or have your AI Agent install and configure it for you); source builds are only needed when testing unreleased repository branches.

## Requirements

| Requirement | Version | Notes |
| --- | --- | --- |
| **Node.js** | **22 or 24** (`>=22`) | Node 20 has reached end-of-life and is unsupported |
| **npm** | Included with Node.js | Required for standard global installation |
| **AI Agent Host** | Any supported tool | e.g., Codex, Claude Code, Cursor, Antigravity, Gemini CLI, OpenCode |

---

## Option 1: Standard npm Install (Recommended)

```bash
npm install --global researchspec
researchspec --version
```

You can also use `pnpm add --global researchspec`, or run without installing globally via `npx researchspec --version`.

---

## Option 2: Have Your AI Agent Install & Configure It

If you use an Agent with terminal access (Codex, Claude Code, Cursor, Antigravity, OpenCode, etc.), paste the following prompt with your target directory and tool name:

> Please install and configure ResearchSpec for me:
> - Repository: `https://github.com/leike0813/ResearchSpec.git`
> - My AI Agent tool: `<e.g. codex / claude / cursor / antigravity>`
> - Target research project directory: `<e.g. /path/to/my-research>`
>
> Check `node -v` (>=22), install `researchspec` (`npm install --global researchspec`), ask me to confirm optional features (`--procedure-search hybrid`, `--literature-adapters zotero-library`, `--delivery`), then run `researchspec init`, `researchspec check all --strict`, and `researchspec doctor`.

**Note for Agents:** Do not enable `--procedure-search hybrid` (downloads ~140 MB model + CPU runtime to the user cache) or `--literature-adapters zotero-library` (requires Zotero + Zotero-Agents) without asking the user first.

---

## Option 3: Install from Source (Development / Unreleased Branches)

Only needed if you are contributing or testing unreleased changes on `dev` / `main` (requires `pnpm 10.13.1` and `git`):

```bash
git clone https://github.com/leike0813/ResearchSpec.git
cd ResearchSpec
corepack enable
pnpm install --frozen-lockfile
pnpm build
pnpm install:stable
researchspec --version
```

`pnpm install:stable` packs a clean tarball and installs it globally so subsequent `pnpm build` runs in the repo do not break your global CLI. For live development edits, use `npm link` instead.

---

## Initialize a Research Workspace

Run `init` inside any project directory. **`init` only prepares the workspace and projects `researchspec-navigate`—it does not start any academic work.**

```bash
mkdir my-research && cd my-research
researchspec init . --tools codex
researchspec check all --strict
```

### What `init` creates

- `researchspec/config.yaml` and `researchspec/tool-installation-manifest.json`
- `researchspec/specs/` — four initial stable specs (`project.md`, `sources.yaml`, `claims.yaml`, `manuscript.yaml`)
- `researchspec/profiles/` — preset graph profiles
- `researchspec/hooks/paper-humanizer/` — default project-level writing guard for reviewed hosts
- Host entry projection — `researchspec-navigate` (and non-entry `researchspec-executor` / `researchspec-reviewer` profiles on supported hosts)

### Bootstrap Flags

| Flag | Values | Behavior |
| --- | --- | --- |
| `--tools <ids>` | `all` \| `none` \| comma-separated IDs | Replace the complete Agent tool selection (39 supported IDs) |
| `--delivery <mode>` | `skills` \| `commands` \| `both` | Entry surface mode (default `skills` on fresh init; omitted preserves current value) |
| `--literature-adapters <ids>` | `all` \| `none` \| `zotero-library` | Enable or remove the optional 7-Skill Zotero Adapter |
| `--procedure-search <mode>` | `offline` \| `hybrid` | `offline` needs no downloads; `hybrid` prepares the local ~140 MB multilingual model + CPU runtime |
| `--paper-humanizer-guard <mode>` | `on` \| `off` | Toggle the project-level writing guard (defaults to `on`) |
| `--yes` | boolean | Confirm low-risk prompts in non-interactive runs (`--yes` alone never authorizes `hybrid` download) |

Common `--tools` IDs include `codex`, `claude`, `cursor`, `antigravity`, `gemini`, `github-copilot`, `opencode`, `cline`, `kilocode`, `kimi`, `trae`, `qoder`, `qwen`, `devin` (`windsurf` alias), `minimax-code`, `command-code`, `amp`, and `agents`. Run `researchspec list tools` to inspect all 39 targets and their entry mechanisms.

The `zotero-library` Adapter requires Zotero with the [Zotero-Agents plugin](https://github.com/leike0813/zotero-agents). ResearchSpec never probes or installs Zotero itself.

---

## Update & Uninstall

After upgrading the `researchspec` CLI, refresh managed projections in your project without touching research files:

```bash
researchspec update
```

Run `researchspec init` again on the same project if you want to reconfigure the full tool/Adapter selection. Old or unknown workspace schemas are reported as unsupported and left untouched.

To uninstall the global CLI:

```bash
# Optional: remove clean Zotero Adapter files from a workspace first
researchspec update --literature-adapters none

npm uninstall --global researchspec
```

## Troubleshooting

- `researchspec doctor` — read-only diagnostics for workspace integrity, entry rule shadowing, hook drift, and plugins.
- `researchspec check all --strict` — strict validation of all schema `"2"` workspace contracts.
