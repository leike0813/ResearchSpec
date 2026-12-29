# Changelog

## 0.2.3

- Unified project Skill delivery around the shared `.agents/skills` target: fresh initialization defaults to `agents`, fans Navigate and enabled Adapter packages out to required compatibility roots, and reconciles existing v1 Codex ownership without duplicating Skill trees.
- Expanded reviewed native host integrations with project entries and prompt guards for additional Agent clients, while withholding unverified custom-agent worker roles on hosts whose role permissions could not be confirmed.
- Fixed graph branch eligibility and run completion to follow the recorded choice on the owning control instance, resolved mid-entry declared inputs from explicit handoff roles under each capability's source policy, and bound paper-humanizer verification to its review execution slot per round.

## 0.2.2

- Upgraded the generic review workspace image annotator into a full-viewport studio with cursor-anchored zoom and pan, minimap, rotation, nine primitive shapes, flat composite groups and inline figure overlays; legacy four-shape v2 results remain readable.
- Generic v2 submissions containing image annotations now derive a read-only Agent visual evidence pack (manifest, summary, overview visuals and per-comment ROI crops) beside `result.json`, with offline generation via `--image-evidence`.
- Added frozen-page PDF review with original pages, text layer, page navigation, zoom and region annotations, keeping page evidence stable across selection, scrolling, search and discussion.
- Added multi-edition review: project-scoped manuscript identity across revisions and formats, retained editions and submissions, prior-feedback excerpts for link holders, read-only edition comparison, and per-issue tracking across rounds.
- Added opt-in draft continuity across devices, scoped revision requests from review discussion, and opt-in trusted-LAN discussion with a host-only coordinator channel.
- Added academic, Chinese-thesis and comfortable typography presets with a bundled Noto Serif SC fallback, searchable outline, bookmarks, figure and citation navigation, and position-aligned annotation rails with a private browser checklist.
- Improved offline and hybrid Procedure discovery for mixed-language and colloquial Chinese requests, added a read-only discovery evaluation runner with paired development and holdout cases, and reused private local inference workers with precompiled registry YAML.

## 0.2.1

- **BREAKING** First explicit Zotero setup on a supported platform now requires network access when no reusable installation exists. Only the current platform's bridge binary is downloaded and verified by size and SHA-256; failed acquisition stops the command and preserves the previous configuration.
- Slimmed the npm package: extension payloads are stored once, vendor bundles, conversion manifests and reports stay out of the tarball, and review templates resolve from shared root assets. Offline domain plugins and Zotero Skills remain bundled.

## 0.2.0

- **BREAKING** Replaced the fixed task-note location with a root `RESEARCH.md` overview and an append-only `RESEARCH-HISTORY.md`; `status --json` reports bounded availability of both files. Sustained ordinary work now keeps a README or equivalent record beside its materials.
- **BREAKING** Project change acceptance now records only the human decision. The coordinator edits the approved scope, verifies it and records completion with `decide change:<id> --mark-applied`; applied, rejected and superseded changes archive automatically.
- **BREAKING** Research routing now recommends a matching graph for complete research requests after confirmation, supports mid-entry from existing materials, and keeps partial or ordinary work lightweight across `skills`, `commands` and `both` delivery modes.
- Introduced the built-in `academic-research` research schema as the single source for spec purposes, paths, templates and graph bindings. `show schema:academic-research` and `instructions spec:<id>` expose progressive guidance without custom loaders.
- Established the semantic workspace layout (`data/`, `literature/`, `code/`, `experiments/`, `manuscript/`, `work/<topic>/`, `outputs/`, `work/scratch/`) with shared file guidance for main agents and delegated workers, while preserving user-chosen and existing directories.
- Added local discussion to the generic review workspace: a discussion tab with selection, paragraph and annotation entry points, background coordinator wait and reply, and editable conversion of answers into user feedback, alongside the existing receipt and annotation flow.
- Added the coordinator-only `workspace-organization` Procedure for inventorying, regrouping and recovering research materials without starting a run, plus explicit `update --migrate-workspace` conversion of recognized historical workspaces with preview-by-default, original-workspace backup and recoverable failure states.

## 0.1.4

- Absorbed ARS v3.24.6. The academic pipeline now exports the first citation report as `initial_citation_report` and unlocks `citation-recheck`, so formatting consumes only its checked manuscript.
- Retired the generic v1 review workspace. The reader opens prepared v2 sessions directly, offline v2 import stays in the toolbar, and the v1 descriptors, result handling and recovery links are gone.
- Added task-scoped review grants with browser-local draft recovery and point, rectangle, arrow and freehand image marks.
- Navigate now takes implicit research requests ahead of overlapping personal Skills in initialized projects, while explicit choices, opt-outs and unrelated work stay with the host.
- Refreshed the non-ARS vendor bundles: ToolUniverse v1.6.4, the patent disclosure snapshot with distillation, claim-chart, layout and examination-policy procedures, the paper-humanizer and revision-master workflows, and Chinese patent filing table-image support.

## 0.1.3

- Expanded the generated CLI reference with per-command usage guidance, input shapes, and examples.
- Reorganized the documentation site with guides for Procedure discovery, the interactive review workbench, and patent/software copyright workflows, plus updated navigation and bilingual content.
- Made the English README the primary project README, added a Simplified Chinese README with language links, and completed Simplified Chinese translations for all documentation pages including the CLI reference.

## 0.1.2

- Selecting Zotero Agents during `init` now checks GitHub for the latest compatible stable bundle and falls back to the packaged snapshot if the download or verification fails.
- Offline updates reuse the verified bundle when adding Agent tools. Init and update report the selected source and versions.
- Updated the bundled Zotero snapshot to Library Agent 0.5.3 and Bridge CLI 0.5.2.

## 0.1.1

- Added a ResearchSpec-hosted backup for the pinned hybrid search model. Setup switches download sources during a failed transfer and verifies every new file by size and SHA-256.
- Improved setup diagnostics to identify the affected file and failed download sources.

## 0.1.0 (release candidate)

- Added the schema `"2"` file-contract workspace and the sixteen-command public CLI.
- Added reusable graph profiles, child runs, file-based handoffs, human-confirmed Gates and Decisions, and revision rounds.
- Added ARSU workflows for deep research, paper authoring, peer review, academic pipelines and systematic-review screening.
- Added original-query bilingual Procedure discovery with Unicode segmentation, weighted BM25, declared roles and match evidence. Optional explicitly prepared local multilingual embeddings provide hybrid ranking with bounded offline fallback.
- Reoriented the usage specifications and documentation around natural research tasks and usable deliverables. Sustained ordinary work and its recovery use plain task notes without requiring a graph run; formal controls still use graph runs. Exploratory drafts stay in ordinary working files and stable specs hold confirmed research commitments.
- Consolidated the Agent surface to the single `researchspec-navigate` entry point. The five ARSU workflows, the other three Companion workflows, the bundled core capabilities, and the reviewed domain plugins are hidden Procedures discovered on demand through `list procedures`, `show procedure:<id>`, and `instructions procedure:<id>`.
- Added optional domain Skill plugins with a source-neutral domain catalog, reviewed vendor converters, isolated vendor bundles, and a graph-native extension registry.
- Added the optional `zotero-library` literature Adapter, the patent disclosure and software copyright filing workflows, and the interactive manuscript review workspace.
- Added the project-level writing guard that `init` and `update` project by default, with an explicit `on|off` preference.
- Added public-CLI acceptance journeys and requirement traceability for the canonical ARSU user model.
- Added clean npm packaging, installed-tarball verification, mixed-license attribution, and a Node 22/24 release verification matrix across supported operating systems.

The first npm release uses the verified tarball and maintainer publication.
Later versions can use npm Trusted Publishing. See the
[maintainer release process](docs/maintainer/release-process.md).
