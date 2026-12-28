# Tasks

## 1. SSOT Image Mark Contract & Validation

- [x] 1.1 Create `src/review-workspace/image-mark-contract.ts` defining all nine primitives, optional style/label/intent metadata, flat composite `group` marks, geometry operations, spatial summaries, and PDF word overlap extraction, and verify with `pnpm check`.
- [x] 1.2 Update `src/review-workspace/v2.ts`, `review-workspace/src/core/types.ts`, and `review-workspace/src/core/image-mark-math.ts` to share the contract, and verify backward compatibility and boundary rejections in `tests/review-workspace-v2.test.ts`.

## 2. Host Visual Evidence Pack, Discussion & CLI Handoff

- [x] 2.1 Implement `src/review-workspace/image-evidence.ts` with pure-Node PNG/JPEG/GIF/WebP dimension parsing, dual-stroke overview and ROI crop SVG rendering with CJK+Latin font stack, local `resvg`/`rsvg-convert`/`magick`/`inkscape` rasterization with non-blocking SVG fallback, `manifest.json`, and `summary.md`; verify deterministic SVG fallback and real `resvg` PNG rendering.
- [x] 2.2 Wire automatic evidence pack materialization and optional `review_saved.image_evidence_path` into `src/review-workspace/session.ts`, add `--image-evidence` to `src/review-workspace/prepare-cli.ts`, enrich `discussionContext` with `image_mark_summary` in `src/review-workspace/discussion-target.ts`, update `src/review-workspace/instructions.ts` and `src/review-workspace/index.ts`, and verify end-to-end in `tests/review-session.test.ts`.

## 3. Image Annotation Studio UI & Theme Tokens

- [x] 3.1 Build `useCanvasViewport.ts`, `MarkSvgLayer.tsx`, `CanvasMinimap.tsx`, `InspectorPanel.tsx`, and upgrade `ImageAnnotatorModal.tsx` with cursor-anchored 10%–800% zoom, Space/middle-mouse pan, minimap, 90° read-only rotation, checkerboard backdrop, zoom-invariant strokes/handles, nine tools, composite shape appending, and keyboard shortcuts; verify in real Headless Chrome via `node review-workspace/index.check.mjs`.
- [x] 3.2 Add semantic image annotation tokens and studio layout styles in `review-workspace/src/design/tokens.css` and `review-workspace/src/design/ui.css`, and verify CSP, safe DOM, zero raw hex outside `:root`, and 6-theme gates via `pnpm review-workspace:build && pnpm review-workspace:check`.

## 4. Document Reader Integration, Packaging & Docs

- [x] 4.1 Integrate unified read-only `MarkSvgLayer` overlays and quick-entry badges into `BlockView.tsx` and `PdfPages.tsx`, wire studio discussion and shortcuts into `App.tsx`, `discussion.ts`, and `DiscussionPanel.tsx`, and verify inline overlay badge in `node review-workspace/index.check.mjs`.
- [x] 4.2 Re-author capability packages (`pnpm paper-humanizer:author && pnpm revision-master:author`), update `docs/user/review-workspace.md` and `AGENTS.md`, and verify the 73-case review workspace test suites and modified-file ESLint pass with zero errors.
