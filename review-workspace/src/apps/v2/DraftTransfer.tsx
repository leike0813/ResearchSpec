import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { downloadJsonFile } from "../../core/storage";
import type { DraftContent } from "../../core/types";
import { DISPOSITION_LABEL } from "./AnnotationCard";
import { ASSESSMENT_LABEL } from "./round";
import { projectDraft, sync, useV2Store } from "./store";

const labels = {
  reading: "核对中", saving: "同步中", saved: "已同步", offline: "未同步",
  invalid: "无法暂存", conflict: "核对草稿", stale: "版本已更新", pending: "待重试",
};

function Summary({ draft }: { draft?: DraftContent }) {
  const [page, setPage] = useState(0);
  const workspace = useV2Store(s => s.workspace);
  const indexes = useV2Store(s => s.indexes);
  if (!draft || !workspace) return <p>尚无草稿</p>;
  const start = page * 15;
  const assessments = workspace.round?.issues.filter(issue => draft.assessments?.[issue.issue_id]) ?? [];
  const size = draft.comments.length + workspace.items.length + assessments.length;
  const entry = (i: number) => {
    const comment = draft.comments[i];
    if (comment) return <p key={i}>{comment.anchor.exact_quote} → {comment.body}</p>;
    const item = workspace.items[i - draft.comments.length];
    if (item) {
      const d = draft.decisions[item.item_id]!;
      return <p key={i}>{item.title} · {DISPOSITION_LABEL[d.disposition]} {d.note} {d.proposed_text}</p>;
    }
    const issue = assessments[i - draft.comments.length - workspace.items.length]!;
    const choice = draft.assessments![issue.issue_id]!;
    return <p key={i}>{issue.body} · {ASSESSMENT_LABEL[choice.decision]} {choice.reason}</p>;
  };
  return <>
    <p>{draft.comments.length} 条批注 · {Object.keys(draft.assessments ?? {}).length} 条核对</p>
    {draft.editor && <p>编辑中 · {draft.editor.anchor.exact_quote.slice(0, 80)} → {draft.editor.body || "（尚未填写）"}</p>}
    {draft.overall_note && <p>{draft.overall_note}</p>}
    {draft.position && <p>阅读位置 · {indexes?.blockMap.get(draft.position.block)?.text.slice(0, 50)}</p>}
    {size > 0 && <details>
      <summary>查看批注与判断</summary>
      {Array.from({ length: Math.min(15, size - start) }, (_, offset) => entry(start + offset))}
      {start > 0 && <button className="btn btn-sm" onClick={() => setPage(page - 1)}>上一页</button>}
      {start + 15 < size && <button className="btn btn-sm" onClick={() => setPage(page + 1)}>下一页</button>}
    </details>}
  </>;
}

export function DraftTransfer() {
  const status = useV2Store(s => s.syncStatus);
  const editing = useV2Store(s => s.draftDirty && s.storageAvailable);
  const storage = useV2Store(s => s.storageAvailable);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const phase = status?.phase;
  const remote = status?.remote;
  useEffect(() => {
    setConfirm(false);
    if (phase === "conflict") setOpen(true);
    if (phase !== "offline") return;
    const reconnect = () => sync?.reconnect();
    window.addEventListener("online", reconnect);
    const timer = window.setInterval(reconnect, 8000);
    return () => { window.removeEventListener("online", reconnect); clearInterval(timer); };
  }, [phase, remote?.draft_revision]);
  if (!status || !phase) return null;
  const local = open ? projectDraft(useV2Store.getState()) : undefined;
  const busy = phase === "saving" || phase === "reading";
  const backup = () => {
    const state = useV2Store.getState(), w = state.workspace!;
    downloadJsonFile({ workspace_id: w.workspace_id, snapshot_id: w.snapshot_id, export_revision: state.exportRevision,
      ...projectDraft(state) }, w.workspace_id + "-draft.json");
  };
  return <Dialog.Root open={open} onOpenChange={value => { setOpen(value); setConfirm(false); }}>
    <Dialog.Trigger asChild>
      <button id="draft-sync" data-phase={phase} className="btn btn-surface btn-sm" aria-live="polite">
        {!storage && "仅内存 · "}{editing && phase === "saved" ? "未同步" : labels[phase]}
      </button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="rs-dialog-overlay" />
      <Dialog.Content id="draft-transfer" className="rs-dialog-content" aria-describedby={undefined}>
        <div className="rs-dialog-head">
          <Dialog.Title className="rs-dialog-title">草稿接续 · {labels[phase]}</Dialog.Title>
          <Dialog.Close className="btn btn-sm">返回</Dialog.Close>
        </div>
        <div className="rs-dialog-body" style={{ overflowWrap: "anywhere" }}>
          {phase === "conflict" && <p>两份草稿不同。同步已暂停，请先备份要保留的内容。</p>}
          {phase === "offline" && <p>主机暂时不可用。可以继续编辑，重连后再核对。</p>}
          {phase === "invalid" && <p>检查批注位置和内容，草稿不能超过 4 MiB。</p>}
          {phase === "stale" && <p>请先备份本地草稿，再刷新查看新稿。</p>}
          {remote?.submission && <p>{remote.confirmed ? "已确认提交 #" + remote.export_revision :
            "上次提交尚无回执。载入主机草稿后点击提交可重试，覆盖会放弃这次重试。"}</p>}
          <h3>本机</h3><Summary draft={local} />
          {remote && <><h3>主机 · 第 {remote.draft_revision} 次暂存</h3><Summary key={remote.draft_revision} draft={remote.draft} /></>}
        </div>
        <div className="rs-dialog-foot" style={{ flexWrap: "wrap" }}>
          <button className="btn btn-sm btn-surface" id="draft-backup" onClick={backup}>备份本机</button>
          {!busy && phase !== "stale" && <button className="btn btn-sm" id="draft-refresh" onClick={() => sync?.reconnect()}>重新核对</button>}
          {phase === "conflict" && remote?.draft && <button className="btn btn-sm btn-primary" id="draft-load"
            onClick={() => { sync?.load(); setOpen(false); }}>载入主机草稿</button>}
          {(phase === "conflict" || phase === "pending") && <button className="btn btn-sm btn-danger" id="draft-overwrite"
            onClick={() => { if (!confirm) return setConfirm(true); sync?.overwrite(); setOpen(false); }}>
            {confirm ? "确认用本机覆盖" : remote?.draft ? "使用本机" : "上传本机草稿"}</button>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
