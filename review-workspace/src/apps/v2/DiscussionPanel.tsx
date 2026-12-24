import { Copy, Crosshair, Info, MessageCircle, Pencil, Reply, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyTextToClipboard } from "../../core/storage";
import { notifyToast } from "../../kit/toast";
import type { DiscussionTarget, DiscussionTurn, useDiscussion } from "./discussion";
import "./discussion.css";

type Props = Pick<ReturnType<typeof useDiscussion>, "target" | "turns" | "status" | "busy"> & {
  onAsk(question: string): Promise<boolean>;
  onTarget(target: DiscussionTarget): void;
  onLocate(target: DiscussionTarget): void;
  onSave(turn: DiscussionTurn, body: string): boolean;
  onRetry(): void;
  onEnd(): void;
};

const quote = (t: DiscussionTarget) => t.anchor.exact_quote || "所选对象";
const position = (t: DiscussionTarget) => [t.side, t.label].filter(Boolean).join(" · ");
async function copy(text: string) {
  notifyToast(await copyTextToClipboard(text) ? "已复制" : "请选中内容手动复制");
}

export function DiscussionPanel({ target, turns, busy, status, onAsk, onTarget, onLocate, onSave, onRetry, onEnd }: Props) {
  const [draft, setDraft] = useState("");
  const [edit, setEdit] = useState<DiscussionTurn | null>(null);
  const [note, setNote] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  const connected = status === "online";
  const reconnecting = status === "reconnecting";
  const canSend = connected && !busy && target && draft.trim();
  const message = reconnecting ? "连接中断 · 正在重连…" : status === "stale" ? "审阅会话已更新"
    : status === "expired" ? "讨论已回收" : status === "ended" ? "讨论已结束"
    : busy ? last?.receivedAt && !last.answer ? "Agent 已接收 · 正在回复" : "等待接收 · 问题已入队"
    : last?.answer ? "已回复 · 可追问或转为批注" : "已连接";

  useEffect(() => {
    const list = log.current;
    if (list && (!last?.answer || list.scrollHeight - list.scrollTop - list.clientHeight < 450)) list.scrollTop = list.scrollHeight;
  }, [last?.id, last?.answer]);

  function send() {
    if (canSend) void onAsk(draft.trim()).then(ok => { if (ok) setDraft(prev => prev === draft ? "" : prev); });
  }
  function cancelEdit() {
    setEdit(null);
    setNote("");
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }

  return (
    <>
      {target && <div className="discussion-source">
        <div className="rs-row">
          <span className="badge badge-agent">{connected ? "正在讨论" : "讨论引文"}</span>
          <span className="rs-truncate rs-grow">{position(target)}</span>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => onLocate(target)}><Crosshair size={12} />回正文</button>
        </div>
        <button type="button" className="discussion-jump" onClick={() => onLocate(target)}>
          <span className="rs-clamp-2">「{quote(target)}」</span>
        </button>
        <details key={target.anchor.block_id}>
          <summary>核对将发给 Agent 的上下文</summary>
          <div className="discussion-context">{target.paragraph}
            {target.annotation && <p>批注 · {target.annotation}</p>}
          </div>
        </details>
      </div>}
      <div className={`discussion-status rs-row ${!connected || busy ? "warn" : ""}`}>
        <span role="status" className="rs-grow">{message}</span>
        {connected && <button type="button" className="btn btn-xs btn-ghost" onClick={onEnd}>结束讨论</button>}
      </div>
      <div ref={log} className="discussion-log" role="log" aria-label="选段讨论">
        {!connected && <div className="discussion-notice">
          {reconnecting ? "输入已保留，仍可阅读和批注。若一直无法连接，请复制讨论并回原会话恢复。" : status === "ended" ? "仍可复制回复或转为批注。"
            : status === "expired" ? "所有页面已断联 15 分钟。请先复制讨论，再回原会话请 Agent 恢复服务。"
            : "请先复制需要保留的内容，再刷新链接或回原会话恢复。"}
          <div className="rs-row">
            {reconnecting && <button type="button" className="btn btn-surface btn-xs" onClick={onRetry}>立即重连</button>}
            <button type="button" className="btn btn-surface btn-xs" onClick={() => void copy([
              ...turns.map(t => [quote(t.target), t.question, t.answer].join("\n")), draft, note,
            ].join("\n\n"))}>复制讨论</button>
          </div>
        </div>}
        {!turns.length && connected && <div className="empty-state">
          <MessageCircle size={20} />
          <strong>{target ? "想和 Agent 讨论什么？" : "从正文或批注发起讨论"}</strong>
          <span>{target ? "发送时会附上引文和所在段落。" : "选中文字后点「讨论」，也可以讨论整段。"}</span>
        </div>}
        {turns.map(turn => <div className="discussion-turn" key={turn.id}>
          <div className="discussion-author">
            <div className="rs-meta">作者 {new Date(turn.sentAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}</div>
            {turn.target.anchor.block_id !== target?.anchor.block_id || quote(turn.target) !== quote(target) ?
              <button type="button" className="discussion-jump rs-truncate" onClick={() => onLocate(turn.target)}>
                {position(turn.target)} · {quote(turn.target)}
              </button> : null}
            {turn.question}
          </div>
          {turn.answer ? <div className="discussion-answer">
            <div className="rs-row rs-meta">
              <span className="badge badge-agent"><Sparkles size={11} /> Agent</span>
              {turn.answeredAt && turn.receivedAt && <span>回复用时 {((turn.answeredAt - turn.receivedAt) / 1000).toFixed(1)} 秒</span>}
            </div>
            <div className="discussion-text">{turn.answer}</div>
            <div className="rs-row discussion-actions">
              <button className="btn btn-xs btn-ghost" type="button" disabled={!connected || busy || !!edit}
                onClick={() => { onTarget(turn.target); input.current?.focus({ preventScroll: true }); }}><Reply size={12} />追问</button>
              <button className="btn btn-xs btn-ghost" type="button" onClick={() => void copy(turn.answer!)}><Copy size={12} />复制</button>
              <button className="btn btn-xs discuss-card" type="button" disabled={!!edit}
                onClick={() => { setEdit(turn); setNote(turn.answer!); }}><Pencil size={12} />转为批注</button>
            </div>
          </div> : connected && <div className="discussion-answer">
            <strong>{turn.receivedAt ? "Agent 已接收" : "等待接收"}</strong>
            <div className="rs-muted">{turn.receivedAt ? "正在分析这段文字。" : "问题已排队，等待当前会话的 Agent 接收。"}可以继续阅读和批注。</div>
          </div>}
        </div>)}
      </div>
      {edit ? <div className="discussion-edit" onKeyDown={e => {
        if (e.key === "Escape") { e.stopPropagation(); cancelEdit(); }
      }}>
        <div className="rs-row"><span className="badge badge-user">转为我的批注</span>
          <span className="rs-meta rs-grow">原选区锁定</span>
          <button type="button" className="icon-btn icon-btn-xs" aria-label="取消转为批注" onClick={cancelEdit}><X size={14} /></button>
        </div>
        <div className="discussion-context"><strong>原选区 </strong>{position(edit.target)} · 「{quote(edit.target)}」
          <div><strong>对应回复 </strong>{edit.answer}</div>
        </div>
        <label htmlFor="discussion-note">批注备注（将随审阅结果提交）</label>
        <textarea id="discussion-note" rows={2} autoFocus value={note} onChange={e => setNote(e.target.value)} />
        <p>仅保存后的批注进入审阅结果。问答记录不提交，正文不变。</p>
        <div className="rs-row">
          <button type="button" className="btn btn-secondary btn-xs" onClick={cancelEdit}>取消</button>
          <button type="button" className="btn btn-primary btn-xs" disabled={!note.trim()} onClick={() => {
            if (onSave(edit, note.trim())) { setEdit(null); setNote(""); }
            else notifyToast("无法定位原选区，请先复制备注。");
          }}>保存为我的批注</button>
        </div>
      </div> : <div className="discussion-compose">
        <div className="rs-row rs-meta">
          <span className="rs-truncate rs-grow">{target ? "追问沿用原引文 · 「" + quote(target) + "」" : "请先选择引文"}</span>
          <span className="hide-narrow">Ctrl/⌘ + Enter</span>
        </div>
        <textarea id="discussion-question" aria-label="讨论问题" placeholder="就这段文字提问，或继续追问…" ref={input}
          value={draft} rows={2} maxLength={4000} readOnly={!connected && !reconnecting}
          onChange={e => setDraft(e.target.value)} onKeyDown={e => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
          }} />
        <div className="rs-row rs-meta"><Info size={12} />问答不随审阅提交</div>
        <button type="button" className="btn btn-primary btn-xs" disabled={!canSend} onClick={send}>
          {busy && connected ? "等待回复" : "发送"}
        </button>
      </div>}
    </>
  );
}
