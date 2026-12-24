# ResearchSpec

**Let any AI Agent complete academic research, paper writing, peer review, patents, and software copyright work through shared specifications, reusable capabilities, and traceable files.**

[English](README.md) · [简体中文](README.zh-CN.md) · [English Docs](https://leike0813.github.io/ResearchSpec/) · [中文文档站](https://leike0813.github.io/ResearchSpec/zh-Hans/) · [User Usage Model](docs/user/usage-model.md) · [CLI Handbook](docs/user/cli-handbook.md) · [Changelog](CHANGELOG.md)

> **Current release (v0.1.4):** Published on npm ([`researchspec`](https://www.npmjs.com/package/researchspec)). Install directly with `npm install --global researchspec`; no source build is required.

---

## What Is ResearchSpec For?

Typical AI workflows for paper writing, literature reviews, or patent materials run into three pain points:
1. **Capabilities break when you switch tools**: Many research Skills are tied to a specific host (such as Claude Code or Codex), so they cannot be reused across tools or teams.
2. **Context gets flooded and instructions drift**: Stuffing dozens or hundreds of research instructions into the Agent context makes hosts choose the wrong capability or ignore constraints.
3. **Key conclusions get scattered across chat logs**: Research questions, accepted sources, core claims, human approvals, and revision rounds lack unified file records, so a new session struggles to continue the work.

**ResearchSpec's approach**:
- Installs only **1 fixed entry** (`researchspec-navigate`) into your AI Agent, without polluting the host Skill list;
- When a research request comes in, Navigate matches the most suitable step from **436 on-demand Procedures** and **63 discipline/tool plugin domains** using built-in retrieval, and loads the complete execution specification on demand;
- Papers, reports, review comments, disclosures, and other outputs are all written into your own ordinary project directories. **You do not have to run a complex workflow every time**—everyday tasks directly deliver files and continue across sessions via task notes; an auditable Graph workflow is started only when you need **human approval (Gate), branch selection (Decision), parallel joins, or multi-round revisions**.

### What Out-of-the-Box Capabilities Does It Include?

| Area | Covered Scenarios | Core Workflows / Capabilities |
| --- | --- | --- |
| **Deep Literature Research** | Literature discovery, screening, evidence grading, PRISMA systematic review reports | `deep-research`, `sr-screener` |
| **Paper Writing & Polishing** | From topic/outline to chapter drafting, formatting, default writing Guard (removes AI tone) | `academic-paper`, `paper-humanizer` |
| **Peer Review & Reviewer Response** | Multi-perspective structured review, reviewer comment breakdown, and item-by-item response workboard | `academic-paper-reviewer`, `review-response` |
| **Cross-Stage Research Pipeline** | Cross-stage coordination across research -> writing -> review -> revision | `academic-pipeline` |
| **Browser Visual Review** | Freeze manuscripts and images; local/trusted-LAN annotation, bilingual comparison, and review tracking | [Interactive Paper Review Workbench](docs/user/review-workspace.md) |
| **Patents & Software Copyright Materials** | Patent search/intelligence/comparison/OA response, disclosure, CNIPA XML filing package, software copyright R11 | [Patent Workflows](docs/user/patent-workflows.md) · [Software Copyright Materials](docs/user/software-copyright-materials.md) |
| **63 Discipline & Tool Plugins** | Bioinformatics, pharma, chemistry, materials, finance, history, education, etc. (organized by ANZSRC 2020) | `researchspec plugin list --summary` |
| **Zotero Library (Optional)** | Read/write your Zotero library via the `zotero-library` Adapter (requires Zotero-Agents) | [Literature Adapters](docs/user/literature-adapters.md) |
| **36 AI Agent Hosts** | Codex, Claude Code, Cursor, Antigravity, Gemini CLI, OpenCode, etc. | [Agent Entry Matrix](docs/user/agent-entry-matrix.md) |

---

## How to Install

### Requirements

| Component | Requirement | Notes |
| --- | --- | --- |
| **Node.js** | **22 or 24** (`>=22`) | Node 20 is end-of-life |
| **npm** | Included with Node.js | Used for global installation of the published package |
| **AI Agent Host** | Any supported host | e.g., Codex, Claude Code, Cursor, Antigravity, Gemini CLI, OpenCode, etc. |

### Option 1: Global npm Install (Recommended)

```bash
npm install --global researchspec
researchspec --version
```

(If you use `pnpm`, you can also run `pnpm add --global researchspec`, or run temporarily with `npx researchspec`.)

### Option 2: Install from Source (Development or Unreleased Branches Only)

If you need local development or want to try source changes not yet published to npm (requires an additional installation of `pnpm 10.13.1` and `git`):

```bash
git clone https://github.com/leike0813/ResearchSpec.git
cd ResearchSpec
corepack enable
pnpm install --frozen-lockfile
pnpm build
pnpm install:stable
researchspec --version
```

`pnpm install:stable` first packs a standalone tarball and then installs it globally, so subsequent `pnpm build` runs in the source directory will not break the global CLI; if you need changes to take effect immediately, you can use `npm link` instead.

---

## Agent-Oriented Installation and Configuration Instructions

If you are using an AI Agent that supports terminal and file operations (such as Codex, Claude Code, Cursor, Antigravity, OpenCode, etc.), **just send the repository URL (or package name `researchspec`) and your target project path to the Agent**, and it can complete installation and configuration by following the standard steps below.

### 1. Prompt Template to Copy to the User Directly

> Please install and configure ResearchSpec for me:
> - Repository: `https://github.com/leike0813/ResearchSpec.git`
> - AI tool I want to use: `<e.g. codex / claude / cursor / antigravity>`
> - Research project directory to initialize: `<e.g. /path/to/my-research or current directory>`
>
> Please first check `node -v` (>=22), install `researchspec` according to the "Agent-Oriented Installation and Configuration Instructions" section in that repository's `README.md`, ask me to confirm optional configuration, and then finish workspace initialization and verification.

### 2. Agent Execution Steps (Runbook)

After receiving the request above, the Agent should execute in the following order:

1. **Check the runtime environment**
   - Check `node -v` (must be Node 22 or 24, and `>=22`) and `npm -v`.
   - Check whether `researchspec --version` is already installed; if it is not installed or needs to be upgraded to the latest version, prefer npm installation.
2. **Install or update the CLI**
   - **Default path (published package)**:
     ```bash
     npm install --global researchspec
     ```
   - **Only when the user explicitly requests installing an unpublished Git branch/local change, or the current environment cannot access npm and can only pull from source**, build and install from source (requires `pnpm` 10.13.1):
     ```bash
     git clone https://github.com/leike0813/ResearchSpec.git
     cd ResearchSpec
     corepack enable
     pnpm install --frozen-lockfile
     pnpm build
     pnpm install:stable
     ```
   - Verify basic commands are available:
     ```bash
     researchspec --version
     researchspec list tools --json
     ```
3. **Confirm optional configuration with the user before initialization**
   - **Target host (`--tools`)**: Confirm the tool ID used by the target project (common values include `codex`, `claude`, `cursor`, `antigravity`, `gemini`, `opencode`, `github-copilot`, `trae`, `kimi`; run `researchspec list tools` to see all 36 IDs).
   - **Delivery mode (`--delivery`)**: Defaults to `skills`; options are `skills`, `commands`, and `both`.
   - **Procedure search mode (`--procedure-search`)**: Defaults to `offline` (zero downloads, immediately available). **Do not automatically pass `hybrid` without explicit user consent**—`hybrid` downloads about 140 MB of multilingual models and an independent CPU runtime into the user's shared cache directory.
   - **Zotero integration (`--literature-adapters`)**: Disabled by default. Add `--literature-adapters zotero-library` only when the user has already installed Zotero and [Zotero-Agents](https://github.com/leike0813/zotero-agents) and explicitly needs to connect to the library.
   - **Writing Guard (`--paper-humanizer-guard`)**: Defaults to `on`; if the user does not need automatic injection of writing prompts to prevent AI tone, set it to `off`.
4. **Initialize and verify the target research workspace**
   - Run in the user's target project directory (using `codex` as an example below; replace parameters according to the user's confirmations):
     ```bash
     mkdir -p /path/to/my-research
     cd /path/to/my-research
     researchspec init . --tools codex --yes
     researchspec check all --strict
     researchspec doctor
     ```
   - If the user requests offline/non-interactive hybrid search, then explicitly execute `--procedure-search hybrid`; if a domain plugin is needed (such as the patent disclosure/software copyright `intellectual-property-materials`), first run `researchspec plugin install <domain-id> --dry-run --yes` to preview, obtain confirmation, and then install.
5. **Report results to the user**
   - Report the installed `researchspec` version, target project path, generated entry paths (such as `.agents/skills/researchspec-navigate` and `researchspec/`), verification results (`check` / `doctor`), and remind the user: **you can now open an AI Agent directly in that project directory and describe your first research task in natural language**.

---

## How to Use

### Step 1: Initialize Your Research Directory

Run the initialization command in your research project folder (interactive mode will guide you through selecting tools and options; you can also specify them directly with flags):

```bash
mkdir my-research && cd my-research
researchspec init . --tools codex
researchspec check all --strict
```

`init` does two things (**note: it only prepares the environment and does not start any academic work**):
1. Creates the `researchspec/` workspace (including `config.yaml`, four initial blank specifications under `specs/`, preset `profiles/`, and the default writing guard).
2. Projects the single fixed entry `researchspec-navigate` into the host directory you selected (for example Codex's `.agents/skills/researchspec-navigate/`, Claude Code's `.claude/skills/researchspec-navigate/`, etc.).

### Step 2: Start Working in Natural Language (Two Working Modes)

Open your AI Agent (such as Codex, Claude Code, Cursor, etc.) in the initialized project directory—**you do not need to memorize CLI commands first**; simply state your goal in natural language.

#### Mode A: Everyday Standalone Mode (Recommended for Most Tasks)

Suitable for literature research, first-draft writing, revision, peer review, single-pass patent/software copyright production, and other tasks that **do not need formal approval workflows**. The Agent automatically matches and loads capabilities through `researchspec-navigate` and writes results directly into ordinary project directories (such as `work/`, `manuscript/`):

> **Try saying this to the Agent:**
> - "Please help me survey the impact of generative AI on university writing instruction. First find recent studies, explain the main findings, evidence limitations, and controversies, and then give me a review outline I can continue to revise."
> - "Please help me polish `draft/paper.md` according to the target journal's requirements, check argumentation and citation completeness, and show me the plan before polishing."
> - "Please help me prepare China software copyright registration R11 general deposit materials for the code in this repository."

Start a new session with `RESEARCH.md` for current goals and links to working files. `RESEARCH-HISTORY.md` explains key decisions and corrections. For ongoing work, the main Agent checks the local README or report against the actual materials before continuing.

#### Mode B: Governed Workflow Mode (Graph Run, Suitable for Formal Research and Multi-Round Iteration)

When a task needs **human confirmation milestones (Gate)**, **branch selection (Decision)**, **parallelism and joins**, **multi-round review and revision**, or **auditable state**, the Agent first shows you a workflow entry summary (prerequisites, expected outputs, Gates that need confirmation, and cost estimates). It starts a formal run only after you confirm:

```text
researchspec status --json                 # Check current progress and available selectors
  -> researchspec instructions <selector>  # Read the execution contract for the current node/Gate
  -> start / decide / advance              # Write state via the CLI and advance to the next step
  -> researchspec status --json            # Re-confirm the latest progress
```

- **Where formal files are written**: Papers, reports, graphs, patent packages, etc. are all stored in ordinary project paths outside `researchspec/`; `handoff` only records their roles and relative paths.
- **Human-Agent boundary**: AI handles research, writing, and checking, but every **Gate verdict**, **branch Decision**, **root run start**, **domain plugin installation**, and **alternate-model review** must be explicitly confirmed by a human.

### Step 3: Enable Advanced Features on Demand

- **Domain Skill Plugins (63 domains / 436 Procedures)**: All offline packages are included when you install the CLI; activate them into the current project on demand:
  ```bash
  researchspec list procedures --query "your natural-language research request"
  researchspec plugin list --summary
  researchspec plugin show intellectual-property-materials
  researchspec plugin install intellectual-property-materials --yes
  ```
- **Hybrid Semantic Search (Chinese-English cross-language discovery)**: The default `offline` mode uses tokenization + a Chinese-English concept lexicon + weighted BM25, ready with zero downloads; if you need higher cross-language recall, you can explicitly enable local CPU embedding search (on first use it downloads about 140 MB of models and an independent runtime into the user's OS cache):
  ```bash
  researchspec update --procedure-search hybrid
  researchspec doctor search-cache
  ```
- **Zotero Library Integration (Optional)**: First install Zotero and [Zotero-Agents](https://github.com/leike0813/zotero-agents), then enable seven dedicated Zotero Skills in the project (can be removed at any time with `update --literature-adapters none`):
  ```bash
  researchspec init . --tools codex --literature-adapters zotero-library
  ```
- **Interactive Browser Review Workbench**: During writing and reviewer-response workflows, the Agent proactively asks whether to open the browser annotation workbench (`review-workspace.v2` / `revision-master`), supporting local `127.0.0.1` or trusted-LAN access. See [Interactive Paper Review Workbench](docs/user/review-workspace.md).
- **Default Writing Guard**: `init` / `update` enable a project-level writing Guard (`researchspec/hooks/paper-humanizer/`) by default for reviewed hosts, which can be toggled with `--paper-humanizer-guard off|on`. See [Writing Guard Notes](docs/developer/paper-humanizer-hooks.md).

---

## Common CLI Commands Cheat Sheet

ResearchSpec provides **16 top-level commands** (run `researchspec --help` or `researchspec <command> --help` at any time to view options and examples; see the [CLI Handbook](docs/user/cli-handbook.md) for full parameters):

| Category | Commands | Purpose |
| --- | --- | --- |
| **Initialization & Update** | `init`, `update` | Prepare the workspace and Agent entry, update projections and optional configuration |
| **Discovery & Inspection** | `list`, `show`, `check`, `doctor` | Search Procedures, view the 36 supported hosts, validate specifications, run read-only diagnostics |
| **Workflow Control** | `status`, `instructions`, `start`, `advance` | View state, load the current contract, start runs, and advance nodes |
| **Delivery & Specification Evolution** | `handoff`, `pack`, `propose`, `decide`, `archive` | Maintain deliverable mappings, export context packages, manage specification changes and human Gate/Decision |
| **Domain Plugins** | `plugin` (`list`/`show`/`install`/`uninstall`/`update`) | Discover and manage 63 discipline/tool plugin domains |

---

## Absorbed Upstream Open-Source Projects

Through a reproducible audit and converter pipeline, ResearchSpec organizes multiple excellent upstream projects into agent-neutral capability packages while preserving each project's provenance and license notices in distribution:

- **Core ARSU Workflows** ([ARS](https://github.com/leike0813/ResearchSpec) / ARSU): `deep-research`, `academic-paper`, `academic-paper-reviewer`, `academic-pipeline`, `sr-screener`
- **Patents & Intellectual Property** ([patent-disclosure-skill](https://github.com/handsomestWei/patent-disclosure-skill), Chinese Patent Helper, Software Copyright Materials Skill v4.4.0): Patent search/intelligence/OA response are included with the base installation; disclosure, application, CNIPA filing, docket, research-to-patent, and software copyright R11 are provided via the optional `intellectual-property-materials` domain
- **Discipline & Tool Domain Plugins**: ToolUniverse (v1.6.4, 130 Skills), Scientific Agent Skills (v2.72.0, 68 Skills), Education Agent Skills (v3.1.0, 136 Skills), Materials-Science-Skills-For-LLM (7 Skills), FinRobot (6 Skills), HistAgent (3 Skills)
- **Zotero Literature Adapter (Optional)**: [Zotero-Agents](https://github.com/leike0813/zotero-agents)

---

## Privacy & Security

- ResearchSpec CLI **does not integrate any runtime LLM API and sends no telemetry**; all research content remains inside the local project directory.
- For the network, model, and telemetry behavior of host AI tools themselves, review them separately.
- `pack` excludes run-private working files and external deliverable bytes when exporting context; `handoff` only saves relative paths and role descriptions.
- See [SECURITY.md](SECURITY.md) for details.

## Documentation Navigation

- **Online Documentation Site**: [English](https://leike0813.github.io/ResearchSpec/) | [简体中文](https://leike0813.github.io/ResearchSpec/zh-Hans/)
- **In-Repository Documentation**:
  - [Documentation Home](docs/README.md) · [User Documentation Index](docs/user/README.md)
  - [User Usage Model](docs/user/usage-model.md) · [CLI Handbook](docs/user/cli-handbook.md)
  - [Procedure Discovery & Hybrid Search](docs/user/procedure-discovery.md) · [Agent Entry Matrix](docs/user/agent-entry-matrix.md)
  - [Interactive Paper Review Workbench](docs/user/review-workspace.md) · [Zotero Literature Adapters](docs/user/literature-adapters.md)
  - [Patent Workflows](docs/user/patent-workflows.md) · [Software Copyright Registration Materials](docs/user/software-copyright-materials.md)
  - [Developer Documentation](docs/developer/README.md) · [Domain Plugin Mechanism](docs/developer/domain-plugins.md) · [Maintainer Documentation](docs/maintainer/README.md)

## License & Version History

ResearchSpec uses a mixed licensing model:

- Original ResearchSpec framework and Companion materials are released under the **MIT** license
- Bundled and generated ARSU-derived materials are released under the **CC BY-NC 4.0** license, preserving Cheng-I Wu's upstream attribution
- The bundled Zotero Adapter snapshot is released under the **AGPL-3.0-only** license, preserving pinned sources and derivation records
- Education Agent Skills domain assets are adapted under **CC BY-SA 4.0**, preserving Gareth Manning's attribution and the modification notices in each Skill
- ToolUniverse, Scientific Agent Skills, Materials-Science-Skills-For-LLM, FinRobot, and HistAgent domain assets preserve the licenses and provenance recorded in each generated Skill directory's `LICENSE`, `NOTICE`, or `NOTICE.md`

The complete combined package must not be described as unrestricted commercial use; see [LICENSE](LICENSE), [NOTICE](NOTICE), and [LICENSES](LICENSES/) for details. Commercial use requires separate rights review and may require obtaining upstream licenses.

Version change records are in [CHANGELOG.md](CHANGELOG.md); release verification and check instructions are in the [Release Checklist](artifacts/release/mvp-release-checklist.md).
