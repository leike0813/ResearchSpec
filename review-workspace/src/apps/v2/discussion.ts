import { useCallback, useEffect, useRef, useState } from "react";
import { revisionPending, revisionSource, type RevisionStatus, discussionContext, sameDiscussionPosition, MAX_DISCUSSION_NOTES, MAX_DISCUSSION_TARGETS } from "../../../../src/review-workspace/discussion-target";
import type { CommentAnchor, ReviewWorkspaceV2 } from "../../core/types";
import { notifyToast } from "../../kit/toast";

export { MAX_DISCUSSION_NOTES, MAX_DISCUSSION_TARGETS };

export interface DiscussionTarget {
  anchor: CommentAnchor;
  label: string;
  revisionSource?: string;
  side?: string;
  paragraph: string;
  image_mark_summary?: string;
  item_id?: string;
  user_note?: string;
  annotation?: string; // Display only; the server resolves Agent context from item_id.
}

export interface DiscussionTurn {
  id: string;
  target: DiscussionTarget;
  references: DiscussionTarget[];
  parentId?: string;
  question: string;
  sentAt: number;
  receivedAt?: number;
  answer?: string;
  answeredAt?: number;
}

export type DiscussionStatus = "online" | "reconnecting" | "stale" | "ended" | "expired";
export type AddTargetResult = "added" | "duplicate" | "full" | "too_large";

type TargetWire = { anchor: CommentAnchor; item_id?: string; user_note?: string };
type AskWire = TargetWire & {
  action: "ask";
  id: string;
  question: string;
  references?: TargetWire[];
  parent_id?: string;
};
type State = {
  channel: string;
  status: "online" | "expired" | "ended";
  waiting?: boolean;
  revision?: RevisionStatus;
  turns: (Omit<DiscussionTurn, "id" | "target" | "references" | "parentId" | "question"> & { ask: AskWire })[];
};

const ASK_ERRORS: Record<string, string> = {
  discussion_busy: "请等待上一条回复。",
  discussion_full: "本次讨论已满，请先复制需要的内容。",
  context_too_large: "所选引用或批注合计过长，请移除部分引用。",
  duplicate_discussion_target: "同一位置不能重复引用。",
  invalid_discussion_item: "所选 Agent 项与正文位置不一致，请重新选择。",
  invalid_parent: "被追问的问题不可用，请重新选择追问目标。",
  discussion_closed: "讨论已结束。",
  question_conflict: "发送标识冲突，请重新发送。",
};

export function discussionNoteLength(targets: readonly DiscussionTarget[]) {
  return targets.reduce((sum, target) =>
    sum + (target.item_id ? target.annotation?.length ?? 0 : target.user_note?.length ?? 0), 0);
}

function wireTarget(target: DiscussionTarget): TargetWire {
  if (target.item_id) return { anchor: target.anchor, item_id: target.item_id };
  if (target.user_note !== undefined) return { anchor: target.anchor, user_note: target.user_note };
  return { anchor: target.anchor };
}

function askPayload(question: string, targets: DiscussionTarget[], parentId?: string) {
  const [primary, ...references] = targets.map(wireTarget);
  return {
    question,
    ...primary,
    ...(references.length ? { references } : {}),
    ...(parentId ? { parent_id: parentId } : {}),
  };
}

export function makeTarget(workspace: ReviewWorkspaceV2, wire: TargetWire): DiscussionTarget {
  const base = { anchor: wire.anchor, revisionSource: revisionSource(workspace.document, wire.anchor), ...discussionContext(workspace.document, wire.anchor) };
  if (wire.item_id) {
    const item = workspace.items.find(candidate => candidate.item_id === wire.item_id);
    return { ...base, item_id: wire.item_id, annotation: item?.recommendation.action };
  }
  return wire.user_note !== undefined ? { ...base, user_note: wire.user_note } : base;
}

export function useDiscussion(workspace: ReviewWorkspaceV2 | null) {
  const bridge = window.researchspecReviewSession;
  const discuss = bridge?.discuss;
  const [turns, setTurns] = useState<DiscussionTurn[]>([]);
  const [targets, setTargets] = useState<DiscussionTarget[]>([]);
  const [parentId, setParentId] = useState<string>();
  const [status, setStatus] = useState<DiscussionStatus>("online");
  const [waiting, setWaiting] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [unread, setUnread] = useState(false);
  const [request, setRequest] = useState<RevisionStatus>();
  const previousRevision = useRef<{ signature: string; id: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision(v => v + 1), []);
  const channel = useRef("");
  const saved = useRef<DiscussionTurn[]>([]);
  const previousAsk = useRef<{ id: string; signature: string } | null>(null);

  useEffect(() => {
    if (!discuss || !workspace) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function sync() {
      if (!discuss || !workspace) return;
      const old = saved.current;
      const last = old.at(-1);
      const pending = last && !last.answer ? last : undefined;
      const after = old.length - (pending ? 1 : 0);
      try {
        const state = await discuss({
          action: "state", after, pending: pending ? { id: pending.id, received: Boolean(pending.receivedAt) } : undefined,
        }, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])) as State;
        if (stopped) return;
        if (channel.current && state.channel !== channel.current) {
          previousAsk.current = null;
          setWaiting(false);
          setStatus("stale");
          return;
        }
        channel.current = state.channel;
        setRequest(old => {
          if (!state.revision) return old && revisionPending(old.status) ? { ...old, status: "expired" } : old;
          return old?.id === state.revision.id && old.status === state.revision.status ? old : state.revision;
        });
        setStatus(state.status);
        setWaiting(state.status === "online" && Boolean(state.waiting));
        const updates = state.turns;
        if (updates.length && old === saved.current) {
          let next: DiscussionTurn[];
          try {
            next = updates.map(({ ask, ...times }) => {
              const [primary, ...references] = [ask, ...(ask.references ?? [])].map(item => makeTarget(workspace, item));
              return { ...times, id: ask.id, question: ask.question, target: primary!, references, parentId: ask.parent_id };
            });
          } catch {
            previousAsk.current = null;
            setWaiting(false);
            setStatus("stale");
            return;
          }
          const justAnswered = old.some(turn => !turn.answer && next.some(item => item.id === turn.id && item.answer));
          saved.current = old.slice(0, after).concat(next);
          setTurns(saved.current);
          if (!old.length) {
            const latest = next.at(-1);
            if (latest) setTargets(current => current.length ? current : [latest.target, ...latest.references]);
          }
          if (justAnswered) {
            setUnread(true);
            notifyToast("Agent 已回复", { durationMs: 1500 });
          }
        }
        if (state.status !== "online") return;
        const current = saved.current.at(-1);
        timer = setTimeout(sync, revisionPending(state.revision?.status) || current && !current.answer ? 900 : 10_000);
      } catch (error) {
        if (stopped) return;
        if (error instanceof Error && error.message === "stale_review") {
          previousAsk.current = null;
          setRequest(old => old && ({ ...old, status: "published" in error && error.published === old.id
            ? "published" : revisionPending(old.status) ? "expired" : old.status }));
          setWaiting(false);
          setStatus("stale");
          return;
        }
        setWaiting(false);
        setStatus("reconnecting");
        timer = setTimeout(sync, 3000);
      }
    }
    void sync();
    return () => { stopped = true; clearTimeout(timer); controller.abort(); };
  }, [discuss, workspace, revision]);

  function addReference(target: DiscussionTarget): AddTargetResult {
    if (targets.length >= MAX_DISCUSSION_TARGETS) return "full";
    if (targets.some(item => sameDiscussionPosition(item.anchor, target.anchor))) return "duplicate";
    const next = [...targets, target];
    if (discussionNoteLength(next) > MAX_DISCUSSION_NOTES) return "too_large";
    setTargets(next);
    setSendFailed(false);
    return "added";
  }

  function removeTarget(index: number) {
    const next = targets.filter((_, i) => i !== index);
    setTargets(next);
    if (!next.length) setParentId(undefined);
    setSendFailed(false);
  }

  function clearTopic() {
    setTargets([]);
    setParentId(undefined);
    setSendFailed(false);
  }

  function followUp(turn: DiscussionTurn) {
    if (!turn.answer) return;
    setTargets([turn.target, ...(turn.references ?? [])]);
    setParentId(turn.id);
    setSendFailed(false);
  }

  const last = turns.at(-1);
  const busy = sending || revisionPending(request?.status) || Boolean(last && !last.answer);
  async function ask(question: string) {
    if (!bridge || !discuss || !targets.length || busy || status !== "online") return false;
    const trimmed = question.trim();
    if (!trimmed) return false;
    const payload = askPayload(trimmed, targets, parentId);
    const signature = JSON.stringify(payload);
    const id = previousAsk.current?.signature === signature ? previousAsk.current.id : bridge.uuid();
    previousAsk.current = { id, signature };
    setSending(true);
    setSendFailed(false);
    try {
      await discuss({ action: "ask", id, ...payload }, AbortSignal.timeout(10000));
      previousAsk.current = null;
      if (!saved.current.some(turn => turn.id === id)) {
        saved.current = [...saved.current, {
          id, target: targets[0]!, references: targets.slice(1), parentId, question: trimmed, sentAt: Date.now(),
        }];
        setTurns(saved.current);
      }
      return true;
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      setSendFailed(true);
      if (code === "stale_review") {
        previousAsk.current = null;
        setWaiting(false);
        setStatus("stale");
        return false;
      }
      if (code === "question_conflict") previousAsk.current = null;
      notifyToast(ASK_ERRORS[code] ?? "未能确认发送，请核对讨论记录后重试。");
      return false;
    } finally {
      setSending(false);
      retry();
    }
  }

  function eligible(target: DiscussionTarget) {
    return target.revisionSource;
  }

  async function revise(proposal?: { turn_id: string; anchor: CommentAnchor; replacement: string; reason: string; impact: string }) {
    if (!workspace || !bridge || !discuss || sending || status !== "online") return false;
    const signature = JSON.stringify(proposal);
    const id = proposal ? (previousRevision.current?.signature === signature ? previousRevision.current.id : bridge.uuid()) : request?.id;
    if (!id) return false;
    if (proposal) previousRevision.current = { signature, id };
    setSending(true);
    try {
      const result = await discuss(proposal ? { action: "revision_request", id, workspace_id: workspace.workspace_id,
        snapshot_id: workspace.snapshot_id, ...proposal } : { action: "cancel_revision", id }, AbortSignal.timeout(8000));
      setRequest(result as RevisionStatus);
      previousRevision.current = null;
      return true;
    } catch {
      notifyToast("未确认请求状态，请先核对主机进度。");
      return false;
    } finally {
      setSending(false);
      retry();
    }
  }

  async function end() {
    try { await discuss?.({ action: "end" }, AbortSignal.timeout(8000)); }
    catch { notifyToast("未能结束讨论，请在连接恢复后重试。"); }
    retry();
  }

  return {
    request, eligible, revise,
    available: Boolean(workspace && discuss),
    target: targets[0] ?? null,
    targets,
    parentId,
    addReference,
    removeTarget,
    clearTopic,
    followUp,
    turns,
    status,
    waiting,
    busy,
    sending,
    sendFailed,
    ask,
    retry,
    end,
    unread,
    setUnread,
  };
}
