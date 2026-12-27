import type { ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { buildTextAnchorSpan } from "./flow-span.js";
import {
  discussionContext, resolveAgentLocation, sameDiscussionPosition,
  MAX_DISCUSSION_TARGETS, MAX_DISCUSSION_NOTES, MAX_DISCUSSION_QUESTION,
} from "./discussion-target.js";
import { ReviewAnchorSchema, reviewAnchorError, type ReviewWorkspaceV2 } from "./v2.js";
import type { ReviewResultReceipt } from "./session.js";

export class SessionError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const Target = z.strictObject({
  anchor: ReviewAnchorSchema, item_id: z.string().min(1).optional(), user_note: z.string().max(MAX_DISCUSSION_NOTES).optional(),
});
const Ask = Target.extend({
  action: z.literal("ask"), id: z.uuid(), question: z.string().trim().min(1).max(MAX_DISCUSSION_QUESTION),
  references: z.array(Target).max(MAX_DISCUSSION_TARGETS - 1).optional(), parent_id: z.uuid().optional(),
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

export function createDiscussion(workspace: ReviewWorkspaceV2, receipts: ReviewResultReceipt[], channel = randomUUID()) {
  const { document } = workspace;
  const blockMap = new Map(document.blocks.map(block => [block.id, block]));
  const locations = new Map(document.item_locations?.map(loc => [loc.item_id, loc]));
  const items = new Map(workspace.items.map(item => [item.item_id, item]));
  function context({ anchor, item_id, user_note }: z.infer<typeof Target>) {
    const block = blockMap.get(anchor.block_id);
    if (!block || reviewAnchorError(workspace, anchor, block) ||
        (anchor.kind !== "text" && (anchor.prefix || anchor.suffix))) throw new SessionError(400, "invalid_discussion_anchor");
    const resolved = { anchor, ...discussionContext(document, anchor) };
    if (!item_id) return { ...resolved, user_note };
    const item = items.get(item_id);
    const loc = item && resolveAgentLocation(item, workspace, { blockMap, locations });
    if (!item || !loc || user_note !== undefined || loc.blockId !== block.id) throw new SessionError(400, "invalid_discussion_item");
    const span = buildTextAnchorSpan(document.blocks, block.id, loc.start, block.id, loc.end);
    if (span ? anchor.kind !== "text" || anchor.start !== span.start || anchor.end !== span.end || anchor.end_block_id
      : anchor.kind !== "whole") throw new SessionError(400, "invalid_discussion_item");
    return { ...resolved, item_id, annotation: item.recommendation.action };
  }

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
      const { question, references, parent_id } = last.ask;
      event = { event: "discussion_question", id: last.questionId, question, workspace_id: workspace.workspace_id,
        ...context(last.ask), references: references?.map(context),
        parent_id: parent_id && turns.find(t => t.ask.id === parent_id)?.questionId };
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
        return { channel, status, waiting: Boolean(waiter), turns: [] };
      }
      return { channel, status, waiting: Boolean(waiter), turns: turns.slice(data.after) };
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
      if (data.parent_id && !turns.some(t => t.ask.id === data.parent_id && t.answer)) throw new SessionError(400, "invalid_parent");
      const targets = [data, ...(data.references ?? [])];
      let paragraphs = 0;
      let notes = 0;
      for (const [index, target] of targets.entries()) {
        if (targets.slice(0, index).some(other => sameDiscussionPosition(other.anchor, target.anchor)))
          throw new SessionError(400, "duplicate_discussion_target");
        const resolved = context(target);
        paragraphs += resolved.paragraph.length;
        notes += ("annotation" in resolved ? resolved.annotation : resolved.user_note)?.length ?? 0;
        if (paragraphs > 32000 || notes > MAX_DISCUSSION_NOTES) throw new SessionError(413, "context_too_large");
      }
      // A browser retry id can be reused on another publication. Never route replies by it.
      turns.push({ questionId: randomUUID(), ask: data, sentAt: Date.now() });
      wake();
    }
    const turn = prior ?? turns.at(-1)!;
    return { id: data.id, received: Boolean(turn.receivedAt), answered: Boolean(turn.answer) };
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
