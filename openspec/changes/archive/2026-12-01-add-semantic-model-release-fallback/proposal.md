# Proposal

## Why

A hybrid setup depends on one Hugging Face download route, including the CDN that serves the model weights. An independent project-owned copy can complete setup when that route fails.

## What Changes

- Publish the five pinned model files as ResearchSpec GitHub Release assets with upstream license and provenance.
- Switch model download sources during explicit hybrid setup when a source fails. Check downloaded files against their pinned sizes and SHA-256 digests.
- Report the file, sources and failure categories when neither source works.

## Capabilities

### New Capabilities

### Modified Capabilities

- `local-semantic-search` adds a verified backup source within a single preparation attempt.

## Impact

The change affects model download during `init/update` hybrid preparation and its user documentation. Existing model and index identities, the workspace schema, and CLI arguments are preserved.
