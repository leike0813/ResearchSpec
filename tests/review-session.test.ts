import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, stat, rename, rmdir, symlink, writeFile } from "node:fs/promises";
import { createServer, request, Server } from "node:http";
import { Server as TcpServer } from "node:net";
import { syncBuiltinESMExports } from "node:module";
import os, { homedir, tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { assembleReviewWorkspace, createReviewWorkspaceResultV2, createRevisionMasterResult, reviewBlocksFromMarkdown, startReviewSession } from "../src/review-workspace.js";
import { publishReviewSnapshot, resumeReviewSession, reviewDiscussionCommand, revokeReviewSession, waitForReviewSubmission } from "../src/review-workspace/session.js";
import { revisionMasterFixture } from "./helpers/revision-master.js";
import { reviewWorkspacePreviewSamples } from "../harness/review-workspace-preview.js";
import { createDiscussion } from "../src/review-workspace/discussion.js";

function discussionChannel(html: string) {
  return html.match(/'X-Discussion-Channel':"([a-f0-9-]+)"/)?.[1] ?? "";
}

async function fixture(revisionMaster = false, draftSync?: "on" | "off") {
  const root = await mkdtemp(path.join(tmpdir(), "rs-session-"));
  const dir = path.join(root, "reviews", "candidate");
  await mkdir(dir, { recursive: true });
  const generic = assembleReviewWorkspace({
    frozen: { workspace_id: "review", entry_path: "paper.md", files: [{ path: "paper.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown", adapter: "annotation-intake", title: "Review", blocks: reviewBlocksFromMarkdown("# Review\n\nVisible selection text.\n\nSecond paragraph.\n", "paper.md"),
  });
  const revision = revisionMasterFixture();
  const workspace = revisionMaster ? revision : generic;
  const workspacePath = path.join(dir, "workspace.json");
  await writeFile(workspacePath, JSON.stringify(workspace));
  const input = { projectRoot: root, workspacePath, scope: "local" as const, assetPath: path.resolve("review-workspace", revisionMaster ? "revision-master.html" : "index.html") };
  const result = (number = 1) => revisionMaster
    ? createRevisionMasterResult({ workspace: revision, revision: number })
    : createReviewWorkspaceResultV2({ workspace: generic, revision: number, exportedAt: new Date().toISOString() });
  const session = await startReviewSession({ ...input, draftSync });
  const html = await (await fetch(session.url)).text();
  const token = JSON.parse(html.match(/'X-Review-Token':("[a-f0-9]+")/)?.[1] ?? "null") as string;
  assert.ok(token);
  const post = (payload: unknown, headers: Record<string, string> = {}) => fetch(session.url + "result", {
    method: "POST", headers: { "Content-Type": "application/json", Origin: new URL(session.url).origin, "X-Review-Token": token, ...headers }, body: JSON.stringify(payload),
  });
  const discuss = (payload: unknown, route = "discussion", currentToken = token, page = html) => fetch(session.url + route, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: new URL(session.url).origin, "X-Review-Token": currentToken, "X-Discussion-Channel": discussionChannel(page) },
    body: JSON.stringify(payload),
  });
  return { input, session, workspace, result, post, root, dir, token, discuss };
}

async function waitUntilListening(discuss: (input: unknown) => Promise<Response>) {
  for (let i = 0; i < 50; i++) {
    const state = await (await discuss({ action: "state", after: 0 })).json() as { waiting: boolean };
    if (state.waiting) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail("No coordinator waiting");
}

void test("page contact renews discussion and 15 minutes without contact retires it", async t => {
  const f = await fixture();
  t.after(() => f.session.close());
  assert.equal(f.workspace.schema_version, "2");
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const chat = createDiscussion(f.workspace, []);
  const state = () => chat.browser({ action: "state", after: 0 });
  for (let i = 0; i < 2; i++) {
    t.mock.timers.tick(14 * 60_000);
    assert.equal(state().status, "online");
  }
  t.mock.timers.tick(15 * 60_000);
  assert.equal(state().status, "expired");
  t.mock.timers.reset();
});

void test("frozen item references bind the actual block and quote", () => {
  const workspace = reviewWorkspacePreviewSamples()["article-rendered"];
  const locations = workspace.document.item_locations;
  assert.ok(locations && locations.length >= 2);
  const loc = locations[0];
  const block = workspace.document.blocks.find(b => b.id === loc.block_id);
  assert.ok(block);
  const anchor = { kind: "text", snapshot_id: workspace.snapshot_id, block_id: block.id,
    start: loc.start, end: loc.end, prefix: "", suffix: "", exact_quote: block.text.slice(loc.start, loc.end) };
  const chat = createDiscussion(workspace, []);
  const ask = { action: "ask", id: randomUUID(), anchor, item_id: loc.item_id, question: "Explain this item" };
  try {
    assert.throws(() => chat.browser({ ...ask, item_id: locations[1].item_id }));
    assert.throws(() => chat.browser({ ...ask, user_note: "Override" }));
    assert.throws(() => chat.browser({ ...ask, anchor: { ...anchor, start: 0, exact_quote: block.text.slice(0, loc.end) } }));
    assert.ok("id" in chat.browser(ask));
  } finally { chat.end(); }
});

void test("revision requests are advisory, bounded, cancellable and subordinate to receipts", async t => {
  const f = await fixture();
  const { sessionId } = f.session;
  t.after(async () => { await f.session.close(); await revokeReviewSession(f.root, sessionId); });
  const agent = (action: unknown) => reviewDiscussionCommand(f.root, sessionId, action);
  const wait = { action: "wait", after: 0 };
  assert.equal(f.workspace.schema_version, "2");
  const { workspace_id, snapshot_id, document } = f.workspace;
  const block = document.blocks[1];
  const anchor = { kind: "whole", block_id: block.id, snapshot_id, exact_quote: block.text, prefix: "", suffix: "", resource_id: null };
  const ask = { action: "ask", id: randomUUID(), anchor, question: "Explain", user_note: "private note" };
  const proposal = { action: "revision_request", id: randomUUID(), turn_id: ask.id, workspace_id, snapshot_id,
    anchor, replacement: "New sentence", reason: "Clarity", impact: "Wording only" };
  assert.ok((await f.discuss(ask)).ok);
  assert.equal((await f.discuss(proposal)).status, 409);
  const question = await agent(wait);
  await agent({ action: "reply", id: question.id, answer: "Advice only" });
  for (const bad of [{ workspace_id: "other" }, { snapshot_id: "old" }, { anchor: { ...anchor, block_id: document.blocks[2].id } },
    { approved: true }, { command: "write" }, { destination: "paper.md" }, { replacement: "a".repeat(2001) },
    { replacement: block.text }, { turn_id: randomUUID() }, { action: "revision_status", report: "executing" }])
    assert.equal((await f.discuss({ ...proposal, ...bad })).status, 400);
  assert.ok((await f.discuss(proposal)).ok);
  assert.equal((await f.discuss({ ...proposal, impact: "changed" })).status, 409);
  assert.equal((await f.discuss({ ...ask, id: randomUUID() })).status, 409);
  assert.ok((await f.post({ submission_id: randomUUID(), result: f.result() })).ok);
  assert.equal((await agent(wait)).event, "review_saved");
  const after = { ...wait, after: 1 };
  const event = await agent(after);
  assert.equal(event.event, "revision_request");
  assert.deepEqual(event.source, f.workspace.source.files[0]);
  assert.ok(!("cursor" in event || "user_note" in event || "answer" in event));
  assert.notEqual(event.id, proposal.id);
  assert.ok((await f.discuss(proposal)).ok);
  assert.deepEqual(await agent(after), event);
  assert.ok((await f.discuss({ action: "cancel_revision", id: proposal.id })).ok);
  assert.ok((await f.discuss({ ...proposal, id: randomUUID() })).ok);
  const next = await agent(after);
  const report = { action: "revision_status", id: event.id, report: "rejected" };
  await assert.rejects(agent(report));
  assert.equal((await agent({ ...report, id: next.id })).status, "rejected");
  assert.ok((await f.discuss({ ...proposal, id: randomUUID() })).ok);
  const last = await agent(after);
  await assert.rejects(agent({ ...report, id: last.id, report: "executing", destination: "out.md" }), /revision_source_changed/);
  assert.equal((await agent({ ...report, id: last.id, report: "blocked" })).status, "blocked");
  assert.deepEqual(await readdir(f.root), ["reviews"]);
});

void test("discussion authenticates separate roles, retries one frozen question and preserves receipt delivery", { timeout: 10000 }, async t => {
  const f = await fixture();
  t.after(() => f.session.close());
  const { sessionId } = f.session;
  const agent = (action: unknown) => reviewDiscussionCommand(f.root, sessionId, action);
  const wait = { action: "wait", after: 0 };
  const state = { action: "state", after: 0 };
  assert.equal(f.workspace.schema_version, "2");
  const block = f.workspace.document.blocks[1];
  const second = f.workspace.document.blocks[2];
  const anchor = { kind: "text", snapshot_id: f.workspace.snapshot_id, block_id: block.id, end_block_id: second.id,
    start: 8, end: 6, exact_quote: "selection text.\n\nSecond", prefix: "Visible ", suffix: " paragraph." };
  const ask = { action: "ask", id: randomUUID(), question: "Explain this.", anchor };
  assert.equal((await f.discuss(wait, "discussion-agent")).status, 404);
  assert.equal((await f.discuss({ ...ask, anchor: { ...anchor, exact_quote: "Changed" } })).status, 400);
  const whole = { kind: "whole", block_id: second.id, snapshot_id: f.workspace.snapshot_id, exact_quote: second.text,
    prefix: "", suffix: "", resource_id: null };
  const joint = { ...ask, references: [{ anchor: whole, user_note: "Check evidence" }] };
  for (const bad of [{ annotation: "Forged" }, { item_id: "unknown" }, { parent_id: randomUUID() },
    { references: [{ anchor }] }, { references: Array(4).fill({ anchor: whole }) },
    { references: [{ anchor: { ...whole, snapshot_id: "older" } }] },
    { references: [{ anchor: whole, side: "译文" }] }, { references: [{ anchor: { ...whole, prefix: "fake" } }] }]) {
    assert.equal((await f.discuss({ ...ask, ...bad })).status, 400);
  }
  assert.equal((await f.discuss({ ...joint, user_note: "n".repeat(12000) })).status, 413);
  assert.equal((await (await f.discuss(state)).json() as { waiting: boolean }).waiting, false);
  const question = agent(wait);
  assert.ok((await f.discuss(joint)).ok);
  assert.ok((await f.discuss(joint)).ok);
  assert.equal((await f.discuss({ ...ask, question: "Conflict" })).status, 409);
  assert.equal((await f.discuss({ ...ask, id: randomUUID() })).status, 409);
  const event = await question;
  assert.equal(event.paragraph, block.text + "\n\n" + second.text);
  assert.deepEqual(await agent(wait), event);
  assert.deepEqual(event.references, [{ anchor: whole, label: "Review", paragraph: second.text, user_note: "Check evidence" }]);
  assert.ok(!("workspace" in event) && !("turns" in event));
  const reply = { action: "reply", id: event.id, answer: "A suggestion" };
  await assert.rejects(agent({ ...reply, id: ask.id }));
  await agent(reply);
  await agent(reply);
  const data = await (await f.discuss(state)).json() as { turns: { answer: string }[] };
  assert.deepEqual(data.turns.map(turn => turn.answer), [reply.answer]);
  assert.deepEqual(await readdir(f.session.historyDir), []);
  const follow = { ...joint, id: randomUUID(), parent_id: joint.id };
  assert.equal((await f.discuss(follow)).status, 200);
  const result = f.result();
  assert.ok((await f.post({ submission_id: randomUUID(), result })).ok);
  assert.deepEqual(await agent(wait), { event: "review_saved", ...await waitForReviewSubmission(f.root, sessionId) });
  const next = await agent({ action: "wait", after: 1 });
  assert.equal(next.parent_id, event.id);
  await agent({ ...reply, id: next.id });
  assert.deepEqual(JSON.parse(await readFile(f.session.resultPath, "utf8")), result);
  const done = agent({ action: "wait", after: 1 });
  await waitUntilListening(f.discuss);
  assert.ok((await f.discuss({ action: "end" })).ok);
  assert.deepEqual(await done, { event: "discussion_ended", reason: "ended" });
  assert.ok((await f.post({ submission_id: randomUUID(), result: f.result(2) })).ok);
});

for (const revisionMaster of [false, true]) {
  void test(`session preserves complete exports, retries and receipt ordering (${revisionMaster ? "revision-master" : "v2"})`, async (t) => {
    const f = await fixture(revisionMaster);
    t.after(() => f.session.close());
    const original = await readFile(f.input.workspacePath, "utf8");
    const first = { submission_id: randomUUID(), result: f.result() };
    assert.equal((await f.post(first)).status, 200);
    const firstReceipt = await f.session.waitForResult({ timeoutMs: 100 });
    assert.deepEqual(JSON.parse(await readFile(firstReceipt.history_path, "utf8")), first.result);
    const submissions = [2, 3].map((n) => ({ submission_id: randomUUID(), result: f.result(n) }));
    const responses = await Promise.all(submissions.map((s) => f.post(s)));
    assert.ok(responses.every((r) => r.status === 200));
    const next = await f.session.waitForResult({ after: firstReceipt.submission_id });
    assert.ok(submissions.some((s) => s.submission_id === next.submission_id));
    const current = await readFile(f.session.resultPath, "utf8");
    assert.equal((await f.post(first)).status, 200);
    assert.equal(await readFile(f.session.resultPath, "utf8"), current);
    assert.equal((await f.post({ ...first, result: f.result(4) })).status, 409);
    assert.equal((await readdir(f.session.historyDir)).filter((name) => !name.includes("receipt")).length, 3);
    assert.equal(await readFile(f.input.workspacePath, "utf8"), original);
  });
}

void test("draft transfer preserves image editors and decisions, discarding only obsolete reading locations", async t => {
  const root = await mkdtemp(path.join(tmpdir(), "rs-draft-side-"));
  const samples = reviewWorkspacePreviewSamples();
  for (const workspace of [samples["article-rendered"], samples.bilingual]) {
    const { workspace_id, snapshot_id, document } = workspace;
    const dir = path.join(root, workspace_id);
    await mkdir(dir);
    const workspacePath = path.join(dir, "workspace.json");
    await writeFile(workspacePath, JSON.stringify(workspace));
    const session = await startReviewSession({ projectRoot: root, scope: "local", workspacePath,
      assetPath: path.resolve("review-workspace/index.html"), draftSync: "on" });
    t.after(async () => { await session.close(); await revokeReviewSession(root, session.sessionId); });
    const token = (await (await fetch(session.url)).text()).match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1];
    assert.ok(token);
    const post = (body: unknown) => fetch(session.url + "draft", { method: "POST",
      headers: { Origin: new URL(session.url).origin, "Content-Type": "application/json", "X-Review-Token": token },
      body: JSON.stringify(body) });
    const image = document.blocks.find(b => b.kind === "image");
    const translation = document.bilingual?.rows.flatMap(r => r.translation)[0];
    const block = translation ?? image?.id;
    assert.ok(block);
    const editor = image ? { comment_id: null, body: "核对坐标", anchor: { kind: "image", block_id: image.id,
      snapshot_id, resource_id: image.resource_id, exact_quote: image.text, prefix: "", suffix: "", mark: { kind: "point", x: 0.3, y: 0.5 } } } : null;
    const decisions = Object.fromEntries(workspace.items.map(item => [item.item_id,
      { disposition: "revise", note: "核对", proposed_text: "建议" }]));
    const position = { block, before: !!translation, offset: 0.4, viewport: 0.25 };
    const draft = { editor, position, decisions, comments: [], overall_note: "", comment_seq: 0 };
    const body = { workspace_id, snapshot_id, draft, save_id: randomUUID(), draft_revision: 0, export_revision: 0 };
    assert.equal((await post(body)).status, 200);
    assert.deepEqual((await (await post({ workspace_id, snapshot_id })).json() as { draft: unknown }).draft, draft);
    const next = await post({ ...body, save_id: randomUUID(), draft_revision: 1,
      draft: { ...draft, position: { ...position, before: !position.before } } });
    const restored = (await next.json() as { draft: typeof draft }).draft;
    assert.equal(restored.position, undefined);
    assert.deepEqual(restored.editor, editor);
    assert.deepEqual(restored.decisions, decisions);
  }
});

void test("private draft revisions serialize writers and survive lost submission acknowledgements", async t => {
  const f = await fixture(false, "on");
  const { workspace, session, root } = f;
  assert.equal(workspace.schema_version, "2");
  let live = session;
  const id = session.sessionId;
  t.after(() => live.close());
  const file = path.join(homedir(), ".researchspec", "review-sessions", id, "draft.json");
  const identity = { workspace_id: workspace.workspace_id, snapshot_id: workspace.snapshot_id };
  const draft = (payload: unknown) => f.discuss(payload, "draft");
  const state = async () => (await (await draft(identity)).json()) as {
    draft_revision: number; export_revision: number; confirmed: boolean; draft: { overall_note: string; position?: unknown };
  };
  assert.equal((await state()).draft_revision, 0);
  const block = workspace.document.blocks[1];
  const anchor = { kind: "whole", block_id: block.id, snapshot_id: workspace.snapshot_id,
    exact_quote: block.text, prefix: "", suffix: "", resource_id: block.resource_id };
  const content = { overall_note: "private", editor: { anchor, comment_id: null, body: "" },
    comments: [], decisions: {}, comment_seq: 0, position: { block: block.id, offset: 0.5, viewport: 0.23, before: false } };
  const save = (draft_revision: number, note = "private") => ({
    ...identity, draft_revision, export_revision: 0, save_id: randomUUID(), draft: { ...content, overall_note: note },
  });
  const original = await readdir(f.dir);
  for (const bad of [{ ...save(0), path: "x" }, { ...save(0), draft: { ...content, chat: "x" } },
    { ...save(0), draft: { ...content, editor: { ...content.editor, anchor: { ...anchor, block_id: "wrong" } } } }])
    assert.equal((await draft(bad)).status, 400);
  assert.equal((await draft({ ...save(0), workspace_id: "other" })).status, 409);
  assert.equal((await f.discuss(identity, "draft", "0".repeat(48))).status, 409);
  for (let n = 0; n < 5; n++) assert.ok((await draft(save(n))).ok);
  const a = save(5, "A"), b = save(5, "B");
  assert.ok((await draft(b)).ok);
  assert.equal((await draft(a)).status, 409);
  assert.ok((await draft(b)).ok);
  assert.equal((await draft({ ...b, draft: a.draft })).status, 409);
  assert.equal((await state()).draft_revision, 6);
  assert.equal((await state()).draft.overall_note, "B");
  const race = await Promise.all([draft(save(6)), draft(save(6, "C"))]);
  assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
  assert.equal((await draft({ ...a, draft_revision: 6 })).status, 409);
  assert.equal((await state()).draft_revision, 7);
  assert.deepEqual(await readdir(f.dir), original);
  assert.deepEqual(await readdir(session.historyDir), []);
  assert.equal(session.cursor, 0);
  if (process.platform !== "win32") assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.equal((await f.post({ submission_id: randomUUID(), result: f.result() })).status, 400);
  const submission = { submission_id: randomUUID(), exported_at: new Date().toISOString() };
  const stage = { ...save(7), submission };
  assert.ok((await draft(stage)).ok);
  await live.close();
  live = await resumeReviewSession(root, id);
  const commit = { ...identity, submission_id: submission.submission_id, draft_revision: 8, export_revision: 0 };
  assert.equal((await f.post({ ...commit, draft_revision: 7 })).status, 409);
  assert.ok((await f.post(commit)).ok);
  await live.close();
  live = await resumeReviewSession(root, id);
  assert.ok((await state()).confirmed);
  assert.equal((await state()).export_revision, 1);
  assert.ok((await f.post(commit)).ok);
  assert.equal(live.cursor, 1);
  assert.equal((await draft(save(8))).status, 409);
  const next = { ...save(8, "changed"), export_revision: 1, submission: { ...submission, submission_id: randomUUID() } };
  assert.ok((await draft(next)).ok);
  assert.ok((await f.post({ ...commit, draft_revision: 9, export_revision: 1, submission_id: next.submission.submission_id })).ok);
  assert.equal((await state()).export_revision, 2);
  assert.equal(live.cursor, 2);
  assert.equal((JSON.parse(await readFile(live.resultPath, "utf8")) as { overall_note: string }).overall_note, "changed");
  const nextDir = path.join(root, "reviews", "new");
  await mkdir(nextDir);
  const workspacePath = path.join(nextDir, "workspace.json");
  await writeFile(workspacePath, JSON.stringify({ ...workspace, workspace_id: "independent" }));
  await publishReviewSnapshot(root, id, { workspacePath, assetPath: f.input.assetPath });
  assert.equal((await draft(identity)).status, 409);
  const html = await (await fetch(live.url)).text();
  const token = html.match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1];
  assert.ok(token);
  const fresh = await f.discuss({ ...identity, workspace_id: "independent" }, "draft", token);
  assert.deepEqual(await fresh.json(), { draft_revision: 0, export_revision: 0, confirmed: false });
  await revokeReviewSession(root, id);
  await assert.rejects(stat(file), { code: "ENOENT" });
  assert.equal((await readdir(session.historyDir)).filter(name => name.endsWith(".receipt.json")).length, 2);
});

void test("draft transport requires an explicit generic grant", async t => {
  for (const rm of [false, true]) {
    const f = await fixture(rm);
    t.after(() => f.session.close());
    assert.equal((await f.discuss({}, "draft")).status, 404);
    await assert.rejects(startReviewSession({ ...f.input, draftSync: "on" }));
    await f.session.close();
    await revokeReviewSession(f.root, f.session.sessionId);
    if (rm) await assert.rejects(startReviewSession({ ...f.input, draftSync: "on" }));
  }
});

void test("session rejects altered snapshots, unexpected origins, paths and oversized requests", async (t) => {
  const f = await fixture();
  t.after(() => f.session.close());
  for (const address of ["0.0.0.0", "127.0.0.1", "203.0.113.1"]) {
    await assert.rejects(startReviewSession({ ...f.input, scope: "lan", address }), /private/);
  }
  await assert.rejects(startReviewSession({ ...f.input, address: "10.0.0.1" }), /lan/);
  const body = { submission_id: randomUUID(), result: f.result() };
  assert.equal((await f.post(body, { Origin: "https://unrelated.example" })).status, 403);
  assert.equal((await f.post(body, { "X-Review-Token": "wrong" })).status, 403);
  const foreignHost = await new Promise<number | undefined>((resolve, reject) => {
    const req = request(f.session.url, { headers: { Host: "attacker.example" } }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on("error", reject); req.end();
  });
  assert.equal(foreignHost, 403);
  assert.equal((await f.post({ ...body, output_path: "paper.md" })).status, 400);
  const altered = structuredClone(body);
  altered.result.workspace.title = "Different candidate";
  assert.equal((await f.post(altered)).status, 400);
  for (const manuscript of [undefined, { origin: "standalone", manuscript_id: "ms-" + randomUUID() }]) {
    const result = { ...body.result, workspace: { ...body.result.workspace, manuscript } };
    assert.equal((await f.post({ ...body, result })).status, 400);
  }
  assert.equal((await fetch(f.session.url + "workspace.json")).status, 404);
  assert.equal((await fetch(f.session.url + "result?path=paper.md")).status, 404);
  assert.equal((await f.post({ ...body, padding: "x".repeat(64 * 1024 * 1024) })).status, 413);
  assert.deepEqual(await readdir(f.session.historyDir), []);
});

function endpointPath(id: string) {
  return path.join(homedir(), ".researchspec", "review-sessions", id, "discussion.json");
}

async function endpoint(id: string) {
  return JSON.parse(await readFile(endpointPath(id), "utf8")) as { port: number; key: string };
}

void test("discussion uses a private, rotating coordinator and cleans up on partial startup failure", async t => {
  const f = await fixture();
  const id = f.session.sessionId;
  const first = await endpoint(id);
  if (process.platform !== "win32") assert.equal((await stat(endpointPath(id))).mode & 0o077, 0);
  const url = "http://127.0.0.1:" + String(first.port) + "/discussion-agent";
  const wait = { action: "wait", after: 0 };
  for (const headers of [{}, { Origin: new URL(f.session.url).origin, "X-Discussion-Key": first.key }]) {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(wait) });
    assert.equal(response.status, 403);
  }
  const waiting = reviewDiscussionCommand(f.root, id, wait);
  await waitUntilListening(f.discuss);
  await f.session.close();
  assert.equal((await waiting).event, "discussion_ended");
  await assert.rejects(stat(endpointPath(id)), { code: "ENOENT" });
  await assert.rejects(fetch(url));
  const fault = t.mock.method(Server.prototype, "listen", function(this: Server, port: number, host: string, ready: () => void) {
    if (port === 0) throw new Error("second bind failed");
    return TcpServer.prototype.listen.bind(this)(port, host, ready);
  });
  await assert.rejects(resumeReviewSession(f.root, id), /host-only/);
  fault.mock.restore();
  const resumed = await resumeReviewSession(f.root, id);
  t.after(() => resumed.close());
  assert.equal(resumed.url, f.session.url);
  assert.notEqual((await endpoint(id)).key, first.key);
  assert.equal((await f.discuss({ action: "end" })).status, 409);
  await assert.rejects(startReviewSession({ ...f.input, discussion: "off" }));
  for (const action of ["--resume", "--publish"]) {
    const run = spawnSync(process.execPath, [fileURLToPath(new URL("../src/review-workspace/session-cli.js", import.meta.url)),
      "--project-root", f.root, "--session", id, action, "--discussion", "on"], { encoding: "utf8", timeout: 5000 });
    assert.equal(run.status, 1);
    assert.equal((JSON.parse(run.stderr) as { event: string }).event, "review_error");
  }
});

// Exercise the LAN grant and HTTP routes on loopback without opening a network interface.
void test("LAN discussion requires a fresh opt-in and never exposes the coordinator", async t => {
  const address = "192.168.15.10";
  const interfaces = t.mock.method(os, "networkInterfaces", () => ({ test: [{ family: "IPv4", internal: false, address }] }));
  syncBuiltinESMExports();
  t.after(() => { interfaces.mock.restore(); syncBuiltinESMExports(); });
  t.mock.method(Server.prototype, "listen", function(this: Server, port: number, host: string, ready: () => void) {
    return TcpServer.prototype.listen.bind(this)(port, host === address ? "127.0.0.1" : host, ready);
  });
  const f = await fixture();
  await f.session.close();
  await revokeReviewSession(f.root, f.session.sessionId);
  const input = { ...f.input, scope: "lan" as const, address };
  for (const discussion of [undefined, "off"] as const) {
    const passive = await startReviewSession({ ...input, discussion, draftSync: discussion === "off" ? "on" : undefined });
    assert.equal(passive.discussion, false);
    await passive.close();
    await assert.rejects(startReviewSession({ ...input, discussion: "on" }));
    const restored = await resumeReviewSession(f.root, passive.sessionId);
    assert.equal(restored.discussion, false);
    assert.equal(restored.draftSync, discussion === "off");
    await restored.close();
    await revokeReviewSession(f.root, passive.sessionId);
  }
  const first = await startReviewSession({ ...input, discussion: "on" });
  await first.close();
  const session = await resumeReviewSession(f.root, first.sessionId);
  t.after(() => session.close());
  assert.equal(session.discussion, true);
  assert.equal(session.url, first.url);
  const { port, host, origin, pathname } = new URL(session.url);
  const { key } = await endpoint(session.sessionId);
  function http(route: string, body?: object, headers: Record<string, string> = {}) {
    return new Promise<{ status: number | undefined; text: string }>((resolve, reject) => {
      const req = request({ hostname: "127.0.0.1", port, path: route, method: body ? "POST" : "GET",
        headers: { Host: host, "Content-Type": "application/json", ...headers } }, res => {
        let text = "";
        res.setEncoding("utf8").on("data", (chunk: string) => { text += chunk; });
        res.on("end", () => resolve({ status: res.statusCode, text }));
      });
      req.on("error", reject);
      req.end(JSON.stringify(body));
    });
  }
  const html = (await http(pathname)).text;
  assert.ok(!html.includes(key));
  const token = html.match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1] ?? "";
  const headers = { Origin: origin, "X-Review-Token": token, "X-Discussion-Channel": discussionChannel(html) };
  const wait = { action: "wait", after: 0 };
  assert.equal((await http("/discussion-agent", wait, { "X-Discussion-Key": key })).status, 404);
  assert.equal((await http("/", undefined)).status, 404);
  const state = { action: "state", after: 0 };
  assert.equal((await http("/discussion", state, { ...headers, Origin: "http://localhost" })).status, 403);
  assert.equal((await http("/discussion", state, headers)).status, 200);
  assert.equal((await http("/draft", {}, headers)).status, 404);
  assert.equal(f.workspace.schema_version, "2");
  const block = f.workspace.document.blocks[1];
  const anchor = { kind: "whole", snapshot_id: f.workspace.snapshot_id, block_id: block.id, exact_quote: block.text,
    resource_id: null, prefix: "", suffix: "" };
  const turn_id = randomUUID();
  assert.equal((await http("/discussion", { action: "ask", id: turn_id, anchor, question: "Why?" }, headers)).status, 200);
  const command = (data: unknown) => reviewDiscussionCommand(f.root, session.sessionId, data);
  const event = await command(wait);
  assert.equal(event.event, "discussion_question");
  await command({ action: "reply", id: event.id, answer: "Check the evidence." });
  const answer = JSON.parse((await http("/discussion", state, headers)).text) as { turns: { answer: string }[] };
  assert.equal(answer.turns[0].answer, "Check the evidence.");
  const proposal = { action: "revision_request", turn_id, id: randomUUID(), anchor, snapshot_id: f.workspace.snapshot_id,
    workspace_id: f.workspace.workspace_id, replacement: "Revised text", reason: "Clarity", impact: "Local" };
  assert.equal((await http("/discussion", proposal, headers)).status, 200);
  const requestEvent = await command(wait);
  assert.equal(requestEvent.event, "revision_request");
  await revokeReviewSession(f.root, session.sessionId);
  await assert.rejects(command({ action: "revision_status", id: requestEvent.id, report: "executing", destination: "out.md" }));
  assert.notEqual((await http("/discussion", state, headers)).status, 200);
  await assert.rejects(resumeReviewSession(f.root, session.sessionId));
  await session.close();
  const rm = await fixture(true);
  await rm.session.close();
  await revokeReviewSession(rm.root, rm.session.sessionId);
  for (const discussion of ["on", "off"] as const)
    await assert.rejects(startReviewSession({ ...rm.input, scope: "lan", address, discussion }), /Revision Master/);
});

// Only bind a real network interface when the tester explicitly supplies one.
const lanAddress = process.env.REVIEW_TEST_LAN_ADDRESS;
for (const revisionMaster of [false, true]) {
  void test(`private review link and credentials persist on restart (${revisionMaster ? "revision-master" : "v2"})`, { skip: !lanAddress }, async (t) => {
    const f = await fixture(revisionMaster);
    await f.session.close();
    await revokeReviewSession(f.root, f.session.sessionId);
    const input = { ...f.input, scope: "lan" as const, address: lanAddress };
    const first = await startReviewSession(revisionMaster ? input : { ...input, discussion: "on" });
    t.after(() => first.close());
    const firstHtml = await (await fetch(first.url)).text();
    await first.close();
    const current = await startReviewSession(input);
    t.after(() => current.close());
    const { origin, hostname } = new URL(current.url);
    assert.equal(hostname, lanAddress);
    if (!revisionMaster) {
      const { key } = await endpoint(current.sessionId);
      const probe = await fetch(origin + "/discussion-agent", { method: "POST", redirect: "error",
        headers: { "Content-Type": "application/json", "X-Discussion-Key": key },
        body: JSON.stringify({ action: "end" }) });
      assert.equal(probe.status, 404);
      assert.equal(current.discussion, true);
    }
    assert.equal((await fetch(origin)).status, 404);
    assert.equal(current.url, first.url);
    const post = (html: string) => fetch(origin + "/result", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", "X-Review-Token": html.match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1] ?? "" },
      body: JSON.stringify({ submission_id: randomUUID(), result: f.result() }),
    });
    assert.equal((await post(firstHtml)).status, 200);
    assert.equal((await post(await (await fetch(current.url)).text())).status, 200);
  });
}

void test("session preserves results on publication failure and allows repairing the identical export", async (t) => {
  const f = await fixture();
  t.after(() => f.session.close());
  const first = { submission_id: randomUUID(), result: f.result() };
  assert.equal((await f.post(first)).status, 200);
  const saved = f.session.resultPath + ".saved";
  await rename(f.session.resultPath, saved);
  await mkdir(f.session.resultPath);
  const next = { submission_id: randomUUID(), result: f.result(2) };
  assert.equal((await f.post(next)).status, 500);
  assert.deepEqual(JSON.parse(await readFile(saved, "utf8")), first.result);
  const waiting = f.session.waitForResult({ after: first.submission_id, timeoutMs: 20 });
  await assert.rejects(waiting, /timed out/);
  await rmdir(f.session.resultPath);
  await rename(saved, f.session.resultPath);
  assert.equal((await f.post(next)).status, 200);
  const receipt = await f.session.waitForResult({ after: first.submission_id });
  assert.deepEqual(JSON.parse(await readFile(receipt.history_path, "utf8")), next.result);
});

void test("session waits terminate on timeout, cancellation and closure", async () => {
  const f = await fixture();
  await assert.rejects(f.session.waitForResult({ timeoutMs: 10 }), /timed out/);
  const controller = new AbortController();
  const cancelled = f.session.waitForResult({ signal: controller.signal });
  controller.abort();
  await assert.rejects(cancelled, /cancelled/);
  const closed = f.session.waitForResult();
  const checkClosed = assert.rejects(closed, /closed/);
  await f.session.close();
  await checkClosed;
});

void test("restarting keeps the origin and does not replay an old successful export", async () => {
  const f = await fixture();
  const first = { submission_id: randomUUID(), result: f.result() };
  const second = { submission_id: randomUUID(), result: f.result(2) };
  await f.post(first); await f.post(second);
  const saved = await readFile(f.session.resultPath, "utf8");
  await f.session.close();
  const reopened = await startReviewSession(f.input);
  assert.equal(reopened.url, f.session.url);
  const html = await (await fetch(reopened.url)).text();
  const token = JSON.parse(html.match(/'X-Review-Token':("[a-f0-9]+")/)?.[1] ?? "null") as string;
  const response = await fetch(reopened.url + "result", { method: "POST", headers: { Origin: new URL(reopened.url).origin, "Content-Type": "application/json", "X-Review-Token": token }, body: JSON.stringify(first) });
  assert.equal(response.status, 200);
  await assert.rejects(reopened.waitForResult({ timeoutMs: 30 }), /timed out/);
  assert.equal(reopened.cursor, 2);
  assert.equal(await readFile(reopened.resultPath, "utf8"), saved);
  await reopened.close();
  await reopened.close();
  const busy = createServer();
  await new Promise<void>((resolve) => busy.listen(Number(new URL(f.session.url).port), "127.0.0.1", resolve));
  try { await assert.rejects(startReviewSession(f.input), /retained port/); }
  finally { await new Promise<void>((resolve) => busy.close(() => resolve())); }
});

void test("session rejects workflow paths and symlink output escapes", async (t) => {
  const f = await fixture();
  t.after(() => f.session.close());
  const workflowDir = path.join(f.root, "researchspec", "review");
  await mkdir(workflowDir, { recursive: true });
  const workspacePath = path.join(workflowDir, "workspace.json");
  await writeFile(workspacePath, JSON.stringify(f.workspace));
  await assert.rejects(startReviewSession({ ...f.input, workspacePath }), /outside researchspec/);
  const outside = await mkdtemp(path.join(tmpdir(), "rs-outside-"));
  if (process.platform !== "win32") {
    const linkPath = path.join(f.dir, "escape");
    await symlink(outside, linkPath, "dir");
    await assert.rejects(startReviewSession({ ...f.input, workspacePath: path.join(linkPath, "workspace.json") }), /symbolic link/);
  }
});

void test("session never replaces an unrelated existing result file", async () => {
  const f = await fixture();
  await f.session.close();
  const userContent = '{"user":"unrelated result"}\n';
  await writeFile(f.session.resultPath, userContent);
  await assert.rejects(startReviewSession(f.input));
  assert.equal(await readFile(f.session.resultPath, "utf8"), userContent);
});

void test("Node session entry reports ready and committed files to a waiting Agent", { timeout: 15_000 }, async (t) => {
  const f = await fixture();
  await f.session.close();
  const args = [fileURLToPath(new URL("../src/review-workspace/session-cli.js", import.meta.url)),
    "--project-root", f.root, "--workspace", f.input.workspacePath, "--asset", f.input.assetPath];
  assert.equal(spawnSync(process.execPath, args, { timeout: 5000 }).status, 1);
  const child = spawn(process.execPath, [...args, "--scope", "local", "--wait"], { stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => { child.kill(); });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const readyLine = await lines.next();
  assert.ok(!readyLine.done);
  const ready = JSON.parse(readyLine.value) as { event: string; url: string; result_path: string; discussion: boolean };
  assert.equal(ready.event, "review_ready");
  assert.equal(ready.discussion, true);
  assert.equal(ready.result_path, f.session.resultPath);
  const html = await (await fetch(ready.url)).text();
  const token = JSON.parse(html.match(/'X-Review-Token':("[a-f0-9]+")/)?.[1] ?? "null") as string;
  const body = { submission_id: randomUUID(), result: f.result() };
  const response = await fetch(ready.url + "result", { method: "POST", headers: { Origin: new URL(ready.url).origin, "Content-Type": "application/json", "X-Review-Token": token }, body: JSON.stringify(body) });
  assert.equal(response.status, 200);
  const savedLine = await lines.next();
  assert.ok(!savedLine.done);
  const saved = JSON.parse(savedLine.value) as { event: string; history_path: string; submission_id: string };
  assert.equal(saved.event, "review_saved");
  assert.equal(saved.submission_id, body.submission_id);
  assert.deepEqual(JSON.parse(await readFile(saved.history_path, "utf8")), body.result);
  const waiter = [args[0], "--project-root", f.root, "--session", f.session.sessionId, "--wait-once"];
  const waited = spawnSync(process.execPath, waiter, { encoding: "utf8", timeout: 5000 });
  assert.equal(waited.status, 0, waited.stderr);
  assert.deepEqual(JSON.parse(waited.stdout), { ...saved, session_id: f.session.sessionId });
  const timeout = spawnSync(process.execPath, [...waiter, "--after", "1", "--timeout-ms", "20"], { encoding: "utf8", timeout: 5000 });
  assert.equal(timeout.status, 1);
  assert.match(timeout.stderr, /timed out/);
  const exited = once(child, "exit");
  child.kill(); await exited;
});

for (const revision of [false, true]) {
  void test(`task URL tracks frozen publications and revocation (revision=${String(revision)})`, async (t) => {
    const f = await fixture(revision);
    const { sessionId: id, url } = f.session;
    t.after(() => f.session.close());
    assert.equal((await f.discuss({action: "state", after: 0})).status, revision ? 404 : 200);
    const first = { submission_id: randomUUID(), result: f.result() };
    const waiting = waitForReviewSubmission(f.root, id, 0, 3000);
    assert.equal((await f.post(first)).status, 200);
    assert.equal((await waiting).submission_id, first.submission_id);
    const next = { ...f.workspace, workspace_id: "new-review", snapshot_id: "next", title: "Next manuscript" };
    const dir = path.join(f.root, "reviews", "next");
    await mkdir(dir);
    const workspacePath = path.join(dir, "workspace.json");
    await writeFile(workspacePath, JSON.stringify(next));
    const block = f.workspace.schema_version === "2" && f.workspace.document.blocks[1];
    const ask = block && { action: "ask", id: randomUUID(), question: "Discuss this paragraph.", anchor: {
      kind: "whole", block_id: block.id, snapshot_id: f.workspace.snapshot_id,
      exact_quote: block.text, prefix: "", suffix: "", resource_id: null,
    } };
    const wait = { action: "wait", after: 1 };
    if (ask) assert.ok((await f.discuss(ask)).ok);
    const previous = ask && await reviewDiscussionCommand(f.root, id, wait);
    const override = { ...f.input, workspacePath, discussion: "on" };
    await assert.rejects(publishReviewSnapshot(f.root, id, override));
    await publishReviewSnapshot(f.root, id, { ...f.input, workspacePath });
    const updated = await (await fetch(url)).text();
    assert.match(updated, /Next manuscript/);
    assert.equal((await f.discuss({action: "end"})).status, revision ? 404 : 409);
    const token = updated.match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1] ?? "";
    if (ask && previous) {
      const repeated = { ...ask, anchor: { ...ask.anchor, snapshot_id: next.snapshot_id } };
      assert.ok((await f.discuss(repeated, "discussion", token, updated)).ok);
      const current = await reviewDiscussionCommand(f.root, id, wait);
      await assert.rejects(reviewDiscussionCommand(f.root, id, { action: "reply", id: previous.id, answer: "Old response" }));
      assert.deepEqual(await reviewDiscussionCommand(f.root, id, wait), current);
    }
    assert.equal((await f.post(first)).status, 409);
    assert.deepEqual(await readdir(path.join(dir, "results")), []);
    await f.session.close();
    const resumed = await resumeReviewSession(f.root, id);
    t.after(() => resumed.close());
    assert.equal(resumed.url, url);
    assert.equal(resumed.cursor, 1);
    assert.equal(resumed.resultPath, path.join(dir, "result.json"));
    assert.equal((await waitForReviewSubmission(f.root, id)).submission_id, first.submission_id);
    const result = next.schema_version === "2"
      ? createReviewWorkspaceResultV2({ workspace: next, revision: 1, exportedAt: new Date().toISOString() })
      : createRevisionMasterResult({ workspace: next, revision: 1 });
    const second = { submission_id: randomUUID(), result };
    assert.equal((await f.post(second, { "X-Review-Token": token })).status, 200);
    assert.equal((await waitForReviewSubmission(f.root, id, 1)).submission_id, second.submission_id);
    await revokeReviewSession(f.root, id);
    await assert.rejects(resumeReviewSession(f.root, id));
    assert.equal(await fetch(url).then((response) => response.ok, () => false), false);
  });
}

void test("session submission with image annotations materializes Agent image evidence pack and supports offline CLI", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "rs-img-session-"));
  const dir = path.join(root, "reviews", "figures");
  await mkdir(dir, { recursive: true });
  const pngBytes = await readFile(path.resolve("harness/fixtures", "green-space.png"));
  const blocks = reviewBlocksFromMarkdown("# Figures\n\n![Green space plot](plot.png)\n", "paper.md", { "plot.png": "plot" });
  const imgBlock = blocks.find((b) => b.kind === "image" && b.resource_id === "plot");
  assert.ok(imgBlock?.resource_id);
  const workspace = assembleReviewWorkspace({
    frozen: { workspace_id: "img-session", entry_path: "paper.md", files: [{ path: "paper.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown",
    adapter: "annotation-intake",
    title: "Figure Review",
    blocks,
    assets: [{ id: "plot", mime: "image/png", base64: pngBytes.toString("base64"), source_path: "paper.md" }],
  });
  const workspacePath = path.join(dir, "workspace.json");
  await writeFile(workspacePath, JSON.stringify(workspace));
  const session = await startReviewSession({
    projectRoot: root,
    workspacePath,
    scope: "local",
    assetPath: path.resolve("review-workspace", "index.html"),
  });
  t.after(() => session.close());
  const html = await (await fetch(session.url)).text();
  const token = JSON.parse(html.match(/'X-Review-Token':("[a-f0-9]+")/)?.[1] ?? "null") as string;
  const result = createReviewWorkspaceResultV2({
    workspace,
    revision: 1,
    exportedAt: new Date().toISOString(),
    comments: [{
      comment_id: "U1",
      origin: "user",
      body: "图例文字与折线重叠",
      anchor: {
        kind: "image",
        snapshot_id: workspace.snapshot_id,
        block_id: imgBlock.id,
        exact_quote: imgBlock.text,
        prefix: "",
        suffix: "",
        resource_id: imgBlock.resource_id,
        mark: {
          kind: "group",
          intent: "issue",
          label: "图例重叠",
          marks: [
            { kind: "ellipse", cx: 0.72, cy: 0.25, rx: 0.14, ry: 0.1, style: { color: "red" } },
            { kind: "arrow", from: { x: 0.45, y: 0.45 }, to: { x: 0.65, y: 0.28 }, style: { color: "amber" } },
          ],
        },
      },
    }],
  });
  const submissionId = randomUUID();
  const res = await fetch(session.url + "result", {
    method: "POST",
    headers: { Origin: new URL(session.url).origin, "Content-Type": "application/json", "X-Review-Token": token },
    body: JSON.stringify({ submission_id: submissionId, result }),
  });
  assert.equal(res.status, 200);
  const receipt = await waitForReviewSubmission(root, session.sessionId, 0, 5000);
  assert.equal(receipt.submission_id, submissionId);
  assert.ok(receipt.image_evidence_path);
  const manifest = JSON.parse(await readFile(receipt.image_evidence_path, "utf8")) as {
    schema_version: string;
    comment_count: number;
    figures: Array<{ visual_files: { overview_svg: string | null } }>;
  };
  assert.equal(manifest.schema_version, "image-annotation-digest.v1");
  assert.equal(manifest.comment_count, 1);
  assert.ok(manifest.figures[0]?.visual_files.overview_svg);
  // Latest mirror beside result.json also exists.
  const latestManifest = path.join(dir, "image-evidence", "manifest.json");
  assert.equal((await stat(latestManifest)).isFile(), true);

  // Offline CLI --image-evidence works on a standalone result.json.
  const offlineResult = path.join(dir, "offline-result.json");
  await writeFile(offlineResult, JSON.stringify(result));
  const cliPath = fileURLToPath(new URL("../src/review-workspace/prepare-cli.js", import.meta.url));
  const cliRun = spawnSync(process.execPath, [cliPath, "--project-root", root, "--image-evidence", "reviews/figures/offline-result.json"], {
    encoding: "utf8",
    timeout: 15_000,
  });
  assert.equal(cliRun.status, 0, cliRun.stderr);
  const cliOut = JSON.parse(cliRun.stdout) as { event: string; comment_count: number; manifest_path: string };
  assert.equal(cliOut.event, "review_image_evidence");
  assert.equal(cliOut.comment_count, 1);
  assert.equal((await stat(cliOut.manifest_path)).isFile(), true);
});
