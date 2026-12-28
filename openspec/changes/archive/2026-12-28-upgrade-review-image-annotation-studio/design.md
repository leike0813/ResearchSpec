# Design

## Context

See `proposal.md` for motivation and scope. The generic review workspace (`review-workspace.v2`) bundles a single self-contained HTML artifact (`review-workspace/index.html`) under strict CSP (`connect-src 'none'` offline, `'self'` online), zero raw hex CSS outside `:root` across six themes, a 4 MiB draft-sync ceiling, and strict dual-end schema validation in TypeScript/Zod. No new npm dependencies are authorized.

## Goals / Non-Goals

**Goals:**
- Unify image mark types, validation, geometry, spatial summaries, and PDF word overlap extraction in one zero-Node-dependency module shared by browser and host.
- Provide image-editor-grade canvas manipulation (cursor-anchored zoom 10%–800%, Space/middle-mouse pan, minimap, read-only 90° rotation, zoom-invariant strokes/handles, keyboard shortcuts, inline document overlays) with nine primitive shapes and flat composite groups.
- Deliver dual-track Agent handoff: compact canonical vector JSON inside `result.json` plus host-derived visual and structured evidence packs (`manifest.json`, `summary.md`, annotated overview visuals, and per-comment ROI crops).

**Non-Goals:**
- Destructive image editing, pixel filters, eyedropper sampling, or modifying frozen source images.
- Adding native npm image/canvas packages or embedding rasterized PNGs inside `draft.json` or `result.json`.
- Changing Revision Master's `revision-master-review-result.v1` contract (remains `text | whole` only).

## Decisions

### 1. Single Source of Truth for Image Mark Contract (`src/review-workspace/image-mark-contract.ts`)
- **Choice**: Extract a pure ES2022 shared module imported by both `src/review-workspace/v2.ts` (Zod validation) and `review-workspace/src/core/` (browser math/validation), mirroring `pdf-contract.ts` and `round-contract.ts`.
- **Rationale**: Eliminates schema drift between browser drafts, host submission validation, discussion summaries, and visual evidence rendering.
- **Alternative considered**: Maintaining parallel definitions in `review-workspace/src/core/image-mark-math.ts` and `src/review-workspace/v2.ts`; rejected due to high divergence risk across nine shapes and composite groups.

### 2. Flat Composite `group` Mark Inside `schema_version: "2"`
- **Choice**: Represent multi-shape comments as `{ kind: "group", marks: ImageMarkPrimitive[], label?, intent? }` bounded to 2–16 primitives with nesting disallowed, while keeping single-shape marks flat and optional metadata omitted by default.
- **Rationale**: 100% backward compatible with legacy v2 drafts, results, and round histories while enabling "#1a circle + #1b arrow + #1c callout" under one comment.
- **Alternative considered**: Introducing `schema_version: "3"` or a separate `marks[]` field on `ImageAnchor`; rejected because it would break strict v2 interoperability.

### 3. Host-Derived Visual Evidence Pack with Zero New Dependencies (`src/review-workspace/image-evidence.ts`)
- **Choice**: Parse native PNG/JPEG/GIF/WebP pixel dimensions in pure Node, render high-contrast dual-stroke SVGs with an explicit cross-platform CJK+Latin font stack (`Noto Sans CJK SC`, `PingFang SC`, `Microsoft YaHei`, `DejaVu Sans`, etc.), and probe locally installed `resvg` → `rsvg-convert` → `magick` → `inkscape` via shell-free `execFile` with bounded timeouts and figure/crop caps (24 figures / 64 crops / 8s raster budget).
- **Rationale**: Keeps browser input untrusted (host renders solely from frozen assets and validated vector marks), keeps `result.json` and `draft.json` lean, and guarantees graceful SVG-only fallback without ever blocking submission persistence.
- **Alternative considered**: Browser-side Canvas raster upload (rejected: untrusted input and 4 MiB draft / 64 MiB submission bloat) or adding `@resvg/resvg-js`/`sharp` (rejected: unnecessary native dependency).

### 4. Modular Studio UI with Zoom-Invariant Vector Overlay
- **Choice**: Split `ImageAnnotatorModal.tsx` into `useCanvasViewport.ts`, `MarkSvgLayer.tsx`, `CanvasMinimap.tsx`, and `InspectorPanel.tsx`; reuse `MarkSvgLayer` across the studio, Markdown/LaTeX inline figures (`BlockView.tsx`), and PDF pages (`PdfPages.tsx`). Use `vector-effect="non-scaling-stroke"` and `1 / zoom` handle/badge compensation, with exact inverse-rotation pointer mapping for 90°/180°/270° read-only view transforms.
- **Rationale**: Prevents blurry zoomed strokes and keeps all rendering surfaces visually identical.

## Risks / Trade-offs

- [Missing system fonts during SVG-to-PNG rasterization] → Mitigation: Embed an explicit CJK+Latin font stack in generated SVGs and use `dy="0.35em"` instead of `dominant-baseline="central"` so `resvg` and other converters render labels and badges reliably.
- [Slow or missing host rasterizer delaying review submission] → Mitigation: Wrap evidence pack generation in bounded timeouts and non-fatal error handling after atomic history write, falling back to deterministic SVG + `manifest.json` + `summary.md`.
- [Capability package manifest hash drift after rebuilding `review-workspace/*.html`] → Mitigation: Re-run `pnpm paper-humanizer:author` and `pnpm revision-master:author` as part of build verification.
