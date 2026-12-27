import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Assessment, IssueState, RoundIssue } from "../../../../src/review-workspace/round-contract";
import {
  assessmentCorrections,
  ASSESSMENT_LABEL,
  countRoundStates,
  describeAssessment,
  ROUND_STATE_BADGE,
  ROUND_STATE_LABEL,
  stateForIssue,
} from "./round";
import { RoundAnswer } from "./AnnotationCard";
import { resolveUserLocation, useV2Store } from "./store";

interface PreviewItem {
  id: string;
  kind: "comment" | "issue";
  body: string;
  quote: string;
  section: string;
  unlocated: boolean;
  state?: IssueState;
  issue?: RoundIssue;
  assessment?: Assessment;
  lastSubmitted?: Assessment;
}

interface RoundSubmissionPreviewProps {
  mode: "submit" | "download" | null;
  onOpenChange(open: boolean): void;
  onCorrect(id: string | null): void;
}

export function RoundSubmissionPreview({ mode, onOpenChange, onCorrect }: RoundSubmissionPreviewProps) {
  const workspace = useV2Store((s) => s.workspace);
  const indexes = useV2Store((s) => s.indexes);
  const comments = useV2Store((s) => s.comments);
  const assessments = useV2Store((s) => s.assessments);
  const lastSubmitted = useV2Store((s) => s.lastSubmittedAssessments);
  const submitting = useV2Store((s) => s.submitting);
  const [confirmed, setConfirmed] = useState(false);

  const round = workspace?.round;
  useEffect(() => {
    setConfirmed(false);
  }, [mode, round?.edition_id]);

  const corrections = useMemo(
    () => (round ? assessmentCorrections(round, assessments, lastSubmitted) : []),
    [round, assessments, lastSubmitted],
  );

  const counts = useMemo(
    () => (round ? countRoundStates(round, assessments) : null),
    [round, assessments],
  );

  const groups = useMemo(() => {
    if (!workspace || !round) return [];
    const map = new Map<string, PreviewItem[]>();
    const add = (section: string, item: PreviewItem) => {
      const bucket = map.get(section);
      if (bucket) bucket.push(item);
      else map.set(section, [item]);
    };
    for (const comment of comments) {
      const loc = resolveUserLocation(comment, workspace);
      const headingId = loc && indexes ? (indexes.sections.get(loc.blockId) ?? null) : null;
      const section = headingId && indexes ? (indexes.blockMap.get(headingId)?.text ?? "") : "";
      add(section || "无位置项", {
        id: comment.comment_id,
        kind: "comment",
        body: comment.body,
        quote: comment.anchor.exact_quote,
        section: section || "无位置项",
        unlocated: !loc,
      });
    }
    for (const issue of round.issues) {
      const section = issue.section?.trim() || "无位置项";
      add(section, {
        id: issue.issue_id,
        kind: "issue",
        body: issue.body,
        quote: issue.origin.quote,
        section,
        unlocated: !issue.response?.after || issue.response.target_id !== round.edition_id,
        state: stateForIssue(round, issue, assessments[issue.issue_id]),
        issue,
        assessment: assessments[issue.issue_id],
        lastSubmitted: lastSubmitted[issue.issue_id],
      });
    }
    const list = Array.from(map.entries()).map(([title, items]) => ({ title, items }));
    const unlocated = list.filter((group) => group.title === "无位置项");
    return [...list.filter((group) => group.title !== "无位置项"), ...unlocated];
  }, [workspace, round, indexes, comments, assessments, lastSubmitted]);

  if (!mode || !workspace || !round || !counts) return null;

  const items = groups.flatMap((group) => group.items);
  const unlocatedCount = items.filter((item) => item.unlocated).length;
  const firstTarget =
    corrections[0]?.issue.issue_id ??
    items.find((item) => item.issue?.state === "awaiting")?.id ??
    items[0]?.id ??
    null;

  const confirm = async () => {
    const store = useV2Store.getState();
    const ok = mode === "submit" ? await store.submitResult() : store.downloadResult();
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog.Root open onOpenChange={(next) => { if (!next && !submitting) onOpenChange(false); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="rs-dialog-overlay" />
        <Dialog.Content
          id="round-preview"
          data-preview-mode={mode}
          className="rs-dialog-content rs-preview-dialog"
          aria-describedby={undefined}
        >
          <div className="rs-dialog-head">
            <Dialog.Title className="rs-dialog-title">
              {mode === "submit" ? "提交前预览" : "备用下载前预览"}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="icon-btn" id="preview-close" aria-label="关闭">
                <X size={15} />
              </button>
            </Dialog.Close>
          </div>

          <div className="rs-dialog-body preview-body">
            <div className="preview-summary" id="preview-summary">
              <span>第 {round.ordinal} 版</span>
              <span>新增批注 {comments.length}</span>
              <span>待处理 {counts.pending}</span>
              <span>待确认 {counts.awaiting}</span>
              <span>已解决 {counts.resolved}</span>
              <span>需再改 {counts.rework}</span>
              <span>已撤回 {counts.withdrawn}</span>
              <span>无位置项 {unlocatedCount}</span>
            </div>

            {corrections.length > 0 && (
              <div className="preview-corrections" id="preview-corrections">
                <div className="preview-corrections-title">
                  <AlertTriangle size={13} aria-hidden="true" />
                  <span>更正上次已提交判断（{corrections.length} 项）</span>
                </div>
                <ul>
                  {corrections.map(({ issue, previous, current }) => (
                    <li key={issue.issue_id}>
                      <div className="rs-truncate">{issue.body}</div>
                      <div className="rs-meta">
                        上次：{describeAssessment(previous)} → 本次：{describeAssessment(current)}
                      </div>
                    </li>
                  ))}
                </ul>
                <label className="preview-confirm-row" htmlFor="preview-confirm-corrections">
                  <input
                    id="preview-confirm-corrections"
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                  />
                  <span>我已核对以上更正，确认更新上次已提交判断</span>
                </label>
              </div>
            )}

            {groups.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">本次没有需要交接的内容</div>
              </div>
            ) : (
              groups.map((group) => (
                <section key={group.title} className="preview-section" data-preview-section={group.title}>
                  <h3>
                    <span>{group.title}</span>
                    <span className="badge badge-muted">{group.items.length}</span>
                  </h3>
                  {group.items.map((item) => (
                    <details
                      key={item.id}
                      className="preview-item"
                      data-preview-item={item.id}
                      data-preview-kind={item.kind}
                    >
                      <summary>
                        {item.kind === "issue" && item.state ? (
                          <span className={`badge ${ROUND_STATE_BADGE[item.state]}`}>{ROUND_STATE_LABEL[item.state]}</span>
                        ) : (
                          <span className="badge badge-user">新增批注</span>
                        )}
                        <span className="rs-truncate preview-item-title">{item.body || item.quote}</span>
                      </summary>
                      <div className="preview-item-body">
                        <p className="card-body">{item.body || "（无正文）"}</p>
                        {item.quote && <blockquote>{item.quote}</blockquote>}
                        {item.kind === "issue" && item.issue && (
                          <>
                            <div className="round-meta">
                              <span>原意见 {item.issue.origin.comment_id}</span>
                              {item.issue.origin.side && <span> · {item.issue.origin.side}</span>}
                              <span> · {item.section}</span>
                              {item.issue.revision > 1 && <span> · 修订 {item.issue.revision}</span>}
                            </div>
                            {item.issue.reason?.trim() && (
                              <div className="ann-note-preview">理由：{item.issue.reason.trim()}</div>
                            )}
                            <RoundAnswer issue={item.issue} expanded />
                            {item.assessment && (
                              <div className="round-last-submitted">
                                本次核对：{ASSESSMENT_LABEL[item.assessment.decision]}
                                {item.assessment.reason.trim() && `（${item.assessment.reason.trim()}）`}
                              </div>
                            )}
                            {item.lastSubmitted && (
                              <div className="round-last-submitted">
                                上次已提交：{describeAssessment(item.lastSubmitted)}
                              </div>
                            )}
                          </>
                        )}
                        {item.issue?.state === "awaiting" && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            data-preview-correct-item={item.id}
                            onClick={() => onCorrect(item.id)}
                          >
                            更正此项
                          </button>
                        )}
                      </div>
                    </details>
                  ))}
                </section>
              ))
            )}
          </div>

          <div className="rs-dialog-foot preview-foot">
            <button type="button" className="btn btn-secondary btn-sm" id="preview-cancel" onClick={() => onOpenChange(false)}>
              取消
            </button>
            <button type="button" className="btn btn-surface btn-sm" id="preview-correct" onClick={() => onCorrect(firstTarget)}>
              返回更正
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              id="preview-confirm"
              disabled={submitting || (corrections.length > 0 && !confirmed)}
              onClick={() => void confirm()}
            >
              {submitting
                ? "提交中…"
                : mode === "submit"
                  ? corrections.length > 0 ? "确认更正并提交" : "确认提交"
                  : corrections.length > 0 ? "确认更正并下载" : "确认下载"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
