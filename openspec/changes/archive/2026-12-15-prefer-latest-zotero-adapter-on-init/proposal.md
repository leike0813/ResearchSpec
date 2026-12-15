# Prefer the latest stable Zotero adapter during init

## Why

Zotero Agents publishes Host Bridge independently of ResearchSpec. An installation limited to the packaged release can miss compatible CLI and Skill updates. Offline projects still need a working snapshot.

## What Changes

- Resolve the verified stable Library Agent bundle from GitHub on explicit init selection. Fall back to the packaged snapshot on acquisition or admission failure.
- Keep the chosen release together for offline update and report its provenance.
- Refresh the audited snapshot to bundle 0.5.3 and CLI 0.5.2.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `literature-system-adapters` permits bounded online resolution and defines fallback.
- `zotero-literature-adapter-conversion` updates the immutable input and shared adaptation rules.
- `agent-tool-delivery` retains one coherent release for offline projection.
- `cli-interface` reports resolution and fallback to users and automation.

## Impact

Init can download upstream code and instructions ahead of manual review. Local delivery and inspection never execute them. The existing installation manifest records provenance. No additional CLI command, dependency or plugin installation is required.
