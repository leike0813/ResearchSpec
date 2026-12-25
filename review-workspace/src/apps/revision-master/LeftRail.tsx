import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { isCommentBlocked, isCommentUnlocated, RM_DISP_LABELS, rmRows } from "../../core/revision-master-contract";
import { formatStateValue, shortCommentLabel, shortThreadLabel } from "./labels";
import { useRMStore } from "./store";

interface LeftRailProps {
  onSelectObject(): void;
  onOpenDocument(docId: string): void;
}

export function LeftRail({ onSelectObject, onOpenDocument }: LeftRailProps) {
  const workspace = useRMStore((s) => s.workspace);
  const indexes = useRMStore((s) => s.indexes);
  const selected = useRMStore((s) => s.selected);
  const selectedThread = useRMStore((s) => s.selectedThread);
  const leftTab = useRMStore((s) => s.leftTab);
  const searchQuery = useRMStore((s) => s.searchQuery);
  const reviewerFilter = useRMStore((s) => s.reviewerFilter);
  const statusFilter = useRMStore((s) => s.statusFilter);
  const dispositions = useRMStore((s) => s.draft.feedback.dispositions);
  const focusRequests = useRMStore((s) => s.draft.feedback.focus_requests);

  const setLeftTab = useRMStore((s) => s.setLeftTab);
  const setSearchQuery = useRMStore((s) => s.setSearchQuery);
  const setReviewerFilter = useRMStore((s) => s.setReviewerFilter);
  const setStatusFilter = useRMStore((s) => s.setStatusFilter);
  const goToTarget = useRMStore((s) => s.goToTarget);

  const [atomListOpen, setAtomListOpen] = useState(false);

  const reviewers = useMemo(
    () => (workspace ? [...new Set((workspace.business.raw_review_threads ?? []).map((r) => String(r.reviewer_id ?? "")))] : []),
    [workspace],
  );
  const statuses = useMemo(
    () => (workspace ? [...new Set((workspace.business.atomic_comment_state ?? []).map((r) => String(r.status ?? "")))] : []),
    [workspace],
  );

  if (!workspace || !indexes) return null;

  const atoms = workspace.business.atomic_comments ?? [];
  const threads = workspace.business.raw_review_threads ?? [];
  const q = searchQuery.trim().toLowerCase();

  const matchingAtoms = atoms.filter((row) => {
    const cid = String(row.comment_id);
    const related = rmRows(workspace, "raw_thread_atomic_links", "comment_id", cid).map((e) =>
      indexes.threadsMap.get(String(e.thread_id)),
    );
    const state = rmRows(workspace, "atomic_comment_state", "comment_id", cid)[0];
    const matchQ =
      !q ||
      [
        shortCommentLabel(indexes.commentsMap, cid),
        cid,
        String(row.canonical_summary ?? ""),
        String(row.required_action ?? ""),
        ...related.map((t) => String(t?.original_text ?? "")),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    const matchRev = !reviewerFilter || related.some((t) => String(t?.reviewer_id ?? "") === reviewerFilter);
    const matchStatus = !statusFilter || String(state?.status ?? "") === statusFilter;
    return matchQ && matchRev && matchStatus;
  });
  const matchingIds = new Set(matchingAtoms.map((r) => String(r.comment_id)));

  const visibleThreads = threads.filter((thread) => {
    const tid = String(thread.thread_id);
    const linked = rmRows(workspace, "raw_thread_atomic_links", "thread_id", tid);
    if (reviewerFilter && reviewerFilter !== String(thread.reviewer_id ?? "")) return false;
    if (statusFilter && !linked.some((r) => matchingIds.has(String(r.comment_id)))) return false;
    if (
      q &&
      ![shortThreadLabel(indexes.threadsMap, tid), String(thread.original_text ?? ""), String(thread.normalized_summary ?? "")]
        .join(" ")
        .toLowerCase()
        .includes(q) &&
      !linked.some((r) => matchingIds.has(String(r.comment_id)))
    ) {
      return false;
    }
    return true;
  });

  const renderBadges = (cid: string) => {
    const state = rmRows(workspace, "atomic_comment_state", "comment_id", cid)[0];
    const blocked = isCommentBlocked(workspace, cid);
    const unlocated = isCommentUnlocated(workspace, cid);
    const disp = dispositions.find((r) => r.target_id === `comment:${cid}`);
    return (
      <div className="rm-tri-states">
        {blocked ? (
          <span className="badge badge-danger">阻断</span>
        ) : unlocated ? (
          <span className="badge badge-warn">未定位</span>
        ) : (
          <span className="badge badge-warm">{formatStateValue(state?.status)}</span>
        )}
        <span className={`badge ${disp ? "badge-agent" : "badge-muted"}`}>
          {disp ? (RM_DISP_LABELS[disp.action] ?? disp.action) : "未处置"}
        </span>
      </div>
    );
  };

  let lastReviewer = "";

  return (
    <>
      <div className="rm-rail-head">
        <div className="segmented rm-left-seg" role="group" aria-label="左侧栏视图">
          <button
            type="button"
            className={`segmented-btn${leftTab === "comments" ? " on" : ""}`}
            id="tab-comments"
            aria-pressed={leftTab === "comments"}
            onClick={() => setLeftTab("comments")}
          >
            意见 ({threads.length})
          </button>
          <button
            type="button"
            className={`segmented-btn${leftTab === "documents" ? " on" : ""}`}
            id="tab-documents"
            aria-pressed={leftTab === "documents"}
            onClick={() => setLeftTab("documents")}
          >
            文档 ({workspace.documents.length})
          </button>
        </div>

        {leftTab === "comments" && (
          <>
            <div className="search-wrap">
              <span className="search-ico">
                <Search size={13} />
              </span>
              <input
                className="input"
                id="search"
                type="search"
                aria-label="搜索审稿意见"
                placeholder="搜索编号或内容…"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear"
                  id="search-clear"
                  aria-label="清空搜索"
                  onClick={() => setSearchQuery("")}
                >
                  <X size={12} />
                </button>
              )}
            </div>
            <div className="rs-row" style={{ gap: "6px" }}>
              <select
                className="select-compact rs-grow"
                id="reviewer"
                aria-label="按审稿人筛选"
                value={reviewerFilter}
                onChange={(event) => setReviewerFilter(event.target.value)}
              >
                <option value="">全部审稿人</option>
                {reviewers.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <select
                className="select-compact rs-grow"
                id="status"
                aria-label="按状态筛选"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">全部状态</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {formatStateValue(s)}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>

      {leftTab === "comments" ? (
        <div className="rm-rail-list" id="objects">
          {visibleThreads.map((thread) => {
            const tid = String(thread.thread_id);
            const target = `thread:${tid}`;
            const rev = String(thread.reviewer_id ?? "");
            const showGroup = rev !== lastReviewer;
            lastReviewer = rev;
            const linked = rmRows(workspace, "raw_thread_atomic_links", "thread_id", tid);
            const primaryCid = linked[0] ? String(linked[0].comment_id) : null;
            const isCurrent = target === selected || target === `thread:${selectedThread ?? ""}`;
            const hasFocusReq = focusRequests.some((r) => r.target_id === target);
            return (
              <div key={tid} style={{ display: "contents" }}>
                {showGroup && (
                  <div className="group-label">
                    {rev.replace(/reviewer[_ ]?(\d+)/i, "审稿人 $1").replace(/editor/i, "编辑")}
                  </div>
                )}
                <button
                  type="button"
                  className="rm-comment-item"
                  aria-current={isCurrent ? "true" : undefined}
                  aria-pressed={isCurrent}
                  onClick={() => {
                    goToTarget(target);
                    onSelectObject();
                  }}
                >
                  <div className="rm-comment-top">
                    <span className="rm-comment-id">{shortThreadLabel(indexes.threadsMap, tid)}</span>
                    {hasFocusReq && <span className="badge badge-agent">请求焦点</span>}
                  </div>
                  <span className="rm-comment-title rs-clamp-2">{String(thread.normalized_summary ?? "")}</span>
                  {primaryCid && renderBadges(primaryCid)}
                </button>
              </div>
            );
          })}

          <details
            className="rm-atom-disclosure"
            open={atomListOpen}
            onToggle={(e) => setAtomListOpen((e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary>全部 {atoms.length} 项修订事项</summary>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {matchingAtoms.map((row) => {
                const cid = String(row.comment_id);
                const target = `comment:${cid}`;
                const isCurrent = target === selected;
                const hasFocusReq = focusRequests.some((r) => r.target_id === target);
                return (
                  <button
                    key={cid}
                    type="button"
                    className="rm-comment-item"
                    aria-current={isCurrent ? "true" : undefined}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      goToTarget(target);
                      onSelectObject();
                    }}
                  >
                    <div className="rm-comment-top">
                      <span className="rm-comment-id">{shortCommentLabel(indexes.commentsMap, cid)}</span>
                      {hasFocusReq && <span className="badge badge-agent">请求焦点</span>}
                    </div>
                    <span className="rm-comment-title rs-clamp-2">{String(row.canonical_summary ?? "")}</span>
                    {renderBadges(cid)}
                  </button>
                );
              })}
            </div>
          </details>

          {matchingAtoms.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-title">没有匹配修订事项</div>
              <div className="empty-state-desc">筛选仅影响列表显示，完整确认范围不受影响。</div>
            </div>
          )}
        </div>
      ) : (
        <div className="rm-rail-list" id="documents">
          {workspace.documents.map((doc) => (
            <button
              key={doc.document_id}
              type="button"
              className="rm-comment-item"
              onClick={() => onOpenDocument(doc.document_id)}
            >
              <span className="rm-comment-id">{doc.title}</span>
              <span className="rm-comment-title">
                {doc.role} · {doc.blocks.length} 块{doc.source_path ? ` · ${doc.source_path}` : ""}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
