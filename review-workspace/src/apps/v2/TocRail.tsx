import { ChevronDown, ChevronUp, ChevronsDownUp, Search, X } from "lucide-react";
import { useMemo, useState, type RefObject } from "react";
import { storageGet, storageSet } from "../../core/storage";
import { isPoint } from "./reading";
import { getHeadingBlocks, useV2Store, type ReadingPoint } from "./store";

interface TocRailProps {
  storageKey: string;
  current: RefObject<ReadingPoint | null>;
  searchHitBlocks: string[];
  onJumpToBlock(blockId: string, focus?: boolean, point?: ReadingPoint): void;
  onCloseRail(): void;
}

export function TocRail({
  storageKey,
  current,
  searchHitBlocks,
  onJumpToBlock,
  onCloseRail,
}: TocRailProps) {
  const currentSectionId = useV2Store(s => s.currentSectionId);
  const indexes = useV2Store(s => s.indexes);
  const [tab, setTab] = useState("章节");
  const [bookmarks, setBookmarks] = useState<ReadingPoint[]>(() => {
    try {
      const saved: unknown = JSON.parse(storageGet(storageKey + ":bookmarks").value ?? "[]");
      if (Array.isArray(saved)) return saved.filter(isPoint);
    } catch { /* Keep other preferences usable. */ }
    return [];
  });
  const update = (points: ReadingPoint[]) => {
    setBookmarks(points);
    storageSet(storageKey + ":bookmarks", JSON.stringify(points));
  };
  const [checks, setChecks] = useState(() => Number(storageGet(storageKey + ":checks").value) & 127);
  const workspace = useV2Store((s) => s.workspace);
  const commentsCount = useV2Store((s) => s.comments.length);
  const docSearch = useV2Store((s) => s.docSearch);
  const docHitIndex = useV2Store((s) => s.docHitIndex);
  const tocFolded = useV2Store((s) => s.tocFolded);
  const setDocSearch = useV2Store((s) => s.setDocSearch);
  const setDocHitIndex = useV2Store((s) => s.setDocHitIndex);
  const setTocFolded = useV2Store((s) => s.setTocFolded);

  const pages = useV2Store(s => s.pdfVisible ? s.workspace?.document.pdf?.pages : undefined);
  const currentPage = useV2Store(s => s.pdfPage);
  const headings = useMemo(() => (workspace ? getHeadingBlocks(workspace) : []), [workspace]);
  const objects = useMemo(() => {
    const tables = new Set<number>();
    return workspace?.document.blocks.filter(b => {
      if (b.kind === "image") return !indexes?.pdfPages.has(b.id);
      if (!b.table || tables.has(b.table.id)) return false;
      tables.add(b.table.id);
      return true;
    }) ?? [];
  }, [workspace, indexes]);
  const topLevel = useMemo(() => headings.reduce((min, h) => Math.min(min, h.level ?? 6), 6), [headings]);
  const query = docSearch.trim();

  const searchResults = useMemo(() => {
    if (!query || !workspace) return [];
    const lower = query.toLowerCase();
    return searchHitBlocks.map((blockId, idx) => {
      const block = indexes?.blockMap.get(blockId);
      const text = block?.text ?? "";
      const pos = text.toLowerCase().indexOf(lower);
      const snippet = pos >= 0 ? text.slice(Math.max(0, pos - 12), pos + 46) : text.slice(0, 52);
      return { blockId, idx, snippet };
    });
  }, [query, workspace, indexes, searchHitBlocks]);

  const stepHit = (delta: number) => {
    if (searchHitBlocks.length === 0) return;
    const next = (docHitIndex + delta + searchHitBlocks.length) % searchHitBlocks.length;
    onJumpToBlock(searchHitBlocks[next]!, false);
    setDocHitIndex(next);
  };

  return (
    <>
      <div className="rail-head">
        <div className="rail-title-row">
          <span className="rail-title">目录</span>
          <div className="rs-row" style={{ gap: "4px" }}>
            <span className="badge badge-muted" id="toc-count">
              {pages ? pages.length + " 页" : headings.length + " 节"}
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

      {!query && <div className="reader-tabs">
        {["章节", "图表", "书签", "检查"].map(name => <button key={name} type="button"
          className="btn btn-ghost btn-xs" aria-pressed={name === tab} onClick={() => setTab(name)}>{pages && name === "章节" ? "页码" : name}</button>)}
      </div>}
      <nav className="toc-list" id="outline" aria-label="文稿目录">
        {query ? (
          searchResults.length > 0 ? (
            searchResults.map((res) => (
              <button
                key={res.blockId}
                type="button"
                className={`toc-item result${res.idx === docHitIndex ? " current" : ""}`}
                onClick={() => {
                  onJumpToBlock(res.blockId, true);
                  setDocHitIndex(res.idx);
                }}
              >
                {pages && "第 " + indexes?.pdfPages.get(res.blockId) + " 页 · "}{res.snippet}
              </button>
            ))
          ) : (
            <div className="empty-state">
              <div className="empty-state-desc">未找到匹配内容</div>
            </div>
          )
        ) : tab === "检查" ? (
          ["逻辑", "方法", "数据", "证据", "图表", "表达", "投稿格式"].map((label, i) =>
            <label className="toc-item" key={label}>
              <input type="checkbox" checked={!!(checks & (1 << i))} onChange={() => {
                const next = checks ^ (1 << i);
                setChecks(next);
                storageSet(storageKey + ":checks", String(next));
              }} /> {label}
            </label>)
        ) : tab === "图表" ? (
          objects.length ? objects.map(block => <button className="toc-item" key={block.id} type="button"
            onClick={() => onJumpToBlock(block.id, true)}>{block.table ? "表" : "图"} · {block.text.slice(0, 60)}</button>)
            : <div className="empty-state">暂无图表</div>
        ) : tab === "书签" ? (
          <>
            <button type="button" className="btn btn-surface btn-sm" onClick={() => {
              const p = current.current;
              if (p) update([...bookmarks.filter(b => b.block !== p.block || Math.abs(b.offset - p.offset) > 0.01), p]);
            }}>添加当前位置</button>
            {bookmarks.map((p, i) => {
              const block = indexes?.before.has(p.block) === p.before && indexes.blockMap.get(p.block);
              return <div className="rs-row" key={i}>
                <button className="toc-item" type="button" disabled={!block} onClick={() => onJumpToBlock(p.block, true, p)}>
                  {block ? block.text.slice(0, 48) || block.kind : "无法定位书签"}
                </button>
                <button className="icon-btn" type="button" aria-label="移除书签" onClick={() => update(bookmarks.filter((_, j) => i !== j))}><X size={14}/></button>
              </div>;
            })}
          </>
        ) : pages ? (
          pages.map(p => <button className={"toc-item" + (currentPage === p.number ? " current" : "")}
            type="button" key={p.image_id} onClick={() => onJumpToBlock(p.image_id, true)}>
            第 {p.number} 页 · {p.text_ids.length ? indexes?.blockMap.get(p.text_ids[0]!)?.text.slice(0, 36) : "无文字层"}
          </button>)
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
        <ReadingProgress />
        <div className="progress-row">
          <span id="toc-agent-count">Agent {workspace?.items.length ?? 0}</span>
          <span id="toc-user-count">批注 {commentsCount}</span>
        </div>
      </div>
    </>
  );
}

function ReadingProgress() {
  const readPercent = useV2Store(s => s.readPercent);
  return (
    <>
      <div className="progress-row">
        <span>阅读进度</span>
        <span id="percent">{readPercent}%</span>
      </div>
      <div className="progress-track" aria-hidden="true">
        <div className="progress-fill" id="fill" style={{ width: `${readPercent}%` }} />
      </div>
    </>
  );
}
