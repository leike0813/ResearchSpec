import { createHash } from "node:crypto";
import { once } from "node:events";
import { lstat, realpath, stat } from "node:fs/promises";
import { createConnection, createServer, type Server, type Socket } from "node:net";
import path from "node:path";
import process from "node:process";

import type { SemanticWorkerRequest, SemanticWorkerResult } from "./semantic-worker.js";

export const SEMANTIC_QUERY_TIMEOUT_MS = 10_000;
/** Long inputs can stall tokenization before the model's token budget applies. */
export const SEMANTIC_MAX_INPUT_CHARACTERS = 4_000;
const IDLE_MS = 60_000;

// Only the current user's private runtime directory can host an endpoint. Never create one in the cache.
export async function sessionPath(request: SemanticWorkerRequest): Promise<string | undefined> {
  const root = process.env.XDG_RUNTIME_DIR ?? (process.platform === "darwin" ? process.env.TMPDIR : undefined);
  if (!root || !path.isAbsolute(root) || !process.getuid) return;
  try {
    const directory = await realpath(root);
    const info = await lstat(directory);
    if (!info.isDirectory() || info.uid !== process.getuid() || (info.mode & 0o077)) return;
    const cache = path.resolve(request.runtime_dir, "../..");
    for (const parent of [cache, process.cwd()]) {
      if (directory === parent || directory.startsWith(parent + path.sep)) return;
    }
    const key = createHash("sha256").update("semantic-query-v1");
    for (const dir of [request.runtime_dir, request.model_dir]) {
      const generation = await stat(dir, { bigint: true });
      key.update(JSON.stringify([path.resolve(dir), String(generation.dev), String(generation.ino), String(generation.ctimeNs)]));
    }
    const endpoint = path.join(directory, `rs-${key.digest("hex").slice(0, 24)}.sock`);
    if (Buffer.byteLength(endpoint) >= 104) return;
    const existing = await lstat(endpoint).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    });
    if (existing && (!existing.isSocket() || existing.uid !== info.uid)) return;
    return endpoint;
  } catch {
    return;
  }
}

async function readMessage(socket: Socket): Promise<string> {
  let data = "";
  socket.setEncoding("utf8");
  // The client half-closes its write side to frame the request. Keep the reply side open.
  for await (const chunk of socket.iterator({ destroyOnReturn: false })) {
    data += String(chunk);
    if (data.length > 32 * 1024) {
      socket.destroy();
      throw new Error("Oversized local inference message.");
    }
  }
  return data;
}

// A missing socket allows the first independent worker to claim it. Busy or blocked sockets use one-shot inference.
export async function querySession(endpoint: string, text: string, timeoutMs: number): Promise<SemanticWorkerResult | "start" | undefined> {
  const socket = createConnection(endpoint);
  const timer = setTimeout(() => socket.destroy(new Error("Local inference timed out.")), timeoutMs);
  try {
    try {
      await once(socket, "connect");
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === "ENOENT" ? "start" : undefined;
    }
    socket.end(JSON.stringify(text));
    const response = await readMessage(socket);
    if (!response) return;
    const result = JSON.parse(response) as SemanticWorkerResult | null;
    if (!Array.isArray(result?.vectors) || result.vectors.length !== 1) throw new Error("Local inference failed.");
    return result;
  } finally {
    clearTimeout(timer);
    socket.destroy();
  }
}

export async function listenForQueries(
  endpoint: string,
  infer: (text: string) => Promise<SemanticWorkerResult>,
  idleMs = IDLE_MS,
): Promise<Server | undefined> {
  let busy = false;
  const server = createServer({ allowHalfOpen: true }, socket => {
    socket.on("error", () => socket.destroy());
    if (busy) {
      const limit = setTimeout(() => socket.destroy(), SEMANTIC_QUERY_TIMEOUT_MS);
      socket.once("close", () => clearTimeout(limit));
      socket.resume().end();
      return;
    }
    busy = true;
    const timer = setTimeout(() => {
      socket.destroy();
      server.close();
    }, SEMANTIC_QUERY_TIMEOUT_MS);
    void readMessage(socket).then(async data => {
      const text: unknown = JSON.parse(data);
      if (typeof text !== "string" || !text || text.length > SEMANTIC_MAX_INPUT_CHARACTERS) throw new Error("Invalid query.");
      const result = await infer(text);
      if (server.listening) idle.refresh();
      socket.end(JSON.stringify(result));
    }).catch(() => {
      socket.end("null");
      server.close();
    }).finally(() => {
      clearTimeout(timer);
      busy = false;
    });
  });
  try {
    server.listen(endpoint);
    await once(server, "listening");
  } catch {
    return;
  }
  const idle = setTimeout(() => { if (!busy) server.close(); }, idleMs);
  server.on("close", () => clearTimeout(idle));
  return server;
}
