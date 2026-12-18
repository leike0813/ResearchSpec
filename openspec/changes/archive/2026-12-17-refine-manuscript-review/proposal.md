# Proposal

## Why

Inline math breaks sentences into separate paragraphs, local image references can miss captured assets, and cancelling a comment can leave a blank record that prevents submission. Reviewers need to read, inspect and annotate a paper without losing their place.

## What Changes

- Prototype a document-first review surface with collapsible panes, contextual notes, reversible decisions and a paired comparison.
- Preserve inline math, figures and table structure through preparation, with accessible offline rendering and readable fallback.
- Exercise the design on a representative illustrated manuscript before changing the shipped template.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interactive-manuscript-review-workspace` adds requirements for reading continuity, contextual review and reliable static layout.
- `review-workspace-preview-harness` adds representative media and annotation journeys.

## Impact

Start with an isolated HTML prototype using static KaTeX output. Production work affects the v2 document projection and validation, shared browser template, capability copies, preview fixtures, tests and review documentation. Keep old snapshots readable and retain the result format, offline access and explicit local submission. Leave revision-master's business interactions and v1 recovery intact.

## Additional scope

Offer review at concrete manuscript handoffs. Ask for local or trusted-LAN access before every launch. Support the project's manuscript and delivery formats and explicit bilingual alignment. This also modifies `review-result-file-handoff` and `revision-master-review-workspace` for both session entry points.
