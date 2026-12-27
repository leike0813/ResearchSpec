import { createHash, randomUUID } from "node:crypto";
import { lstat, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";

import { assertPathWithinRoot } from "../core/workspace/path-boundary.js";
import { discussionContext, sameDiscussionPosition } from "./discussion-target.js";
import { issueState, verifiedEvidence, type ReviewRound, type RoundIssue, type RoundResponse } from "./round-contract.js";
import { ReviewWorkspaceV2Schema, validateReviewResultAgainstWorkspace, type ReviewWorkspaceV2, type ReviewWorkspaceResultV2 } from "./v2.js";

const EvidenceInput = z.strictObject({ block_id: z.string().min(1), quote: z.string().min(1) });
const Responses = z.array(z.strictObject({
  issue_id: z.uuid(), revision: z.number().int().positive(), action: z.enum(["accepted", "partial", "declined"]),
  change: z.enum(["modify", "insert", "delete", "none"]), explanation: z.string().trim().min(1),
  before: EvidenceInput.optional(), after: EvidenceInput.optional(), missing: z.string().trim().min(1).optional(),
})).max(2000);
const Sources = z.array(z.uuid()).max(100);
const Link = z.strictObject({
  series: z.uuid(), edition: z.uuid(), parent: z.uuid().nullable(), previous: z.uuid().nullable(),
  baseline: z.string().nullable(), ordinal: z.number().int().min(1).max(64),
});
type Submission = { id: string; result: Pick<ReviewWorkspaceResultV2, "comments" | "assessments"> };
type Edition = ReviewWorkspaceV2 & { round: ReviewRound };

function edition(workspace: ReviewWorkspaceV2): Edition {
  if (!workspace.round || !workspace.manuscript) throw new Error("Expected an explicitly prepared review series.");
  return { ...workspace, round: workspace.round };
}

// Stable UUIDv8 for replaying an immutable source, independent of the current text or timestamp.
function identity(...source: string[]) {
  const hex = createHash("sha256").update(JSON.stringify(source)).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), "8" + hex.slice(13, 16), "8" + hex.slice(17, 20), hex.slice(20, 32)].join("-");
}

export function collectIssues(workspace: ReviewWorkspaceV2, submissions: Iterable<Submission>) {
  const { round, document } = edition(workspace);
  const issues = structuredClone(round.issues);
  const active = new Map<string, { issue: RoundIssue; anchor: ReviewWorkspaceResultV2["comments"][number]["anchor"] }>();
  let assessments: ReviewWorkspaceResultV2["assessments"];
  for (const { id, result } of submissions) {
    assessments = result.assessments;
    const present = new Set(result.comments.map(comment => comment.comment_id));
    for (const [key, { issue }] of active) if (!present.has(key)) {
      issue.state = "withdrawn";
      active.delete(key);
    }
    for (const { comment_id, body, anchor } of result.comments) {
      const prior = active.get(comment_id);
      if (prior && sameDiscussionPosition(prior.anchor, anchor)) {
        if (prior.issue.body !== body) {
          prior.issue.body = body;
          prior.issue.revision++;
        }
        continue;
      }
      if (prior) prior.issue.state = "withdrawn";
      const context = discussionContext(document, anchor);
      const issue: RoundIssue = {
        issue_id: identity(round.series_id, workspace.workspace_id, id, "comment", comment_id),
        revision: 1, body, state: "pending", section: context.label,
        origin: { workspace_id: workspace.workspace_id, submission_id: id, comment_id, block_id: anchor.block_id,
          side: context.side ?? "正文", quote: anchor.exact_quote.slice(0, 600) },
      };
      issues.push(issue);
      active.set(comment_id, { issue, anchor });
    }
  }
  // Every submission is a complete replacement of this edition's judgements.
  const latest = new Map(assessments?.map(a => [a.issue_id, a]));
  for (const issue of issues) {
    const assessment = latest.get(issue.issue_id);
    if (assessment) {
      issue.state = issueState(issue, assessment);
      if (assessment.reason) issue.reason = assessment.reason;
    }
  }
  return issues;
}

function respond(issues: RoundIssue[], before: Edition, after: ReviewWorkspaceV2, target: string, responses: unknown) {
  const original = new Map(before.document.blocks.map(b => [b.id, b.text]));
  const revised = new Map(after.document.blocks.map(b => [b.id, b.text]));
  const eligible = new Map(issues.filter(i => i.state !== "resolved" && i.state !== "withdrawn").map(i => [i.issue_id, i]));
  for (const item of Responses.parse(responses)) {
    const issue = eligible.get(item.issue_id);
    if (!issue || item.revision !== issue.revision) throw new Error("Duplicate, stale or ineligible issue response.");
    eligible.delete(item.issue_id);
    const { change, action } = item;
    if ((change === "none") !== (action === "declined") ||
        ((change === "insert" || change === "none") && item.before) ||
        ((change === "delete" || change === "none") && item.after)) throw new Error("Inconsistent response evidence.");
    const response: RoundResponse = { ...item, target_id: target, baseline_id: before.round.edition_id,
      response_id: identity(target, issue.issue_id, "response") };
    if (change !== "none") {
      if (change !== "insert" && !verifiedEvidence(original, item.before)) {
        delete response.before;
        response.missing ??= "原稿位置缺失或不唯一";
      }
      if (change !== "delete" && !verifiedEvidence(revised, item.after)) {
        delete response.after;
        response.missing ??= "新稿位置缺失或不唯一";
      }
      if (change === "modify" && response.before?.quote === response.after?.quote)
        response.missing ??= "所引文字未见变化";
    }
    issue.response = response;
    issue.state = "awaiting";
    delete issue.reason;
  }
}

async function readBounded(root: string, file: string, budget: { remaining: number }) {
  await assertPathWithinRoot(root, file);
  const info = await lstat(file);
  budget.remaining -= info.size;
  if (!info.isFile() || budget.remaining < 0) throw new Error("Invalid or oversized review history.");
  return JSON.parse(await readFile(file, "utf8")) as unknown;
}

function directory(root: string, id: string) {
  return path.join(root, "work", "reviews", z.uuid().parse(id));
}

export async function retained(root: string, file: string) {
  const workspace = edition(ReviewWorkspaceV2Schema.parse(await readBounded(root, file, { remaining: 64 * 1024 * 1024 })));
  if (file !== path.join(directory(root, workspace.workspace_id), "workspace.json")) throw new Error("Unexpected series workspace directory.");
  return workspace;
}

async function replay(root: string, workspace: Edition, ids: string[]) {
  Sources.parse(ids);
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate source submission.");
  const budget = { remaining: 256 * 1024 * 1024 };
  const submissions: Submission[] = [];
  for (const id of ids) {
    const file = path.join(directory(root, workspace.workspace_id), "results", id + ".json");
    const result = validateReviewResultAgainstWorkspace(await readBounded(root, file, budget), workspace);
    submissions.push({ id, result: { comments: result.comments, assessments: result.assessments } });
  }
  return collectIssues(workspace, submissions);
}

export async function roundSummary(root: string, file: string, ids: string[]) {
  const workspace = await retained(root, file);
  await verifyEdition(root, workspace, file);
  const issues = await replay(root, workspace, ids);
  const sections = new Map<string, Record<string, number>>();
  const counts = { pending: 0, awaiting: 0, resolved: 0, rework: 0, withdrawn: 0 };
  const changed = [], open = [];
  const prior = new Map(workspace.round.issues.map(i => [i.issue_id, i.state]));
  for (const issue of issues) {
    const { issue_id, revision, state, section, origin, body, reason } = issue;
    const row = sections.get(section) ?? {};
    row[state] = (row[state] ?? 0) + 1;
    sections.set(section, row);
    counts[state]++;
    if (prior.get(issue_id) !== state) changed.push({ issue_id, revision, state, section, origin, body, reason,
      response_id: issue.response?.response_id, assessed_in: issue.response ? ids.at(-1) : undefined });
    if (state !== "resolved" && state !== "withdrawn") open.push({ issue_id, revision, state, section });
  }
  const { series_id, edition_id, ordinal } = workspace.round;
  return { event: "review_round_summary", series_id, edition_id, ordinal, submissions: ids,
    counts, sections: Object.fromEntries(sections), changed, open };
}

// These small host-only links never contain grants or nested workspaces.
async function chain(root: string, current: Edition) {
  const budget = { remaining: 256 * 1024 };
  const seen = new Set<string>();
  let workspaceId = current.workspace_id;
  let expected = current.round.edition_id;
  let first: z.infer<typeof Link> | undefined;
  for (let ordinal = current.round.ordinal; ordinal > 0 && ordinal <= 64; ordinal--) {
    const dir = directory(root, workspaceId);
    const link = Link.parse(await readBounded(root, path.join(dir, "round-source.json"), budget));
    first ??= link;
    if (seen.has(link.edition) || link.series !== current.round.series_id || link.edition !== expected ||
        link.ordinal !== ordinal || (ordinal === 1) !== (link.parent === null && link.previous === null) ||
        (ordinal === current.round.ordinal && link.parent !== current.round.parent_edition_id))
      throw new Error("Broken review edition chain.");
    seen.add(link.edition);
    const file = path.join(dir, "workspace.json");
    await assertPathWithinRoot(root, file);
    if (!(await lstat(file)).isFile()) throw new Error("Missing edition workspace.");
    if (ordinal === 1) return first;
    if (!link.previous || !link.parent) break;
    workspaceId = link.previous;
    expected = link.parent;
  }
  throw new Error("Missing or oversized edition chain.");
}

function assertParent(previous: Edition, current: Edition) {
  if (previous.round.series_id !== current.round.series_id || current.round.ordinal !== previous.round.ordinal + 1 ||
      previous.round.edition_id !== current.round.parent_edition_id ||
      !isDeepStrictEqual(previous.manuscript, current.manuscript)) throw new Error("Wrong review series, manuscript or parent edition.");
}

export async function prepareRound(root: string, workspace: ReviewWorkspaceV2, options: {
  parent?: string; baseline?: string; submissions?: string[]; responses?: unknown;
}) {
  const previous = options.parent ? await retained(root, options.parent) : undefined;
  if (previous && options.parent) await verifyEdition(root, previous, options.parent);
  const submissions = options.submissions ?? [];
  const round: ReviewRound = {
    series_id: previous?.round.series_id ?? randomUUID(), edition_id: randomUUID(),
    ordinal: (previous?.round.ordinal ?? 0) + 1, parent_edition_id: previous?.round.edition_id ?? null,
    workspace_id: workspace.workspace_id, snapshot_id: workspace.snapshot_id, submissions,
    issues: previous ? await replay(root, previous, submissions) : [],
  };
  if (previous) {
    assertParent(previous, edition({ ...workspace, round }));
    respond(round.issues, previous, workspace, round.edition_id, options.responses ?? []);
  } else if (submissions.length || options.responses !== undefined) throw new Error("First edition has no previous feedback.");
  const frozen = ReviewWorkspaceV2Schema.parse({ ...workspace, round });
  const link = Link.parse({ series: round.series_id, edition: round.edition_id, ordinal: round.ordinal,
    previous: previous?.workspace_id ?? null, parent: round.parent_edition_id, baseline: options.baseline ?? null });
  const file = path.join(directory(root, workspace.workspace_id), "round-source.json");
  await assertPathWithinRoot(root, file);
  await writeFile(file, JSON.stringify(link) + "\n", { flag: "wx" });
  return frozen;
}

export async function verifyEdition(root: string, workspace: ReviewWorkspaceV2, file: string) {
  const next = edition(workspace);
  if (path.join(directory(root, next.workspace_id), "workspace.json") !== file) throw new Error("Wrong review edition directory.");
  const source = await chain(root, next);
  if (source.previous) {
    const parent = path.join(directory(root, source.previous), "workspace.json");
    const previous = await retained(root, parent);
    assertParent(previous, next);
    const issues = await replay(root, previous, next.round.submissions);
    const responses = next.round.issues.flatMap(({ response }) => {
      if (response?.target_id !== next.round.edition_id) return [];
      const { issue_id, revision, action, change, explanation, before, after, missing } = response;
      return [{ issue_id, revision, action, change, explanation, ...(before && { before }), ...(after && { after }), ...(missing && { missing }) }];
    });
    respond(issues, previous, next, next.round.edition_id, responses);
    if (!isDeepStrictEqual(issues, next.round.issues)) throw new Error("Review projection does not match its source submissions.");
    return parent;
  }
  if (!source.baseline) return null;
  const baseline = path.resolve(root, source.baseline);
  await assertPathWithinRoot(root, baseline);
  return baseline;
}
