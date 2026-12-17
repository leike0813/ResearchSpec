# Proposal

## Why

The two shipped browser review surfaces (`review-workspace/index.html` for `review-workspace.v2` and `review-workspace/revision-master.html` for `revision-master-review-workspace.v1`) currently have different visual languages, dense headers and side rails, modal annotation flows, and nested `<details>` stacks that hide confirmation scope and unresolved blockers. The reviewed multi-theme prototype (`.od-work/theme-diversity-index.html`) establishes a unified visual system with six distinct themes, clearer three-layer information hierarchy, low-interruption contextual annotation, and a focused revision-master workbench ready to be adopted in production.

## What Changes

- Introduce a shared offline design-token and six-theme system (`warm` 暖纸 default, `clear` 清纸, `ink` 墨线, `moss` 苔原, `abyss` 深海, `graphite` 石墨) with an in-header theme switcher, browser-local preference persistence (`try/catch` fallback), and state-preserving real-time switching across both review workbenches without modifying result schemas or project files.
- Upgrade `review-workspace/index.html` (`review-workspace.v2`) to the prototype's three-layer layout:
  - Simplified header with frozen snapshot pill, draft/submission indicator, theme switcher, offline import/info/undo-redo controls, and distinct download vs. submit actions;
  - Non-blocking status banners for storage-unavailable fallback and post-submission acknowledgement (`result_path`, export revision, copy-path action, and continued draft editing);
  - Floating reader toolbar (zoom, focus mode, reading/compare toggle, annotation stepping, and prominent return-to-reading-position pill);
  - Refined three-column workspace with document-search hit stepping, collapsible multi-level outline, distinct Agent/User/Overlap highlights, hover/focus block annotation triggers, bilingual/comparison views, source-pill and disposition filters, direct Agent card disposition bars with expandable evidence/notes, nearby inline popover annotation editor, lightweight overlap menu, undoable delete toasts, and mobile bottom-nav slide-up drawers.
- Upgrade `review-workspace/revision-master.html` (`revision-master-review-workspace.v1`) to share the same visual and theme system while de-noising its workflow surface:
  - Four-stage navigation tabs showing live scope-confirmation status badges;
  - Top scannable four-cell summary strip (current review target, confirmation scope, unresolved matters, next step);
  - Segmented left rail switching between filtered review items (with tri-state badges) and the full frozen document outline;
  - Prominent material-blocker and unlocated-comment alerts alongside stage-specific candidate cards and a bounded reading/excerpt panel;
  - Three-tier right rail separating current-object feedback (with Agent semantic / user draft / frozen formal graph tri-state clarity and focus-switch request), tabbed secondary panels (independent annotations, overall note, recorded feedback), and an elevated explicit scope-confirmation / round-seen tier with formal Gate/Decision disclaimer;
  - Narrow-screen bottom navigation and slide-up drawers.
- Maintain strict offline single-file delivery, CSP (`connect-src 'none'` in templates, zero external resources), safe DOM construction (no `innerHTML` / `insertAdjacentHTML` / `document.write` / `eval`), and existing `review-workspace.v2`, `revision-master-review-workspace.v1`, local-session, and retained `v1.html` contracts.
- Synchronize capability package copies (`skills/capabilities/*/review-workspace/{index.html,revision-master.html}` and manifests), preview harness integration, browser/unit checks, and user documentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interactive-manuscript-review-workspace`: Add requirements for the six-theme visual system and live browser-local theme switching, three-layer header/toolbar/rail hierarchy with non-blocking submission and storage banners, inline contextual annotation editing and direct Agent disposition controls, and narrow-screen drawer navigation while preserving all v2 contract, security, offline, and v1 recovery guarantees.
- `revision-master-review-workspace`: Add requirements for the shared six-theme visual system, stage-level confirmation status indicators, scannable stage summary strip, segmented item/outline left rail, three-tier right-rail feedback and explicit scope-confirmation hierarchy, prominent blocker/unlocated alerts, and narrow-screen drawer usability while preserving all revision-master v1 contracts and authority boundaries.

## Impact

- **Review templates & shared UI sources**: `review-workspace/index.html`, `review-workspace/revision-master.html`, and a deterministic shared CSS/token/theme build source and checker script so both pages share one token SSOT (`review-workspace/v1.html` remains untouched).
- **Capability packages**: Re-authored copies of `review-workspace/index.html` and `review-workspace/revision-master.html` and updated SHA-256 entries in `skills/capabilities/{check-paper-humanization-review,transform-paper-humanization-revision,transform-review-response-comment-atomization,design-review-response-workboard-planning,generation-review-response-round}/`.
- **Preview harness & tests**: `harness/review-workspace-preview.ts`, `scripts/run-skill-harness.mjs`, `review-workspace/index.check.mjs`, `tests/review-workspace.test.ts`, `tests/review-session-browser.test.ts`, and `tests/revision-master-workspace.test.ts`.
- **Documentation**: `docs/user/review-workspace.md` (and `harness/README.md` if preview selector placement notes change).
- **Non-impacted boundaries**: `review-workspace.v2`, `review-workspace-result.v2`, `revision-master-review-workspace.v1`, `revision-master-review-result.v1` schemas, `src/review-workspace/session.ts` receiver protocol, `review-workspace/v1.html`, and all ResearchSpec CLI/workflow mutation authorities remain unchanged.
