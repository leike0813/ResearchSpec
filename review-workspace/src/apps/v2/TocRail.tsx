import { ChevronDown, ChevronUp, ChevronsDownUp, Search, X } from "lucide-react";
import { useMemo } from "react";
import { getHeadingBlocks, useV2Store } from "./store";

interface TocRailProps {
  currentSectionId: string | null;
  readPercent: number;
  searchHitBlocks: string[];
  onJumpToBlock(blockId: string, focus?: boolean): void;
  onCloseRail(): void;
}

export function TocRail({
  currentSectionId,
  readPercent,
  searchHitBlocks,
  onJumpToBlock,
  onCloseRail,
}: TocRailProps) {
  const workspace = useV2Store((s) => s.workspace);
  const commentsCount = useV2Store((s) => s.comments.length);
  const docSearch = useV2Store((s) => s.docSearch);
  const docHitIndex = useV2Store((s) => s.docHitIndex);
  const tocFolded = useV2Store((s) => s.tocFolded);
  const setDocSearch = useV2Store((s) => s.setDocSearch);
  const setDocHitIndex = useV2Store((s) => s.setDocHitIndex);
  const setTocFolded = useV2Store((s) => s.setTocFolded);

  const headings = useMemo(() => (workspace ? getHeadingBlocks(workspace) : []), [workspace]);
  const topLevel = useMemo(() => headings.reduce((min, h) => Math.min(min, h.level ?? 6), 6), [headings]);
  const query = docSearch.trim();

  const searchResults = useMemo(() => {
    if (!query || !workspace) return [];
    const lower = query.toLowerCase();
    return searchHitBlocks.map((blockId, idx) => {
      const block = workspace.document.blocks.find((b) => b.id === blockId);
      const text = block?.text ?? "";
      const pos = text.toLowerCase().indexOf(lower);
      const snippet = pos >= 0 ? text.slice(Math.max(0, pos - 12), pos + 46) : text.slice(0, 52);
      return { blockId, idx, snippet };
    });
  }, [query, workspace, searchHitBlocks]);

  const stepHit = (delta: number) => {
    if (searchHitBlocks.length === 0) return;
    const next = (docHitIndex + delta + searchHitBlocks.length) % searchHitBlocks.length;
    setDocHitIndex(next);
    onJumpToBlock(searchHitBlocks[next]!, false);
  };

  return (
    <>
      <div className="rail-head">
        <div className="rail-title-row">
          <span className="rail-title">目录</span>
          <div className="rs-row" style={{ gap: "4px" }}>
            <span className="badge badge-muted" id="toc-count">
              {headings.length} 节
            </span>
            <button
              type="button"
              className="icon-btn icon-btn-xs"
              id="fold"
              title={tocFolded ? "展开小节" : "折叠小节"}
              aria-label="折叠小节"
              aria-pressed={tocFolded}
              onClick={() => setTocFolded(!tocFolded)}
            >
              <ChevronsDownUp size={14} />
            </button>
            <button type="button" className="icon-btn icon-btn-xs" id="closeL" title="收起目录" aria-label="收起目录" onClick={onCloseRail}>
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="search-wrap" id="find">
          <span className="search-ico">
            <Search size={13} />
          </span>
          <input
            className="input"
            id="query"
            type="search"
            aria-label="搜索正文"
            placeholder="搜索正文…"
            value={docSearch}
            onChange={(event) => setDocSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && searchHitBlocks.length > 0) {
                event.preventDefault();
                stepHit(event.shiftKey ? -1 : 1);
              }
            }}
          />
          {docSearch && (
            <button
              type="button"
              className="search-clear"
              id="query-clear"
              aria-label="清空正文搜索"
              onClick={() => setDocSearch("")}
            >
              <X size={12} />
            </button>
          )}
        </div>

        {query && (
          <div className="search-match-bar" id="search-match-bar">
            <span id="search-match-text">
              {searchHitBlocks.length ? `${docHitIndex + 1} / ${searchHitBlocks.length}` : "无匹配"}
            </span>
            <div className="rs-row" style={{ gap: "2px" }}>
              <button
                type="button"
                className="icon-btn icon-btn-xs"
                id="hit-prev"
                aria-label="上一处匹配"
                disabled={searchHitBlocks.length === 0}
                onClick={() => stepHit(-1)}
              >
                <ChevronUp size={13} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-xs"
                id="hit-next"
                aria-label="下一处匹配"
                disabled={searchHitBlocks.length === 0}
                onClick={() => stepHit(1)}
              >
                <ChevronDown size={13} />
              </button>
            </div>
          </div>
        )}
      </div>

      <nav className="toc-list" id="outline" aria-label="文稿目录">
        {query ? (
          searchResults.length > 0 ? (
            searchResults.map((res) => (
              <button
                key={res.blockId}
                type="button"
                className={`toc-item result${res.idx === docHitIndex ? " current" : ""}`}
                onClick={() => {
                  setDocHitIndex(res.idx);
                  onJumpToBlock(res.blockId, true);
                }}
              >
                {res.snippet}
              </button>
            ))
          ) : (
            <div className="empty-state">
              <div className="empty-state-desc">未找到匹配内容</div>
            </div>
          )
        ) : headings.length > 0 ? (
          headings
            .filter((block) => !tocFolded || block.level === topLevel)
            .map((block) => {
              const isCurrent = block.id === currentSectionId;
              return (
                <button
                  key={block.id}
                  type="button"
                  className={`toc-item level-${block.level ?? 1}${isCurrent ? " current" : ""}`}
                  title={block.text}
                  data-section-link={block.id}
                  aria-current={isCurrent ? "true" : undefined}
                  onClick={() => onJumpToBlock(block.id, true)}
                >
                  {block.text}
                </button>
              );
            })
        ) : (
          <div className="empty-state">
            <div className="empty-state-desc">无章节标题</div>
          </div>
        )}
      </nav>

      <div className="toc-foot">
        <div className="progress-row">
          <span>阅读进度</span>
          <span id="percent">{readPercent}%</span>
        </div>
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" id="fill" style={{ width: `${readPercent}%` }} />
        </div>
        <div className="progress-row">
          <span id="toc-agent-count">Agent {workspace?.items.length ?? 0}</span>
          <span id="toc-user-count">批注 {commentsCount}</span>
        </div>
      </div>
    </>
  );
}
