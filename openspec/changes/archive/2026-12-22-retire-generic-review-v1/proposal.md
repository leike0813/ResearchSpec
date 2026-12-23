# Proposal

## Why

The generic reader briefly presents an unrelated import screen while loading a prepared review. Its obsolete recovery route also requires duplicate contracts and packaged assets.

## What Changes

- **BREAKING** Remove generic v1 workspace and result processing, recovery pages and exports.
- Open session documents directly with motion-sensitive loading feedback. Keep offline v2 import.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interactive-manuscript-review-workspace` accepts only v2 generic review documents, opens a prepared session directly, and retains manual offline import.

## Impact

Callers of the removed generic descriptor and result APIs must use the v2 projections and result validator. The reader template, preparation CLI, Paper Humanizer and review-response package generators, release checks, Agent guidance and tests change together. Revision Master retains its independent protocol. Existing user files and browser storage are untouched.
