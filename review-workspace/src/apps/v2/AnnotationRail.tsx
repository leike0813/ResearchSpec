import { FileText, MessageSquare, Search, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReviewDisposition, UserComment } from "../../core/types";
import { AnnotationCard } from "./AnnotationCard";
import "./rail.css";
import { countRoundStates, ROUND_ALL_STATES, ROUND_STATE_LABEL } from "./round";
import { useV2Store, type UnifiedReviewEntry } from "./store";

interface AnnotationRailProps {
  allEntries: UnifiedReviewEntry[];
  shownEntries: UnifiedReviewEntry[];
  isForcedShown: boolean;
  cardsContainerRef: React.RefObject<HTMLDivElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  isNarrow: boolean;
  paperRef: React.RefObject<HTMLElement | null>;
  getBlockWrap: (blockId: string) => HTMLElement | null;
  onActivateFromRail(id: string): void;
  discussion?: {
    open: boolean;
    unread: boolean;
    toggle(open: boolean): void;
    start?: (entry: UnifiedReviewEntry) => void;
    panel: React.ReactNode;
  };
  onCloseRail(): void;
}

export function AnnotationRail({
  allEntries,
  shownEntries,
  isForcedShown,
  cardsContainerRef,
  searchInputRef,
  getBlockWrap,
  paperRef,
  isNarrow,
  onActivateFromRail,
  discussion,
  onCloseRail,
}: AnnotationRailProps) {
  const workspace = useV2Store((s) => s.workspace);
  const indexes = useV2Store((s) => s.indexes);
  const decisions = useV2Store((s) => s.decisions);
  const assessments = useV2Store((s) => s.assessments);
  const activeId = useV2Store((s) => s.activeId);
  const expandedIds = useV2Store((s) => s.expandedIds);
  const collapsedGroups = useV2Store((s) => s.collapsedGroups);
  const originFilter = useV2Store((s) => s.originFilter);
  const dispositionFilter = useV2Store((s) => s.dispositionFilter);
  const roundStateFilter = useV2Store((s) => s.roundStateFilter);
  const cardSearch = useV2Store((s) => s.cardSearch);
  const overallNote = useV2Store((s) => s.overallNote);
  const showComparison = useV2Store((s) => s.showComparison);
  const onlyChangedDiffs = useV2Store((s) => s.onlyChangedDiffs);

  const toggleExpanded = useV2Store((s) => s.toggleExpanded);
  const toggleGroupCollapsed = useV2Store((s) => s.toggleGroupCollapsed);
  const setFilters = useV2Store((s) => s.setFilters);
  const resetCardFilters = useV2Store((s) => s.resetCardFilters);
  const setItemDisposition = useV2Store((s) => s.setItemDisposition);
  const setItemNote = useV2Store((s) => s.setItemNote);
  const setItemProposedText = useV2Store((s) => s.setItemProposedText);
  const setAssessment = useV2Store((s) => s.setAssessment);
  const setAssessmentReason = useV2Store((s) => s.setAssessmentReason);
  const revertAssessment = useV2Store((s) => s.revertAssessment);
  const openComposerForEdit = useV2Store((s) => s.openComposerForEdit);
  const removeComment = useV2Store((s) => s.removeComment);
  const setOverallNote = useV2Store((s) => s.setOverallNote);

  const [overallOpen, setOverallOpen] = useState(false);

  const [railMode, setRailMode] = useState<"compact" | "aligned">("compact");
  const [unlocatedOpen, setUnlocatedOpen] = useState(false);
  const aligned = railMode === "aligned" && !isNarrow;
  const byId = useMemo(() => new Map(shownEntries.map(e => [e.id, e])), [shownEntries]);
  const unlocatedEntries = useMemo(() => shownEntries.filter(e => !e.location), [shownEntries]);
  const alignedStageRef = useRef<HTMLDivElement>(null);
  const pointed = useRef<Element[]>([]);

  const point = (target: EventTarget | null) => {
    const id = target instanceof Element ? target.closest<HTMLElement>("[data-card-id]")?.dataset.cardId : null;
    const loc = id && byId.get(id)?.location;
    for (const el of pointed.current) el.classList.remove("rail-pointing");
    const block = loc && getBlockWrap(loc.blockId);
    pointed.current = block && id ? [block, ...block.querySelectorAll(`mark[data-annotations~="${CSS.escape(id)}"]`)] : [];
    for (const el of pointed.current) el.classList.add("rail-pointing");
  };
  useEffect(() => () => {
    for (const el of pointed.current) el.classList.remove("rail-pointing");
    pointed.current = [];
  }, [discussion?.open, byId, aligned]);

  useEffect(() => {
    if (aligned && activeId && !byId.get(activeId)?.location) setUnlocatedOpen(true);
  }, [aligned, activeId, byId]);

  useLayoutEffect(() => {
    const list = cardsContainerRef.current;
    const stage = alignedStageRef.current;
    const sheet = paperRef.current;
    if (!aligned || discussion?.open || !list || !stage || !sheet) return;
    const visible = new Set<HTMLElement>();
    let frame = 0;
    const layout = () => {
      frame = 0;
      const top = list.getBoundingClientRect().top;
      const bottom = top + list.clientHeight;
      const cards = Array.from(visible, card => {
        const loc = byId.get(card.dataset.cardId!)?.location;
        const wrap = loc && getBlockWrap(loc.blockId);
        const mark = wrap?.querySelector(`mark[data-annotations~="${CSS.escape(card.dataset.cardId!)}"]`);
        const anchor = (mark ?? wrap)?.getBoundingClientRect();
        return { card, y: card.getBoundingClientRect().top + list.scrollTop, margin: parseFloat(card.style.marginTop) || 0,
          desired: anchor && anchor.bottom >= top && anchor.top < bottom ? anchor.top : top };
      }).sort((a, b) => a.y - b.y);
      // Natural flow pushes overlapping cards down, including expanded notes.
      let shift = 0;
      for (const { card, y, margin, desired } of cards) {
        const next = Math.max(0, Math.round(desired - y - shift + margin));
        if (margin !== next) card.style.marginTop = next + "px";
        shift += next - margin;
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(layout); };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const card = entry.target as HTMLElement;
        if (entry.isIntersecting) visible.add(card);
        else visible.delete(card);
      }
      schedule();
    }, { root: list, rootMargin: "180px" });
    for (const card of stage.children) observer.observe(card);
    const resize = new ResizeObserver(schedule);
    resize.observe(sheet);
    resize.observe(list);
    resize.observe(stage);
    const reader = sheet.parentElement;
    reader?.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      reader?.removeEventListener("scroll", schedule);
    };
  }, [aligned, discussion?.open, cardsContainerRef, paperRef, getBlockWrap, byId, showComparison, onlyChangedDiffs]);

  const counts = useMemo(() => {
    let agent = 0;
    let user = 0;
    let pending = 0;
    for (const entry of allEntries) {
      if (entry.origin === "agent") {
        agent += 1;
        if ((decisions[entry.id]?.disposition ?? "pending") === "pending") pending += 1;
      } else if (entry.origin === "user") {
        user += 1;
      }
    }
    return { total: allEntries.length, agent, user, pending };
  }, [allEntries, decisions]);

  const roundCounts = useMemo(
    () => (workspace?.round ? countRoundStates(workspace.round, assessments) : null),
    [workspace, assessments],
  );

  const selectedTab =
    originFilter === "round"
      ? "round"
      : originFilter === "user"
        ? "mine"
        : originFilter === "agent" && dispositionFilter === "all"
          ? "agent"
          : dispositionFilter === "pending" && originFilter === "all"
            ? "pending"
            : originFilter === "all" && dispositionFilter === "all"
              ? "all"
              : null;

  const grouped = useMemo(() => {
    const byKey = new Map<string, { key: string; title: string; items: UnifiedReviewEntry[] }>();
    for (const entry of shownEntries) {
      let key: string;
      let title: string;
      if (!entry.location) {
        if (entry.origin === "round" && entry.sectionLabel) {
          key = `round:${entry.sectionLabel}`;
          title = entry.sectionLabel;
        } else {
          key = "unlocated";
          title = "未定位到正文";
        }
      } else if (entry.section) {
        key = entry.section;
        title = indexes?.blockMap.get(entry.section)?.text ?? entry.sectionLabel ?? "正文";
      } else {
        key = "top";
        title = entry.sectionLabel || "正文";
      }
      const bucket = byKey.get(key);
      if (bucket) bucket.items.push(entry);
      else byKey.set(key, { key, title, items: [entry] });
    }
    return Array.from(byKey.values());
  }, [shownEntries, indexes]);

  const sideLabelForBlock = (blockId: string): string => {
    if (!workspace || !indexes) return "";
    const pair = workspace.document.bilingual;
    if (pair) {
      const blk = indexes.blockMap.get(blockId);
      return blk?.source_path === pair.translation_path ? `译文 · ${pair.translation_language}` : `原文 · ${pair.source_language}`;
    }
    if (workspace.document.comparison) {
      return (indexes.positions.get(blockId) ?? 0) % 2 ? "候选稿" : "原文";
    }
    return "";
  };

  if (!workspace || !indexes) return null;

  const handleTabClick = (tab: "all" | "agent" | "pending" | "mine" | "round") => {
    setFilters({
      originFilter: tab === "mine" ? "user" : tab === "agent" ? "agent" : tab === "round" ? "round" : "all",
      dispositionFilter: tab === "pending" ? "pending" : "all",
      roundStateFilter: "all",
    });
  };

  const handleToggleCardExpand = (id: string) => {
    if (activeId !== id) {
      toggleExpanded(id, true);
      onActivateFromRail(id);
    } else {
      toggleExpanded(id);
    }
  };

  const renderCard = (entry: UnifiedReviewEntry) => (
    <AnnotationCard
      key={entry.id}
      entry={entry}
      adapter={workspace.adapter}
      sectionLabel={entry.section ? (indexes.blockMap.get(entry.section)?.text ?? entry.sectionLabel ?? "") : (entry.sectionLabel ?? "")}
      sideLabel={entry.location ? sideLabelForBlock(entry.location.blockId) : ""}
      isActive={entry.id === activeId}
      isExpanded={Boolean(expandedIds[entry.id])}
      decision={entry.origin === "agent" ? decisions[entry.id] : undefined}
      onActivate={onActivateFromRail}
      onDiscuss={discussion?.start}
      onToggleExpand={handleToggleCardExpand}
      onDisposition={setItemDisposition}
      onNoteChange={setItemNote}
      onProposedChange={setItemProposedText}
      onEditComment={(comment: UserComment) => openComposerForEdit(comment)}
      onDeleteComment={removeComment}
      onAssessment={setAssessment}
      onAssessmentReason={setAssessmentReason}
      onRevertAssessment={revertAssessment}
    />
  );

  return (
    <>
      <div className="ann-head">
        <div className="rail-title-row">
          {discussion ? <div className="review-switch" role="group" aria-label="审阅侧栏">
            <button type="button" aria-pressed={!discussion.open} onClick={() => discussion.toggle(false)}>
              批注 <span className="badge badge-muted">{counts.total}</span>
            </button>
            <button type="button" aria-pressed={discussion.open} onClick={() => discussion.toggle(true)}>
              讨论{discussion.unread && <span className="overall-dot" aria-label="有新回复" />}
            </button>
          </div> : <div className="rs-row" style={{ gap: "6px" }}>
            <span className="rail-title">批注</span>
            {workspace.round && <span className="badge badge-warm" id="round-version">第 {workspace.round.ordinal} 版</span>}
            <span className="badge badge-muted" id="rail-count">
              {counts.total}
            </span>
            <span className="rs-meta" id="card-count">
              显示 {shownEntries.length} / {counts.total} 项
            </span>
          </div>}
          <div className="rs-row" style={{ gap: "4px" }}>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              id="btn-overall"
              aria-expanded={overallOpen}
              onClick={() => { discussion?.toggle(false); setOverallOpen((v) => !v); }}
            >
              <FileText size={13} aria-hidden="true" />
              <span>整体说明</span>
              {overallNote.trim() && <span className="overall-dot" id="overall-dot" />}
            </button>
            <button type="button" className="icon-btn icon-btn-xs" id="closeR" title="收起批注" aria-label="收起批注" onClick={onCloseRail}>
              <X size={14} />
            </button>
          </div>
        </div>

        {!discussion?.open && <>
        <div className="ann-mode-row">
          <div className="segmented" role="group" aria-label="批注栏布局">
            <button
              type="button"
              className={`segmented-btn${!aligned ? " on" : ""}`}
              aria-pressed={!aligned}
              onClick={() => setRailMode("compact")}
            >
              紧凑
            </button>
            <button
              type="button"
              className={`segmented-btn${aligned ? " on" : ""}`}
              aria-pressed={aligned}
              disabled={isNarrow}
              title={isNarrow ? "窄屏下使用紧凑列表" : "按正文位置对齐"}
              onClick={() => setRailMode("aligned")}
            >
              对齐
            </button>
          </div>
          {aligned && unlocatedEntries.length > 0 && (
            <button
              type="button"
              className="unanchored-entry"
              aria-expanded={unlocatedOpen}
              onClick={() => setUnlocatedOpen((v) => !v)}
            >
              <span>未定位条目 ({unlocatedEntries.length})</span>
              <span>{unlocatedOpen ? "收起" : "查看"}</span>
            </button>
          )}
        </div>
        <div className="filter-pills" role="group" aria-label="批注来源筛选">
          <button
            type="button"
            className={`filter-pill${selectedTab === "all" ? " on" : ""}`}
            data-tab="all"
            aria-pressed={selectedTab === "all"}
            onClick={() => handleTabClick("all")}
          >
            全部 ({counts.total})
          </button>
          {roundCounts && (
            <button
              type="button"
              className={`filter-pill${selectedTab === "round" ? " on" : ""}`}
              data-tab="round"
              aria-pressed={selectedTab === "round"}
              onClick={() => handleTabClick("round")}
            >
              跨轮 ({roundCounts.total})
            </button>
          )}
          <button
            type="button"
            className={`filter-pill${selectedTab === "agent" ? " on" : ""}`}
            data-tab="agent"
            aria-pressed={selectedTab === "agent"}
            onClick={() => handleTabClick("agent")}
          >
            Agent ({counts.agent})
          </button>
          <button
            type="button"
            className={`filter-pill${selectedTab === "pending" ? " on" : ""}`}
            data-tab="pending"
            aria-pressed={selectedTab === "pending"}
            onClick={() => handleTabClick("pending")}
          >
            待处理 ({counts.pending})
          </button>
          <button
            type="button"
            className={`filter-pill${selectedTab === "mine" ? " on" : ""}`}
            data-tab="mine"
            aria-pressed={selectedTab === "mine"}
            onClick={() => handleTabClick("mine")}
          >
            我的 ({counts.user})
          </button>
        </div>

        {workspace.round && roundCounts && (
          <div className="round-filter-block" id="round-filters">
            {discussion && (
              <span className="badge badge-warm" id="round-version">第 {workspace.round.ordinal} 版</span>
            )}
            {roundCounts.total > 0 && (
              <div className="filter-pills" role="group" aria-label="跨轮意见状态筛选">
                <button
                  type="button"
                  className={`filter-pill${originFilter === "round" && roundStateFilter === "all" ? " on" : ""}`}
                  data-round-state="all"
                  aria-pressed={originFilter === "round" && roundStateFilter === "all"}
                  onClick={() => setFilters({ originFilter: "round", roundStateFilter: "all", dispositionFilter: "all" })}
                >
                  全部 ({roundCounts.total})
                </button>
                {ROUND_ALL_STATES.map((state) => (
                  <button
                    key={state}
                    type="button"
                    className={`filter-pill${state === "withdrawn" ? " is-withdrawn" : ""}${originFilter === "round" && roundStateFilter === state ? " on" : ""}`}
                    data-round-state={state}
                    aria-pressed={originFilter === "round" && roundStateFilter === state}
                    onClick={() => setFilters({ originFilter: "round", roundStateFilter: state, dispositionFilter: "all" })}
                  >
                    {ROUND_STATE_LABEL[state]} ({roundCounts[state]})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="ann-filter-row" id="filters">
          <div className="search-wrap">
            <span className="search-ico">
              <Search size={13} />
            </span>
            <input
              ref={searchInputRef}
              className="input"
              id="search"
              type="search"
              placeholder="筛选批注或原文… (/)"
              aria-label="搜索批注"
              value={cardSearch}
              onChange={(event) => setFilters({ cardSearch: event.target.value })}
            />
            {cardSearch && (
              <button
                type="button"
                className="search-clear"
                id="search-clear"
                aria-label="清空批注搜索"
                onClick={() => setFilters({ cardSearch: "" })}
              >
                <X size={12} />
              </button>
            )}
          </div>

          <select
            className="select-compact"
            id="disposition-filter"
            aria-label="按 Agent 处理状态筛选"
            disabled={originFilter === "user" || originFilter === "round"}
            value={dispositionFilter}
            onChange={(event) => setFilters({ dispositionFilter: event.target.value as "all" | ReviewDisposition })}
          >
            <option value="all">全部处置</option>
            <option value="pending">待处理</option>
            <option value="include">采用</option>
            <option value="exclude">不采用</option>
            <option value="revise">需调整</option>
            <option value="defer">暂缓</option>
          </select>
        </div>
        </>}
      </div>

      {discussion && <div className="discussion-wrapper" hidden={!discussion.open}>{discussion.panel}</div>}
      {overallOpen && !discussion?.open && (
        <div className="overall-note-box" id="overall-box">
          <label htmlFor="overall">整体说明</label>
          <textarea
            id="overall"
            rows={3}
            aria-label="整体说明"
            placeholder="输入对整篇稿件的总体评价或全局要求…"
            value={overallNote}
            onChange={(event) => setOverallNote(event.target.value)}
          />
        </div>
      )}

      {isForcedShown && !discussion?.open && (
        <p className="forced-bar" id="forced">
          已临时显示所选批注，筛选条件未改变。
        </p>
      )}

      <div
        ref={cardsContainerRef}
        className={`ann-list ${aligned ? "is-aligned" : "is-compact"}`}
        id="cards"
        hidden={discussion?.open}
        onPointerOver={event => point(event.target)}
        onPointerLeave={() => point(document.activeElement)}
        onFocus={event => point(event.target)}
        onBlur={event => point(event.relatedTarget)}
      >
        {shownEntries.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              {counts.total > 0 ? <Search size={18} /> : <MessageSquare size={18} />}
            </div>
            {counts.total > 0 ? (
              <>
                <div className="empty-state-title">没有符合筛选条件的批注</div>
                <button type="button" className="btn btn-secondary btn-xs" onClick={resetCardFilters}>
                  重置筛选
                </button>
              </>
            ) : (
              <>
                <div className="empty-state-title">尚无批注</div>
                <div className="empty-state-desc">划选正文文字或悬停段落即可添加批注。</div>
              </>
            )}
          </div>
        ) : aligned ? (
          <>
            {unlocatedEntries.length > 0 && unlocatedOpen && (
              <section className="ann-unlocated" aria-label="未定位批注">
                <div className="ann-unlocated-items">{unlocatedEntries.map(renderCard)}</div>
              </section>
            )}
            <div ref={alignedStageRef} className="ann-aligned-stage">
              {shownEntries.filter(entry => entry.location).map(renderCard)}
            </div>
          </>
        ) : (
          grouped.map((group) => (
            <details
              key={group.key}
              className="ann-group"
              open={group.key === "unlocated" || collapsedGroups[group.key] !== true}
              onToggle={(event) => {
                toggleGroupCollapsed(group.key, !(event.currentTarget as HTMLDetailsElement).open);
              }}
            >
              <summary>
                <span className="rs-truncate">{group.title}</span>
                <span className="badge badge-muted">{group.items.length}</span>
              </summary>
              <div className="ann-group-items">
                {group.items.map(renderCard)}
              </div>
            </details>
          ))
        )}
      </div>
    </>
  );
}
