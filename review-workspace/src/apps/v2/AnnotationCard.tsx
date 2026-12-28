import { AlertTriangle, ChevronDown, ChevronUp, MapPin, MessageCircle, Pencil, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { memo, useEffect, useRef } from "react";
import type { Assessment, RoundIssue } from "../../../../src/review-workspace/round-contract";
import type { ItemDecisionDraft, ReviewAdapter, ReviewDisposition, UserComment } from "../../core/types";
import {
  describeAssessment,
  RESPONSE_ACTION_LABEL,
  RESPONSE_CHANGE_LABEL,
  ROUND_STATE_BADGE,
  ROUND_STATE_LABEL,
  sameAssessment,
} from "./round";
import type { UnifiedReviewEntry } from "./store";

export const DISPOSITION_LABEL: Record<ReviewDisposition, string> = {
  pending: "待处理",
  include: "采用",
  exclude: "不采用",
  revise: "需调整",
  defer: "暂缓",
};

const DISPOSITION_BADGE: Record<ReviewDisposition, string> = {
  pending: "badge-muted",
  include: "badge-success",
  exclude: "badge-danger",
  revise: "badge-agent",
  defer: "badge-warn",
};

const DISP_ACTIONS: readonly ReviewDisposition[] = ["include", "exclude", "revise", "defer"];

interface AnnotationCardProps {
  entry: UnifiedReviewEntry;
  adapter: ReviewAdapter;
  sectionLabel: string;
  sideLabel: string;
  isActive: boolean;
  isExpanded: boolean;
  decision?: ItemDecisionDraft;
  onActivate(id: string): void;
  onDiscuss?: (entry: UnifiedReviewEntry) => void;
  onToggleExpand(id: string): void;
  onDisposition(itemId: string, disp: ReviewDisposition): void;
  onNoteChange(itemId: string, note: string): void;
  onProposedChange(itemId: string, proposed: string | null): void;
  onEditComment(comment: UserComment): void;
  onDeleteComment(commentId: string): void;
  onAssessment(issueId: string, decision: Assessment["decision"] | null): void;
  onAssessmentReason(issueId: string, reason: string): void;
  onRevertAssessment(issueId: string): void;
}

export function RoundAnswer({ issue, expanded }: { issue: RoundIssue; expanded: boolean }) {
  const { response } = issue;
  if (!response) return <p className="kind-note">{issue.state === "withdrawn" ? "该意见已撤回。" : "尚未收到处理说明。"}</p>;
  return <>
    <div className="round-response-meta">
      {RESPONSE_ACTION_LABEL[response.action]}{response.change !== "none" && " · " + RESPONSE_CHANGE_LABEL[response.change]}
    </div>
    <p className="card-body round-explanation">{response.explanation}</p>
    {response.missing && <div className="round-warning" role="note">
      <AlertTriangle size={12} aria-hidden="true" />
      <span>证据不足，{response.missing}。可退回补证。</span>
    </div>}
    {expanded && (response.before || response.after) && (
      <div className="ann-evidence-box round-evidence-box">
        {(["before", "after"] as const).map(side => response[side] && (
          <div className="round-evidence-item" key={side}>
            <span className="round-evidence-label">{side === "before" ? "原稿" : "修订稿"}</span>
            <span className="round-evidence-quote">{response[side].quote}</span>
          </div>
        ))}
      </div>
    )}
  </>;
}

export const AnnotationCard = memo(function AnnotationCard({
  entry,
  adapter,
  sectionLabel,
  sideLabel,
  isActive,
  isExpanded,
  decision,
  onActivate,
  onDiscuss,
  onToggleExpand,
  onDisposition,
  onNoteChange,
  onProposedChange,
  onEditComment,
  onDeleteComment,
  onAssessment,
  onAssessmentReason,
  onRevertAssessment,
}: AnnotationCardProps) {
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const prevDispRef = useRef<ReviewDisposition | undefined>(decision?.disposition);
  const isAgent = entry.origin === "agent";
  const isRound = entry.origin === "round" && Boolean(entry.round);
  const round = entry.round;
  const detailsOpen = isExpanded || isActive;

  useEffect(() => {
    if (decision?.disposition === "revise" && prevDispRef.current !== "revise" && detailsOpen) {
      requestAnimationFrame(() => noteRef.current?.focus());
    }
    prevDispRef.current = decision?.disposition;
  }, [decision?.disposition, detailsOpen]);

  const dispKey = decision?.disposition ?? "pending";
  const meta = entry.item?.metadata ?? {};
  const changedFromSubmitted = Boolean(
    round?.assessment && round.lastSubmitted && !sameAssessment(round.assessment, round.lastSubmitted),
  );
  const canRevert = Boolean(
    round?.assessment && (!round.lastSubmitted || !sameAssessment(round.assessment, round.lastSubmitted)),
  );
  const response = round?.response;


  return (
    <article
      className={`card ${isRound ? "round" : isAgent ? "agent" : "user"}${isActive ? " active" : ""}${entry.location ? "" : " is-unlocated"}${round?.state === "withdrawn" ? " is-withdrawn" : ""}`}
      data-card-id={entry.id}
      data-round-issue={isRound ? entry.id : undefined}
      data-round-state={round?.state}
      tabIndex={0}
      aria-current={isActive ? "true" : undefined}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onActivate(entry.id);
        }
      }}
      onClick={(event) => {
        if ((event.target as Element).closest("button, input, textarea, select, summary, label")) return;
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) return;
        onActivate(entry.id);
      }}
    >
      <div className="cardtop">
        <div className="card-badges">
          {isRound && round ? (
            <>
              <span className="badge badge-warm">第 {round.ordinal} 版</span>
              <span className={`badge ${ROUND_STATE_BADGE[round.state]}`}>{ROUND_STATE_LABEL[round.state]}</span>
            </>
          ) : isAgent ? (
            <>
              <span className="badge badge-agent">
                <Sparkles size={11} aria-hidden="true" />
                <span>Agent</span>
              </span>
              <span className={`badge ${DISPOSITION_BADGE[dispKey]}`}>{DISPOSITION_LABEL[dispKey]}</span>
            </>
          ) : (
            <span className="badge badge-user">我的批注</span>
          )}
          {!entry.location && <span className="badge badge-warn">{isRound ? "无位置" : "未定位"}</span>}
          {!isRound && sideLabel && <span className="badge badge-warm">{sideLabel}</span>}
        </div>

        <div className="card-actions">
          {entry.location && (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              title="定位到正文"
              onClick={(event) => {
                event.stopPropagation();
                onActivate(entry.id);
              }}
            >
              <MapPin size={11} aria-hidden="true" />
              <span className="rs-truncate" style={{ maxWidth: "92px" }}>
                {sectionLabel || "定位"}
              </span>
            </button>
          )}
          {entry.origin === "user" && entry.comment && (
            <>
              <button
                type="button"
                className="icon-btn icon-btn-xs"
                title="编辑批注"
                aria-label="编辑批注"
                onClick={(event) => {
                  event.stopPropagation();
                  onEditComment(entry.comment!);
                }}
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-xs"
                title="删除批注"
                aria-label="删除批注"
                onClick={(event) => {
                  event.stopPropagation();
                  onDeleteComment(entry.id);
                }}
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
          <button
            type="button"
            className="expand icon-btn icon-btn-xs"
            aria-expanded={detailsOpen}
            title={detailsOpen ? "收起详情" : "展开详情"}
            onClick={(event) => {
              event.stopPropagation();
              onToggleExpand(entry.id);
            }}
          >
            {detailsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {isRound && round ? (
        <>
          <div className="round-meta">
            <span>原意见 {round.issue.origin.comment_id}</span>
            {round.issue.origin.side && <span> · {round.issue.origin.side}</span>}
            {(sectionLabel || round.sectionLabel) && <span> · {sectionLabel || round.sectionLabel}</span>}
            {round.issue.revision > 1 && <span> · 修订 {round.issue.revision}</span>}
          </div>
          <blockquote className={detailsOpen ? undefined : "rs-clamp-2"}>{round.issue.origin.quote || "（无原选文）"}</blockquote>
          <p className="card-body">{round.issue.body || "（无意见正文）"}</p>
          {round.issue.reason?.trim() && <div className="ann-note-preview">理由：{round.issue.reason.trim()}</div>}

          <RoundAnswer issue={round.issue} expanded={detailsOpen} />

          {round.issue.state === "awaiting" && response && (
            <div className="round-assess" role="group" aria-label="跨轮意见核对" data-assess-group={round.issue.issue_id}>
              <div className="disp-bar round-assess-bar">
                <button
                  type="button"
                  className="disp-btn"
                  data-disp="resolve"
                  data-assess="resolve"
                  aria-pressed={round.assessment?.decision === "resolve"}
                  disabled={!round.canResolve}
                  title={round.canResolve ? "确认解决" : "证据不足，不能确认解决"}
                  onClick={(event) => {
                    event.stopPropagation();
                    onAssessment(round.issue.issue_id, "resolve");
                  }}
                >
                  确认解决
                </button>
                <button
                  type="button"
                  className="disp-btn"
                  data-disp="return"
                  data-assess="return"
                  aria-pressed={round.assessment?.decision === "return"}
                  title="退回修改"
                  onClick={(event) => {
                    event.stopPropagation();
                    onAssessment(round.issue.issue_id, "return");
                  }}
                >
                  退回修改
                </button>
              </div>
              {round.lastSubmitted && (
                <div className="round-last-submitted">上次已提交：{describeAssessment(round.lastSubmitted)}</div>
              )}
              {round.lastSubmitted && sameAssessment(round.assessment, round.lastSubmitted) && (
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => onAssessment(round.issue.issue_id, null)}>
                  撤回上次判断
                </button>
              )}
              {round.assessment && (
                <>
                  <label htmlFor={`assess-reason-${round.issue.issue_id}`}>
                    {round.assessment.decision === "return" ? "退回原因（必填）" : "确认说明（可选）"}
                  </label>
                  <textarea
                    id={`assess-reason-${round.issue.issue_id}`}
                    data-assess-reason={round.issue.issue_id}
                    rows={2}
                    aria-label="核对说明"
                    placeholder={round.assessment.decision === "return" ? "填写退回原因…" : "可选：说明确认依据…"}
                    value={round.assessment.reason}
                    onChange={(event) => onAssessmentReason(round.issue.issue_id, event.target.value)}
                  />
                  {round.assessment.decision === "return" && !round.assessment.reason.trim() && (
                    <div className="kind-note">退回需填写原因后才能提交。</div>
                  )}
                  {canRevert && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs round-revert"
                      data-assess="revert"
                      onClick={(event) => {
                        event.stopPropagation();
                        onRevertAssessment(round.issue.issue_id);
                      }}
                    >
                      <RotateCcw size={11} aria-hidden="true" />
                      <span>{round.lastSubmitted ? "恢复上次判断" : "撤销核对"}</span>
                    </button>
                  )}
                  {changedFromSubmitted && <div className="round-correction-hint">本次更正将在提交前确认。</div>}
                </>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {isAgent && <div className="card-title">{entry.title}</div>}

          <blockquote className={detailsOpen ? undefined : "rs-clamp-2"}>{entry.quote || "（无选文）"}</blockquote>

          {(!isAgent || entry.body !== entry.title) && <p className="card-body">{entry.body || "待填写批注正文"}</p>}

          {isAgent && decision && entry.item && (
            <>
              <div className="disp-bar" role="group" aria-label="Agent 审阅项处置">
                {DISP_ACTIONS.map((value) => {
                  const selected = value === decision.disposition;
                  return (
                    <button
                      key={value}
                      type="button"
                      className={`disp-btn${value === "include" ? " accept" : ""}${selected ? " selected" : ""}`}
                      data-disp={value}
                      aria-pressed={selected}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDisposition(entry.id, value);
                      }}
                    >
                      {DISPOSITION_LABEL[value]}
                    </button>
                  );
                })}
              </div>

              {!detailsOpen && decision.note.trim() && <div className="ann-note-preview">备注：{decision.note.trim()}</div>}

              {detailsOpen && (
                <div className="ann-evidence-box">
                  <p>理由：{entry.item.recommendation.rationale}</p>
                  <p>风险：{entry.item.recommendation.risk}</p>
                  {entry.item.recommendation.proposed_text && (
                    <div className="ann-suggestion">建议文本：{entry.item.recommendation.proposed_text}</div>
                  )}
                  {adapter === "paper-humanizer" && (
                    <>
                      {typeof meta.plan_summary === "string" && meta.plan_summary && <p>方案摘要：{meta.plan_summary}</p>}
                      {Array.isArray(meta.user_constraints) && meta.user_constraints.length > 0 && (
                        <p>用户约束：{meta.user_constraints.map(String).join("；")}</p>
                      )}
                      {Array.isArray(meta.preservation_constraints) && meta.preservation_constraints.length > 0 && (
                        <p>保留约束：{meta.preservation_constraints.map(String).join("；")}</p>
                      )}
                      {typeof meta.recommendation === "string" && meta.recommendation && (
                        <span className="rs-meta">方案建议：{meta.recommendation}</span>
                      )}
                    </>
                  )}
                  {!entry.location && <p className="kind-note">未定位到正文具体段落，仍可记录处置意见。</p>}
                  <label htmlFor={`note-${entry.id}`}>补充说明</label>
                  <textarea
                    ref={noteRef}
                    id={`note-${entry.id}`}
                    rows={2}
                    aria-label="给 Agent 的说明"
                    placeholder="填写处理理由或调整要求…"
                    value={decision.note}
                    onChange={(event) => onNoteChange(entry.id, event.target.value)}
                  />
                  <label htmlFor={`prop-${entry.id}`}>建议修改文本</label>
                  <textarea
                    id={`prop-${entry.id}`}
                    rows={2}
                    aria-label="建议修改文本"
                    placeholder="可选：直接写明期望替代表述…"
                    value={decision.proposed_text ?? ""}
                    onChange={(event) => onProposedChange(entry.id, event.target.value || null)}
                  />
                </div>
              )}
            </>
          )}
        </>
      )}
      {!isRound && onDiscuss && entry.location && (
        <button type="button" className="btn btn-xs discuss-card" onClick={() => onDiscuss(entry)}>
          <MessageCircle size={12} aria-hidden="true" /> 发起讨论
        </button>
      )}
    </article>
  );
});
