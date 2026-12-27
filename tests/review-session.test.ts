import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, stat, rename, rmdir, symlink, writeFile } from "node:fs/promises";
import { createServer, request, Server } from "node:http";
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
  const loc = workspace.document.item_locations![0];
  const block = workspace.document.blocks.find(b => b.id === loc.block_id)!;
  const anchor = { kind: "text", snapshot_id: workspace.snapshot_id, block_id: block.id,
    start: loc.start, end: loc.end, prefix: "", suffix: "", exact_quote: block.text.slice(loc.start, loc.end) };
  const chat = createDiscussion(workspace, []);
  const ask = { action: "ask", id: randomUUID(), anchor, item_id: loc.item_id, question: "Explain this item" };
  try {
    assert.throws(() => chat.browser({ ...ask, item_id: workspace.document.item_locations![1].item_id }));
    assert.throws(() => chat.browser({ ...ask, user_note: "Override" }));
    assert.throws(() => chat.browser({ ...ask, anchor: { ...anchor, start: 0, exact_quote: block.text.slice(0, loc.end) } }));
    assert.ok("id" in chat.browser(ask));
  } finally { chat.end(); }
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
  assert.equal((await stat(endpointPath(id))).mode & 0o077, 0);
  const url = "http://127.0.0.1:" + first.port + "/discussion-agent";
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
  const listen = Server.prototype.listen;
  const fault = t.mock.method(Server.prototype, "listen", function(this: Server, ...args: unknown[]) {
    if (args[0] === 0) throw new Error("second bind failed");
    return Reflect.apply(listen, this, args);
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
    assert.equal(JSON.parse(run.stderr).event, "review_error");
  }
});

// Exercise the LAN grant and HTTP routes on loopback without opening a network interface.
void test("LAN discussion requires a fresh opt-in and never exposes the coordinator", async t => {
  const address = "192.168.15.10";
  const interfaces = t.mock.method(os, "networkInterfaces", () => ({ test: [{ family: "IPv4", internal: false, address }] }));
  syncBuiltinESMExports();
  t.after(() => { interfaces.mock.restore(); syncBuiltinESMExports(); });
  const listen = Server.prototype.listen;
  t.mock.method(Server.prototype, "listen", function(this: Server, ...args: unknown[]) {
    if (args[1] === address) args[1] = "127.0.0.1";
    return Reflect.apply(listen, this, args);
  });
  const f = await fixture();
  await f.session.close();
  await revokeReviewSession(f.root, f.session.sessionId);
  const input = { ...f.input, scope: "lan" as const, address };
  for (const discussion of [undefined, "off"] as const) {
    const passive = await startReviewSession({ ...input, discussion });
    assert.equal(passive.discussion, false);
    await passive.close();
    await assert.rejects(startReviewSession({ ...input, discussion: "on" }));
    const restored = await resumeReviewSession(f.root, passive.sessionId);
    assert.equal(restored.discussion, false);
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
        res.setEncoding("utf8").on("data", chunk => { text += chunk; });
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
  assert.equal(f.workspace.schema_version, "2");
  const block = f.workspace.document.blocks[1];
  const anchor = { kind: "whole", snapshot_id: f.workspace.snapshot_id, block_id: block.id, exact_quote: block.text,
    resource_id: null, prefix: "", suffix: "" };
  assert.equal((await http("/discussion", { action: "ask", id: randomUUID(), anchor, question: "Why?" }, headers)).status, 200);
  const command = (data: unknown) => reviewDiscussionCommand(f.root, session.sessionId, data);
  const event = await command(wait);
  assert.equal(event.event, "discussion_question");
  await command({ action: "reply", id: event.id, answer: "Check the evidence." });
  const answer = JSON.parse((await http("/discussion", state, headers)).text);
  assert.equal(answer.turns[0].answer, "Check the evidence.");
  await revokeReviewSession(f.root, session.sessionId);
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
