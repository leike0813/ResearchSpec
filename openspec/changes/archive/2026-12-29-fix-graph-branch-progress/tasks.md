# Tasks

## 1. Branch selection and completion

- [x] 1.1 Reproduce the plan pass and approval with the packaged CLI in a temporary workspace. Verify that changing the raw control state alone does not unlock the first revision.
- [x] 1.2 Resolve one-shot and previous-round choices in `src/core/runtime/graph-run.ts`. Exercise initial approval, continue and exit in `tests/graph-cli-main.test.ts` and `tests/graph-run-advanced.test.ts`.
- [x] 1.3 Derive completion from the chosen path. Verify that deferral retains the shared exit Gate, a selected optional target keeps the run active, and an unselected branch cannot hold it open.
- [x] 1.4 Extend `tests/patent-graphs.test.ts` for interpretation alone and chart plus map. Exercise all intelligence options and both layout choices in `tests/preset-graphs.test.ts`.

## 2. Mid-entry and round evidence

- [x] 2.1 Derive the review, Gate and Decision rounds from completed revisions and the confirmed review-first entry. Check direct exit and continuation into round two in `tests/graph-run-advanced.test.ts`.
- [x] 2.2 Resolve inputs from the confirmed entry slice. Reject a planned output offered as a missing input and check that real revision outputs take precedence over supplied starting materials.
- [x] 2.3 Update `m2-sources.ts` and `m3-sources.ts`, project both manifests and their registry, and verify that citation recheck and final integrity accept declared handoff inputs.
- [x] 2.4 Document boundary roles and repeatable selectors in `docs/user/usage-model.md`. Check the four affected mid-entries in the preset matrix and start a real re-review child with a planned synthesis output.

## 3. Humanization and recovery

- [x] 3.1 Bind verification to the review execution slot in the 0.3.0 preset. Check its template and capability registry bindings in `tests/paper-humanizer.test.ts`.
- [x] 3.2 Exercise two revisions in separate CLI calls. Reject acceptance before each candidate's verification and verify that the final exit Gate closes the run.
- [x] 3.3 Resume a temporary frozen 0.2.0 run after approval. Confirm the original verification selector, finish the accepted path and compare the graph, Gate and Decision bytes with the pre-upgrade records.
- [x] 3.4 Synchronize the generated profile, registry, conversion manifest and ARSU audit. Check regeneration for byte stability and run the current anchor check.

## 4. CLI diagnostics and integration

- [x] 4.1 Return blockers for the requested instance in `src/cli/handlers/graph.ts`. Check that an unqualified revision request identifies the eligible round in `tests/graph-cli-main.test.ts`.
- [x] 4.2 Align the verdict reason in the command and payload catalogs, handbook and both website languages. Verify the rendered English references with `node scripts/generate-docs.mjs --check`.
- [x] 4.3 Run the graph, preset, registry, humanization, patent, review-response and ARSU maintenance suites. Run type checks and lint. Record the broader suite's failures separately.
- [x] 4.4 Verify the change against the implementation, check all four planning artifacts with OpenSpec status and validate the deltas in strict mode.

## Verification notes

The first matrix run found six blocked and eight premature paths. After the fix, all 32
paths across 15 presets completed. A separate simulation checked 352 extension profiles.
The final focused test run passed 193 tests. The broader run also exposed browser failures
and timeouts and a Zotero drift conflict. Representative browser and Zotero failures
reproduced on the unmodified revision. The ARSU anchor mismatch was corrected and retested.
No production run or global CLI installation was changed.
