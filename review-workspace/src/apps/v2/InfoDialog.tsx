import * as Dialog from "@radix-ui/react-dialog";
import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "../../kit/ConfirmDialog";
import { useV2Store } from "./store";

const FORMAT_LABEL: Record<string, string> = {
  markdown: "Markdown",
  quarto: "Quarto",
  latex: "LaTeX",
  "latex-project": "LaTeX 项目",
  plain: "纯文本",
  qmd: "Quarto",
  html: "HTML",
  docx: "Word",
  pdf: "PDF",
};

interface InfoDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
}

export function InfoDialog({ open, onOpenChange }: InfoDialogProps) {
  const workspace = useV2Store((s) => s.workspace);
  const exportRevision = useV2Store((s) => s.exportRevision);
  const clearDraft = useV2Store((s) => s.clearDraft);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!workspace) return null;

  const bridge = window.researchspecReviewSession;
  const formalLabel =
    workspace.workflow.formal_action === "gate"
      ? "Gate 建议"
      : workspace.workflow.formal_action === "decision"
        ? "Decision 建议"
        : "咨询性审阅";

  return (
    <>
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="rs-dialog-overlay" />
          <Dialog.Content id="info" className="rs-dialog-content" aria-describedby={undefined}>
            <div className="rs-dialog-head">
              <Dialog.Title className="rs-dialog-title">审阅信息</Dialog.Title>
              <Dialog.Close asChild>
                <button type="button" className="icon-btn" id="closeInfo" aria-label="关闭">
                  <X size={15} />
                </button>
              </Dialog.Close>
            </div>
            <div className="rs-dialog-body" style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "13px" }}>
              <div>
                {workspace.manuscript && (
                  <div style={{ marginBottom: 10 }}>
                    <div className="rs-meta">稿件标识 · {workspace.manuscript.origin === "spec" ? "项目规格" : "独立稿件"}</div>
                    <code style={{ userSelect: "all", overflowWrap: "anywhere" }}>{workspace.manuscript.manuscript_id}</code>
                  </div>
                )}
                <div className="rs-meta">冻结快照</div>
                <div>
                  <code>{workspace.snapshot_id}</code> · 已导出 {exportRevision} 次
                </div>
                {workspace.round && (
                  <div style={{ marginTop: 10 }}>
                    <div className="rs-meta">审阅版本</div>
                    <div>
                      第 {workspace.round.ordinal} 版 · {workspace.round.parent_edition_id ? "承接上一版" : "首版"} · 依据{" "}
                      {workspace.round.submissions.length} 次提交
                    </div>
                    <div className="rs-meta">
                      系列 <code>{workspace.round.series_id}</code> · 版次 <code>{workspace.round.edition_id}</code>
                    </div>
                  </div>
                )}
              </div>
              <div>
                <div className="rs-meta">源稿与协议</div>
                <div>
                  {FORMAT_LABEL[workspace.source.format] ?? workspace.source.format} · <code>{workspace.source.entry_path}</code> ·{" "}
                  {workspace.adapter}
                </div>
              </div>
              <div>
                <div className="rs-meta">工作流上下文</div>
                <div>{workspace.workflow.selector ? `${formalLabel} · ${workspace.workflow.selector}` : formalLabel}</div>
              </div>
              <div>
                <div className="rs-meta">会话与回传</div>
                <div>
                  {bridge
                    ? `${window.location.hostname === "127.0.0.1" ? "本机会话" : "局域网会话"} · ${bridge.resultPath}`
                    : "离线审阅 · 请下载备用结果交回 Agent"}
                </div>
              </div>
            </div>
            <div className="rs-dialog-foot" style={{ justifyContent: "space-between" }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                id="clear"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>清除本地草稿</span>
              </button>
              <Dialog.Close asChild>
                <button type="button" className="btn btn-secondary btn-sm">
                  关闭
                </button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="清除本地草稿？"
        description="将清空当前快照在本浏览器中保存的全部批注与处置记录；已提交或已导出的文件不受影响。"
        confirmLabel="清除草稿"
        danger
        onConfirm={() => {
          clearDraft();
          onOpenChange(false);
        }}
      />
    </>
  );
}
