import { Copy, Crosshair, Info, MessageCircle, Pencil, Reply, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { computeWordDiffSegments } from "../../core/diff";
import { MAX_REVISION_TEXT, MAX_REVISION_NOTE, MAX_DISCUSSION_QUESTION } from "../../../../src/review-workspace/discussion-target";
import { copyTextToClipboard } from "../../core/storage";
import { notifyToast } from "../../kit/toast";
import {
  MAX_DISCUSSION_NOTES,
  MAX_DISCUSSION_TARGETS,
  discussionNoteLength,
  type DiscussionTarget,
  type DiscussionTurn,
  type useDiscussion,
} from "./discussion";
import "./discussion.css";

type Props = Pick<ReturnType<typeof useDiscussion>, "request" | "eligible" | "revise" | "targets" | "parentId" | "turns" | "status" | "waiting" | "busy" | "sending" | "sendFailed"> & {
  onAsk(question: string): Promise<boolean>;
  onLocate(target: DiscussionTarget): void;
  onRemoveTarget(index: number): void;
  onNewTopic(): void;
  onFollowUp(turn: DiscussionTurn): void;
  onSave(target: DiscussionTarget, body: string): boolean;
  onRetry(): void;
  onEnd(): void;
};

const QUICK_QUESTIONS = [
  { label: "解释", prompt: "请解释所选文字的主要含义，并说明需要核对的概念或前提。" },
  { label: "逻辑", prompt: "请检查所选文字的论证逻辑，指出推理跳跃、不一致或需要限定之处。" },
  { label: "证据", prompt: "请核对所选文字的结论是否有足够证据支持，并指出需要补充或限定的内容。" },
  { label: "措辞", prompt: "请检查所选文字的措辞，指出含糊、过度或重复的表达。" },
  { label: "修改建议", prompt: "请给出具体、可编辑的修改建议，并保留原有证据边界。" },
] as const;

const quote = (t: DiscussionTarget) => t.anchor.exact_quote || "所选对象";
const position = (t: DiscussionTarget) => [t.side, t.label].filter(Boolean).join(" · ");
const kindLabel = (t: DiscussionTarget) => t.item_id ? `Agent 项 ${t.item_id}` : t.user_note !== undefined ? "我的批注" : "正文";
const turnTargets = (turn: DiscussionTurn) => [turn.target, ...turn.references];
const targetKey = (t: DiscussionTarget, index: number) => `${t.anchor.kind}:${t.anchor.snapshot_id}:${t.anchor.block_id}:${index}`;

const revisionLabel = {
  waiting: "等待主机确认", executing: "主机正在改稿", rejected: "主机已拒绝", blocked: "处理受阻，请与主机核对",
  verified: "已核实，尚未发布", published: "已发布，请保留草稿后刷新", cancelled: "已取消", expired: "请求已失效，请核对主机产物",
};

function RevisionEditor({ turn, eligible, revise, close, disabled }: Pick<Props, "eligible" | "revise"> & {
  turn: DiscussionTurn; close(): void; disabled: boolean;
}) {
  const refs = turnTargets(turn);
  const [index, setIndex] = useState(refs.length === 1 ? 0 : -1);
  const [replacement, setReplacement] = useState("");
  const [reason, setReason] = useState("");
  const [impact, setImpact] = useState("");
  const [preview, setPreview] = useState(false);
  const target = refs[index];
  const original = target?.anchor.exact_quote;
  const diff = preview && original ? computeWordDiffSegments(original, replacement) : null;
  return <div className="discussion-edit revision-editor">
    <div className="rs-row"><strong className="rs-grow">局部改稿</strong>
      <button type="button" className="btn btn-xs" onClick={close}>取消</button></div>
    {diff && target ? <>
      <div>原文 · {position(target)}</div>
      <div>{diff.before.map((s, i) => s.kind === "removed" ? <del key={i}>{s.text}</del> : s.text)}</div>
      <div>建议改为</div>
      <div>{diff.after.map((s, i) => s.kind === "added" ? <ins key={i}>{s.text}</ins> : s.text)}</div>
      <div>理由 · {reason}</div><div>影响 · {impact}</div>
      <p>请先保留其他未提交意见。请求仅送达主机，仍需本人确认。</p>
      <div className="rs-row">
        <button type="button" className="btn btn-xs" onClick={() => setPreview(false)}>返回编辑</button>
        <button type="button" className="btn btn-xs btn-primary" disabled={disabled}
          onClick={() => void revise({ turn_id: turn.id, anchor: target.anchor, replacement, reason, impact })
            .then(ok => { if (ok) close(); })}>请求改稿</button>
      </div>
    </> : <>
      {refs.length > 1 && <fieldset className="discussion-target-picker"><legend>选择一处原文</legend>
        {refs.map((ref, i) => <label key={i} className="discussion-target-option">
          <input type="radio" name="revision-target" disabled={!eligible(ref)} checked={index === i} onChange={() => setIndex(i)} />
          <span className="rs-clamp-2">{position(ref)} · {quote(ref)}</span>
        </label>)}</fieldset>}
      {target && <div className="discussion-context">原文 · {original}</div>}
      <label>建议改为<textarea rows={2} value={replacement} maxLength={MAX_REVISION_TEXT} onChange={e => setReplacement(e.target.value)} /></label>
      <label>理由<textarea rows={1} value={reason} maxLength={MAX_REVISION_NOTE} onChange={e => setReason(e.target.value)} /></label>
      <label>可能影响<textarea rows={1} value={impact} maxLength={MAX_REVISION_NOTE} onChange={e => setImpact(e.target.value)} /></label>
      <div className="rs-row"><button type="button" className="btn btn-xs btn-primary"
        disabled={!target || !replacement.trim() || original === replacement || !reason.trim() || !impact.trim()}
        onClick={() => setPreview(true)}>预览差异</button></div>
    </>}
  </div>;
}

export function DiscussionPanel({ request, eligible, revise, targets, parentId, turns, busy, sending, sendFailed, status, waiting, onAsk, onLocate, onRemoveTarget, onNewTopic, onFollowUp, onSave, onRetry, onEnd }: Props) {
  const [draft, setDraft] = useState("");
  const [proposal, setProposal] = useState<DiscussionTurn | null>(null);
  const [edit, setEdit] = useState<DiscussionTurn | null>(null);
  const [editTargetIndex, setEditTargetIndex] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [copyFallback, setCopyFallback] = useState<{ text: string; id: number } | null>(null);
  const copyId = useRef(0);
  const copyArea = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  const target = targets[0] ?? null;
  const connected = status === "online";
  const reconnecting = status === "reconnecting";
  const editable = connected || reconnecting;
  const overLimit = discussionNoteLength(targets) > MAX_DISCUSSION_NOTES;
  const canSend = connected && !busy && Boolean(target) && !overLimit && Boolean(draft.trim()) && draft.length <= MAX_DISCUSSION_QUESTION;
  const hasCopyable = turns.length > 0 || targets.length > 0 || Boolean(draft.trim() || note.trim());
  const tone = !connected || busy ? "warn" : connected && !waiting ? "idle" : "";
  const message = reconnecting ? "连接中断 · 正在重连…"
    : status === "stale" ? "审阅会话已更新 · 仅可复制后重开"
    : status === "expired" ? "讨论已回收"
    : status === "ended" ? "讨论已结束"
    : request?.status === "waiting" || request?.status === "executing" ? revisionLabel[request.status]
    : busy ? last && !last.answer
      ? last.receivedAt ? "Agent 已接收 · 正在回复" : "等待接收 · 问题已入队"
      : "正在发送问题…"
    : waiting ? last?.answer ? "已回复 · Agent 正在等待追问" : "已连接 · Agent 正在等待提问"
    : last?.answer ? "已回复 · 等待 Agent 接入" : "已连接 · 等待 Agent 接入";

  useEffect(() => {
    const list = log.current;
    if (list && (!last?.answer || list.scrollHeight - list.scrollTop - list.clientHeight < 450)) list.scrollTop = list.scrollHeight;
  }, [last?.id, last?.answer]);

  useEffect(() => {
    if (!copyFallback) return;
    const frame = requestAnimationFrame(() => {
      copyArea.current?.focus({ preventScroll: true });
      copyArea.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [copyFallback]);

  function showCopyFallback(text: string) {
    setCopyFallback({ text, id: ++copyId.current });
    notifyToast("自动复制不可用，请全选后手动复制。");
  }
  async function copy(text: string) {
    if (!text) return;
    let copied = false;
    try { copied = await copyTextToClipboard(text); } catch { copied = false; }
    if (copied) notifyToast("已复制");
    else showCopyFallback(text);
  }
  function discussionRecord() {
    const blocks = turns.map(turn => {
      const lines = [
        turnTargets(turn).map((item, index) => `${index === 0 ? "主" : "附"}｜${position(item)}｜「${quote(item)}」`).join("\n"),
        `问：${turn.question}`,
      ];
      if (turn.answer) lines.push(`答：${turn.answer}`);
      return lines.join("\n");
    });
    if (!turns.length && targets.length) {
      blocks.push(targets.map((item, index) => `${index === 0 ? "主" : "附"}｜${position(item)}｜「${quote(item)}」`).join("\n"));
    }
    if (draft.trim()) blocks.push(`草稿：${draft.trim()}`);
    if (note.trim()) blocks.push(`批注备注：${note.trim()}`);
    return blocks.join("\n\n");
  }
  function applyQuick(prompt: string) {
    if (draft.length + prompt.length + 1 > MAX_DISCUSSION_QUESTION) {
      notifyToast("问题过长，请先精简草稿。");
      return;
    }
    setDraft(current => {
      const trimmed = current.trim();
      return !trimmed || QUICK_QUESTIONS.some(item => item.prompt === trimmed) ? prompt : `${current.trimEnd()}\n${prompt}`;
    });
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }
  function send() {
    if (!canSend) return;
    const submitted = draft;
    void onAsk(draft.trim()).then(ok => { if (ok) setDraft(prev => prev === submitted ? "" : prev); });
  }
  function cancelEdit() {
    setEdit(null);
    setNote("");
    setEditTargetIndex(null);
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }
  function openEdit(turn: DiscussionTurn) {
    setEdit(turn);
    setNote(turn.answer ?? "");
    setEditTargetIndex(turnTargets(turn).length === 1 ? 0 : null);
  }
  function saveEdit() {
    if (!edit || editTargetIndex === null) return;
    const selected = turnTargets(edit)[editTargetIndex];
    if (!selected) return;
    if (onSave(selected, note.trim())) {
      setEdit(null);
      setNote("");
      setEditTargetIndex(null);
    } else notifyToast("无法定位所选目标，请先复制备注。");
  }
  function followUp(turn: DiscussionTurn) {
    onFollowUp(turn);
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }
  function newTopic() {
    onNewTopic();
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }

  return (
    <>
      {targets.length > 0 && <div className="discussion-source">
        <div className="rs-row">
          <span className="badge badge-agent">{parentId ? "正在追问" : targets.length > 1 ? `引用 ${targets.length}/${MAX_DISCUSSION_TARGETS}` : "当前引用"}</span>
          <span className="rs-grow" />
          {editable && !edit && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={newTopic}>新话题</button>
          )}
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => target && onLocate(target)}><Crosshair size={12} />回正文</button>
        </div>
        <div className="discussion-targets">
          {targets.map((item, index) => <div className="discussion-target" key={targetKey(item, index)}>
            <button type="button" className="discussion-jump" onClick={() => onLocate(item)}>
              <span className="rs-clamp-2">{index === 0 ? "主" : `附 ${index}`} · 「{quote(item)}」</span>
            </button>
            <div className="discussion-target-meta rs-row">
              <span className="rs-meta rs-truncate rs-grow">{position(item)} · {kindLabel(item)}</span>
              {editable && !edit && (
                <button type="button" className="icon-btn icon-btn-xs" aria-label={index === 0 ? "移除主引用" : `移除引用 ${index}`}
                  title="移除引用" onClick={() => onRemoveTarget(index)}><X size={12} /></button>
              )}
            </div>
          </div>)}
        </div>
        <details key={targets.map((item, index) => targetKey(item, index)).join("|")}>
          <summary>核对将发给 Agent 的上下文</summary>
          <div className="discussion-context">
            {targets.map((item, index) => <div className="discussion-context-item" key={targetKey(item, index)}>
              <strong>{index === 0 ? "主引用" : `附加引用 ${index}`} · {position(item)}</strong>
              {item.item_id && <div className="rs-meta">Agent 项 · {item.item_id}</div>}
              {item.annotation && <div>批注 · {item.annotation}</div>}
              {item.user_note && <div>我的批注 · {item.user_note}</div>}
              {item.image_mark_summary && <div>图像标注 · {item.image_mark_summary}</div>}
              <div>{item.paragraph}</div>
            </div>)}
          </div>
        </details>
      </div>}
      <div className={`discussion-status rs-row ${tone}`}>
        <span role="status" className="rs-grow">{message}</span>
        {connected && hasCopyable && <button type="button" className="btn btn-xs btn-ghost" onClick={() => void copy(discussionRecord())}>复制讨论</button>}
        {connected && <button type="button" className="btn btn-xs btn-ghost" onClick={onEnd}>结束讨论</button>}
      </div>
      {copyFallback && <div className="discussion-copy-fallback">
        <div className="rs-row">
          <span className="rs-meta rs-grow">自动复制不可用，请全选后手动复制</span>
          <button type="button" className="btn btn-surface btn-xs" onClick={() => { copyArea.current?.focus(); copyArea.current?.select(); }}>全选</button>
          <button type="button" className="icon-btn icon-btn-xs" aria-label="关闭手动复制" onClick={() => setCopyFallback(null)}><X size={14} /></button>
        </div>
        <textarea ref={copyArea} readOnly rows={4} value={copyFallback.text} aria-label="手动复制内容"
          onFocus={event => event.currentTarget.select()} />
      </div>}
      <div ref={log} className="discussion-log" role="log" aria-label="选段讨论">
        {!connected && <div className="discussion-notice">
          {reconnecting ? "连接中断，输入和待确认请求已保留。可以继续阅读和批注，恢复后可重试。"
            : status === "ended" ? "讨论已结束，仍可复制讨论或转为批注。"
            : status === "expired" ? "所有页面已断联 15 分钟。请先复制讨论，再回原会话请 Agent 恢复服务。"
            : "审阅会话已更新，旧页不会重发问题。请先复制讨论，再刷新链接或回原会话重新打开。"}
          <div className="rs-row">
            {reconnecting && <button type="button" className="btn btn-surface btn-xs" onClick={onRetry}>立即重连</button>}
            <button type="button" className="btn btn-surface btn-xs" disabled={!hasCopyable}
              onClick={() => void copy(discussionRecord())}>复制讨论</button>
          </div>
        </div>}
        {!turns.length && connected && <div className="empty-state">
          <MessageCircle size={20} />
          <strong>{targets.length ? "想和 Agent 讨论什么？" : "从正文或批注发起讨论"}</strong>
          <span>{targets.length ? "继续选段可添加引用。快捷问题可编辑后发送。" : "选中文字后点「讨论」，也可以讨论整段或已有批注。"}</span>
        </div>}
        {turns.map(turn => {
          const refs = turnTargets(turn);
          const showPrimary = refs.length > 1 || turn.target.anchor.block_id !== target?.anchor.block_id || quote(turn.target) !== quote(target);
          return <div className="discussion-turn" key={turn.id}>
            <div className="discussion-author">
              <div className="rs-meta">
                作者 {new Date(turn.sentAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                {turn.parentId && <span className="discussion-parent"> · 追问</span>}
              </div>
              {showPrimary && <button type="button" className="discussion-jump rs-truncate" onClick={() => onLocate(turn.target)}>
                {refs.length > 1 ? "主 · " : ""}{position(turn.target)} · {quote(turn.target)}
              </button>}
              {turn.references.map((ref, index) => <button type="button" className="discussion-jump rs-truncate"
                key={targetKey(ref, index)} onClick={() => onLocate(ref)}>
                附 {index + 1} · {position(ref)} · {quote(ref)}
              </button>)}
              {turn.question}
            </div>
            {turn.answer ? <div className="discussion-answer">
              <div className="rs-row rs-meta">
                <span className="badge badge-agent"><Sparkles size={11} /> Agent</span>
                {turn.answeredAt && turn.receivedAt && <span>回复用时 {((turn.answeredAt - turn.receivedAt) / 1000).toFixed(1)} 秒</span>}
              </div>
              <div className="discussion-text">{turn.answer}</div>
              <div className="rs-row discussion-actions">
                <button className="btn btn-xs btn-ghost" type="button" disabled={!editable || busy || !!edit || !!proposal}
                  onClick={() => followUp(turn)}><Reply size={12} />追问</button>
                <button className="btn btn-xs btn-ghost" type="button" onClick={() => void copy(turn.answer!)}><Copy size={12} />复制</button>
                <button className="btn btn-xs discuss-card" type="button" disabled={!!edit || !!proposal || status === "stale"}
                  onClick={() => openEdit(turn)}><Pencil size={12} />转为批注</button>
                {connected && refs.some(eligible) && <button type="button" className="btn btn-xs btn-ghost revision-open"
                  disabled={busy || !!edit || !!proposal} onClick={() => setProposal(turn)}>局部改稿</button>}
              </div>
              {connected && !refs.some(eligible) && <p className="rs-meta">请在可编辑源稿中选一处短文本，或先转为批注。</p>}
              {request?.turn_id === turn.id && <div className="rs-row revision-status" role="status">
                <span className="rs-grow">{revisionLabel[request.status]}</span>
                {connected && request.status === "waiting" && <button className="btn btn-xs" type="button"
                  disabled={sending} onClick={() => void revise()}>取消请求</button>}
              </div>}
            </div> : <div className="discussion-answer">
              {status === "ended" || status === "expired" ? <>
                <strong>未收到回复</strong>
                <div className="rs-muted">讨论已结束，仍可复制已保存内容。</div>
              </> : status === "stale" ? <>
                <strong>未确认回复</strong>
                <div className="rs-muted">旧页不会重发，请复制记录后重新打开。</div>
              </> : <>
                <strong>{turn.receivedAt ? "Agent 已接收" : "等待接收"}</strong>
                <div className="rs-muted">{turn.receivedAt ? "正在分析当前引用。" : reconnecting ? "问题已保留，重连后继续等待。" : "问题已入队，等待当前会话的 Agent 接收。"}可以继续阅读和批注。</div>
              </>}
            </div>}
          </div>;
        })}
      </div>
      {proposal ? <RevisionEditor turn={proposal} eligible={eligible} revise={revise}
        close={() => setProposal(null)} disabled={!connected || busy} /> : edit ? <div className="discussion-edit" onKeyDown={event => {
        if (event.key === "Escape") { event.stopPropagation(); cancelEdit(); }
      }}>
        <div className="rs-row"><span className="badge badge-user">转为我的批注</span>
          <span className="rs-meta rs-grow">{turnTargets(edit).length > 1 ? "先选择一个目标" : "原选区锁定"}</span>
          <button type="button" className="icon-btn icon-btn-xs" aria-label="取消转为批注" onClick={cancelEdit}><X size={14} /></button>
        </div>
        {turnTargets(edit).length > 1 ? <fieldset className="discussion-target-picker">
          <legend>选择保存为批注的目标</legend>
          {turnTargets(edit).map((item, index) => <label className="discussion-target-option" key={targetKey(item, index)}>
            <input type="radio" name="discussion-save-target" checked={editTargetIndex === index}
              onChange={() => setEditTargetIndex(index)} />
            <span className="rs-grow">
              <span className="rs-meta">{index === 0 ? "主引用" : `附加引用 ${index}`} · {position(item)}</span>
              <span className="rs-clamp-2">「{quote(item)}」</span>
            </span>
          </label>)}
        </fieldset> : <div className="discussion-context"><strong>原选区 </strong>{position(edit.target)} · 「{quote(edit.target)}」</div>}
        <div className="discussion-context"><strong>对应回复 </strong>{edit.answer}</div>
        <label htmlFor="discussion-note">批注备注（将随审阅结果提交）</label>
        <textarea id="discussion-note" rows={2} autoFocus value={note} onChange={event => setNote(event.target.value)} />
        <p>仅保存后的批注进入审阅结果。问答记录不提交，正文不变。</p>
        <div className="rs-row">
          <button type="button" className="btn btn-secondary btn-xs" onClick={cancelEdit}>取消</button>
          <button type="button" className="btn btn-primary btn-xs" disabled={!note.trim() || editTargetIndex === null || status === "stale"}
            onClick={saveEdit}>保存为我的批注</button>
        </div>
      </div> : <div className="discussion-compose">
        <div className="discussion-compose-head rs-row rs-meta">
          <span className="rs-truncate rs-grow">{target ? `${parentId ? "追问" : "当前引用"} · 「${quote(target)}」` : "请先选择引文"}</span>
          <span className="hide-narrow">Ctrl/⌘ + Enter</span>
        </div>
        {target && <div className="discussion-quick" role="group" aria-label="快捷提问">
          {QUICK_QUESTIONS.map(item => <button key={item.label} type="button" className="btn btn-ghost btn-xs"
            disabled={!editable} onClick={() => applyQuick(item.prompt)}>{item.label}</button>)}
        </div>}
        <div className="discussion-compose-input">
          <textarea id="discussion-question" aria-label="讨论问题" placeholder="就所选内容提问，或继续追问…" ref={input}
            value={draft} rows={2} maxLength={MAX_DISCUSSION_QUESTION} readOnly={!editable}
            onChange={event => setDraft(event.target.value)} onKeyDown={event => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
            }} />
          <button type="button" className="discussion-send btn btn-primary btn-xs" disabled={!canSend} onClick={send}>
            {sending ? "发送中…" : busy && connected ? "等待回复" : sendFailed && connected ? "重试发送" : "发送"}
          </button>
        </div>
        <div className="discussion-compose-foot rs-row rs-meta">
          <Info size={12} />
          {overLimit ? "所选批注合计超过 12,000 字，请移除部分引用。" : "问答不随审阅提交"}
        </div>
      </div>}
    </>
  );
}
