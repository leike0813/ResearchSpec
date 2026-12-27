import { ChevronDown, ChevronUp, MapPin, MessageCircle, Pencil, Sparkles, Trash2 } from "lucide-react";
import { memo, useEffect, useRef } from "react";
import type { ItemDecisionDraft, ReviewAdapter, ReviewDisposition, UserComment } from "../../core/types";
import type { UnifiedReviewEntry } from "./store";

const DISPOSITION_LABEL: Record<ReviewDisposition, string> = {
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
}: AnnotationCardProps) {
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const prevDispRef = useRef<ReviewDisposition | undefined>(decision?.disposition);
  const isAgent = entry.origin === "agent";
  const detailsOpen = isExpanded || isActive;

  useEffect(() => {
    if (decision?.disposition === "revise" && prevDispRef.current !== "revise" && detailsOpen) {
      requestAnimationFrame(() => noteRef.current?.focus());
    }
    prevDispRef.current = decision?.disposition;
  }, [decision?.disposition, detailsOpen]);

  const dispKey = decision?.disposition ?? "pending";
  const meta = entry.item?.metadata ?? {};

  return (
    <article
      className={`card ${isAgent ? "agent" : "user"}${isActive ? " active" : ""}${entry.location ? "" : " is-unlocated"}`}
      data-card-id={entry.id}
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
          {isAgent ? (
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
          {!entry.location && <span className="badge badge-warn">未定位</span>}
          {sideLabel && <span className="badge badge-warm">{sideLabel}</span>}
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
          {!isAgent && entry.comment && (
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
      {onDiscuss && entry.location && <button type="button" className="btn btn-xs discuss-card" onClick={() => onDiscuss(entry)}>
        <MessageCircle size={12} aria-hidden="true" /> 发起讨论
      </button>}
    </article>
  );
});
