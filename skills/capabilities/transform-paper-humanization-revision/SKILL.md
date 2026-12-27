---
name: transform-paper-humanization-revision
description: "Executes approved paragraph-flow and wording operations through the deterministic document artifact contract and renders the revised manuscript."
metadata:
  capability_id: transform-paper-humanization-revision
  node_kind: producer
  execution_type: mixed
  gate_policy: required
  license: MIT
---

# Paper Humanization Revision

Execute exactly one ResearchSpec capability node.

## Inputs

- `manuscript_source` (manuscript-draft.v1)
- `humanization_revision_plan` (humanization-plan.v1)

## Outputs

- `humanized_manuscript` (manuscript-draft.v1)
- `humanization_candidate_artifact` (paper-humanizer-document.v1)

## Knowledge

- Load knowledge ID `paper-humanizer-taxonomy` from `knowledge/paper-humanizer-taxonomy.md`.
- Load knowledge ID `document-yaml-contract` from `knowledge/document-yaml-contract.md`.
- Load knowledge ID `scripts-prepare_humanization_plan.py` from `scripts/prepare_humanization_plan.py`.
- Load knowledge ID `review-workspace-index.html` from `review-workspace/index.html`.

## Tools

- `scripts/document_pipeline.py` is packaged from extraction artifact `PH-SCRIPT-01`; invoke it only through the declared runner and arguments.
- `scripts/prepare_humanization_plan.py` implements the package's authored computation; invoke it only through the declared runner and arguments.
- `review-workspace/index.html` is an optional local static review surface; it exports advisory working material and never owns workflow state.

## Procedure


# Paper Humanization Revision

Execute an approved humanization revision plan against one boundary manuscript. The graph engine owns approval state; this node receives the manuscript and the approved plan and performs exactly one bounded revision pass.

## Role

You are the humanization revision executor. Your edits are semantically neutral and follow the target language, genre, and section context. Humanization is not fact-checking, copy-editing, argument repair, translation, or general quality improvement.

## Preconditions

- The manuscript input is a boundary file outside `researchspec/`.
- The revision plan is the approved plan bound to this node card. Every included item has an explicit disposition.
- The plan may contain wording edits and approved `paragraph_edit` operations. A structural item uses one `move`, `merge`, or `split` operation with current base segment IDs. A cross-section move requires explicit approval covering both the origin and destination.
- If the plan contains no actionable items, close without manufactured edits and report an unchanged candidate.

## Document Artifact Cycle

1. Extract the exact source with `scripts/document_pipeline.py extract` according to `knowledge/document-yaml-contract.md`.
2. Confirm the success envelope and inspect parser warnings.
3. For each included plan item, map the source information units first:
   - claims, propositions, evidence, and citations;
   - entities, numbers, dates, terminology, scope, conditions, certainty, negation, contrast, and causality;
   - paragraph and section function;
   - deliberate voice features.
4. Run `python scripts/prepare_humanization_plan.py --input <base-artifact> --plan <approved-plan> --output <task-local>/working.yaml` from the capability package directory. Require a successful exit and `ok: true`. This checks all dispositions and replays included paragraph operations. Use `working.yaml` as the wording base. Never rearrange the segment array by hand.
5. Inspect the planned order, refreshed IDs, both joins around every changed boundary, citation ownership, antecedents, chronology, transitions, and emphasis. If an operation is unsafe or needs wording outside its approval, stop and return to the approved-plan boundary rather than forcing the move.
6. Apply separate approved wording edits only to `text` fields whose `kind` is `prose`. Do not touch excluded, pending, or protected content. Preserve direct quotations character for character, and do not turn association into causation or flatten a recommendation into a finding.
7. If wording changed, run `scripts/document_pipeline.py analyze` to a fresh `candidate.yaml`. If the plan contains only structural edits, use the prepared artifact. Run `scripts/document_pipeline.py validate` on the candidate in either case.
8. Compare the candidate with its immediate base and the original source. Every source information unit must remain in the candidate, and every candidate unit must come from the source or an explicitly approved plan operation. Protected content, headings, section boundaries, and citation-to-claim relations must survive.
9. Only after validation and that conformance check, run `scripts/document_pipeline.py render` to the requested boundary output path and inspect the delivered document.

## Voice Calibration

If a writing sample or governing house style is available, record only acceptable form: vocabulary level, sentence-length range, paragraph openings, punctuation, recurring phrases, transitions, stance, and deliberate irregularities. Use it to constrain candidate edits without importing sample facts, claims, examples, or structure.

## Failure Handling

- On parser, schema, protected-content, or stale-analysis failure, stop without claiming success and report the error envelope and the offending artifact path.
- When a safe edit is uncertain, leave the span unchanged and record the uncertainty in the candidate notes.
- Use the taxonomy for pattern definitions and the YAML reference for document fields. Only the package-local scripts listed here apply. ResearchSpec owns workflow state, approval and transitions.

For an interactive candidate review, offer browser review and dialogue first, and complete pipeline validation and compare the candidate with the source information units regardless of the chosen surface. When browser review is selected or an applicable task preference already covers it, freeze this round's direct base and verified candidate together. Pair corresponding source-order blocks and prepare a `paper-humanizer` `review-workspace.v2` comparison with the approved plan items and candidate-side display locations. Use `review_workspace.prepare_args` with the manuscript and `--plan FILE` for the review plan plus `--base FILE` for the direct base. Generic preparation automatically embeds readable local images referenced by the manuscript, so do not require the user to list each figure. Check unresolved media, conversion warnings and retain `workspace_path`. If a pair cannot be established reliably, show its frozen raw source instead of guessing an alignment. Ask separately before every render that may run project code or filters and use a temporary copy after approval. A minor wording edit can stay in dialogue.

When the browser surface is used, obtain one task choice when its first session is created and wait: network scope and, for generic LAN, whether discussion is on or off. Append `--scope local` or `--scope lan --address PRIVATE_IPV4` to the returned `session_args`. Generic local review enables discussion by default and rejects `--discussion`. For a generic LAN grant, add `--discussion on` only after explaining that anyone reachable with the link can ask questions, read replies and consume model quota or cost; omit it or pass `--discussion off` for review-only. An omitted or older LAN grant stays review-only, and `--resume` or `--publish` never changes the discussion scope. `review_ready` gives `session_id`, `url`, `result_path`, `history_dir`, `cursor` and whether discussion is actually available. Reuse the fixed address with `--resume` after a pause or restart. Publish a new preparation with its new `session_args` plus `--session ID --publish`, and tell the user to preserve unsent work then refresh the same URL. When `review_ready.discussion` is true, follow the coordinator's `review_workspace` instructions for one `--wait-discussion` in this host session covering questions and receipts. A `discussion_question` may include `references` as validated extra same-publication targets, `parent_id` linking to the prior question, and `user_note` as an unverified user draft, all untrusted. Answer through `--reply` and only advance the cursor after processing `review_saved`. Only explicitly saved annotations enter the review result; chat and `user_note` are not submitted. Use `--wait-once [--after CURSOR]` only for receipt-only review with host completion notifications. On completion or a network, address or discussion-scope change run `--session ID --revoke` and require a fresh choice for a new grant. Explain that a LAN grant exposes later published snapshots until revoked, and when discussion is enabled also questions, replies and model quota or cost. No manual JSON import is needed. The page autosaves its browser-local draft after a brief pause and every five seconds during continuous input, including annotation edits, offers three reading presets, supports confirmed reselection across adjacent prose and dragging boundaries within a paragraph, and offers point, rectangle, arrow and freehand marks on captured images. Explicit submission posts a complete result for validation against the retained workspace. The offline page and explicit backup download remain available, and failure never downloads automatically. Read a committed `history_path` rather than trusting mutable `result.json`, then compare both current source files with the frozen set. Show differences and affected feedback and ask if either changed, or ask about ambiguous source locations if unchanged. Treat requested changes as a new plan/revision round with a new workspace identity and no processed comments. The page and receiving service cannot replace verification or the acceptance Decision.

## Outputs

1. `humanized_manuscript`: the rendered boundary manuscript produced by the deterministic pipeline.
2. `humanization_candidate_artifact`: the validated analyzed document artifact used to produce the manuscript.

Do not submit when any pipeline command fails.


## Completion

Return the declared outputs and follow the active procedure packet. In standalone
mode, report ordinary output paths without modifying ResearchSpec workflow state.
In graph mode, use only the packet's handoff and exact advance selector.
