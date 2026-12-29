# Proposal

## Why

A single browser fix changed 22 files because the authoring pipeline copied
application bundles into multiple audited vendor packages. The installed CLI
already uses the shared templates.

## What Changes

- Keep each template and its digest under framework ownership. Check the
  browser build against its sources and verify installed bytes at registry load.
- Retain package-local knowledge integrity, review handoffs and recovery resources.
- Skip converter and website builds on PRs confined to the review frontend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mvp-release-readiness` defines how CI checks the shared templates, how
  installed instructions resolve them and when a frontend change can skip
  converter and documentation builds.

## Impact

Five generated packages, the capability registry and the current ARSU,
Paper-Humanizer and Revision Master audits need a one-time migration.
The npm package gains `review-workspace/templates.json`. Procedure and graph
instructions keep their resource IDs, paths, digest fields and review authority.
The change adds no dependency or user workspace migration.
