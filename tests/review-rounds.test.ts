import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { reviewPreparationTool, reviewSessionTool, reviewTemplate } from "../src/review-workspace/instructions.js";
import { DraftRequest, draftOperation } from "../src/review-workspace/drafts.js";
import { collectIssues, roundSummary } from "../src/review-workspace/rounds.js";
import { reviewDiscussionCommand, publishReviewSnapshot, resumeReviewSession, revokeReviewSession, startReviewSession } from "../src/review-workspace/session.js";
import { createReviewWorkspaceResultV2, ReviewWorkspaceV2Schema, ReviewWorkspaceResultV2Schema, type ReviewWorkspaceV2 } from "../src/review-workspace/v2.js";

function comment(workspace: ReviewWorkspaceV2, id: number, index = 1) {
  const block = workspace.document.blocks[index];
  return { comment_id: "U-" + String(id), origin: "user" as const, body: "核对估计值 " + String(id),
    anchor: { kind: "whole" as const, block_id: block.id, snapshot_id: workspace.snapshot_id,
      resource_id: block.resource_id, exact_quote: block.text, prefix: "", suffix: "" } };
}

const execute = promisify(execFile);
function preparation(root: string) {
  return async (entry: string, ...args: string[]) => {
    const output = await execute(process.execPath, [reviewPreparationTool, "--entry", entry, ...args], { cwd: root });
    const { workspace_path: workspacePath } = JSON.parse(output.stdout) as { workspace_path: string };
    const workspace = ReviewWorkspaceV2Schema.parse(JSON.parse(await readFile(workspacePath, "utf8")));
    assert.ok(workspace.round);
    return { workspace, round: workspace.round, workspacePath, assetPath: reviewTemplate,
      file: path.relative(root, workspacePath).split(path.sep).join("/") };
  };
}

void test("one host-confirmed copy survives lost reports and failed publication without replay", { timeout: 30000 }, async t => {
  const root = await mkdtemp(path.join(tmpdir(), "rs-revision-"));
  const prepare = preparation(root);
  const original = "# Test\n\nThe test test ran.\n\nUnrelated.";
  const input = path.join(root, "one.md");
  await writeFile(input, original);
  const first = await prepare("one.md", "--start-series");
  const session = await startReviewSession({ projectRoot: root, scope: "local", ...first });
  const id = session.sessionId;
  t.after(async () => { await session.close(); await revokeReviewSession(root, id); });
  const html = await (await fetch(session.url)).text();
  const headers = { Origin: new URL(session.url).origin, "Content-Type": "application/json",
    "X-Review-Token": html.match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1] ?? "",
    "X-Discussion-Channel": html.match(/'X-Discussion-Channel':"([a-f0-9-]+)"/)?.[1] ?? "" };
  const browser = (message: unknown) => fetch(session.url + "discussion", { method: "POST", headers, body: JSON.stringify(message) });
  const wait = () => reviewDiscussionCommand(root, id, { action: "wait", after: 0 });
  const { workspace_id, snapshot_id } = first.workspace;
  const { anchor } = comment(first.workspace, 1);
  const turn_id = randomUUID();
  assert.ok((await browser({ action: "ask", id: turn_id, anchor, question: "Typo?" })).ok);
  await reviewDiscussionCommand(root, id, { action: "reply", id: (await wait()).id, answer: "Remove repetition." });
  const proposal = { action: "revision_request", id: randomUUID(), workspace_id, snapshot_id, anchor, turn_id,
    replacement: "The test ran.", reason: "Duplicate word", impact: "Typo only" };
  assert.ok((await browser(proposal)).ok);
  const event = await wait();
  const host = (...args: string[]) => execute(process.execPath, [reviewSessionTool, "--project-root", root,
    "--session", id, "--revision", String(event.id), ...args]).then(r => JSON.parse(r.stdout) as Record<string, unknown>);
  const destination = "two.md";
  const output = path.join(root, destination);
  await assert.rejects(host("--report", "verified"));
  await assert.rejects(readFile(output), { code: "ENOENT" });
  assert.equal((await host()).status, "waiting");
  const claim = () => host("--report", "executing", "--destination", destination);
  // Simulate a trusted host decision for this exact source, quote, edit and new destination.
  assert.deepEqual(event.anchor, anchor);
  assert.deepEqual(event.source, first.workspace.source.files[0]);
  assert.equal(event.replacement, proposal.replacement);
  await writeFile(output, "Existing work");
  await assert.rejects(claim(), /revision_destination/);
  await rename(output, path.join(root, "existing.md"));
  assert.equal((await claim()).changed, true);
  assert.equal((await browser({ action: "cancel_revision", id: proposal.id })).status, 409);
  await writeFile(output, original.replace(anchor.exact_quote, proposal.replacement), { flag: "wx" });
  assert.equal((await claim()).changed, false);
  await assert.rejects(host("--report", "executing", "--destination", "other.md"));
  assert.equal(await readFile(input, "utf8"), original);
  assert.equal(await readFile(output, "utf8"), "# Test\n\nThe test ran.\n\nUnrelated.");
  await host("--report", "verified");
  assert.equal((await host("--report", "verified")).changed, false);
  const state = { action: "state", after: 1 };
  assert.equal(((await (await browser(state)).json()) as { revision: {status: string} }).revision.status, "verified");
  const wrong = await prepare("existing.md", "--source", destination, "--round-from", first.file);
  await assert.rejects(publishReviewSnapshot(root, id, wrong, String(event.id)));
  await assert.rejects(claim());
  const next = await prepare(destination, "--round-from", first.file);
  assert.deepEqual(next.workspace.manuscript, first.workspace.manuscript);
  assert.notEqual(next.workspace.workspace_id, workspace_id);
  assert.deepEqual(next.round.issues, []);
  await host("--publish", "--workspace", next.workspacePath, "--asset", reviewTemplate);
  const stale = await browser(state);
  assert.equal(stale.status, 409);
  assert.equal((await stale.json() as { published: string }).published, proposal.id);
  await assert.rejects(host());
  assert.equal(session.cursor, 0);
});

void test("three editions isolate grants, replay complete submissions and bind every assessment", { timeout: 60000 }, async t => {
  const root = await mkdtemp(path.join(tmpdir(), "rs-rounds-"));
  const prepare = preparation(root);
  for (const [name, value] of [["one", "0.24"], ["two", "0.21"], ["three", "0.17"]])
    await writeFile(path.join(root, name + ".md"), "# 城市绿地与睡眠质量\n\n300 m 敏感性分析 " + value + "\n\n300 m 敏感性分析 " + value);
  const first = await prepare("one.md", "--start-series");
  const session = await startReviewSession({ projectRoot: root, scope: "local", ...first });
  const id = session.sessionId;
  t.after(async () => { await session.close(); await revokeReviewSession(root, id); });
  const history = async () => {
    const token = (await (await fetch(session.url)).text()).match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1];
    assert.ok(token);
    return (body: unknown, origin = new URL(session.url).origin) => fetch(session.url + "history", {
      method: "POST", headers: { Origin: origin, "X-Review-Token": token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  };
  const share = (...ids: string[]) => execute(process.execPath, [reviewSessionTool, "--project-root", root, "--session", id,
    ...ids.length ? ids.flatMap(key => ["--share-edition", key]) : ["--hide-history"]]);
  const old = await history();
  async function page() {
    const html = await (await fetch(session.url)).text();
    const token = html.match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1];
    assert.ok(token);
    return (submission_id: string, result: unknown) => fetch(session.url + "result", {
      method: "POST", headers: { Origin: new URL(session.url).origin, "X-Review-Token": token, "Content-Type": "application/json" },
      body: JSON.stringify({ submission_id, result }),
    });
  }
  const post = await page();
  const base = { workspace: first.workspace, revision: 1, exportedAt: new Date().toISOString(), assessments: [] };
  const comments = Array.from({ length: 18 }, (_, i) => comment(first.workspace, i));
  const a = randomUUID(), b = randomUUID();
  const result = createReviewWorkspaceResultV2({ ...base, comments });
  const revised = createReviewWorkspaceResultV2({ ...base, revision: 2, comments });
  revised.comments[0].body = "核对复算日志";
  const replay = [ { id: a, result }, { id: b, result: revised } ];
  const moved = collectIssues(first.workspace, [...replay, { id: randomUUID(), result: { ...result, comments: [comment(first.workspace, 0, 2)] } }]);
  assert.equal(moved.filter(i => i.state === "withdrawn").length, 18);
  assert.notEqual(moved[0].issue_id, moved.at(-1)?.issue_id);
  const rebuilt = collectIssues(first.workspace, [...replay, { id: randomUUID(), result: { ...result, comments: [] } },
    { id: randomUUID(), result }]);
  assert.equal(new Set(rebuilt.map(i => i.issue_id)).size, 36);
  assert.equal((await post(a, result)).status, 200);
  const stale = await prepare("two.md", "--round-from", first.file, "--submission", a);
  assert.equal((await post(b, revised)).status, 200);
  assert.equal((await post(b, revised)).status, 200);
  await assert.rejects(publishReviewSnapshot(root, id, stale), /submissions/);
  await assert.rejects(roundSummary(root, first.workspacePath, [a, a]));
  await assert.rejects(roundSummary(root, first.workspacePath, [randomUUID()]));
  const summary = await roundSummary(root, first.workspacePath, [a, b]);
  assert.equal(summary.open.length, 18);
  assert.equal(summary.open[0].revision, 2);
  const responses = summary.open.slice(0, 15).map(({ issue_id, revision }, i) => ({
    issue_id, revision, explanation: "核对 300 m 复算记录",
    ...(i === 1 ? { action: "declined", change: "none" } : { action: i === 0 ? "partial" : "accepted", change: "modify",
      before: { block_id: comments[0].anchor.block_id, quote: "0.24" },
      after: { block_id: comments[0].anchor.block_id, quote: i === 14 ? "不存在" : "0.21" } }),
  }));
  await writeFile(path.join(root, "answers.json"), JSON.stringify(responses));
  const second = await prepare("two.md", "--round-from", first.file, "--submission", a, "--submission", b, "--responses", "answers.json");
  assert.ok(second.round.issues[14].response?.missing);
  const altered = structuredClone(second.workspace);
  const evidence = altered.round?.issues[0].response?.after;
  assert.ok(evidence);
  evidence.quote = "不存在";
  assert.equal(ReviewWorkspaceV2Schema.safeParse(altered).success, false);
  const twin = await prepare("one.md", "--start-series", "--continue-from", first.file);
  assert.equal(first.workspace.snapshot_id, twin.workspace.snapshot_id);
  assert.deepEqual(first.workspace.manuscript, twin.workspace.manuscript);
  assert.notEqual(first.round.series_id, twin.round.series_id);
  const other = await prepare("one.md", "--start-series");
  assert.notDeepEqual(first.workspace.manuscript, other.workspace.manuscript);
  for (const parent of [twin, other]) {
    const foreign = await prepare("two.md", "--round-from", parent.file);
    await assert.rejects(publishReviewSnapshot(root, id, foreign));
  }
  await rename(second.workspacePath, second.workspacePath + ".held");
  await assert.rejects(publishReviewSnapshot(root, id, second));
  await rename(second.workspacePath + ".held", second.workspacePath);
  assert.equal((await post(b, revised)).status, 200);
  const publish = () => execute(process.execPath, [reviewSessionTool, "--project-root", root, "--session", id,
    "--publish", "--workspace", second.workspacePath, "--asset", reviewTemplate]);
  await Promise.all([publish(), publish()]);
  assert.equal((await post(b, revised)).status, 409);
  const compare = await history();
  const from = first.round.edition_id, to = second.round.edition_id;
  assert.equal((await compare({})).status, 403);
  for (const foreign of [twin, other]) await assert.rejects(share(foreign.round.edition_id, to));
  await share(from, to);
  assert.equal((await old({ edition_id: from })).status, 409);
  assert.equal((await compare({}, "http://example.invalid")).status, 403);
  assert.equal((await compare({ path: first.file })).status, 400);
  assert.equal((await compare({ edition_id: twin.round.edition_id })).status, 403);
  assert.deepEqual(await (await compare({})).json(), [{ edition_id: from, ordinal: 1 }, { edition_id: to, ordinal: 2 }]);
  const historical = await compare({ edition_id: from });
  assert.equal(historical.headers.get("Cache-Control"), "no-store");
  const data = await historical.json() as { blocks: { text: string; source_path: null }[] };
  assert.equal(data.blocks[1].text, first.workspace.document.blocks[1].text);
  assert.ok(data.blocks.every(b => b.source_path === null));
  assert.deepEqual(Object.keys(data).sort(), ["blocks", "edition_id", "images", "ordinal", "pages", "sides"]);
  // Even a valid workspace from the same manuscript cannot replace a published file.
  await rename(first.workspacePath, first.workspacePath + ".saved");
  await rename(twin.workspacePath, first.workspacePath);
  try {
    assert.equal((await compare({ edition_id: from })).status, 404);
  } finally {
    await rename(first.workspacePath, twin.workspacePath);
    await rename(first.workspacePath + ".saved", first.workspacePath);
  }
  await share();
  assert.equal((await compare({ edition_id: from })).status, 403);
  await share(from, to);
  const review = await page();
  const assessments = second.round.issues.slice(0, 15).map(({ issue_id, response }, i) => {
    assert.ok(response);
    return { issue_id, response_id: response.response_id, edition_id: second.round.edition_id,
      decision: i < 12 ? "resolve" as const : "return" as const, reason: i < 12 ? "" : "复算未完成" };
  });
  const unfinished = { ...assessments[12], reason: "" };
  const identity = { workspace_id: second.workspace.workspace_id, snapshot_id: second.workspace.snapshot_id };
  const request = DraftRequest.parse({ ...identity, draft_revision: 0, export_revision: 0, save_id: randomUUID(),
    draft: { overall_note: "", decisions: {}, comments: [], comment_seq: 0, editor: null,
      assessments: { [unfinished.issue_id]: unfinished }, last_submitted_assessments: {} } });
  const stored = draftOperation(second.workspace, undefined, () => false, 0, request);
  assert.ok(stored.write);
  const restored = draftOperation(second.workspace, stored.write, () => false, 0, identity);
  assert.deepEqual(restored.state?.draft?.assessments?.[unfinished.issue_id], unfinished);
  assert.throws(() => draftOperation(second.workspace, undefined, () => false, 0, DraftRequest.parse({
    ...request, submission: { submission_id: randomUUID(), exported_at: new Date().toISOString() },
  })));
  const judged = createReviewWorkspaceResultV2({ ...base, workspace: second.workspace, assessments });
  const checked = assessments[0];
  for (const invalid of [[checked, checked], [{ ...checked, response_id: randomUUID() }],
    [{ ...checked, edition_id: first.round.edition_id }], [{ ...checked, state: "resolved" }],
    [{ ...checked, decision: "return" }], [{ ...assessments[14], decision: "resolve" }]]) {
    assert.equal(ReviewWorkspaceResultV2Schema.safeParse({ ...judged, assessments: invalid }).success, false);
  }
  const c = randomUUID(), d = randomUUID();
  assert.equal((await review(c, { ...judged, assessments: [] })).status, 200);
  assert.equal((await review(d, judged)).status, 200);
  assert.equal((await review(d, judged)).status, 200);
  const report = await execute(process.execPath, [reviewPreparationTool, "--round-summary", second.file,
    "--submission", c, "--submission", d], { cwd: root });
  const verified = JSON.parse(report.stdout) as Awaited<ReturnType<typeof roundSummary>>;
  assert.deepEqual(verified.counts, { resolved: 12, rework: 3, pending: 3, awaiting: 0, withdrawn: 0 });
  const back = second.round.issues[12];
  await writeFile(path.join(root, "revised.json"), JSON.stringify([{ issue_id: back.issue_id, revision: back.revision,
    action: "accepted", change: "modify", explanation: "已复算", before: { block_id: comments[0].anchor.block_id, quote: "0.21" },
    after: { block_id: comments[0].anchor.block_id, quote: "0.17" } }]));
  const third = await prepare("three.md", "--round-from", second.file, "--submission", c, "--submission", d, "--responses", "revised.json");
  assert.equal(third.round.issues[12].state, "awaiting");
  assert.notEqual(third.round.issues[12].response?.response_id, back.response?.response_id);
  assert.equal(ReviewWorkspaceResultV2Schema.safeParse({ ...judged, workspace: third.workspace, snapshot_id: third.workspace.snapshot_id }).success, false);
  await session.close();
  const interrupted = await resumeReviewSession(root, id);
  assert.equal(interrupted.cursor, 4);
  await interrupted.close();
  await publishReviewSnapshot(root, id, third);
  const resumed = await resumeReviewSession(root, id);
  t.after(() => resumed.close());
  assert.equal((await (await history())({})).status, 403);
  await share(from, third.round.edition_id);
  const latest = await history();
  assert.equal((await latest({ edition_id: to })).status, 403);
  assert.equal((await latest({ edition_id: from })).status, 200);
  assert.equal(resumed.url, session.url);
  assert.equal(resumed.cursor, 4);
  assert.equal(resumed.resultPath, path.join(path.dirname(third.workspacePath), "result.json"));
});
