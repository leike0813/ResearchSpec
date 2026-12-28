## MODIFIED Requirements

### Requirement: Recoverable manuscript markup
The generic reader SHALL restore unfinished browser drafts, support reselecting and dragging text boundaries in one block, and provide a full-canvas image annotation studio with inline figure overlays and point, rectangle, ellipse, polygon, arrow, line, freehand, highlighter, callout, and flat composite group marks on captured images and PDF pages.

#### Scenario: Resume editing
- **WHEN** a reviewer reloads a compact manuscript while editing a mark
- **THEN** its draft is available only on the matching snapshot and no submission occurs

#### Scenario: Composite image annotation
- **WHEN** a reviewer appends multiple related shapes under one image comment with optional style, label, or semantic intent and submits
- **THEN** the exported v2 result preserves every sub-mark in normalized coordinates under one comment identity

#### Scenario: Canvas manipulation and read-only view transforms
- **WHEN** a reviewer zooms around the cursor, pans, uses the minimap, peeks at the clean image, or rotates the canvas 90 degrees while marking an image
- **THEN** marks remain crisp at any zoom level and exported coordinates stay accurately mapped to the frozen unrotated image

#### Scenario: Inline document figure overlay
- **WHEN** an embedded figure in a reflowable manuscript or a frozen PDF page has image annotations
- **THEN** the reading view displays read-only mark overlays and a quick entry back to the image annotation studio

## ADDED Requirements

### Requirement: Image mark contract remains backward compatible and strict
Generic review v2 validation SHALL accept legacy four-shape marks without new fields, enforce normalized bounds and non-degenerate geometry on all extended primitives and flat groups, and keep image anchors rejected by Revision Master.

#### Scenario: Legacy four-shape results remain valid
- **WHEN** an existing v2 workspace result or draft contains minimal point, rectangle, arrow, or freehand marks without style, label, or intent fields
- **THEN** browser and host validators accept the payload unchanged

#### Scenario: Invalid geometry or nested groups are rejected
- **WHEN** a submitted mark has out-of-bounds coordinates, a zero-area polygon, empty callout text, fewer than two group members, or a nested group
- **THEN** validation rejects the payload before draft persistence or result publication

#### Scenario: Revision Master remains text and whole only
- **WHEN** an image anchor is supplied to a Revision Master feedback payload
- **THEN** Revision Master validation rejects the anchor
