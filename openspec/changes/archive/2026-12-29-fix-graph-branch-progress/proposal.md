# Proposal

## Why

After a human passes the plan Gate and approves a paper-humanizer plan, the CLI can leave the run active with no eligible work and report the recorded Decision as missing. A review of 32 paths across 15 presets also found blocked mid-entries and patent runs that completed before the selected work could begin.

## What Changes

- Resolve each choice on its owner. Let one-shot approval open the first revision and require the preceding review's continue choice for each later round.
- Evaluate completion on the chosen path. A deferred plan can finish at the exit Gate. Selecting optional patent work makes it part of the run's completion conditions.
- Restore the `review`, `revision`, `re-review` and `final-integrity` entries of `academic-pipeline`. Use explicit inputs for work outside the confirmed slice and preserve the authority of in-scope outputs and controls.
- **BREAKING** In new `paper-humanizer` 0.3.0 runs, verification requires a round-qualified selector such as `verification@1`. Existing 0.2.0 runs retain their frozen `verification` node.
- Distinguish an unavailable round, a closed branch, a missing control and an unmet dependency in node instructions. Correct Gate verdict help and examples to include the required reason.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `capability-graph-engine` — owner-scoped choices, completion, review-first rounds, mid-entry inputs and bounded node blockers.
- `paper-humanization` — separate approval, deferral and acceptance, with verification for each candidate.
- `patent-workflow-profiles` — finish the selected intelligence branches and any approved protection layout.
- `cli-interface` — report actionable selector errors and document the existing Gate verdict requirements.

## Impact

The shared runtime and CLI interpret existing schema 2 records. The humanization preset, citation and integrity input policies, generated registries, ARSU audit records, CLI references, usage guidance and regression tests change together. No new dependency, workspace migration, automatic retry or new permission is required. Read commands leave persisted state unchanged. Already completed runs stay closed.
