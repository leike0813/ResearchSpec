import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cp, link, lstat, mkdir, readFile, realpath, rename, rm, unlink, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { homedir, networkInterfaces } from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";

import { PACKAGE_ROOT } from "../capabilities/registry.js";
import { assertPathWithinRoot } from "../core/workspace/path-boundary.js";
import { resolveBoundaryPath } from "../core/runtime/boundary-path.js";
import { compareReviewSources } from "./prepare.js";
import { DraftRequest, DraftCommit, draftOperation } from "./drafts.js";
import { Coordinator, createDiscussion, SessionError } from "./discussion.js";
import { renderRevisionMasterHtml } from "./revision-master-prepare.js";
import { RevisionMasterWorkspaceSchema, validateRevisionMasterResult } from "./revision-master.js";
import { ReviewWorkspaceV2Schema, validateReviewResultAgainstWorkspace } from "./v2.js";
import { EditionIds, HistoryRequest, PublishedEdition, editionDigest, projectEdition, publication, type Published } from "./comparison.js";
import { materializeImageEvidencePack } from "./image-evidence.js";
import { verifyEdition } from "./rounds.js";
import { embedSessionPdf, frozenPageImages, inlineJson, MAX_SUBMISSION } from "./pdf-delivery.js";

const Submission = z.strictObject({ submission_id: z.uuid(), result: z.unknown() });
const SessionState = z.strictObject({
  schema_version: z.literal("1"), workspace_id: z.string(), snapshot_id: z.string(),
  session_id: z.uuid().optional(),
  port: z.number().int().min(1).max(65535),
});

export interface ReviewResultReceipt {
  submission_id: string;
  result_path: string;
  history_path: string;
  cursor: number;
  image_evidence_path?: string;
}

export interface ReviewSession {
  readonly closed: boolean;
  readonly discussion: boolean;
  readonly draftSync: boolean;
  sessionId: string;
  cursor: number;
  url: string;
  resultPath: string;
  historyDir: string;
  waitForResult(options?: { after?: string; timeoutMs?: number; signal?: AbortSignal }): Promise<ReviewResultReceipt>;
  close(): Promise<void>;
}

export function reviewLanAddresses(): string[] {
  const addresses = Object.values(networkInterfaces()).flatMap((entries) => entries ?? [])
    .filter((entry) => entry.family === "IPv4" && !entry.internal && /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(entry.address))
    .map((entry) => entry.address);
  return [...new Set(addresses)];
}

function sessionAddress(scope: "local" | "lan", address?: string): string {
  if (scope === "local" && address === undefined) return "127.0.0.1";
  if (scope !== "lan") throw new Error("Choose local or lan. Only lan accepts an address.");
  const candidates = reviewLanAddresses();
  if (!candidates.length) throw new Error("No private IPv4 interface is available for LAN review.");
  if (address && candidates.includes(address)) return address;
  if (address === undefined && candidates.length === 1) return candidates[0];
  throw new Error(`Select one private interface with --address: ${candidates.join(", ")}`);
}

/** One transport bridge for both pages; failed requests retain their exact payload and identity. */
function bridge(workspace: unknown, resultPath: string, token: string, discussion: string | undefined, sync: boolean): string {
  return `<script>
  window.researchspecReviewSession = (() => {
    let pending = null;
    // HTTP on a LAN lacks the secure-context randomUUID API.
    function uuid() {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 15) | 64;
      bytes[8] = (bytes[8] & 63) | 128;
      const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
    }
    let stale = false;
    function warn() {
      if (stale) return;
      stale = true;
      const message = document.createElement('div');
      message.setAttribute('role','alert');
      message.style.cssText = 'position:fixed;inset:auto 0 0;pointer-events:none;z-index:99999;background:Canvas;color:CanvasText;padding:12px;text-align:center';
      message.textContent = '审阅版本已更新，请保留当前草稿后刷新页面。';
      document.body.append(message);
    }
    setInterval(async () => {
      if (stale || document.hidden) return;
      try {
        const response = await fetch('/current', {headers:{'X-Review-Token':${inlineJson(token)}}});
        if (response.status === 409) warn();
      } catch { /* The same session can resume. */ }
    }, 10000);
    return {
      uuid,
      ${sync ? `async draft(payload, commit = false) {
        const response = await fetch(commit ? '/result' : '/draft', {
          method:'POST', cache:'no-store', signal:AbortSignal.timeout(30000),
          headers:{'Content-Type':'application/json','X-Review-Token':${inlineJson(token)}}, body:JSON.stringify(payload)
        });
        const data = await response.json();
        if (data.error === 'stale_review') warn();
        if (!response.ok) throw Object.assign(new Error(data.error), { published: data.published });
        return data;
      },` : ""}
      async history(edition_id, signal) {
        const response = await fetch('/history', {method:'POST', signal, cache:'no-store',
          headers:{'Content-Type':'application/json','X-Review-Token':${inlineJson(token)}}, body: JSON.stringify({edition_id})});
        if (response.status === 409) warn();
        if (!response.ok) throw new Error('history_unavailable');
        return response.json();
      },
      ${discussion ? `async discuss(message, signal) {
        const response = await fetch('/discussion', {method:'POST', signal, headers:{'Content-Type':'application/json','X-Discussion-Channel':${inlineJson(discussion)},'X-Review-Token':${inlineJson(token)}}, body: JSON.stringify(message)});
        const data = await response.json();
        if (data.error === 'stale_review') warn();
        if (!response.ok) throw new Error(data.error);
        return data;
      },` : ""}
      workspace: ${inlineJson(workspace)}, resultPath: ${inlineJson(resultPath)},
      async submit(result) {
        // Export timestamps and result identities are created once per attempt, including retries.
        const content = JSON.stringify({...result, exported_at: null, result_id: null});
        if (!pending || pending.content !== content) pending = {content, body: JSON.stringify({submission_id: uuid(), result})};
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30000);
        try {
          const response = await fetch('/result', {method:'POST', headers:{'Content-Type':'application/json','X-Review-Token':${inlineJson(token)}}, body:pending.body, signal:controller.signal});
          const receipt = await response.json();
          if (response.status === 409 && receipt.error === 'stale_review') warn();
          if (!response.ok) throw new Error(receipt.error || 'Result could not be saved');
          pending = null;
          return receipt;
        } finally { clearTimeout(timer); }
      }
    };
  })();
  </script>`;
}

function send(response: ServerResponse, status: number, body: unknown, html = false, maxBytes?: number): void {
  const payload = html ? body as string : JSON.stringify(body);
  if (maxBytes && Buffer.byteLength(payload) > maxBytes) throw new SessionError(413, "edition_too_large");
  response.writeHead(status, {
    "Content-Type": html ? "text/html; charset=utf-8" : "application/json; charset=utf-8",
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "frame-ancestors 'none'",
  });
  response.end(payload);
}

async function readBody(request: IncomingMessage, limit: number): Promise<unknown> {
  if (Number(request.headers["content-length"]) > limit) throw new SessionError(413, "result_too_large");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const bytes = Buffer.from(chunk as Uint8Array);
    size += bytes.length;
    if (size > limit) throw new SessionError(413, "result_too_large");
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

type Source = { workspacePath: string; assetPath: string };
const Publication = z.strictObject({
  revision: z.strictObject({ channel: z.uuid(), id: z.uuid() }).optional(),
  edition: z.string().optional(), history: z.array(PublishedEdition).max(63).optional(),
  workspacePath: z.string(), assetPath: z.string(), workspace_id: z.string(), snapshot_id: z.string(), task_id: z.string().nullable(), token: z.string(),
});
const Endpoint = z.strictObject({
  session_id: z.uuid(), port: SessionState.shape.port, key: z.string().regex(/^[a-f0-9]{64}$/), pid: z.number().int().positive(),
});
const Grant = z.strictObject({
  draftSync: z.enum(["on", "off"]).optional(),
  discussion: z.enum(["on", "off"]).optional(),
  root: z.string(), host: z.string(), port: SessionState.shape.port, page: z.string(), task: z.string(),
});
const Receipt = z.strictObject({
  submission_id: z.uuid(), result_path: z.string(), history_path: z.string(), cursor: z.number().int().positive(),
  image_evidence_path: z.string().optional(),
});

function privateDirectory(id: string) {
  return path.join(homedir(), ".researchspec", "review-sessions", z.uuid().parse(id));
}

function discussionAllowed(grant: z.infer<typeof Grant>) {
  return grant.host === "127.0.0.1" || grant.discussion === "on";
}

async function removeEndpoint(dir: string) {
  await unlink(path.join(dir, "discussion.json")).catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  });
}

async function grantFor(root: string, id: string) {
  const grant = Grant.parse(JSON.parse(await readFile(path.join(privateDirectory(id), "grant.json"), "utf8")));
  if (grant.root !== root) throw new Error("Review session belongs to another project.");
  return grant;
}

async function readPublication(id: string) {
  return Publication.parse(JSON.parse(await readFile(path.join(privateDirectory(id), "current.json"), "utf8")));
}

function storage(root: string) {
  const safe = async (target: string) => {
    await assertPathWithinRoot(root, target);
    const info = await lstat(target).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    });
    if (info && !info.isFile()) throw new Error(`Expected a regular review file: ${target}`);
  };
  const readOptional = async (target: string): Promise<string | undefined> => {
    await safe(target);
    try { return await readFile(target, "utf8"); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  };
  const publish = async (target: string, content: string, exclusive = false) => {
    await safe(target);
    const temporary = path.join(path.dirname(target), `.review-${randomUUID()}.tmp`);
    try {
      await safe(temporary);
      await writeFile(temporary, content, { flag: "wx", mode: 0o600 });
      await safe(target);
      if (exclusive) await link(temporary, target);
      else await rename(temporary, target);
    } finally { await unlink(temporary).catch(() => undefined); }
  };

  return { readOptional, publish };
}

async function snapshot(root: string, input: Source & { token?: string; revision?: z.infer<typeof Publication>["revision"]; history?: Published[] }, grant?: z.infer<typeof Grant>) {
  const workspacePath = path.resolve(input.workspacePath);
  await assertPathWithinRoot(root, workspacePath);
  const artifactRoot = path.dirname(workspacePath);
  if (artifactRoot === root || path.relative(root, artifactRoot).split(path.sep)[0] === "researchspec") {
    throw new Error("Review session files must stay in a task directory outside researchspec/.");
  }
  if (path.basename(workspacePath) !== "workspace.json") throw new Error("Retain the review as workspace.json before opening a session.");
  const raw: unknown = JSON.parse(await readFile(workspacePath, "utf8"));
  const generic = ReviewWorkspaceV2Schema.safeParse(raw);
  const workspace = generic.success ? generic.data : RevisionMasterWorkspaceSchema.parse(raw);
  if (!generic.success && grant?.draftSync !== undefined) throw new Error("Revision Master does not support draft sync.");
  if (!generic.success && grant?.discussion !== undefined) throw new Error("Revision Master does not support discussion.");
  const discussion = generic.success && grant && discussionAllowed(grant) ? generic.data : null;
  const channel = discussion ? randomUUID() : undefined;
  const validate = (candidate: unknown) => generic.success
    ? validateReviewResultAgainstWorkspace(candidate, workspace)
    : validateRevisionMasterResult(candidate, workspace);
  const resultPath = path.join(artifactRoot, "result.json");
  const historyDir = path.join(artifactRoot, "results");
  const token = input.token ?? randomBytes(24).toString("hex");
  const { readOptional } = storage(root);
  const previousResult = await readOptional(resultPath);
  const previous = previousResult !== undefined ? validate(JSON.parse(previousResult) as unknown) : undefined;
  const initialRevision = previous && "export_revision" in previous ? previous.export_revision : 0;
  await assertPathWithinRoot(root, historyDir);
  await mkdir(historyDir, { recursive: true });
  await assertPathWithinRoot(root, historyDir);
  let html = await readFile(input.assetPath, "utf8");
  if (!generic.success) html = renderRevisionMasterHtml(html, workspace);
  if (!html.includes("connect-src 'none'") || !html.includes("<script>")) throw new Error("Expected a self-contained review page template.");
  html = html.replace("connect-src 'none'", "connect-src 'self'")
    .replace("<script>", () => `${bridge(generic.success ? workspace : null, resultPath, token, channel, grant?.draftSync === "on")}<script>`);

  if (generic.success) html = await embedSessionPdf(root, artifactRoot, html, generic.data);
  const parent = generic.success && generic.data.round ? await verifyEdition(root, generic.data, workspacePath) : null;
  const source: z.infer<typeof Publication> = { ...(input.revision && { revision: input.revision }), ...(input.history && { history: input.history }), ...(generic.success && generic.data.round ? {
    edition: editionDigest(generic.data),
  } : {}), workspacePath, assetPath: path.resolve(input.assetPath), workspace_id: workspace.workspace_id, snapshot_id: workspace.snapshot_id,
    task_id: "context" in workspace ? workspace.context.task_id : null, token };
  return { source, html, parent, initialRevision, workspace: generic.success ? generic.data : null, generic: generic.success, token, resultPath, historyDir, validate, discussion, channel };
}

export async function reviewDiscussionCommand(projectRoot: string, id: string, input: unknown) {
  const grant = await grantFor(await realpath(projectRoot), id);
  if (!discussionAllowed(grant)) throw new Error("Discussion is not enabled for this grant.");
  const dir = privateDirectory(id);
  const raw = await storage(dir).readOptional(path.join(dir, "discussion.json"));
  if (!raw) throw new Error("No active discussion listener.");
  const endpoint = Endpoint.parse(JSON.parse(raw));
  if (endpoint.session_id !== id) throw new Error("Unexpected discussion session.");
  try { process.kill(endpoint.pid, 0); }
  catch {
    if (await storage(dir).readOptional(path.join(dir, "discussion.json")) === raw) await removeEndpoint(dir);
    throw new Error("Discussion listener stopped. Resume the review session.");
  }
  const response = await fetch(`http://127.0.0.1:${String(endpoint.port)}/discussion-agent`, {
    method: "POST", redirect: "error", body: JSON.stringify(Coordinator.parse(input)),
    headers: { "Content-Type": "application/json", "X-Discussion-Key": endpoint.key },
  });
  const data = await response.json() as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Discussion unavailable.");
  return data;
}

// A listener and a publishing CLI can be separate processes. Publish the complete
// owner record by hard link so a crash cannot leave a half-written PID.
async function exclusive<T>(id: string, operation: () => Promise<T>): Promise<T> {
  const dir = privateDirectory(id);
  const file = path.join(dir, "writer.json");
  const { readOptional, publish } = storage(dir);
  const owner = JSON.stringify({ pid: process.pid, token: randomUUID() });
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      await publish(file, owner, true);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const raw = await readOptional(file);
      if (!raw) continue;
      const previous = z.strictObject({ pid: z.number().int().positive(), token: z.uuid() }).parse(JSON.parse(raw));
      try { process.kill(previous.pid, 0); }
      catch (cause) {
        if ((cause as NodeJS.ErrnoException).code !== "ESRCH") throw cause;
        const claim = path.join(dir, previous.token + ".recover");
        try { await link(file, claim); }
        catch (failure) {
          if (["EEXIST", "ENOENT"].includes((failure as NodeJS.ErrnoException).code ?? "")) continue;
          throw failure;
        }
        try { if (await readOptional(file) === raw) await unlink(file); }
        finally { await unlink(claim); }
        continue;
      }
      await delay(30);
      continue;
    }
    try { return await operation(); }
    finally { await unlink(file); }
  }
  throw new SessionError(409, "review_writer_busy");
}

export async function publishReviewSnapshot(projectRoot: string, id: string, input: Source, revisionId?: string) {
  if ("discussion" in input || "draftSync" in input) throw new Error("Cannot change access during publication.");
  const root = await realpath(projectRoot);
  await grantFor(root, id);
  const next = await snapshot(root, { workspacePath: input.workspacePath, assetPath: input.assetPath });
  return exclusive(id, async () => {
    const grant = await grantFor(root, id);
    const current = await readPublication(id);
    const published = { result_path: next.resultPath, workspace_path: next.source.workspacePath };
    if (current.task_id !== next.source.task_id) throw new Error("Cannot switch review tasks or protocols within a session.");
    const round = next.workspace?.round;
    if (current.edition && !round) throw new Error("Cannot detach a published review series.");
    if (round && current.edition === next.source.edition && current.workspacePath === next.source.workspacePath) return published;
    if (current.workspacePath === next.source.workspacePath || current.workspace_id === next.source.workspace_id)
      throw new Error("Publish a new frozen workspace in a separate directory.");
    if (revisionId !== undefined) {
      const report = await reviewDiscussionCommand(root, id, { action: "revision_status", id: revisionId });
      const source = next.workspace?.source;
      if (!source || !next.workspace?.manuscript || !isDeepStrictEqual(report.manuscript, next.workspace.manuscript) ||
          report.status !== "verified" || report.workspace_id !== current.workspace_id ||
          report.snapshot_id !== current.snapshot_id || next.source.snapshot_id === current.snapshot_id ||
          (report.entry_source === true && source.entry_path !== report.destination) ||
          !source.files.some(f => f.path === report.destination && f.sha256 === report.digest))
        throw new Error("Expected a verified revision in the next frozen edition.");
      next.source.revision = Publication.shape.revision.parse({ channel: report.channel, id: report.request_id });
    }
    if (round) {
      if (next.parent !== current.workspacePath || Boolean(current.edition) !== (round.ordinal > 1))
        throw new Error("Expected the current review edition as parent.");
      const prior = await snapshot(root, current);
      if (!isDeepStrictEqual(prior.source, current) || !prior.workspace ||
          !isDeepStrictEqual(prior.workspace.manuscript, next.workspace?.manuscript))
        throw new Error("Frozen parent or manuscript changed.");
      if (current.edition) next.source.history = [...current.history ?? [], publication(prior.workspace, current.edition)];
      const saved = await readEvents(root, events(grant.task, id));
      const ids = saved.filter(e => e.result_path === prior.resultPath).map(e => e.submission_id);
      if (current.edition && !isDeepStrictEqual(ids, round.submissions))
        throw new Error("Review submissions changed. Reconcile all current receipts and prepare again.");
    }
    const dir = privateDirectory(id);
    await storage(dir).publish(path.join(dir, "current.json"), JSON.stringify(next.source));
    return published;
  });
}

const Sharing = z.strictObject({ current: z.uuid(), ids: EditionIds });

export async function shareReviewEditions(projectRoot: string, id: string, ids: string[]) {
  const root = await realpath(projectRoot);
  const dir = privateDirectory(id);
  await grantFor(root, id);
  return exclusive(id, async () => {
    await grantFor(root, id);
    const source = await readPublication(id);
    const file = path.join(dir, "sharing.json");
    if (!ids.length) {
      await storage(dir).publish(file, "null");
      return [];
    }
    const workspace = await snapshot(root, source);
    const current = workspace.workspace?.round?.edition_id;
    const allowed = new Set(source.history?.map(e => e.edition_id));
    if (!current || !isDeepStrictEqual(workspace.source, source) || !ids.includes(current) ||
        new Set(ids).size !== ids.length || ids.some(key => key !== current && !allowed.has(key)))
      throw new Error("Select the current edition and distinct earlier editions published in this session.");
    await storage(dir).publish(file, JSON.stringify(Sharing.parse({ current, ids })));
    return ids;
  });
}

export async function revokeReviewSession(projectRoot: string, id: string) {
  await grantFor(await realpath(projectRoot), id);
  const dir = privateDirectory(id);
  await exclusive(id, async () => {
    await unlink(path.join(dir, "draft.json")).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    });
    await unlink(path.join(dir, "grant.json"));
  });
  await unlink(path.join(dir, "current.json"));
  await removeEndpoint(dir);
  await unlink(path.join(dir, "discussion.key")).catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  });
}

function events(task: string, id: string) {
  return path.join(task, "review-events-" + id + ".json");
}

async function readEvents(root: string, file: string) {
  const content = await storage(root).readOptional(file);
  return content ? z.array(Receipt).parse(JSON.parse(content)) : [];
}

export async function waitForReviewSubmission(projectRoot: string, id: string, after = 0, timeoutMs = 600_000, signal?: AbortSignal) {
  const root = await realpath(projectRoot);
  if (!Number.isSafeInteger(after) || after < 0 || !Number.isSafeInteger(timeoutMs) || timeoutMs < 1) throw new Error("Invalid cursor or timeout.");
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    signal?.throwIfAborted();
    const grant = await grantFor(root, id);
    const saved = await readEvents(root, events(grant.task, id));
    if (after > saved.length) throw new Error("Unknown review cursor.");
    const receipt = saved[after];
    if (receipt) {
      await assertPathWithinRoot(root, receipt.history_path);
      await assertPathWithinRoot(root, receipt.result_path);
      if (receipt.image_evidence_path) await assertPathWithinRoot(root, receipt.image_evidence_path);
      if (receipt.cursor !== after + 1 || path.basename(receipt.history_path) !== receipt.submission_id + ".json") throw new Error("Invalid review event.");
      return receipt;
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("Review wait timed out.");
    await delay(Math.min(500, remaining), undefined, { signal });
  }
}

export async function resumeReviewSession(projectRoot: string, id: string) {
  const root = await realpath(projectRoot);
  const grant = await grantFor(root, id);
  const source = await readPublication(id);
  return openSession(root, id, grant, source);
}

export async function startReviewSession(input: Source & {
  projectRoot: string; scope: "local" | "lan"; address?: string; discussion?: "on" | "off"; draftSync?: "on" | "off";
}): Promise<ReviewSession> {
  if (input.draftSync !== undefined) Grant.shape.draftSync.parse(input.draftSync);
  if (input.discussion !== undefined && (input.scope !== "lan" || !Grant.shape.discussion.safeParse(input.discussion).success)) {
    throw new Error("Use --discussion on|off only with a new generic LAN grant.");
  }
  const host = sessionAddress(input.scope, input.address);
  const root = await realpath(input.projectRoot);
  const task = path.dirname(path.resolve(input.workspacePath));
  if (path.basename(input.workspacePath) !== "workspace.json") throw new Error("Expected workspace.json");
  const previous = await storage(root).readOptional(path.join(task, "review-session.json"));
  const state = previous === undefined ? undefined : SessionState.parse(JSON.parse(previous));
  if (state?.session_id) {
    const grant = await grantFor(root, state.session_id).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    });
    if (grant) {
      if (grant.task !== task || grant.host !== host) throw new Error("Revoke the current grant before changing network access.");
      if (input.draftSync !== undefined) throw new Error("Draft sync selection requires a new grant. Back up drafts before revoking.");
      if (input.discussion !== undefined) throw new Error("Discussion selection requires a new grant. Revoke before changing access.");
      return resumeReviewSession(root, state.session_id);
    }
  }
  const page = input.scope === "lan" ? `/review/${randomBytes(24).toString("hex")}/` : "/";
  return openSession(root, randomUUID(), { root, task, host, draftSync: input.draftSync, discussion: input.discussion, port: state?.session_id ? 0 : state?.port ?? 0, page },
    { workspacePath: input.workspacePath, assetPath: input.assetPath }, state);
}

type Handler = (request: IncomingMessage, response: ServerResponse) => Promise<void>;

async function listen(host: string, port: number, handle: Handler) {
  const server = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      const status = error instanceof SessionError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
      send(response, status, { error: error instanceof SessionError ? error.message : status === 400 ? "invalid_review_result" : "review_save_failed" });
    });
  });
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  await new Promise<void>((resolve, reject) => {
    const fail = (error: Error) => reject(new Error(port ? "Cannot open review session on retained port." : "Cannot bind review listener.", { cause: error }));
    server.once("error", fail);
    server.listen(port, host, () => { server.off("error", fail); resolve(); });
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Review server has no TCP address.");
  return {
    port: address.port,
    stop() {
      const stopped = new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      server.closeAllConnections();
      return stopped;
    },
  };
}

async function openSession(root: string, id: string, grant: z.infer<typeof Grant>, input: Source | z.infer<typeof Publication>, previous?: z.infer<typeof SessionState>): Promise<ReviewSession> {
  const { task, host, page } = grant;
  const resume = "snapshot_id" in input;
  if (host !== "127.0.0.1") sessionAddress("lan", host);
  const load = async (source: Source | z.infer<typeof Publication>) => {
    const next = await snapshot(root, source, grant);
    if ("snapshot_id" in source && !isDeepStrictEqual(next.source, source)) throw new Error("Frozen workspace identity changed.");
    return next;
  };
  let active = await load(input);
  if (!resume && active.workspace?.round && active.workspace.round.ordinal > 1) throw new Error("Publish the next edition through its original session.");
  if (previous && (previous.workspace_id !== active.source.workspace_id || previous.snapshot_id !== active.source.snapshot_id)) {
    throw new Error("Review session belongs to a different frozen snapshot.");
  }
  const { publish, readOptional } = storage(root);
  const dir = privateDirectory(id);
  const eventPath = events(task, id);
  const saved = await readEvents(root, eventPath);
  const discussionKey = randomBytes(32).toString("hex");
  let publishedToken: string | undefined;
  let discussion: ReturnType<typeof createDiscussion> | null = null;
  const refresh = async () => {
    const previous = active;
    if (closed) throw new SessionError(409, "stale_review");
    await grantFor(root, id);
    const source = await readPublication(id);
    if (!isDeepStrictEqual(source, active.source)) {
      const next = await load(source);
      if (active === previous && !closed) {
        discussion?.end();
        publishedToken = next.source.revision?.channel === previous.channel ? previous.token : undefined;
        active = next;
        discussion = next.discussion && createDiscussion(next.discussion, saved, next.channel);
      }
    }
    return active;
  };
  const firstNew = saved.length;
  const waiters = new Set<() => void>();
  let closed = false;
  let queue: Promise<unknown> = Promise.resolve();
  let origin = "";
  const receive = async (submission: z.infer<typeof Submission>, token: string): Promise<ReviewResultReceipt> => {
    const currentSnapshot = await refresh();
    if (token !== currentSnapshot.token) throw new SessionError(409, "stale_review");
    const { validate, historyDir, resultPath } = currentSnapshot;
    const { submission_id: id } = submission;
    let result;
    try {
      result = validate(submission.result);
    } catch { throw new SessionError(400, "invalid_review_result"); }
    const content = JSON.stringify(result, null, 2) + "\n";
    const historyPath = path.join(historyDir, `${id}.json`);
    const receiptPath = path.join(historyDir, `${id}.receipt.json`);
    const prior = saved.find((event) => event.submission_id === id);
    if (prior && prior.history_path !== historyPath) throw new SessionError(409, "submission_identity_conflict");
    const existing = await readOptional(historyPath);
    if (existing !== undefined && !isDeepStrictEqual(JSON.parse(existing) as unknown, result)) throw new SessionError(409, "submission_identity_conflict");
    if (prior) return prior;
    if (existing === undefined) await publish(historyPath, content, true);
    let imageEvidencePath: string | undefined;
    if (currentSnapshot.generic && "comments" in result && result.comments.some((c) => c.anchor.kind === "image")) {
      try {
        const evidenceDir = path.join(historyDir, `${id}.image-evidence`);
        const latestEvidenceDir = path.join(path.dirname(resultPath), "image-evidence");
        await assertPathWithinRoot(root, evidenceDir);
        await assertPathWithinRoot(root, latestEvidenceDir);
        const pdfImages = currentSnapshot.workspace?.document.pdf
          ? await frozenPageImages(root, path.dirname(resultPath), currentSnapshot.workspace)
          : undefined;
        const pack = await materializeImageEvidencePack({ result, outputDir: evidenceDir, pdfImages });
        if (pack) {
          imageEvidencePath = pack.manifestPath;
          await rm(latestEvidenceDir, { recursive: true, force: true });
          await cp(evidenceDir, latestEvidenceDir, { recursive: true });
        }
      } catch {
        /* Derived visual evidence is best-effort and must never block saving the validated result. */
      }
    }
    const receipt: ReviewResultReceipt = {
      submission_id: id,
      result_path: resultPath,
      history_path: historyPath,
      cursor: saved.length + 1,
      ...(imageEvidencePath ? { image_evidence_path: imageEvidencePath } : {}),
    };
    if (await readOptional(receiptPath) === undefined) {
      const current = await readOptional(resultPath);
      if (current !== undefined) validate(JSON.parse(current) as unknown);
      await publish(resultPath, content);
      await publish(receiptPath, JSON.stringify(receipt) + "\n", true);
    }
    await publish(eventPath, JSON.stringify([...saved, receipt]) + "\n");
    saved.push(receipt);
    discussion?.wake();
    for (const wake of waiters) wake();
    return receipt;
  };
  const sharing = storage(dir);
  const draftSync = grant.draftSync === "on";
  const draftFile = path.join(dir, "draft.json");
  const transfer = async (body: unknown, token: string, commit: boolean) => {
    const view = await refresh();
    if (!view.workspace || token !== view.token) throw new SessionError(409, "stale_review");
    const request = commit ? DraftCommit.parse(body) : DraftRequest.parse(body);
    const operation = draftOperation(view.workspace, await sharing.readOptional(draftFile),
      key => saved.some(event => event.submission_id === key && event.result_path === view.resultPath),
      view.initialRevision, request);
    if (operation.commit) return receive(operation.commit, token);
    if (operation.write) await sharing.publish(draftFile, operation.write);
    return operation.state;
  };
  const shared = async (token: string) => {
    const view = await refresh();
    if (view.token !== token) throw new SessionError(409, "stale_review");
    const raw = await sharing.readOptional(path.join(dir, "sharing.json"));
    const grant = raw && Sharing.nullable().parse(JSON.parse(raw));
    const workspace = view.workspace;
    if (!workspace?.round || !view.source.edition || !grant || grant.current !== workspace.round.edition_id)
      throw new SessionError(403, "history_unavailable");
    const entries = [...view.source.history ?? [], publication(workspace, view.source.edition)]
      .filter(e => grant.ids.includes(e.edition_id));
    if (entries.length !== grant.ids.length) throw new SessionError(403, "history_unavailable");
    return { workspace, entries };
  };
  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    if (request.headers.host !== new URL(origin).host) throw new SessionError(403, "invalid_host");
    if (request.method === "GET" && request.url === page) return send(response, 200, (await refresh()).html, true);
    if (request.method === "GET" && request.url === page + "paper-font.css" && (await refresh()).generic) {
      const css = await readFile(path.join(PACKAGE_ROOT, "review-workspace", "paper-font.css"));
      response.writeHead(200, { "Content-Type": "text/css", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=86400" });
      response.end(css);
      return;
    }
    if (request.method === "GET" && request.url === "/current" && request.headers["x-review-token"]) {
      return send(response, request.headers["x-review-token"] === (await refresh()).token ? 200 : 409, {});
    }
    if (request.method !== "POST") throw new SessionError(404, "unknown_review_route");
    if (request.url !== "/result" && !(draftSync && request.url === "/draft") && request.url !== "/history" && !(discussion && request.url === "/discussion")) throw new SessionError(404, "unknown_review_route");
    if (request.headers.origin !== origin || typeof request.headers["x-review-token"] !== "string" || request.headers["content-type"] !== "application/json") {
      throw new SessionError(403, "review_request_forbidden");
    }
    const token = request.headers["x-review-token"];
    if (!/^[a-f0-9]{48}$/.test(token)) throw new SessionError(403, "review_request_forbidden");
    if (request.url === "/history") {
      const { edition_id } = HistoryRequest.parse(await readBody(request, 512));
      const { workspace, entries } = await shared(token);
      if (!edition_id) return send(response, 200, entries.map(({ edition_id, ordinal }) => ({ edition_id, ordinal })));
      const entry = entries.find(e => e.edition_id === edition_id);
      if (!entry) throw new SessionError(403, "history_unavailable");
      const data = await projectEdition(root, workspace, entry).catch(() => { throw new SessionError(404, "history_unavailable"); });
      if (!isDeepStrictEqual(entries, (await shared(token)).entries)) throw new SessionError(403, "history_unavailable");
      return send(response, 200, data, false, 160 * 1024 * 1024);
    }
    if (request.url === "/discussion" && discussion) {
      const body = await readBody(request, 256 * 1024);
      const current = await refresh();
      if (token === publishedToken && current.source.revision && request.headers["x-discussion-channel"] === current.source.revision.channel)
        return send(response, 409, { error: "stale_review", published: current.source.revision.id });
      if (token !== current.token || request.headers["x-discussion-channel"] !== current.channel)
        throw new SessionError(409, "stale_review");
      return send(response, 200, discussion.browser(body));
    }
    if (token !== (await refresh()).token) throw new SessionError(409, "stale_review");
    if (draftSync) {
      const body = await readBody(request, 4 * 1024 * 1024);
      const result = await exclusive(id, () => transfer(body, token, request.url === "/result"));
      return send(response, 200, result);
    }
    const submission = Submission.parse(await readBody(request, MAX_SUBMISSION));
    const operation = queue.then(() => exclusive(id, () => receive(submission, token)));
    queue = operation.catch(() => undefined);
    send(response, 200, await operation);
  };
  const web = await listen(host, grant.port, handle);
  origin = `http://${host}:${String(web.port)}`;
  let agent: Awaited<ReturnType<typeof listen>> | undefined;
  const coordinate: Handler = async (request, response) => {
    if (request.method !== "POST" || request.url !== "/discussion-agent") throw new SessionError(404, "unknown_review_route");
    if (!agent || !discussion || request.headers.host !== `127.0.0.1:${String(agent.port)}` ||
        request.headers.origin !== undefined || request.headers["x-discussion-key"] !== discussionKey ||
        request.headers["content-type"] !== "application/json") throw new SessionError(403, "discussion_forbidden");
    const body = Coordinator.parse(await readBody(request, 128 * 1024));
    const view = await refresh();
    let digest: string | undefined;
    if (body.action === "revision_status" && body.report && discussion && view.workspace) {
      const prior = discussion.coordinator({ action: "revision_status", id: body.id }, response);
      if (prior && "status" in prior && prior.status === "waiting" && body.report === "executing") {
        const { workspace_id, source } = view.workspace;
        const changes = await compareReviewSources(root, { workspace_id, ...source });
        if (changes.length) throw new SessionError(409, "revision_source_changed");
        const target = await resolveBoundaryPath(root, body.destination ?? "");
        if (target.relativePath !== body.destination || (target.relativePath !== prior.source.path &&
            await lstat(target.absolutePath).catch((error: unknown) => {
              if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
            }))) throw new SessionError(409, "revision_destination");
      }
      if (prior && "status" in prior && prior.status === "executing" && body.report === "verified") {
        const output = await resolveBoundaryPath(root, prior.destination ?? "", "consume-input");
        digest = createHash("sha256").update(await readFile(output.absolutePath)).digest("hex");
        if (digest === prior.source.sha256) throw new SessionError(409, "revision_unchanged");
      }
      if (await refresh() !== view) throw new SessionError(409, "stale_review");
    }
    if (closed || !discussion) throw new SessionError(409, "discussion_closed");
    const result = discussion.coordinator(body, response, digest);
    if (result) send(response, 200, result);
  };
  let checkGrant: NodeJS.Timeout | undefined;
  let closing: Promise<void> | undefined;
  const close = () => {
    if (closing) return closing;
    closed = true;
    discussion?.end();
    clearInterval(checkGrant);
    for (const wake of waiters) wake();
    closing = (async () => {
      try { if (agent) await removeEndpoint(dir); }
      finally { await Promise.all([web.stop(), agent?.stop(), queue]); }
    })();
    return closing;
  };
  try {
    if (active.discussion) {
      try { agent = await listen("127.0.0.1", 0, coordinate); }
      catch (cause) { throw new Error("Cannot bind host-only discussion listener.", { cause }); }
      discussion = createDiscussion(active.discussion, saved, active.channel);
    }
    if (!resume) {
      await mkdir(dir, { recursive: true, mode: 0o700 });
      const files = storage(dir);
      await files.publish(path.join(dir, "current.json"), JSON.stringify(active.source), true);
      await files.publish(path.join(dir, "grant.json"), JSON.stringify({ ...grant, port: web.port }), true);
      const { workspace_id, snapshot_id } = active.source;
      const state = { schema_version: "1", session_id: id, port: web.port, workspace_id, snapshot_id };
      await publish(path.join(task, "review-session.json"), JSON.stringify(state) + "\n", !previous);
    }
    if (agent) {
      const endpoint = { session_id: id, port: agent.port, key: discussionKey, pid: process.pid };
      await storage(dir).publish(path.join(dir, "discussion.json"), JSON.stringify(endpoint));
    }
    checkGrant = setInterval(() => { void (discussion ? refresh() : grantFor(root, id)).catch(() => close()); }, 1000);
  } catch (error) { await close(); throw error; }
  return {
    sessionId: id, draftSync, discussion: Boolean(discussion), get closed() { return closed; }, get cursor() { return saved.length; },
    url: origin + page, get resultPath() { return active.resultPath; }, get historyDir() { return active.historyDir; }, close,
    waitForResult(options = {}) {
      const timeout = options.timeoutMs ?? 600_000;
      if (!Number.isFinite(timeout) || timeout < 1 || timeout > 2_147_483_647) return Promise.reject(new Error("Invalid review wait timeout."));
      const index = options.after === undefined ? firstNew - 1 : saved.findIndex((receipt) => receipt.submission_id === options.after);
      if (options.after !== undefined && index < 0) return Promise.reject(new Error("Unknown review receipt in this session."));
      return new Promise<ReviewResultReceipt>((resolve, reject) => {
        const finish = (error?: Error, receipt?: ReviewResultReceipt) => {
          clearTimeout(timer); waiters.delete(wake); options.signal?.removeEventListener("abort", abort);
          if (error) reject(error); else if (receipt) resolve(receipt);
        };
        const abort = () => finish(new Error("Review wait cancelled."));
        const wake = () => {
          if (closed) return finish(new Error("Review session closed."));
          if (saved[index + 1]) finish(undefined, saved[index + 1]);
        };
        const timer = setTimeout(() => finish(new Error("Review wait timed out.")), timeout);
        waiters.add(wake); options.signal?.addEventListener("abort", abort, { once: true });
        if (options.signal?.aborted) abort(); else wake();
      });
    },
  };
}
