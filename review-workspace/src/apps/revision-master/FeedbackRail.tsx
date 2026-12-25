import * as Tabs from "@radix-ui/react-tabs";
import { Check, MapPin, Pencil, Target, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  isCommentBlocked,
  isCommentUnlocated,
  isConfirmationBlocked,
  RM_CATEGORIES,
  RM_CATEGORY_NAMES,
  RM_DISP_LABELS,
  RM_STAGE_NAMES,
  rmRows,
} from "../../core/revision-master-contract";
import type { RMDispositionAction } from "../../core/types";
import { computeSectionRanges, formatStateValue, formatTargetLabel, shortCommentLabel, shortThreadLabel } from "./labels";
import { computeSelectedComments, resolveCurrentScope, resolveTargetScope, useRMStore } from "./store";

const DISP_ACTIONS: readonly RMDispositionAction[] = ["include", "adjust", "defer", "exclude"];

interface FeedbackRailProps {
  requestNoteRef: React.RefObject<HTMLTextAreaElement | null>;
  onJumpToAnchorBlock(blockId: string): void;
}

export function FeedbackRail({ requestNoteRef, onJumpToAnchorBlock }: FeedbackRailProps) {
  const workspace = useRMStore((s) => s.workspace);
  const indexes = useRMStore((s) => s.indexes);
  const stage = useRMStore((s) => s.stage);
  const selected = useRMStore((s) => s.selected);
  const selectedThread = useRMStore((s) => s.selectedThread);
  const feedbackTarget = useRMStore((s) => s.feedbackTarget);
  const tier2Tab = useRMStore((s) => s.tier2Tab);
  const draft = useRMStore((s) => s.draft);
  const confirmChecked = useRMStore((s) => s.confirmChecked);

  const setFeedbackTarget = useRMStore((s) => s.setFeedbackTarget);
  const setTier2Tab = useRMStore((s) => s.setTier2Tab);
  const saveDisposition = useRMStore((s) => s.saveDisposition);
  const addAnnotation = useRMStore((s) => s.addAnnotation);
  const updateAnnotation = useRMStore((s) => s.updateAnnotation);
  const deleteFeedback = useRMStore((s) => s.deleteFeedback);
  const saveOverallNote = useRMStore((s) => s.saveOverallNote);
  const requestFocusSwitch = useRMStore((s) => s.requestFocusSwitch);
  const setConfirmChecked = useRMStore((s) => s.setConfirmChecked);
  const confirmCurrentScope = useRMStore((s) => s.confirmCurrentScope);
  const revokeCurrentConfirmation = useRMStore((s) => s.revokeCurrentConfirmation);
  const toggleRoundSeen = useRMStore((s) => s.toggleRoundSeen);
  const openDocumentAt = useRMStore((s) => s.openDocumentAt);

  const [newNoteText, setNewNoteText] = useState("");
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [editingAnnText, setEditingAnnText] = useState("");

  const availableTargets = useMemo(() => {
    if (!workspace || !indexes) return [];
    const scope = resolveCurrentScope(workspace, indexes, stage);
    const raw = [
      `scope:${scope.scope_id}`,
      selected,
      ...workspace.scopes.filter((r) => r.kind !== "strategy").flatMap((r) => r.target_ids),
    ];
    return [...new Set(raw)].filter(
      (t) => resolveTargetScope(workspace, indexes, stage, t).target_ids.includes(t) || t.startsWith("scope:"),
    );
  }, [workspace, indexes, stage, selected]);

  if (!workspace || !indexes) return null;

  const scope = resolveCurrentScope(workspace, indexes, stage);
  const cid = computeSelectedComments(workspace, selected, selectedThread)[0] ?? null;
  const effectiveTarget = availableTargets.includes(feedbackTarget) ? feedbackTarget : `scope:${scope.scope_id}`;
  const currentDisp = draft.feedback.dispositions.find((r) => r.target_id === effectiveTarget);
  const currentOverall = draft.feedback.overall_note.find((r) => r.scope_id === scope.scope_id)?.note ?? "";
  const hasFocusReq = draft.feedback.focus_requests.some((r) => r.target_id === selected);
  const totalFeedbackCount = RM_CATEGORIES.reduce((sum, cat) => sum + draft.feedback[cat].length, 0);

  const agentState = cid
    ? isCommentBlocked(workspace, cid)
      ? "补材阻断"
      : isCommentUnlocated(workspace, cid)
        ? "未定位"
        : formatStateValue(rmRows(workspace, "atomic_comment_state", "comment_id", cid)[0]?.status)
    : "未知";

  const isConfirmed = draft.feedback.confirmations.some((r) => r.scope_id === scope.scope_id);
  const isBlocked = isConfirmationBlocked(workspace, scope, draft.feedback, indexes.scopesMap);
  const isRoundSeen = draft.feedback.seen.some((r) => r.scope_id === "round");
  const showFocusBanner = stage === "strategy" && cid !== workspace.context.active_comment_id;

  return (
    <div className="rm-right-scroll">
      <section className="rm-tier" aria-label="当前对象反馈">
        <div className="rm-tier-head">
          <div className="rs-row" style={{ gap: "6px" }}>
            <span className="rm-tier-title">对象处置</span>
            <span className="badge badge-warm" id="feedback-target">
              {stage === "round" ? shortThreadLabel(indexes.threadsMap, selectedThread) : shortCommentLabel(indexes.commentsMap, cid)}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            id="focus-request"
            disabled={!selected.startsWith("comment:")}
            onClick={() => requestFocusSwitch(selected)}
          >
            <Target size={12} aria-hidden="true" />
            <span>{hasFocusReq ? "已请求焦点" : "切换焦点"}</span>
          </button>
        </div>

        {showFocusBanner && (
          <div className="rm-alert-box is-warn" id="focus-note">
            <div style={{ flex: 1 }}>
              正在浏览 {shortCommentLabel(indexes.commentsMap, cid)}；执行焦点仍为{" "}
              {shortCommentLabel(indexes.commentsMap, workspace.context.active_comment_id)}。
            </div>
            <button type="button" className="btn btn-secondary btn-xs" onClick={() => requestFocusSwitch(selected)}>
              请求切换
            </button>
          </div>
        )}

        <div className="tri-state-legend" aria-label="三态状态">
          <div className="tri-box">
            <span className="tri-box-k">Agent</span>
            <span className="tri-box-v" id="tri-agent">
              {agentState}
            </span>
          </div>
          <div className="tri-box">
            <span className="tri-box-k">草稿</span>
            <span className="tri-box-v" id="tri-draft">
              {currentDisp ? (RM_DISP_LABELS[currentDisp.action] ?? currentDisp.action) : "未处置"}
            </span>
          </div>
          <div className="tri-box">
            <span className="tri-box-k">正式图谱</span>
            <span className="tri-box-v" id="tri-graph">
              {workspace.context.formal_status ?? "未知"}
            </span>
          </div>
        </div>

        <div className="disp-bar" id="rm-disp-bar" role="group" aria-label="当前对象草稿处置">
          {DISP_ACTIONS.map((action) => {
            const active = currentDisp?.action === action;
            return (
              <button
                key={action}
                type="button"
                className="disp-btn"
                data-disp={action}
                aria-pressed={active}
                onClick={() => {
                  const nextAction = active ? "" : action;
                  saveDisposition(effectiveTarget, nextAction, currentDisp?.note ?? "", false);
                  if (nextAction === "adjust") requestAnimationFrame(() => requestNoteRef.current?.focus());
                }}
              >
                {RM_DISP_LABELS[action]}
              </button>
            );
          })}
        </div>

        <div className="rm-field">
          <label htmlFor="request-note">意见与调整说明</label>
          <textarea
            ref={requestNoteRef}
            id="request-note"
            rows={3}
            placeholder="写明遗漏、证据问题或修改要求…"
            value={currentDisp?.note ?? ""}
            onChange={(event) => {
              const nextText = event.target.value;
              if (!nextText.trim()) {
                if (currentDisp?.action === "adjust") saveDisposition(effectiveTarget, "", "", true);
                else if (currentDisp) saveDisposition(effectiveTarget, currentDisp.action, "", true);
              } else {
                saveDisposition(effectiveTarget, currentDisp?.action ?? "defer", nextText, true);
              }
            }}
          />
        </div>
      </section>

      <section className="rm-tier" id="additional-feedback" aria-label="批注与记录">
        <Tabs.Root value={tier2Tab} onValueChange={(v) => setTier2Tab(v as "notes" | "overall" | "recorded")}>
          <Tabs.List className="mini-tabs-list" aria-label="辅助反馈标签">
            <Tabs.Trigger value="notes" id="tier2-tab-notes" className="mini-tab">
              对象批注
            </Tabs.Trigger>
            <Tabs.Trigger value="overall" id="tier2-tab-overall" className="mini-tab">
              整体说明
            </Tabs.Trigger>
            <Tabs.Trigger value="recorded" id="tier2-tab-recorded" className="mini-tab">
              已记录 ({totalFeedbackCount})
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="notes" style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div className="rm-field">
              <label htmlFor="target">反馈对象</label>
              <select
                className="select-compact"
                id="target"
                value={effectiveTarget}
                onChange={(event) => setFeedbackTarget(event.target.value)}
              >
                {availableTargets.map((t) => (
                  <option key={t} value={t}>
                    {formatTargetLabel(t, indexes.commentsMap, indexes.threadsMap, indexes.docsMap, indexes.scopesMap)}
                  </option>
                ))}
              </select>
            </div>
            <div className="rm-field">
              <label htmlFor="annotation-note">独立批注</label>
              <textarea
                id="annotation-note"
                rows={2}
                placeholder="输入对象级独立批注（稿件正文可直接划选批注）…"
                value={newNoteText}
                onChange={(event) => setNewNoteText(event.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              id="add-object-note"
              disabled={!newNoteText.trim()}
              onClick={() => {
                addAnnotation(effectiveTarget, newNoteText, null);
                setNewNoteText("");
              }}
            >
              添加对象批注
            </button>
          </Tabs.Content>

          <Tabs.Content value="overall" style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div className="rm-field">
              <label htmlFor="overall">本阶段整体说明</label>
              <textarea
                id="overall"
                rows={3}
                placeholder="填写本阶段总体评价或全局要求…"
                value={currentOverall}
                onChange={(event) => saveOverallNote(event.target.value, true)}
              />
            </div>
          </Tabs.Content>

          <Tabs.Content value="recorded" style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div id="feedback-list" className="rm-recorded-list">
              {totalFeedbackCount === 0 ? (
                <div className="rs-muted">尚无已记录的反馈条目。</div>
              ) : (
                RM_CATEGORIES.flatMap((category) =>
                  draft.feedback[category].map((row) => {
                    const isEditing = category === "annotations" && editingAnnId === row.feedback_id;
                    const anchor = category === "annotations" ? (row as { anchor?: { block_id: string; exact_quote: string } | null }).anchor : null;
                    const action = category === "dispositions" ? (row as { action?: string }).action : null;
                    return (
                      <div key={row.feedback_id} className="feedback-row">
                        <div className="rs-row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                          <strong>
                            {RM_CATEGORY_NAMES[category]} ·{" "}
                            {formatTargetLabel(row.target_id, indexes.commentsMap, indexes.threadsMap, indexes.docsMap, indexes.scopesMap)}
                          </strong>
                          {action && <span className="badge badge-agent">{RM_DISP_LABELS[action] ?? action}</span>}
                        </div>
                        {anchor && <div className="rs-meta">所指：{anchor.exact_quote}</div>}

                        {isEditing ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            <textarea
                              rows={2}
                              aria-label="编辑批注内容"
                              value={editingAnnText}
                              onChange={(e) => setEditingAnnText(e.target.value)}
                              onKeyDown={(e) => {
                                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                                  e.preventDefault();
                                  updateAnnotation(row.feedback_id, editingAnnText);
                                  setEditingAnnId(null);
                                } else if (e.key === "Escape") {
                                  setEditingAnnId(null);
                                }
                              }}
                            />
                            <div className="rs-row" style={{ justifyContent: "flex-end", gap: "4px" }}>
                              <button type="button" className="btn btn-secondary btn-xs" onClick={() => setEditingAnnId(null)}>
                                <X size={12} /> 取消
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                disabled={!editingAnnText.trim()}
                                onClick={() => {
                                  updateAnnotation(row.feedback_id, editingAnnText);
                                  setEditingAnnId(null);
                                }}
                              >
                                <Check size={12} /> 保存
                              </button>
                            </div>
                          </div>
                        ) : (
                          row.note && <div className="field-note">{row.note}</div>
                        )}

                        {!isEditing && (
                          <div className="rs-row" style={{ gap: "4px", flexWrap: "wrap" }}>
                            {category === "annotations" && (
                              <button
                                type="button"
                                className="btn btn-surface btn-xs"
                                onClick={() => {
                                  setEditingAnnId(row.feedback_id);
                                  setEditingAnnText(row.note);
                                }}
                              >
                                <Pencil size={11} /> 编辑
                              </button>
                            )}
                            {anchor && (
                              <button
                                type="button"
                                className="btn btn-surface btn-xs"
                                onClick={() => {
                                  const doc = workspace.documents.find((d) => d.blocks.some((b) => b.id === anchor.block_id));
                                  if (doc) {
                                    const idx = doc.blocks.findIndex((b) => b.id === anchor.block_id);
                                    const range = computeSectionRanges(doc).find((r) => idx >= r.start && idx < r.end);
                                    openDocumentAt(doc.document_id, range?.start ?? 0);
                                    requestAnimationFrame(() => onJumpToAnchorBlock(anchor.block_id));
                                  }
                                }}
                              >
                                <MapPin size={11} /> 定位
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              onClick={() => deleteFeedback(category, row.feedback_id)}
                            >
                              <Trash2 size={11} /> 删除
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  }),
                )
              )}
            </div>
            <div className="rs-meta" id="draft-status">
              共 {totalFeedbackCount} 条本地反馈 · 已导出 {draft.export_revision} 次
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </section>

      <section
        className={`rm-tier${stage !== "round" ? " is-confirm-tier" : ""}${isConfirmed && !isBlocked ? " is-confirmed" : ""}`}
        id="confirm-tier"
        aria-label="范围确认"
      >
        <div id="confirm-area" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {stage === "round" ? (
            <>
              <div className="rm-tier-head">
                <span className="rm-tier-title">本轮查阅标记</span>
                <span className={`badge ${isRoundSeen ? "badge-success" : "badge-muted"}`}>
                  {isRoundSeen ? "已看完" : "未标记"}
                </span>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${isRoundSeen ? "btn-secondary" : "btn-primary"}`}
                onClick={toggleRoundSeen}
              >
                {isRoundSeen ? "取消本轮看完标记" : "标记本轮已看完"}
              </button>
            </>
          ) : stage === "strategy" && scope.kind !== "strategy" ? (
            <div className="rm-alert-box is-warn">执行焦点未知，请交给 Agent 核对当前策略候选。</div>
          ) : (
            <>
              <div className="rm-tier-head">
                <span className="rm-tier-title">范围确认 · {RM_STAGE_NAMES[stage]}</span>
                <span className={`badge ${isConfirmed ? "badge-success" : isBlocked ? "badge-danger" : "badge-warn"}`}>
                  {isConfirmed ? "已确认" : isBlocked ? "存在阻断" : "待确认"}
                </span>
              </div>

              {isConfirmed ? (
                <div className="rs-row" style={{ justifyContent: "space-between" }}>
                  <span className="badge badge-success">已记录范围确认（{scope.target_ids.length} 项）</span>
                  <button type="button" className="btn btn-surface btn-xs" onClick={revokeCurrentConfirmation}>
                    撤回确认
                  </button>
                </div>
              ) : isBlocked ? (
                <>
                  <div className="rm-alert-box is-warn">存在未决反馈、需调整项或补材阻断，暂不可确认。</div>
                  <button type="button" className="btn btn-primary btn-sm" disabled>
                    确认{RM_STAGE_NAMES[stage]}范围
                  </button>
                </>
              ) : (
                <>
                  <label className="confirm-check-row">
                    <input
                      type="checkbox"
                      checked={Boolean(confirmChecked[scope.scope_id])}
                      onChange={(e) => setConfirmChecked(scope.scope_id, e.target.checked)}
                    />
                    <span>
                      已核对完整{RM_STAGE_NAMES[stage]}候选（{scope.target_ids.length} 项）及依赖，显式确认本范围建议
                    </span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!confirmChecked[scope.scope_id]}
                    onClick={confirmCurrentScope}
                  >
                    确认{RM_STAGE_NAMES[stage]}范围
                  </button>
                </>
              )}
            </>
          )}
        </div>
        <div className="gate-disclaimer">工作台仅导出本机建议；正式 Gate / Decision 请在对话中单独确认。</div>
      </section>
    </div>
  );
}
