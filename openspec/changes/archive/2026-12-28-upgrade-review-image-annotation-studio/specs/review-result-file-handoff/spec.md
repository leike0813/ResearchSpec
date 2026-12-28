## MODIFIED Requirements

### Requirement: Review sessions deliver results to fixed task-local files
The system SHALL serve a retained frozen review through a local or trusted LAN session and publish explicit exports to `result.json` beside the retained workspace with immutable history at `results/<submission-id>.json`. When a generic v2 export includes image annotations, the host SHALL also derive a read-only Agent image evidence pack beside the submission without embedding rasters in drafts or `result.json`.

#### Scenario: Browser cannot download
- **WHEN** the reviewer exports either current review protocol in a connected session
- **THEN** the complete result is saved without invoking browser download and the page shows the saved path only after acknowledgement

#### Scenario: Sources or workflow files exist nearby
- **WHEN** an export is saved
- **THEN** the receiver writes only its review result resources and never modifies source captures, manuscript, SQLite, handoff or graph files

#### Scenario: Submission with image annotations derives Agent visual evidence
- **WHEN** a generic v2 submission contains one or more image annotations
- **THEN** the host writes `results/<submission-id>.image-evidence/` (mirrored to `image-evidence/`) containing `manifest.json`, `summary.md`, annotated overview visuals, and per-comment ROI crops, and reports `image_evidence_path` on the `review_saved` receipt while leaving non-image receipts unchanged

#### Scenario: Local rasterizer unavailable or offline result handoff
- **WHEN** no local SVG-to-PNG converter is installed or a reviewer exports a v2 result offline
- **THEN** submission persistence succeeds with deterministic SVG evidence and structured summaries, and offline results can materialize the same evidence pack through the preparation CLI
