import { useCallback, useEffect, useRef, useState } from "react";
import { discussionContext } from "../../../../src/review-workspace/discussion-target";
import type { CommentAnchor, ReviewWorkspaceV2 } from "../../core/types";
import { notifyToast } from "../../kit/toast";

export interface DiscussionTarget {
  anchor: CommentAnchor;
  label: string;
  side?: string;
  paragraph: string;
  annotation?: string;
}
export interface DiscussionTurn {
  id: string;
  target: DiscussionTarget;
  question: string;
  sentAt: number;
  receivedAt?: number;
  answer?: string;
  answeredAt?: number;
}

type Status = "online" | "reconnecting" | "stale" | "ended" | "expired";
type State = {
  channel: string;
  status: "online" | "expired" | "ended";
  turns: (Omit<DiscussionTurn, "id" | "target" | "question"> & {
    ask: { id: string; question: string; anchor: CommentAnchor; annotation?: string };
  })[];
};

export function useDiscussion(workspace: ReviewWorkspaceV2 | null) {
  const bridge = window.researchspecReviewSession;
  const discuss = bridge?.discuss;
  const [turns, setTurns] = useState<DiscussionTurn[]>([]);
  const [target, setTarget] = useState<DiscussionTarget | null>(null);
  const [status, setStatus] = useState<Status>("online");
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(false);
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision(v => v + 1), []);
  const channel = useRef("");
  const saved = useRef<DiscussionTurn[]>([]);
  const previousAsk = useRef<{ id: string; target: DiscussionTarget; question: string } | null>(null);

  useEffect(() => {
    if (!discuss || !workspace) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function sync() {
      if (!discuss || !workspace) return;
      const old = saved.current;
      const last = old.at(-1);
      const pending = last && !last.answer;
      const after = old.length - (pending ? 1 : 0);
      try {
        const state = await discuss({
          action: "state", after, pending: pending ? { id: last.id, received: Boolean(last.receivedAt) } : undefined,
        }, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])) as State;
        if (stopped) return;
        if (channel.current && state.channel !== channel.current) {
          setStatus("stale");
          return;
        }
        channel.current = state.channel;
        setStatus(state.status);
        const updates = state.turns;
        if (updates.length && old === saved.current) {
          const next = updates.map(({ask, ...times}) => ({
            id: ask.id, question: ask.question, ...times,
            target: { anchor: ask.anchor, annotation: ask.annotation, ...discussionContext(workspace.document, ask.anchor.block_id) },
          }));
          saved.current = old.slice(0, after).concat(next);
          setTurns(saved.current);
          if (!old.length) setTarget(current => current ?? next.at(-1)?.target ?? null);
          if (pending && next[0]?.answer) {
            setUnread(true);
            notifyToast("Agent 已回复", { durationMs: 1500 });
          }
        }
        if (state.status !== "online") return;
        const current = saved.current.at(-1);
        timer = setTimeout(sync, current && !current.answer ? 900 : 10_000);
      } catch (error) {
        if (stopped) return;
        if (error instanceof Error && error.message === "stale_review") {
          setStatus("stale");
          return;
        }
        setStatus("reconnecting");
        timer = setTimeout(sync, 3000);
      }
    }
    void sync();
    return () => { stopped = true; clearTimeout(timer); controller.abort(); };
  }, [discuss, workspace, revision]);

  const last = turns.at(-1);
  const busy = sending || Boolean(last && !last.answer);
  async function ask(question: string) {
    if (!bridge || !discuss || !target || busy || status !== "online") return false;
    const prior = previousAsk.current;
    const id = prior && prior.target === target && prior.question === question ? prior.id : bridge.uuid();
    previousAsk.current = { id, target, question };
    setSending(true);
    try {
      await discuss({ action: "ask", id, question, anchor: target.anchor, annotation: target.annotation }, AbortSignal.timeout(10000));
      previousAsk.current = null;
      if (!saved.current.some(turn => turn.id === id)) {
        saved.current = [...saved.current, { id, target, question, sentAt: Date.now() }];
        setTurns(saved.current);
      }
      return true;
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      notifyToast(code === "discussion_busy" ? "请等待上一条回复。" : code === "discussion_full" ? "本次讨论已满，请先保留需要的内容。"
        : code === "context_too_large" || code === "result_too_large" ? "引用上下文过长，请改选较短的段落。" : "未能确认发送，请核对讨论记录后重试。");
      return false;
    } finally { setSending(false); retry(); }
  }
  async function end() {
    try { await discuss?.({ action: "end" }, AbortSignal.timeout(8000)); }
    catch { notifyToast("未能结束讨论，请在连接恢复后重试。"); }
    retry();
  }
  return { available: Boolean(workspace && discuss), target, setTarget, turns, status, busy, ask, retry, end, unread, setUnread };
}
