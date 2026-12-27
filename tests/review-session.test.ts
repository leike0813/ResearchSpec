import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, rename, rmdir, symlink, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { assembleReviewWorkspace, createReviewWorkspaceResultV2, createRevisionMasterResult, reviewBlocksFromMarkdown, startReviewSession } from "../src/review-workspace.js";
import { publishReviewSnapshot, resumeReviewSession, reviewDiscussionCommand, revokeReviewSession, waitForReviewSubmission } from "../src/review-workspace/session.js";
import { revisionMasterFixture } from "./helpers/revision-master.js";
import { createDiscussion } from "../src/review-workspace/discussion.js";

async function fixture(revisionMaster = false) {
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
  const session = await startReviewSession(input);
  const html = await (await fetch(session.url)).text();
  const token = JSON.parse(html.match(/'X-Review-Token':("[a-f0-9]+")/)?.[1] ?? "null") as string;
  assert.ok(token);
  const post = (payload: unknown, headers: Record<string, string> = {}) => fetch(session.url + "result", {
    method: "POST", headers: { "Content-Type": "application/json", Origin: new URL(session.url).origin, "X-Review-Token": token, ...headers }, body: JSON.stringify(payload),
  });
  const discuss = (payload: unknown, route = "discussion", currentToken = token) => fetch(session.url + route, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: new URL(session.url).origin, "X-Review-Token": currentToken },
    body: JSON.stringify(payload),
  });
  return { input, session, workspace, result, post, root, dir, token, discuss };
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
  assert.equal((await f.discuss(wait, "discussion-agent")).status, 403);
  assert.equal((await f.discuss({ ...ask, anchor: { ...anchor, exact_quote: "Changed" } })).status, 400);
  const question = agent(wait);
  assert.ok((await f.discuss(ask)).ok);
  assert.ok((await f.discuss(ask)).ok);
  assert.equal((await f.discuss({ ...ask, question: "Conflict" })).status, 409);
  assert.equal((await f.discuss({ ...ask, id: randomUUID() })).status, 409);
  const event = await question;
  assert.equal(event.paragraph, block.text + "\n\n" + second.text);
  assert.deepEqual(await agent(wait), event);
  const reply = { action: "reply", id: event.id, answer: "A suggestion" };
  await assert.rejects(agent({ ...reply, id: ask.id }));
  await agent(reply);
  await agent(reply);
  const data = await (await f.discuss(state)).json() as { turns: { answer: string }[] };
  assert.deepEqual(data.turns.map(turn => turn.answer), [reply.answer]);
  assert.deepEqual(await readdir(f.session.historyDir), []);
  const waiting = agent(wait);
  const result = f.result();
  assert.ok((await f.post({ submission_id: randomUUID(), result })).ok);
  assert.deepEqual(await waiting, { event: "review_saved", ...await waitForReviewSubmission(f.root, sessionId) });
  assert.deepEqual(JSON.parse(await readFile(f.session.resultPath, "utf8")), result);
  const done = agent({ action: "wait", after: 1 });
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

// Only bind a real network interface when the tester explicitly supplies one.
const lanAddress = process.env.REVIEW_TEST_LAN_ADDRESS;
for (const revisionMaster of [false, true]) {
  void test(`private review link and credentials persist on restart (${revisionMaster ? "revision-master" : "v2"})`, { skip: !lanAddress }, async (t) => {
    const f = await fixture(revisionMaster);
    await f.session.close();
    await revokeReviewSession(f.root, f.session.sessionId);
    const input = { ...f.input, scope: "lan" as const, address: lanAddress };
    const first = await startReviewSession(input);
    t.after(() => first.close());
    const firstHtml = await (await fetch(first.url)).text();
    await first.close();
    const current = await startReviewSession(input);
    t.after(() => current.close());
    const { origin, hostname } = new URL(current.url);
    assert.equal(hostname, lanAddress);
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
    await publishReviewSnapshot(f.root, id, { ...f.input, workspacePath });
    const updated = await (await fetch(url)).text();
    assert.match(updated, /Next manuscript/);
    assert.equal((await f.discuss({action: "end"})).status, revision ? 404 : 409);
    const token = updated.match(/'X-Review-Token':"([a-f0-9]+)"/)?.[1] ?? "";
    if (ask && previous) {
      const repeated = { ...ask, anchor: { ...ask.anchor, snapshot_id: next.snapshot_id } };
      assert.ok((await f.discuss(repeated, "discussion", token)).ok);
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
