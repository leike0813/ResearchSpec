# Workspace Organization Guardrails

Use these examples when a request involves moving materials, reconciling historical notes, resuming an interrupted batch, or deciding whether an existing run should be resumed. They clarify the procedure boundaries; they never grant permission or expand the activation packet's authority.

## Chinese manuscript directory

The project already has `论文/方法研究/` with figures and a bibliography. The user approves moving loose Markdown files from two working folders into that existing tree and updating known relative links. Keep the existing tree's naming and internal structure. Plan each move with its image, bibliography, and script references, then resolve every updated link from the consumer side. Do not create a second parallel manuscript tree. If a script resolves paths dynamically and the destination cannot be verified, leave that item in place and list the constraint.

## Frozen handoff or dynamic dependency

A frozen handoff points to `work/legacy-run/result.csv`, or a script constructs its input path from an unverified runtime variable. Preserve the path and note the frozen or dynamic dependency. Do not rewrite the frozen handoff, follow an out-of-scope symlink, or execute an unknown script to discover its behavior. Continue independent approved batches while pausing only the affected move.

## Duplicate data and destructive authorization

Two files have identical bytes but separate experiments cite them. This is a reason to explain the duplication, not a reason to delete either file. If the user approves archiving one, keep every still-referenced path and report the conflict. If the user later separately authorizes deleting listed temporary outputs and one has changed since the preview, delete only unchanged items with no unresolved dependencies and report the preserved item.

## Occupied target after approval

The preview said the target was free, but a user file appeared there before execution. Stop that item and keep both source and target. Do not overwrite or automatically invent a new filename. Unrelated approved batches can proceed when their scope and preview still match.

## Historical backups after migration

Treat `.researchspec-backup/` and `.researchspec-interrupted-*` as excluded from discovery, organization, packaging, and normal inspection. Read evidence from a backup only as needed for an explicitly requested research-record recovery, and never copy gate, decision, approval, or model consent from it into a new run.

## Interrupted move and partial completion

Execution stopped after a file reached its target but before all references were repaired. Compare source, target, and each reference owner. Distinguish not executed, completed, and partially completed steps. Apply only the still-authorized and verifiable missing steps, such as repairing remaining links, and verify them. Do not move the file again or append duplicate history for an unchanged result.

## Conflicting historical notes

An old note says an experiment finished, while the available output supports only partial results. Record the verified result, the evidence limit, the historical claim, and the open question separately. If an abandoned route has no reliable date or motive, record the inspection date and mark the original date and motive unknown. Do not invent a history entry, infer completion, or treat the note as approval.

## Existing draft in a historical review project

Historical control files say a review was underway, and a readable draft exists. Check current graph entries, required input roles, and actual material gaps before recommending a mid-entry. Present the available entry and missing materials, and explain that starting a new run requires a fresh entry summary and explicit confirmation. Old Gates, Decisions, approvals, and model consent do not carry over. Organizing the materials does not write a run, node, handoff, Gate, Decision, or applied change.

## Active run and no-change rerun

When a related run is still active, preserve its files and resume only through current `status --json` and exact selector instructions. Organization handles separately approved ordinary project files and never edits formal workflow state. If a second inspection finds that validated targets, references, and records are already unchanged, report that no operation is needed and do not move, archive, duplicate, or append history.
