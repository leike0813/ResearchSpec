# Review Response Comment Atomization

Turn raw reviewer and editor comments into stable canonical atomic items with complete source-span evidence. This node is semantic work performed by the Agent, never by a one-off script.

## Input

- `review_response_workspace`: the artifact workspace with manuscript structure analysis complete.

## Procedure

1. Read `02-manuscript-structure-summary.md`, `04-raw-review-thread-list.md`, `knowledge/sql-write-recipes.md`, and `knowledge/workflow-state-machine.md`.
2. Extract raw review threads first:
   - preserve reviewer/editor natural boundaries;
   - split numbered or bulleted input on its original boundaries;
   - use paragraph boundaries for unnumbered comments;
   - keep `raw_review_threads.original_text` in the source language;
   - do not semantically merge at the raw-thread layer.
3. Form canonical atomic items:
   - an atomic item must be independently answerable, independently actionable, and independently checkable;
   - split one thread into multiple items when it contains independent issues, different expected actions, or mixed requests;
   - do not over-split background explanation or rhetorical support.
4. Merge conservatively. Merge different reviewers only when core problem, expected action, evidence need, and revision direction all agree. Record every merge in `atomic_comment_source_spans` with source excerpts in the original language.
5. Write `raw_thread_atomic_links` and guarantee each `thread_id` maps to at least one `comment_id` and each `comment_id` is referenced at least once.
6. Write `review_comment_source_documents` and `raw_thread_source_spans`. Every thread must have at least one `span_role='primary'` whose `span_text` equals the source slice at the recorded offsets.
7. Update resume fields, run `scripts/gate_and_render_workspace.py --artifact-root <workspace>`, and show the coverage view `07-review-comment-coverage.md` with the hard `30%` / soft `50%` character-coverage thresholds.
8. Record the coverage confirmation request. Offer the coverage review in the `revision-master-review-workspace.v1` browser workbench and in dialogue. Prepare the retained workspace only after the user selects browser review or an applicable task preference already covers it, otherwise review coverage in dialogue. When preparing the browser surface, assemble the frozen snapshot with the package's read-only `workbench/review_workbench.py` projection and follow `workbench/README.md`. Pass the original package template as the session asset. Keep the prepared embedded HTML for offline use, with no manual import. Obtain one task network choice when the first session is created and wait. Append `--scope local|lan [--address PRIVATE_IPV4]` to `session_args` and report the `review_ready` session ID, URL, cursor and discussion availability. Revision Master is review-only: do not pass `--discussion` (it is rejected) and `review_ready.discussion` is false. Resume or publish never changes the network scope. Reuse the fixed address with `--resume` after a pause or restart, and publish later snapshots with `--session ID --publish`. Use a separate `--wait-once [--after CURSOR]` background command only when the host can wake the coordinator. On completion or a network/address change run `--session ID --revoke` and require a fresh network choice for a new grant. Explain that LAN uses unencrypted HTTP and the grant exposes later published snapshots and feedback submission until revoked. Keep the workspace, snapshot, results, and history in the task directory. The coverage confirmation binds the complete mapping candidate and every source relation. Visiting the page, submitting a result, or marking a round seen never counts as confirmation. The receiving service does not change the database or task sources. Do not proceed until the user confirms coverage review.

## Stable IDs

- `thread_id`: `<reviewer_id>_thread_<3-digit-seq>`
- `comment_id`: `atomic_<3-digit-seq>`

## Outputs

1. `atomic_comment_list`: the refreshed `05-atomic-review-comment-list.md` path.
2. `comment_coverage_report`: the refreshed `07-review-comment-coverage.md` path plus the current coverage metrics and pending confirmation list.

Do not plan the workboard in this node.
