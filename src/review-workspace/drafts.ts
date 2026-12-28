import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { ReviewWorkspaceDecisionSchema } from "./contracts.js";
import { SessionError } from "./discussion.js";
import { assessmentErrors } from "./round-contract.js";
import { ReviewAnchorSchema, ReviewUserCommentSchema, createReviewWorkspaceResultV2, reviewAnchorError, type ReviewWorkspaceV2 } from "./v2.js";

const revision = z.number().int().nonnegative();
const text = z.string().max(262144);
const assessment = z.strictObject({
  issue_id: z.uuid(), response_id: z.uuid(), edition_id: z.uuid(), decision: z.enum(["resolve", "return"]), reason: text,
});
const point = z.strictObject({
  block: z.string(), before: z.boolean(), offset: z.number().min(0).max(1), viewport: z.number().min(0).max(1),
});
const projection = z.strictObject({
  comments: z.array(ReviewUserCommentSchema).max(5000), comment_seq: revision,
  decisions: z.record(z.string(), ReviewWorkspaceDecisionSchema.omit({ item_id: true })),
  overall_note: text, assessments: z.record(z.string(), assessment).optional(),
  last_submitted_assessments: z.record(z.string(), assessment).optional(),
  editor: z.strictObject({ anchor: ReviewAnchorSchema, comment_id: z.string().nullable(), body: text }).nullable(),
  position: point.optional(),
});
const identity = { workspace_id: z.string(), snapshot_id: z.string() };
const base = { ...identity, draft_revision: revision, export_revision: revision };
const submission = z.strictObject({ submission_id: z.uuid(), exported_at: z.iso.datetime({ offset: true }) });
const write = z.strictObject({ ...base, save_id: z.uuid(), draft: projection, submission: submission.optional() });
export const DraftRequest = z.union([z.strictObject(identity), write]);
export const DraftCommit = z.strictObject({ ...base, submission_id: z.uuid() });
type Write = z.infer<typeof write>;
type Workspace = ReviewWorkspaceV2;

function check(workspace: Workspace, draft: Write["draft"]) {
  const invalid = () => { throw new SessionError(400, "invalid_draft"); };
  const { comments, decisions, editor, position } = draft;
  if (Object.keys(decisions).length !== workspace.items.length ||
      workspace.items.some(item => !Object.hasOwn(decisions, item.item_id))) invalid();
  const blocks = new Map(workspace.document.blocks.map(b => [b.id, b]));
  const ids = new Set(workspace.items.map(item => item.item_id));
  for (const { comment_id, anchor } of comments) {
    if (ids.has(comment_id) || reviewAnchorError(workspace, anchor, blocks.get(anchor.block_id))) invalid();
    ids.add(comment_id);
  }
  if (editor && (reviewAnchorError(workspace, editor.anchor, blocks.get(editor.anchor.block_id)) ||
      (editor.comment_id !== null && !comments.some(c => c.comment_id === editor.comment_id)))) invalid();
  for (const field of ["assessments", "last_submitted_assessments"] as const) {
    const map = draft[field];
    if (map && Object.entries(map).some(([id, a]) => id !== a.issue_id)) invalid();
    if (assessmentErrors(map && Object.values(map), {
      round: workspace.round, present: !!map, draft: field === "assessments",
    }).length) invalid();
  }
  if (position) {
    const { comparison, bilingual } = workspace.document;
    const before = comparison?.rows.some(r => r.before_block_id === position.block) ??
      bilingual?.rows.some(r => r.translation.includes(position.block)) ?? false;
    if (!blocks.has(position.block) || before !== position.before) delete draft.position;
  }
}

function resultFor(workspace: Workspace, record: Write) {
  const { draft, submission } = record;
  if (!submission) throw new SessionError(409, "draft_conflict");
  const decisions = Object.entries(draft.decisions).map(([item_id, d]) => ({ item_id, ...d }));
  return createReviewWorkspaceResultV2({
    workspace, decisions, revision: record.export_revision + 1, exportedAt: submission.exported_at,
    comments: draft.comments, overallNote: draft.overall_note,
    assessments: workspace.round?.issues.flatMap(i => draft.assessments?.[i.issue_id] ?? []),
  });
}

// The private file holds the last accepted request, including its original baseline.
// A receipt is authoritative even when the client never received the POST response.
export function draftOperation(workspace: Workspace, raw: string | undefined, received: (id: string) => boolean,
  initialRevision: number, request: z.infer<typeof DraftRequest> | z.infer<typeof DraftCommit>) {
  const matches = (value: typeof request) => value.workspace_id === workspace.workspace_id && value.snapshot_id === workspace.snapshot_id;
  if (!matches(request)) throw new SessionError(409, "stale_review");
  const stored = raw ? write.parse(JSON.parse(raw)) : undefined;
  const prior = stored && matches(stored) ? stored : undefined;
  if (prior) check(workspace, prior.draft);
  const draft_revision = prior ? prior.draft_revision + 1 : 0;
  const confirmed = prior?.submission && received(prior.submission.submission_id);
  const export_revision = prior ? prior.export_revision + (confirmed ? 1 : 0) : initialRevision;
  const state = { draft_revision, export_revision, draft: prior?.draft, save_id: prior?.save_id,
    submission: prior?.submission, confirmed: !!confirmed };
  if (!("draft_revision" in request)) return { state };
  if ("save_id" in request) {
    check(workspace, request.draft);
    if (prior?.save_id === request.save_id) {
      if (!isDeepStrictEqual(request, prior)) throw new SessionError(409, "save_identity_conflict");
      return { state };
    }
    if (request.submission && (received(request.submission.submission_id) ||
        request.submission.submission_id === prior?.submission?.submission_id)) throw new SessionError(409, "submission_identity_conflict");
  }
  if (request.draft_revision !== draft_revision || request.export_revision !== (("submission_id" in request && prior) ? prior.export_revision : export_revision))
    throw new SessionError(409, "draft_conflict");
  if ("submission_id" in request) {
    if (!prior || prior.submission?.submission_id !== request.submission_id) throw new SessionError(409, "draft_conflict");
    return { commit: { submission_id: request.submission_id, result: resultFor(workspace, prior) } };
  }
  if (request.submission) resultFor(workspace, request);
  return { write: JSON.stringify(request), state: { draft_revision: draft_revision + 1, export_revision,
    draft: request.draft, save_id: request.save_id, submission: request.submission, confirmed: false } };
}
