# Spec Delta

## ADDED Requirements

### Requirement: Multi-theme offline presentation with local preference persistence
The browser workspace SHALL provide six offline themes (`warm` default, `clear`, `ink`, `moss`, `abyss`, `graphite`) switchable from the header without reload. Theme changes SHALL preserve scroll position, selection, filters, drafts, and submission state. Preference SHALL stay browser-local with `warm` fallback on unavailable or unknown storage values, never altering exported results.

#### Scenario: Reviewer switches to a dark theme mid-review
- **WHEN** the reviewer opens the header theme menu, selects `abyss` or `graphite`, and closes the menu or presses Escape
- **THEN** all surfaces, paper canvas, highlights, overlays, and controls update immediately to readable dark-theme contrast without losing unsaved edits, active selection, or draft state

#### Scenario: Browser storage is unavailable or holds an unrecognized theme
- **WHEN** the page loads while browser storage is blocked or stores a retired or invalid theme ID
- **THEN** the workspace falls back to the default `warm` theme and still allows switching themes for the current session without error

### Requirement: Three-layer hierarchy and non-blocking status feedback
The workspace SHALL separate identity and submission controls in the header, reading and navigation controls in a reader toolbar, and outline and annotations in collapsible side panes. Storage warnings and post-submission receipts SHALL use non-blocking status banners showing the export revision and acknowledged `result_path` with a copy action while keeping drafts editable.

#### Scenario: Reviewer submits in a connected session
- **WHEN** the reviewer explicitly submits the current review and the local receiver acknowledges publication
- **THEN** a non-blocking banner shows the incremented export revision and exact `result_path` without locking the draft or forcing a file download

#### Scenario: Browser storage fails during review
- **WHEN** browser-local storage cannot read or write drafts
- **THEN** a visible warning banner reports memory-only drafting and keeps both explicit submission and backup result download accessible

### Requirement: Contextual inline editing and direct disposition triage
Text-selection tools SHALL appear near the selection and open a viewport-clamped inline popover editor supporting `Ctrl/Cmd+Enter` save and `Escape` cancel without blank entries or scroll loss. Agent cards SHALL expose direct disposition controls (`include`, `exclude`, `revise`, `defer`), expandable evidence, notes, source/disposition filters with empty-state reset, and undoable user comment deletion.

#### Scenario: Reviewer edits a new comment inline and saves with keyboard
- **WHEN** the reviewer selects text in a block, activates the nearby annotation tool, types feedback in the popover editor, and presses `Ctrl+Enter` or `Cmd+Enter`
- **THEN** the comment is recorded in document order without scrolling away from the selected passage and focus returns predictably

#### Scenario: Reviewer triages an Agent item directly from the card
- **WHEN** the reviewer selects a disposition on an Agent review card and optionally expands evidence or adds a user note
- **THEN** the disposition updates immediately while the original Agent evidence and recommendation remain intact

#### Scenario: Filters match no annotations
- **WHEN** active source, disposition, or search filters exclude every item
- **THEN** the annotation rail displays an explicit empty state with a one-click reset action while keeping filtered-out drafts intact

### Requirement: Responsive narrow-screen drawer navigation
At narrow viewport widths, the workspace SHALL preserve single-column manuscript readability while exposing the outline/search pane and annotation rail through a bottom navigation bar and dismissible slide-up drawers. Bilingual and candidate-comparison pairs SHALL stack cleanly on narrow screens while keeping both sides independently annotatable.

#### Scenario: Reviewer switches panes on a narrow screen
- **WHEN** the viewport is narrow and the reviewer opens the outline or annotation drawer from the bottom navigation bar and later dismisses it with Escape or the backdrop
- **THEN** the full outline or annotation list is accessible without horizontal overflow and dismissing returns cleanly to the reading canvas
