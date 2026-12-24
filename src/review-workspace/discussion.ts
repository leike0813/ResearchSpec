import type { ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { discussionContext } from "./discussion-target.js";
import { ReviewAnchorSchema, reviewAnchorError, type ReviewWorkspaceV2 } from "./v2.js";
import type { ReviewResultReceipt } from "./session.js";

export class SessionError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const Ask = z.strictObject({
  action: z.literal("ask"), id: z.uuid(), anchor: ReviewAnchorSchema,
  annotation: z.string().max(12000).optional(), question: z.string().trim().min(1).max(4000),
});
const Browser = z.discriminatedUnion("action", [
  Ask, z.strictObject({
    action: z.literal("state"), after: z.number().int().nonnegative(),
    pending: z.strictObject({ id: z.uuid(), received: z.boolean() }).optional(),
  }),
  z.strictObject({ action: z.literal("end") }),
]);
export const Coordinator = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("wait"), after: z.number().int().nonnegative() }),
  z.strictObject({ action: z.literal("reply"), id: z.uuid(), answer: z.string().trim().min(1).max(16000) }),
  z.strictObject({ action: z.literal("end") }),
]);

interface Turn {
  questionId: string;
  ask: z.infer<typeof Ask>;
  sentAt: number;
  receivedAt?: number;
  answer?: string;
  answeredAt?: number;
}

export function createDiscussion(workspace: ReviewWorkspaceV2, receipts: ReviewResultReceipt[]) {
  const channel = randomUUID();
  const turns: Turn[] = [];
  let status: "online" | "ended" | "expired" = "online";
  let waiter: { after: number; response: ServerResponse } | undefined;
  const expire = () => setTimeout(() => end("expired"), 15 * 60_000);
  let disconnected = expire();

  function end(reason: "expired" | "ended" = "ended") {
    clearTimeout(disconnected);
    if (status === "online") status = reason;
    wake();
    if (reason === "expired") turns.length = 0;
  }

  function wake() {
    if (!waiter) return;
    const receipt = receipts[waiter.after];
    const last = turns.at(-1);
    let event;
    if (status !== "online") event = { event: "discussion_ended", reason: status };
    else if (receipt) event = { event: "review_saved", ...receipt };
    else if (last && !last.answer) {
      last.receivedAt ??= Date.now();
      const { question, anchor, annotation } = last.ask;
      event = { event: "discussion_question", id: last.questionId, question, anchor, annotation, workspace_id: workspace.workspace_id,
        ...discussionContext(workspace.document, anchor.block_id) };
    } else return;
    waiter.response.end(JSON.stringify(event));
    waiter = undefined;
  }

  function browser(input: unknown) {
    const data = Browser.parse(input);
    if (status === "online") {
      clearTimeout(disconnected);
      disconnected = expire();
    }
    if (data.action === "state") {
      const turn = turns[data.after];
      if (turn && !turn.answer && data.pending?.id === turn.ask.id && data.pending.received === Boolean(turn.receivedAt)) {
        return { channel, status, turns: [] };
      }
      return { channel, status, turns: turns.slice(data.after) };
    }
    if (data.action === "end") {
      end();
      return { status };
    }
    if (status !== "online") throw new SessionError(409, "discussion_closed");
    const prior = turns.find(t => t.ask.id === data.id);
    if (prior && !isDeepStrictEqual(prior.ask, data)) throw new SessionError(409, "question_conflict");
    if (!prior) {
      const last = turns.at(-1);
      if (last && !last.answer) throw new SessionError(409, "discussion_busy");
      if (turns.length >= 200) throw new SessionError(409, "discussion_full");
      const block = workspace.document.blocks.find(b => b.id === data.anchor.block_id);
      if (reviewAnchorError(workspace, data.anchor, block)) throw new SessionError(400, "invalid_discussion_anchor");
      const context = discussionContext(workspace.document, data.anchor.block_id);
      if (context.paragraph.length > 32000) throw new SessionError(413, "context_too_large");
      // A browser retry id can be reused on another publication. Never route replies by it.
      turns.push({ questionId: randomUUID(), ask: data, sentAt: Date.now() });
      wake();
    }
    return { id: data.id };
  }

  function coordinator(input: unknown, response: ServerResponse) {
    const data = Coordinator.parse(input);
    if (data.action === "end") end();
    if (status !== "online") return { event: "discussion_ended", reason: status };
    if (data.action === "reply") {
      const turn = turns.at(-1);
      if (!turn?.receivedAt || turn.questionId !== data.id || (turn.answer && turn.answer !== data.answer)) {
        throw new SessionError(409, "unexpected_reply");
      }
      turn.answer = data.answer;
      turn.answeredAt ??= Date.now();
      return { event: "discussion_replied", id: data.id };
    }
    if (data.action !== "wait" || data.after > receipts.length) throw new SessionError(400, "invalid_cursor");
    if (waiter) throw new SessionError(409, "already_waiting");
    waiter = { after: data.after, response };
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    // Whitespace keeps the HTTP client alive without producing an Agent event.
    const keepAlive = setInterval(() => response.write(" "), 60_000);
    response.once("close", () => {
      clearInterval(keepAlive);
      if (waiter?.response === response) waiter = undefined;
    });
    wake();
  }
  return { browser, coordinator, wake, end };
}
