# Spec Delta

## ADDED Requirements

### Requirement: Shared multi-theme presentation across review workbenches
The revision-master workbench SHALL support the same six offline themes (`warm` default, `clear`, `ink`, `moss`, `abyss`, `graphite`) via an in-header switcher sharing browser-local persistence with the generic workspace. Switching themes SHALL update all stages, alerts, comparisons, and drawers immediately without losing drafts, selections, or confirmations, falling back to `warm` on invalid or blocked storage.

#### Scenario: Reviewer switches theme while reviewing a strategy
- **WHEN** the reviewer switches to `graphite` or `abyss` during strategy review
- **THEN** all stage panels, tri-state indicators, blocker alerts, and confirmation controls update immediately while retaining the selected comment, current stage, and unsaved draft notes

### Requirement: Scannable stage navigation and top summary strip
The four-stage navigation bar SHALL display each stage's current scope-confirmation state (`pending` vs `confirmed` for `coverage`, `board`, and `strategy`, and distinct seen-only status for `round`). Below the stage bar, a scannable summary strip SHALL present the current review target, confirmation scope, unresolved matters, and next step derived strictly from the frozen snapshot and current draft.

#### Scenario: Reviewer inspects stage readiness at a glance
- **WHEN** the reviewer switches between `coverage`, `board`, `strategy`, and `round`
- **THEN** the stage tabs and summary strip immediately reflect the active stage's candidate scope, unresolved blockers or unlocated items, and next step

### Requirement: Segmented navigation rail and prominent exception alerts
The left rail SHALL switch between the filtered review-item ledger (showing Agent semantic state, user draft state, and applicable focus-request or round-seen badges) and the full frozen document outline. When a selected item has a material blocker or lacks a reliable manuscript location, the main stage SHALL display a prominent alert without fabricating a location or implying readiness.

#### Scenario: Reviewer selects a blocked or unlocated comment
- **WHEN** the selected comment has an unresolved material blocker or no verified manuscript location
- **THEN** the main panel surfaces a dedicated warning or danger alert describing the blocker or unlocated limitation while keeping the full frozen document directory accessible

### Requirement: Three-tier right rail separating feedback, secondary notes, and explicit confirmation
The right rail SHALL separate actions into three tiers: (1) current-object feedback with side-by-side Agent semantic, user draft, and frozen formal graph states, direct disposition choices, draft notes, and focus-switch request; (2) a tabbed panel for independent annotations, stage overall note, and recorded feedback; and (3) an elevated explicit scope-confirmation tier (or distinct round-seen tier) with a formal Gate/Decision disclaimer.

#### Scenario: Reviewer distinguishes single-item draft from stage confirmation
- **WHEN** the reviewer records a draft disposition or note for one comment
- **THEN** the user-draft state updates without marking the stage scope confirmed, and scope confirmation remains an explicit separate action in the confirmation tier

#### Scenario: Stage scope is blocked from confirmation
- **WHEN** the active scope has an unresolved material blocker or needs-adjustment feedback
- **THEN** the confirmation tier disables scope confirmation and explains why confirmation remains pending

### Requirement: Non-blocking submission banners and narrow-screen drawer layout
Connected submission receipts and browser-storage unavailability warnings SHALL appear in non-blocking top status banners displaying the export revision and acknowledged `result_path` with a copy action while leaving drafts editable. At narrow viewport widths, the workbench SHALL remain usable via a bottom navigation bar and dismissible slide-up drawers switching between the item/document rail, the active candidate panel, and the feedback/confirmation rail.

#### Scenario: Reviewer operates revision-master on a narrow viewport
- **WHEN** the viewport is narrow and the reviewer switches between the comment list, candidate panel, and feedback/confirmation drawer
- **THEN** all review actions, stage navigation, and confirmation controls remain reachable without horizontal layout breakage
