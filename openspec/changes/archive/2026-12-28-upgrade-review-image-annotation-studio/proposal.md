# Proposal

## Why

The generic manuscript review workspace (`review-workspace.v2`) previously limited image annotation to a cramped `720px × 62vh` dialog with center-locked zoom, scaled SVG strokes, four single-color shapes (`point`, `rectangle`, `arrow`, `freehand`), and raw normalized coordinate exports. Reviewers could not inspect high-resolution academic figures or PDF pages with standard image-editing canvas controls, combine multiple visual callouts under one comment, or hand multimodal and text Agents intuitive spatial and visual evidence.

## What Changes

- Upgrade the generic review image annotator into a full-viewport image annotation studio with cursor-anchored 10%–800% zoom, fit/actual-size/fit-width/focus-mark navigation, Space and middle-mouse panning, minimap navigator, checkerboard transparency backdrop, 90° read-only view rotation, zoom-invariant vector strokes and handles, hold-to-peek clean original view, live pixel/normalized coordinates, continuous-draw lock, and keyboard shortcuts.
- Expand the strict `review-workspace.v2` image mark contract to nine primitive shapes (`point`, `rectangle`, `ellipse`, `polygon`, `arrow` with optional `double_headed`, `line`, `freehand`, `highlighter`, `callout`), optional `style` / `label` / `intent` metadata, and flat composite `group` marks (2–16 primitives, no nesting), while keeping legacy four-shape v2 results and Revision Master's text/whole-only boundary intact.
- Render read-only inline annotation overlays and mark-count badges on embedded document figures in Markdown/LaTeX views alongside unified PDF page overlays.
- Automatically derive a host-side, read-only Agent visual evidence pack (`results/<submission-id>.image-evidence/`, mirrored to `image-evidence/`) upon generic v2 submission whenever image annotations exist, containing structured spatial/pixel/PDF-word `manifest.json` (`image-annotation-digest.v1`), `summary.md`, high-contrast annotated overview visuals, and per-comment ROI crops (rasterized to PNG via locally installed `resvg` / `rsvg-convert` / `magick` / `inkscape`, with non-blocking SVG-only fallback), plus an offline `--image-evidence RESULT_JSON` CLI path and enriched `image_mark_summary` discussion context.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interactive-manuscript-review-workspace`: Upgrade image annotation canvas controls, expand supported primitive and flat composite image marks with optional style/label/intent metadata, add inline figure overlays, and preserve backward compatibility and strict validation boundaries.
- `review-result-file-handoff`: Derive read-only host-side Agent image evidence packs (manifest, summary, overview visuals, and per-comment ROI crops with graceful SVG fallback) on generic v2 submissions containing image annotations, surface optional `image_evidence_path` on `review_saved` receipts, and support offline generation via CLI without embedding rasters in drafts or `result.json`.
- `review-workspace-discussion`: Enrich image-mark discussion targets with bounded spatial, intent, and overlapping PDF word summaries (`image_mark_summary`) and allow launching discussion directly from the image studio while keeping chat records out of review results.

## Impact

- Shared contract & validation: `src/review-workspace/image-mark-contract.ts`, `src/review-workspace/v2.ts`, `review-workspace/src/core/types.ts`, `review-workspace/src/core/image-mark-math.ts`.
- Host evidence & session/CLI/discussion: `src/review-workspace/image-evidence.ts`, `src/review-workspace/session.ts`, `src/review-workspace/discussion-target.ts`, `src/review-workspace/prepare-cli.ts`, `src/review-workspace/instructions.ts`, `src/review-workspace/index.ts`.
- Browser studio & reader integration: `review-workspace/src/kit/ImageAnnotatorModal.tsx`, `review-workspace/src/kit/image-annotator/*`, `review-workspace/src/design/tokens.css`, `review-workspace/src/design/ui.css`, `review-workspace/src/apps/v2/{BlockView,PdfPages,App,discussion,DiscussionPanel}.tsx`.
- Built assets, capability manifests, tests, and docs: `review-workspace/{index,revision-master}.html`, `skills/capabilities/*`, `tests/review-workspace-v2.test.ts`, `tests/review-session.test.ts`, `review-workspace/index.check.mjs`, `docs/user/review-workspace.md`, `AGENTS.md`. Zero new npm dependencies.
