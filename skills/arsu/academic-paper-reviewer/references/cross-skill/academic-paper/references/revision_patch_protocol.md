# Revision Patch Protocol (#390)

<!--rs:PATCH-003-->
### ResearchSpec Current Owner

Replacement scope: `PATCH-003` for `academic-paper`.

## ResearchSpec revision patch protocol

The adapted contract at
`assets/shared/contracts/patch/revision_patch.schema.json` is the only
manuscript patch schema. A revision patch is an ARSU revision input/output file,
not a ResearchSpec framework lifecycle record or lifecycle object. It declares
`patch_format_version: "2.0"`, a positive `revision_round`, a twelve-character
lowercase `base_draft_hash`, `revision_rationale`, `emitted_by`, and one or more
operations. Each operation cites a unique `operation_id`, a target `block_id`, a
non-empty `roadmap_item_ids` list, and `old_hash` when it targets an existing
block.

One bounded mechanical application is:

1. Select an anchored Markdown or QMD manuscript and create a patch whose
   `base_draft_hash` matches those exact bytes.
2. Review the operation IDs, block targets, `old_hash` values, roadmap links,
   rationale, and any complete annotation mapping.
3. Run `node scripts/apply-revision-patch.mjs --base <base.md-or.qmd> --patch <patch.json>
   --output <revised.md-or.qmd>` and add `--report <summary.json>` only when a derived
   diagnostic summary is useful.
4. On any preflight failure, stop and resolve the missing precondition or
   conflict before applying. Missing `roadmap_item_ids`, an invalid or
   incomplete annotation mapping, a mismatched `base_draft_hash`, an unknown
   block, or a stale `old_hash` fails preflight without creating the revised
   draft or changing the base manuscript. Resolve the missing material or
   return to review annotations. Manual edits or another workflow must not
   bypass these formal revision requirements. The helper creates no partial
   output and never changes a run and node state or handoff.

An omitted `authorization_context` means review-roadmap semantics. An
`integrity_correction` patch cites the supplied correction IDs through
`roadmap_item_ids` and cannot declare `claim_strength_changes`. A review claim
strength declaration names an accepted ResearchSpec `change_id`, old and new
stable strengths, direction, and rationale; the helper checks only that shape,
so the Agent must inspect the accepted change and evidence. Local annotation
mapping remains the author-disposition record. Each `annotation_refs` entry must
resolve to an `implemented` entry in `annotation_mapping`, and non-edit
dispositions carry the answer, reason, or successor required by the schema.
Upstream author-adjudication and passport/hash-chain sidecars are outside this
contract.

Untouched anchored blocks remain byte-identical under helper application. That
mechanical guarantee says nothing about whether edited text answers the review.
For QMD, YAML frontmatter, fenced code, cell options, and Quarto metadata are
ordinary protected manuscript bytes unless an operation explicitly targets the
containing anchored block; the output keeps the `.qmd` extension.
The current manuscript, response to reviewers, optional patch/summary, and
external review material may inform a formal revision Gate, but a human records
the verdict in the owning node instance.

Annotation intake material is private under `work/annotation-intake/` by
default. Cross-node patch, manuscript, annotation, response, or report files
must use safe project-relative paths outside `researchspec/` and be listed by
role in the owning `handoff.md`.

Current ResearchSpec owners:

- `assets/shared/contracts/patch/revision_patch.schema.json`
- `scripts/apply-revision-patch.mjs`
- `work/annotation-intake/`
- `researchspec/runs/<run-id>/handoff.md`
- `researchspec/runs/<run-id>/nodes/<node-instance>.yaml`
<!--/rs:PATCH-003-->

## Marker lifecycle (one rule for all marker kinds)

`<!--block:-->` markers live in **working drafts only**, exactly like `<!--ref:-->` / `<!--anchor:-->`. Two authoritative rules govern them — this doc indexes them rather than re-owning the wording, so the rule cannot drift out of sync with the surfaces the #390 lint guards:

- **Word counts exclude markers** — strip every `<!--...-->` before `len(body.split())`. Authoritative: `../../../shared/references/word_count_conventions.md` § HTML-comment markers.
- **Phase 7 strips markers from converted final outputs**, after the marker-dependent gates run on the working draft; working drafts and `phase6_*/` artifacts keep theirs (the anchor layer the next round's manifest needs). Authoritative: `formatter_agent.md` § ARS Marker Stripping.
