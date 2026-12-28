import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Columns2,
  CornerUpLeft,
  Filter,
  Maximize2,
  Minus,
  Plus,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { storageGet, storageSet } from "../../core/storage";
import type { ReviewBlock } from "../../core/types";
import { BlockView, type RenderedMark } from "./BlockView";
import { useV2Store } from "./store";

import { PdfPages, type PdfFit } from "./PdfPages";

export interface PaperReaderProps {
  onPdfJump(blockId: string, focus?: boolean): void;
  marksByBlock: Map<string, RenderedMark[]>;
  currentHitBlockId: string | null;
  flashingBlockId: string | null;
  activeListIndex: number;
  listedCount: number;
  isFocusMode: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  paperRef: React.RefObject<HTMLElement | null>;
  onToggleFocus(): void;
  onStepAnnotation(delta: number): void;
  onReturnPosition(): void;
  onJumpCitation(id: string, focus: boolean): void;
  onAddWhole(blockId: string): void;
  onDiscussBlock?: (blockId: string) => void;
  onOpenMarks(entries: RenderedMark[], event: React.MouseEvent | React.KeyboardEvent): void;
  onOpenObjectMenu(block: ReviewBlock, rect: DOMRect): void;
  registerBlockEl(blockId: string, el: HTMLElement | null): void;
}

function sameGroup(a: ReviewBlock, b: ReviewBlock): boolean {
  if (a.table || b.table) return Boolean(a.table && b.table && a.table.id === b.table.id);
  if (a.kind === "table-cell" && b.kind === "table-cell") return true;
  return a.flow !== undefined && a.flow === b.flow;
}

function groupBlocks(blocks: ReviewBlock[]): ReviewBlock[][] {
  const groups: ReviewBlock[][] = [];
  for (let i = 0; i < blocks.length; ) {
    const group: ReviewBlock[] = [blocks[i++]!];
    while (i < blocks.length && sameGroup(group[0]!, blocks[i]!)) {
      group.push(blocks[i++]!);
    }
    groups.push(group);
  }
  return groups;
}

export function PaperReader({
  onPdfJump,
  marksByBlock,
  currentHitBlockId,
  flashingBlockId,
  activeListIndex,
  listedCount,
  isFocusMode,
  scrollRef,
  paperRef,
  onToggleFocus,
  onStepAnnotation,
  onReturnPosition,
  onJumpCitation,
  onAddWhole,
  onDiscussBlock,
  onOpenMarks,
  onOpenObjectMenu,
  registerBlockEl,
}: PaperReaderProps) {
  const workspace = useV2Store((s) => s.workspace);
  const indexes = useV2Store((s) => s.indexes);
  const docSearch = useV2Store((s) => s.docSearch);
  const showComparison = useV2Store((s) => s.showComparison);
  const onlyChangedDiffs = useV2Store((s) => s.onlyChangedDiffs);
  const paperZoom = useV2Store((s) => s.paperZoom);
  const scrollStops = useV2Store((s) => s.scrollStops);
  const setShowComparison = useV2Store((s) => s.setShowComparison);
  const setOnlyChangedDiffs = useV2Store((s) => s.setOnlyChangedDiffs);
  const setPaperZoom = useV2Store((s) => s.setPaperZoom);

  const [style, setStyle] = useState(() => {
    const saved = storageGet("researchspec:paper-style").value;
    return saved === "thesis" || saved === "comfortable" ? saved : "academic";
  });
  const pdfVisible = useV2Store(s => s.pdfVisible);
  const page = useV2Store(s => s.pdfPage);
  const [pdfFit, setPdfFit] = useState<PdfFit>("width");
  const pdf = workspace?.document.pdf;
  const [fit, setFit] = useState(false);
  const [white, setWhite] = useState(() => storageGet("researchspec:white-paper").value !== "off");
  const fullscreen = async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    try { await document.documentElement.requestFullscreen(); }
    catch { if (!isFocusMode) onToggleFocus(); }
  };
  const searchQuery = docSearch.trim();
  const hasComparison = Boolean(workspace?.document.comparison);
  const hasBilingual = Boolean(workspace?.document.bilingual);
  const hasPair = hasComparison || hasBilingual;

  const emptyMarks = useMemo<RenderedMark[]>(() => [], []);
  const emptyDiffs = useMemo(() => [], []);

  if (!workspace || !indexes) return null;

  const renderBlock = (block: ReviewBlock, inline = false): ReactNode => (
    <BlockView
      key={block.id}
      block={block}
      inline={inline}
      asset={block.resource_id ? indexes.assetMap.get(block.resource_id) : undefined}
      marks={marksByBlock.get(block.id) ?? emptyMarks}
      diffs={indexes.diffRanges[block.id] ?? emptyDiffs}
      searchQuery={searchQuery}
      isCurrentHit={currentHitBlockId === block.id}
      isFlashing={flashingBlockId === block.id}
      citationTarget={block.kind === "citation" && block.resource_id ? indexes.bibliography.get(block.resource_id) : undefined}
      onJumpCitation={onJumpCitation}
      onAddWhole={onAddWhole}
      onDiscussBlock={onDiscussBlock}
      onOpenMarks={onOpenMarks}
      onOpenObjectMenu={onOpenObjectMenu}
      registerBlockEl={registerBlockEl}
    />
  );

  const renderGroup = (group: ReviewBlock[], key: string): ReactNode => {
    const first = group[0]!;
    if (first.table || first.kind === "table-cell") {
      const rows: Array<{ key: string; cells: Array<{ key: string; header: boolean; rowSpan?: number; colSpan?: number; blocks: ReviewBlock[] }> }> = [];
      let lastRowId: number | undefined;
      let lastColId: number | undefined;
      for (const blk of group) {
        const t = blk.table;
        if (rows.length === 0 || (t && t.row !== lastRowId)) {
          rows.push({ key: `r-${rows.length}`, cells: [] });
          lastRowId = t?.row;
          lastColId = undefined;
        }
        const currRow = rows[rows.length - 1]!;
        if (currRow.cells.length === 0 || !t || t.column !== lastColId) {
          currRow.cells.push({
            key: `c-${currRow.cells.length}`,
            header: Boolean(t?.header),
            rowSpan: t?.rowspan,
            colSpan: t?.colspan,
            blocks: [blk],
          });
          lastColId = t?.column;
        } else {
          currRow.cells[currRow.cells.length - 1]!.blocks.push(blk);
        }
      }
      return (
        <div key={key} className="paper-table-wrap">
          <table>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  {r.cells.map((cell) => {
                    const CellTag = cell.header ? "th" : "td";
                    return (
                      <CellTag key={cell.key} rowSpan={cell.rowSpan} colSpan={cell.colSpan}>
                        {cell.blocks.map((b) => renderBlock(b, b.flow !== undefined || b.display === false))}
                      </CellTag>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (group.length > 1 || first.display === false) {
      if (first.kind === "heading") {
        const lvl = Math.min(4, Math.max(1, first.level ?? 1));
        const inner = group.map((b) => renderBlock(b, true));
        if (lvl === 1) return <h1 key={key} className="paper-flow-p">{inner}</h1>;
        if (lvl === 2) return <h2 key={key} className="paper-flow-p">{inner}</h2>;
        if (lvl === 3) return <h3 key={key} className="paper-flow-p">{inner}</h3>;
        return <h4 key={key} className="paper-flow-p">{inner}</h4>;
      }
      return (
        <p key={key} className="paper-flow-p" data-prose={first.kind === "paragraph" && !first.list_item || undefined}>
          {onDiscussBlock && <button type="button" className="discuss-whole" onClick={() => onDiscussBlock(first.id)}>讨论整段</button>}
          {group.map((b) => renderBlock(b, true))}
        </p>
      );
    }
    return renderBlock(first, false);
  };

  const renderSequence = (blocks: ReviewBlock[], keyPrefix: string): ReactNode =>
    groupBlocks(blocks).map((group, idx) => renderGroup(group, `${keyPrefix}-${idx}`));

  const renderPaperBody = (): ReactNode => {
    const { document: doc, source } = workspace;
    if (doc.bilingual) {
      const pair = doc.bilingual;
      return (
        <>
          <div className="compare-label">
            <span className="after">原文 · {pair.source_language}</span>
            <span className="before">译文 · {pair.translation_language}</span>
          </div>
          {pair.rows.map((row, idx) => (
            <div key={`bi-${idx}`} className="compare-row">
              <section className="compare-side after" lang={pair.source_language} aria-label={`原文 · ${pair.source_language}`}>
                {renderSequence(
                  row.source.map((id) => indexes.blockMap.get(id)).filter((b): b is ReviewBlock => Boolean(b)),
                  `bi-s-${idx}`,
                )}
              </section>
              <section className="compare-side before" lang={pair.translation_language} aria-label={`译文 · ${pair.translation_language}`}>
                {renderSequence(
                  row.translation.map((id) => indexes.blockMap.get(id)).filter((b): b is ReviewBlock => Boolean(b)),
                  `bi-t-${idx}`,
                )}
              </section>
            </div>
          ))}
        </>
      );
    }

    if (doc.comparison) {
      const comp = doc.comparison;
      const groupedRows: Array<{ left: ReviewBlock[]; right: ReviewBlock[]; hasChange: boolean }> = [];
      for (let i = 0; i < comp.rows.length; ) {
        const left: ReviewBlock[] = [];
        const right: ReviewBlock[] = [];
        let hasChange = false;
        do {
          const r = comp.rows[i++]!;
          const lb = indexes.blockMap.get(r.before_block_id);
          const rb = indexes.blockMap.get(r.after_block_id);
          if (lb) {
            left.push(lb);
            if (indexes.changedBlockIds.has(lb.id)) hasChange = true;
          }
          if (rb) {
            right.push(rb);
            if (indexes.changedBlockIds.has(rb.id)) hasChange = true;
          }
        } while (
          i < comp.rows.length &&
          left[0] &&
          right[0] &&
          indexes.blockMap.get(comp.rows[i]!.before_block_id) &&
          indexes.blockMap.get(comp.rows[i]!.after_block_id) &&
          sameGroup(left[0], indexes.blockMap.get(comp.rows[i]!.before_block_id)!) &&
          sameGroup(right[0], indexes.blockMap.get(comp.rows[i]!.after_block_id)!)
        );
        groupedRows.push({ left, right, hasChange });
      }
      const visibleRows = onlyChangedDiffs && showComparison ? groupedRows.filter((r) => r.hasChange) : groupedRows;
      return (
        <>
          <div className="compare-label">
            <span className="before">本轮原文 · {comp.base_path}</span>
            <span className="after">候选稿 · {source.entry_path}</span>
          </div>
          {visibleRows.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">没有检测到文字改动</div>
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => setOnlyChangedDiffs(false)}>
                显示全部段落
              </button>
            </div>
          ) : (
            visibleRows.map((row, idx) => (
              <div key={`cmp-${idx}`} className="compare-row">
                <section className="compare-side before" aria-label="本轮原文">
                  {row.left.length > 0 ? renderGroup(row.left, `cmp-l-${idx}`) : null}
                </section>
                <section className="compare-side after" aria-label="候选稿">
                  {row.right.length > 0 ? renderGroup(row.right, `cmp-r-${idx}`) : null}
                </section>
              </div>
            ))
          )}
        </>
      );
    }

    return renderSequence(doc.pdf ? doc.blocks.filter(b => !indexes.pdfPages.has(b.id)) : doc.blocks, "seq");
  };

  const paperClass = [
    "paper-sheet",
    style,
    fit ? "fit" : "",
    white ? "white" : "",
    hasPair ? "comparing" : "",
    hasBilingual ? "bilingual" : "",
    hasPair && !showComparison ? "reading" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div className="reader-toolbar-wrap">
        <div className="reader-toolbar" role="toolbar" aria-label="阅读与定位工具栏">
          {hasPair && (
            <>
              <div className="segmented" id="modes" role="group" aria-label="阅读与对照视图">
                <button
                  type="button"
                  className={`segmented-btn${!showComparison ? " on" : ""}`}
                  id="read"
                  aria-pressed={!showComparison}
                  onClick={() => setShowComparison(false)}
                >
                  <BookOpen size={13} aria-hidden="true" />
                  <span>阅读</span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn${showComparison ? " on" : ""}`}
                  id="compare"
                  aria-pressed={showComparison}
                  onClick={() => setShowComparison(true)}
                >
                  <Columns2 size={13} aria-hidden="true" />
                  <span>{hasBilingual ? "双语对照" : "候选稿比较"}</span>
                </button>
              </div>
              {hasComparison && showComparison && (
                <button
                  type="button"
                  className={`btn btn-xs ${onlyChangedDiffs ? "btn-primary" : "btn-ghost"}`}
                  aria-pressed={onlyChangedDiffs}
                  title="仅显示存在改动的段落"
                  onClick={() => setOnlyChangedDiffs(!onlyChangedDiffs)}
                >
                  <Filter size={12} aria-hidden="true" />
                  <span>仅看改动 ({indexes.changedRowCount})</span>
                </button>
              )}
              <span className="tb-sep" aria-hidden="true" />
            </>
          )}

          {pdf && workspace.source.format !== "pdf" && <div className="segmented">
            {[false, true].map(show => <button type="button" key={String(show)}
              className={"segmented-btn" + (pdfVisible === show ? " on" : "")} aria-pressed={pdfVisible === show}
              onClick={() => useV2Store.setState({ pdfVisible: show, pendingSelection: null, docHitIndex: 0 })}>
              {show ? "PDF 原稿" : "LaTeX 排版"}
            </button>)}
          </div>}
          {pdf && pdfVisible ? <>
            <div className="tb-group">
              <input key={page} className="pdf-number zoom-val" type="number" aria-label="跳转页码"
                min={1} max={pdf.pages.length} defaultValue={page}
                onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
                onBlur={event => {
                  const next = pdf.pages[event.currentTarget.valueAsNumber - 1];
                  if (next) onPdfJump(next.image_id, true);
                  else event.currentTarget.value = String(page);
                }} />
              <span className="nav-counter">/ {pdf.pages.length}</span>
            </div>
            <button type="button" id="fit" className="btn btn-ghost btn-xs" aria-pressed={pdfFit === "width"} onClick={() => setPdfFit("width")}>适宽</button>
            <button type="button" id="fit-page" className="btn btn-ghost btn-xs" aria-pressed={pdfFit === "page"} onClick={() => setPdfFit("page")}>整页</button>
            <div className="tb-group">
              <button type="button" id="minus" className="icon-btn icon-btn-xs" aria-label="缩小原页" disabled={pdfFit === 25}
                onClick={() => setPdfFit(Math.max(25, (typeof pdfFit === "number" ? pdfFit : 100) - 25))}><Minus size={14} /></button>
              <button type="button" className="zoom-val" id="zoom" title="恢复实际大小" onClick={() => setPdfFit(100)}>
                {typeof pdfFit === "number" ? pdfFit : 100}%
              </button>
              <button type="button" id="plus" className="icon-btn icon-btn-xs" aria-label="放大原页" disabled={pdfFit === 300}
                onClick={() => setPdfFit(Math.min(300, (typeof pdfFit === "number" ? pdfFit : 100) + 25))}><Plus size={14} /></button>
            </div>
          </> : <>
          <select aria-label="正文排版" className="zoom-val" value={style} onChange={event => {
            setStyle(event.target.value);
            storageSet("researchspec:paper-style", event.target.value);
          }}>
            <option value="academic">传统学术</option>
            <option value="thesis">中文学位论文</option>
            <option value="comfortable">舒适阅读</option>
          </select>
          <button type="button" className="btn btn-xs btn-ghost" aria-pressed={white} onClick={() => {
            storageSet("researchspec:white-paper", white ? "off" : "on");
            setWhite(!white);
          }}>白纸</button>
          <button type="button" id="fit" className="btn btn-xs btn-ghost" aria-pressed={fit}
            onClick={() => { setFit(!fit); setPaperZoom(100); }}>适宽</button>
          <div className="tb-group">
            <button
              type="button"
              className="icon-btn icon-btn-xs"
              id="minus"
              title="缩小字号"
              aria-label="缩小字号"
              disabled={paperZoom <= 80}
              onClick={() => { setFit(false); setPaperZoom(paperZoom - 10); }}
            >
              <Minus size={14} />
            </button>
            <button type="button" className="zoom-val" id="zoom" title="恢复原始字号" onClick={() => { setFit(false); setPaperZoom(100); }}>
              {paperZoom}%
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-xs"
              id="plus"
              title="放大字号"
              aria-label="放大字号"
              disabled={paperZoom >= 200}
              onClick={() => { setFit(false); setPaperZoom(paperZoom + 10); }}
            >
              <Plus size={14} />
            </button>
          </div>

          </>}
          <button className="icon-btn icon-btn-xs" type="button" aria-label="切换全屏" title="切换全屏" onClick={() => void fullscreen()}>
            <Maximize2 size={14} />
          </button>
          <span className="tb-sep" aria-hidden="true" />
          <div className="tb-group">
            <button
              type="button"
              className="icon-btn icon-btn-xs"
              id="prev"
              title="上一条批注 (k)"
              aria-label="上一条批注"
              disabled={listedCount === 0}
              onClick={() => onStepAnnotation(-1)}
            >
              <ChevronUp size={14} />
            </button>
            <span className="nav-counter" id="counter">
              {activeListIndex < 0 ? "–" : activeListIndex + 1} / {listedCount}
            </span>
            <button
              type="button"
              className="icon-btn icon-btn-xs"
              id="next"
              title="下一条批注 (j)"
              aria-label="下一条批注"
              disabled={listedCount === 0}
              onClick={() => onStepAnnotation(1)}
            >
              <ChevronDown size={14} />
            </button>
          </div>

          {scrollStops.length > 0 && (
            <>
              <span className="tb-sep" aria-hidden="true" />
              <button
                type="button"
                className="btn btn-surface btn-xs"
                id="back"
                title="返回上一个阅读位置"
                onClick={onReturnPosition}
              >
                <CornerUpLeft size={12} aria-hidden="true" />
                <span>返回位置</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div ref={scrollRef} className={pdfVisible ? "reader-scroll pdf-scroll" : "reader-scroll"} id="paper-scroll" tabIndex={-1}>
        <article
          ref={paperRef}
          className={pdfVisible ? "pdf-document" : paperClass}
          id="paper"
          aria-label="审阅文稿"
        >
          {pdfVisible && pdf ? <PdfPages key={workspace.snapshot_id} fit={pdfFit} scrollRef={scrollRef}
            marksByBlock={marksByBlock} currentHitBlockId={currentHitBlockId} registerBlockEl={registerBlockEl}
            onOpenMarks={onOpenMarks} onDiscussBlock={onDiscussBlock} /> : <>
          {(!workspace.document.blocks[0] || workspace.document.blocks[0].kind !== "heading") && <h1>{workspace.title}</h1>}
          {workspace.source.capture_limitations.length > 0 && (
            <p className="kind-note">{workspace.source.capture_limitations.join("；")}</p>
          )}
          {renderPaperBody()}
          </>}
        </article>
      </div>
    </>
  );
}
