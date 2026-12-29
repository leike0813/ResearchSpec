# Proposal

## Why

The [December harness audit](../../../audits/agent-harness/2026-12-29/README.md) found that several native roles use incompatible tool names, multiple clients discover the same project files, and some project instruction paths now have upstream documentation. A successful installation alone cannot establish that the intended host applies the restrictions. The current catalog also lacks named integrations for MiniMax Code, Command Code and Amp.

## What Changes

- Add `minimax-code`, `command-code` and `amp` to the existing picker and CLI. Preserve universal defaults, delivery modes, the literature step and stored selections.
- Correct host-specific worker permissions and expose limits of shared discovery. **BREAKING** Withdraw unverifiable managed worker definitions from active delivery with safe retirement and inline fallback.
- Extend reviewed research entries and command delivery. Check new prompt guard candidates against model-visible per-turn behavior and project scope.
- Reconcile client-specific paths and remove redundant Skill copies only where discovery is verified. Retain Amazon Q with an explicit limitation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-tool-delivery` — catalog membership, native coverage, project paths, shared Skill consumers and safe retirement.

## Impact

Affects init/update, manifest target validation, status/check/doctor, generated entry documentation, projection tests and dogfood coverage. Existing `all` expressions expand to the new catalog. No model calls, global installation, workflow schema change, new runtime dependency or host trust changes.
