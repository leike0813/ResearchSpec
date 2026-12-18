# Design

## Context

See `proposal.md` for motivation and scope. ResearchSpec ships two independent, offline, single-file browser workbenches:

1. `review-workspace/index.html` (`review-workspace.v2` / `review-workspace-result.v2`) for manuscript annotation, bilingual review, paper-humanizer plan review, and verified candidate comparison.
2. `review-workspace/revision-master.html` (`revision-master-review-workspace.v1` / `revision-master-review-result.v1`) for the four-stage review-response handoff (`coverage`, `board`, `strategy`, `round`).

Both templates are also copied into ARSU capability packages (`skills/capabilities/*/review-workspace/`) via `pnpm arsu:author`, served by `src/review-workspace/session.ts` (which rewrites `connect-src 'none'` to `'self'` and injects `window.researchspecReviewSession`), and previewed through `harness/review-workspace-preview.ts` and `harness/revision-master-preview.ts`. Production templates enforce strict offline CSP and forbid `innerHTML`, `insertAdjacentHTML`, `document.write`, and `eval(`.

`.od-work/theme-diversity-index.html` is the reviewed visual and interaction reference for both surfaces and the six-theme token system (`warm`, `clear`, `ink`, `moss`, `abyss`, `graphite`).

## Goals / Non-Goals

**Goals:**
- Establish a single source of truth for the six-theme design token system, shared UI primitives, inline SVG icons, and theme-switcher logic shared by both shipped HTML templates.
- Deliver the prototype's three-layer generic v2 workbench and de-noised three-tier revision-master workbench using safe DOM construction (zero `innerHTML`) and strict offline CSP.
- Preserve 100% compatibility with existing v2 and revision-master v1 JSON schemas, local/LAN session handoff, retained `review-workspace/v1.html` recovery, existing browser checks, and capability package parity.
- Ensure all six themes (4 light + 2 dark) maintain readable contrast across prose, MathML formulas, tables, code/raw-LaTeX blocks, diff/coverage highlights, popovers, banners, and mobile drawers.

**Non-Goals:**
- Modifying `review-workspace.v2`, `review-workspace-result.v2`, `revision-master-review-workspace.v1`, or `revision-master-review-result.v1` schemas or validators.
- Changing `src/review-workspace/session.ts`, preparation CLIs, network-scope consent flow, or ResearchSpec workflow/CLI mutation authority.
- Modifying `review-workspace/v1.html` or adding v1-to-v2 migration.
- Adding npm dependencies, remote fonts, CDN assets, or prototype-only scenario bars/mock content to shipped HTML.

## Decisions

### 1. Shared UI Source & Deterministic Single-File Assembler
- **Choice:** Extract shared design tokens (6 themes), base layout primitives, shared component CSS (header, status banners, buttons, badges, inputs, theme switcher menu, toast stack, mobile bottom nav & slide-up drawer), inline SVG icon paths, and the theme-switcher controller into maintainer source files under `review-workspace/src/`, assembled deterministically into `review-workspace/index.html` and `review-workspace/revision-master.html` by a zero-dependency Node script (`scripts/build-review-workspace.mjs`, supporting `--check` for drift detection).
- **Rationale:** Both workbenches share ~1,500 lines of theme tokens and core visual primitives. Keeping one source avoids theme/contrast drift while preserving the exact two committed single-file HTML outputs expected by `package.json`, `scripts/verify-package.mjs`, `src/arsu-converter/authoring/*-sources.ts`, and `tests/review-workspace.test.ts`. `review-workspace/src/` stays outside `package.json` `files` so published packages ship only the compiled self-contained templates.
- **Alternative considered:** Hand-editing both monolithic HTML files independently. Rejected due to high duplication and token drift risk across 6 themes.

### 2. Token Architecture & Zero-`innerHTML` Safe Rendering
- **Choice:** Keep all raw hex palette definitions inside base `:root { ... }` (`--cl-*`, `--ik-*`, `--ms-*`, `--ab-*`, `--gr-*`, and `--swatch-*`), with `:root[data-theme="..."]` mapping semantic tokens via `var(...)` / `rgba(...)` and `html[data-theme="abyss"], html[data-theme="graphite"] { color-scheme: dark; }`. Implement all dynamic rendering in both pages exclusively with `document.createElement`, `document.createElementNS` (for SVG/MathML), `textContent`, and `replaceChildren`.
- **Rationale:** Directly satisfies the repository's security gate (`assert.doesNotMatch(html, /innerHTML|insertAdjacentHTML|document\.write|eval\(/)`) on both templates (extend the static check to `revision-master.html` as well) and ensures untrusted manuscript text, reviewer quotes, or notes can never inject markup.
- **Alternative considered:** Sanitizing HTML strings before `innerHTML`. Rejected as weaker than pure DOM construction and incompatible with existing static security checks.

### 3. Production Theme Switcher Placement & Storage Isolation
- **Choice:** Place the compact theme switcher (`主题：<label>` with 4-dot swatch preview and keyboard-accessible 6-option menu) in `.app-header` on both workbenches. Persist only the selected theme ID (`warm|clear|ink|moss|abyss|graphite`) under one shared `localStorage` key (`researchspec:review-theme:v1`) with `try/catch` degradation; unknown or retired IDs fall back to `warm` (removing `data-theme` on `<html>`). Apply saved theme during initial boot before first paint.
- **Rationale:** Production pages have no prototype harness bar. Header placement keeps theme switching one click away without competing with primary submission CTA or reading canvas. Isolating theme preference from draft storage ensures theme switches never mark drafts dirty, never affect `result.json`, and still work in memory when storage is blocked.

### 4. Low-Interruption Contextual Editing & Bounded DOM Updates
- **Choice:**
  - In `review-workspace/index.html`, render `#composer` as a positioned, viewport-clamped non-modal `<dialog>` (opened via `show()`, positioned beside the selection or block anchor) so it behaves as a lightweight inline popover without dimming/blocking the manuscript, while preserving `.open`, Escape dismissal, `Ctrl/Cmd+Enter` save, focus restoration, and compatibility with existing browser checks.
  - Keep annotation rail updates decoupled from `#paper` DOM creation so toggling filters, expanding cards, or changing dispositions does not rebuild manuscript blocks (`bounded=true` invariant).
  - Use container-scoped scrolling (`scrollElementIntoContainer`) for `#paper-scroll`, `#annList`, and `#rmCenterScroll` to avoid outer viewport shifts and keep return-to-reading-position exact.
  - In `review-workspace/revision-master.html`, organize the right rail into the three explicit tiers (current-object feedback + tri-state clarity + focus-switch request; tabbed independent annotations / overall note / recorded feedback; explicit scope-confirmation or round-seen tier) while keeping `#reading-panel` projection bounded to the active item's excerpts or selected section.
- **Alternative considered:** Full-screen modal `<dialog>` for annotation creation or keeping revision-master's stacked `<details>` panels. Rejected because they interrupt reading position and obscure confirmation scope and blockers.

### 5. Preservation of Test Hooks, Preview Harness & Capability Copies
- **Choice:**
  - Retain the `// @browser-check:start` .. `// @browser-check:end` contract block and key element contracts in `review-workspace/index.html` and `review-workspace/revision-master.html` so `review-workspace/index.check.mjs`, `tests/review-session-browser.test.ts`, and `session.ts` continue to work reliably; add focused checks for multi-theme switching, storage-blocked theme fallback, and zero-`innerHTML` on `revision-master.html`.
  - Update `harness/review-workspace-preview.ts` and `scripts/run-skill-harness.mjs` so dev-only preview navigation mounts cleanly in the upgraded header/shell without modifying production HTML (`assert.doesNotMatch(sourceHtml, /开发样例/)`).
  - Re-run `pnpm arsu:author` after building the two templates so capability package copies and their `manifest.yaml` SHA-256 hashes stay synchronized.

## Risks / Trade-offs

- **Template size growth** (6-theme CSS + shared primitives across two self-contained HTML files and their capability copies) → Omit all prototype-only `.proto-*` styles and mock paper/SVG data; keep CSS concise and verify package integrity with `pnpm release:verify`.
- **Dark-theme contrast gaps on dynamic manuscript elements** (KaTeX MathML, Pandoc tables, inline code, diff marks, coverage spans, lightboxed figures, native form controls) → Route every component color through semantic tokens, set `color-scheme: dark` on `abyss`/`graphite`, and visually verify all six themes across both v2 and revision-master previews.
- **Revision-master mapping of prototype copy vs. real business data** (prototype shows simplified static fields while production reads rich SQLite projection tables) → Preserve all existing business tables, many-to-many thread/atomic links, coverage character metrics, dependency/material/blocker checks, and strict confirmation-blocking rules; never fabricate values when snapshot fields are empty or unknown.
- **Whitespace/formatting drift in generated HTML** → Normalize line endings and strip trailing whitespace in `scripts/build-review-workspace.mjs` and verify with `pnpm whitespace:check`.
