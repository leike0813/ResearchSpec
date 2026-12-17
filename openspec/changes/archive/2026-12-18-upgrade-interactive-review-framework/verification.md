# Verification

## Scope and evidence

This change rebuilds the frozen v2 review workbench and the revision-master workbench on one shared six-theme UI foundation while preserving the existing workspace/v2 and revision-master result contracts, offline fallback, and account/authorization boundaries. All implementation tasks are complete.

Both templates are generated deterministically from `review-workspace/src/` by `scripts/build-review-workspace.mjs`. Static assertions in the builder and `review-workspace/index.check.mjs` confirm zero `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval(`, or external script/style references, and the shipped HTML remains self-contained.

Acceptance inspection found one specification gap in the generic v2 page: a blocked `localStorage` did not immediately show the non-blocking storage banner on load. `review-workspace/src/v2.js` now returns structured storage results, shows the banner when the draft read fails, and still falls back to the warm theme. `tests/review-session-browser.test.ts` injects blocked-storage script before the page bundle and asserts the visible warning banner for both v2 and revision-master, alongside theme switching, contextual inline composition with undo/redo, bilingual comments, revision-master selection annotation, confirmation guardrails, and acknowledged result submission.

## Final integration results

| Check | Result |
| --- | --- |
| `node scripts/build-review-workspace.mjs --check` | Passed for `review-workspace/index.html` and `review-workspace/revision-master.html`. |
| `node review-workspace/index.check.mjs` | Passed: contract logic and real browser import OK. |
| `LC_ALL=C LANG=C pnpm check` and `LC_ALL=C LANG=C pnpm lint` | Passed on the final source tree. |
| `LC_ALL=C LANG=C pnpm whitespace:check` | OK: 32 changed paths, 68 verified exemptions. |
| `git diff --check` | Passed. |
| `LC_ALL=C LANG=C UV_CACHE_DIR=/tmp/researchspec-uv-cache pnpm test` | 651 tests: 647 passed, 0 failed, 4 skipped (browser acceptance skip path not taken; Chrome was present). |
| `pnpm dev:review-workspace --no-open` | Built all v2 and revision-master previews successfully. |
| `LC_ALL=C LANG=C pnpm release:verify` | Passed: `researchspec-0.1.2.tgz`, 7328 files, 38381107 bytes compressed. |
| `LC_ALL=C LANG=C pnpm arsu:check` and `idempotence` | Passed with no drift. |
| `node scripts/own-vendor-maintenance.mjs check` and `node scripts/arsu-maintenance.mjs check` | Passed after records/baseline refresh with `LC_ALL=C LANG=C`. |
| `openspec validate upgrade-interactive-review-framework --strict` | Valid. |

## Capability and audit synchronization

Capability packages were re-authored with `pnpm paper-humanizer:author` and `pnpm revision-master:author`. The four `review-workspace/index.html` copies (SHA-256 `c3a0f2f7e9d6870d7f61af3e79c5cc8e7185a44a6a696ba06106acd07bdcfd65`) and three `review-workspace/revision-master.html` copies (SHA-256 `5885703ad71cad47f0e8d305c0a20bf26ad10d311c7d3501be048d52f8261f6d`) match the root templates and the regenerated `manifest.yaml` hashes.

Because the packaged HTML changed, the owned-vendor and ARSU anchors were refreshed through their maintenance workflows. `05-semantic-review.md` for paper-humanizer, revision-master, and ARSU records the interactive-review upgrade recheck; `artifacts`, `records`, and `baseline` were regenerated, and both maintenance `check` commands pass. The maintenance tooling requires `LC_ALL=C LANG=C` for deterministic hash sorting of Chinese-named files; no unrelated anchor content was altered to work around locale ordering.

## Browser acceptance

Temporary headless Chrome CDP acceptance scripts outside the repository (`/tmp/rs-review-accept/`) exercised the rebuilt previews:

- 12 preview cases × 2 viewports (1440×900, 390×844) × 6 themes = 144 combinations, zero failures and zero console errors or horizontal overflow. Report: `/tmp/rs-review-accept/report.json`; 60 screenshots under `/tmp/rs-review-accept/screenshots/`.
- 8 interaction probes passed: direct Agent disposition preserves evidence, empty-state filter reset, inline composer save/Escape cancel, compare-mode TOC hiding, v2 narrow bottom-nav drawers, blocked-storage banner plus invalid-theme fallback to warm, revision-master stages/summary strip/segmented rail/alerts/three-tier right rail, and revision-master narrow drawers. Report: `/tmp/rs-review-accept/probe-report.json`.
- Six contact sheets covering article desktop/narrow, revision-master board desktop/narrow, comparison desktop, and bilingual narrow were visually reviewed across all six themes.

These browser checks are local offline UI acceptance, not a live host or model campaign. No dependency installation, global installation, commit, branch change, or developer server was performed.
