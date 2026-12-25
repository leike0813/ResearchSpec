import { BookOpen, ChevronDown, ChevronUp, Minus, Pencil, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { expandAnchorToBlockSlices, sameTableCell } from "../../core/flow-anchor";
import { buildSafeMathElement } from "../../core/mathml";
import { rmRows } from "../../core/revision-master-contract";
import type { ReviewBlock, RMLocation, TextMarkKind, WholeAnchor } from "../../core/types";
import { SplitDiffText } from "../../kit/SplitDiffText";
import { computeSectionRanges, shortCommentLabel, shortThreadLabel } from "./labels";
import { computeSelectedComments, useRMStore } from "./store";

interface TraceAndReadingProps {
  readingPanelRef: React.RefObject<HTMLElement | null>;
  onOpenWholeComposer(anchor: WholeAnchor): void;
  onCaptureSelection(): void;
  onHighlightClick(note: string): void;
  onFocusRelationFeedback(relationTarget: string): void;
}

function wrapRunMark(node: ReactNode, mark: TextMarkKind, key: string): ReactNode {
  if (mark === "strong") return <strong key={key}>{node}</strong>;
  if (mark === "emphasis") return <em key={key}>{node}</em>;
  if (mark === "code") return <code key={key}>{node}</code>;
  return <span key={key}>{node}</span>;
}

function SafeInlineMath({ block, isInline }: { block: ReviewBlock; isInline: boolean }) {
  const hostRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren();
    const mathEl = buildSafeMathElement(block, isInline);
    if (mathEl) host.append(mathEl);
  }, [block, isInline]);
  return <span ref={hostRef} className="math-host" />;
}

function groupFlowBlocks(blocks: ReviewBlock[]): ReviewBlock[][] {
  const groups: ReviewBlock[][] = [];
  for (let i = 0; i < blocks.length; ) {
    const first = blocks[i++]!;
    const group: ReviewBlock[] = [first];
    if (first.flow !== undefined) {
      while (
        i < blocks.length &&
        blocks[i]!.flow === first.flow &&
        blocks[i]!.source_path === first.source_path &&
        sameTableCell(blocks[i]!.table, first.table)
      ) {
        group.push(blocks[i++]!);
      }
    }
    groups.push(group);
  }
  return groups;
}

export function TraceAndReading({
  readingPanelRef,
  onOpenWholeComposer,
  onCaptureSelection,
  onHighlightClick,
  onFocusRelationFeedback,
}: TraceAndReadingProps) {
  const workspace = useRMStore((s) => s.workspace);
  const indexes = useRMStore((s) => s.indexes);
  const stage = useRMStore((s) => s.stage);
  const selected = useRMStore((s) => s.selected);
  const selectedThread = useRMStore((s) => s.selectedThread);
  const reading = useRMStore((s) => s.reading);
  const annotations = useRMStore((s) => s.draft.feedback.annotations);

  const goToTarget = useRMStore((s) => s.goToTarget);
  const setReading = useRMStore((s) => s.setReading);
  const openDocumentAt = useRMStore((s) => s.openDocumentAt);

  const [showRawDoc, setShowRawDoc] = useState(false);

  if (!workspace || !indexes) return null;

  const cids = computeSelectedComments(workspace, selected, selectedThread);
  const cid = cids[0] ?? null;
  const item = cid ? indexes.commentsMap.get(cid) : undefined;
  const source = selectedThread ? indexes.threadsMap.get(selectedThread) : undefined;

  const openLocationInDoc = (loc: RMLocation) => {
    const doc = indexes.docsMap.get(loc.document_id);
    if (!doc) return;
    const idx = doc.blocks.findIndex((b) => b.id === loc.block_id);
    const range = computeSectionRanges(doc).find((r) => idx >= r.start && idx < r.end);
    openDocumentAt(doc.document_id, range?.start ?? 0);
  };

  // Precompute per-block annotation slices (supports both single-block and same-flow anchors)
  const slicesByBlock = new Map<string, Array<{ start: number; end: number; note: string }>>();
  for (const doc of workspace.documents) {
    for (const row of annotations) {
      if (!row.anchor || row.anchor.kind !== "text") continue;
      if (!doc.blocks.some((b) => b.id === row.anchor?.block_id)) continue;
      for (const slice of expandAnchorToBlockSlices(doc.blocks, row.anchor)) {
        const list = slicesByBlock.get(slice.blockId) ?? [];
        list.push({ start: slice.start, end: slice.end, note: row.note });
        slicesByBlock.set(slice.blockId, list);
      }
    }
  }

  const renderBlockText = (block: ReviewBlock): ReactNode => {
    const blockAnns = slicesByBlock.get(block.id) ?? [];
    if (block.runs.length > 0 && blockAnns.length === 0) {
      return block.runs.map((run, idx) => {
        let node: ReactNode = run.text;
        for (let m = run.marks.length - 1; m >= 0; m -= 1) {
          node = wrapRunMark(node, run.marks[m]!, `${idx}-${m}`);
        }
        return <span key={idx}>{node}</span>;
      });
    }
    const cuts = [
      ...new Set([0, block.text.length, ...blockAnns.flatMap((r) => [r.start, r.end])]),
    ]
      .filter((v) => v >= 0 && v <= block.text.length)
      .sort((a, b) => a - b);

    return cuts.slice(0, -1).map((start, i) => {
      const end = cuts[i + 1]!;
      const overlapping = blockAnns.filter((r) => r.start <= start && r.end >= end);
      const slice = block.text.slice(start, end);
      if (overlapping.length === 0) return <span key={i}>{slice}</span>;
      const joinedNote = overlapping.map((r) => r.note).join("；");
      return (
        <mark
          key={i}
          tabIndex={0}
          title={joinedNote}
          onClick={() => onHighlightClick(joinedNote)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onHighlightClick(joinedNote);
            }
          }}
        >
          {slice}
        </mark>
      );
    });
  };

  const renderSingleBlockContent = (block: ReviewBlock, inline: boolean) => {
    const asset = block.kind === "image" ? workspace.assets.find((a) => a.id === block.resource_id) : undefined;
    const blockAnns = slicesByBlock.get(block.id) ?? [];
    const inlineMarked = inline && (block.kind === "formula" || block.kind === "citation") && blockAnns.length > 0;
    const joinedNote = blockAnns.map((r) => r.note).join("；");

    if (block.kind === "image") {
      return asset && /^image\/(?:png|jpeg|gif|webp)$/.test(asset.mime) ? (
        <img src={`data:${asset.mime};base64,${asset.base64}`} alt={block.text || "冻结图片"} />
      ) : (
        <span>{block.text || "图片不可用"}</span>
      );
    }
    if (block.kind === "formula") {
      const canMath = Boolean(block.mathml || (block.display === undefined && block.text.length < 4096));
      return (
        <span
          className={inlineMarked ? "rm-inline-marked" : undefined}
          title={inlineMarked ? joinedNote : undefined}
          onClick={inlineMarked ? () => onHighlightClick(joinedNote) : undefined}
        >
          {canMath ? <SafeInlineMath block={block} isInline={inline} /> : <span>{block.text}</span>}
        </span>
      );
    }
    return renderBlockText(block);
  };

  const renderBlockGroup = (group: ReviewBlock[], key: string) => {
    const first = group[0]!;
    if (group.length > 1) {
      const headingFont = first.kind === "heading" ? `${Math.max(1, 1.45 - (first.level ?? 1) * 0.12)}rem` : undefined;
      return (
        <div key={key} className="doc-block-wrap">
          <div className="doc-block" style={headingFont ? { fontSize: headingFont, fontWeight: 600 } : undefined}>
            {group.map((blk) => (
              <span key={blk.id} className="doc-flow-part" data-block-id={blk.id} data-kind={blk.kind}>
                {renderSingleBlockContent(blk, true)}
              </span>
            ))}
          </div>
          <div className="block-tools">
            <button
              type="button"
              className="btn btn-surface btn-xs"
              onClick={() =>
                onOpenWholeComposer({
                  kind: "whole",
                  snapshot_id: workspace.snapshot_id,
                  block_id: first.id,
                  exact_quote: first.text,
                  prefix: "",
                  suffix: "",
                  resource_id: first.resource_id,
                })
              }
            >
              <Pencil size={11} aria-hidden="true" />
              <span>批注此块</span>
            </button>
          </div>
        </div>
      );
    }

    const block = first;
    const headingFont = block.kind === "heading" ? `${Math.max(1, 1.45 - (block.level ?? 1) * 0.12)}rem` : undefined;
    return (
      <div key={block.id} className="doc-block-wrap">
        <div
          className="doc-block"
          data-block-id={block.id}
          data-kind={block.kind}
          tabIndex={0}
          style={headingFont ? { fontSize: headingFont, fontWeight: 600 } : undefined}
        >
          {renderSingleBlockContent(block, false)}
        </div>
        <div className="block-tools">
          <button
            type="button"
            className="btn btn-surface btn-xs"
            onClick={() =>
              onOpenWholeComposer({
                kind: "whole",
                snapshot_id: workspace.snapshot_id,
                block_id: block.id,
                exact_quote: block.text,
                prefix: "",
                suffix: "",
                resource_id: block.resource_id,
              })
            }
          >
            <Pencil size={11} aria-hidden="true" />
            <span>批注此块</span>
          </button>
          {block.note && <span className="rs-meta">{block.note}</span>}
        </div>
      </div>
    );
  };

  const activeDoc = reading.documentId ? indexes.docsMap.get(reading.documentId) : workspace.documents[0];
  const docRanges = activeDoc ? computeSectionRanges(activeDoc) : [];
  const activeRange = docRanges.find((r) => r.start === reading.start) ?? docRanges[0];
  const relatedLocations = workspace.locations.filter((r) => cids.includes(r.comment_id));

  return (
    <>
      <section className="rm-card">
        <div className="rm-card-head">
          <h3 className="rm-sub-title">溯源与关联位置</h3>
        </div>
        <div id="trace" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {source && (
            <>
              <strong>
                {shortThreadLabel(indexes.threadsMap, String(source.thread_id))} · {String(source.normalized_summary ?? "")}
              </strong>
              <div className="rm-quote-block">
                {(workspace.business.atomic_comment_source_spans ?? [])
                  .filter((r) => r.comment_id === cid && r.thread_id === source.thread_id)
                  .map((r) => String(r.excerpt_text ?? ""))
                  .join("\n") || String(source.original_text ?? "")}
              </div>
              <details className="rm-details">
                <summary>查看原始意见全文</summary>
                <div className="rm-details-body">
                  <div className="rm-quote-block">{String(source.original_text ?? "")}</div>
                </div>
              </details>
              <div className="trace-choices" role="group" aria-label="对应的修订事项">
                {rmRows(workspace, "raw_thread_atomic_links", "thread_id", source.thread_id).map((edge) => {
                  const ecid = String(edge.comment_id);
                  return (
                    <button
                      key={ecid}
                      type="button"
                      className="trace-choice-btn"
                      aria-pressed={cid === ecid}
                      onClick={() => goToTarget(`comment:${ecid}`)}
                    >
                      <span className="trace-choice-id">{shortCommentLabel(indexes.commentsMap, ecid)}</span>
                      <span>{String(indexes.commentsMap.get(ecid)?.canonical_summary ?? "")}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {cid && item && (
            <>
              <div className="rm-sub-card">
                <h4>所需行动</h4>
                <p>{String(item.required_action ?? "")}</p>
                <div className="rs-row" style={{ flexWrap: "wrap", gap: "6px" }}>
                  <span className="rs-meta">来源：</span>
                  {rmRows(workspace, "raw_thread_atomic_links", "comment_id", cid).map((edge) => {
                    const tid = String(edge.thread_id);
                    return (
                      <button key={tid} type="button" className="btn btn-surface btn-xs" onClick={() => goToTarget(`thread:${tid}`)}>
                        {shortThreadLabel(indexes.threadsMap, tid)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {rmRows(workspace, "atomic_comment_target_locations", "comment_id", cid).map((locRow, idx) => {
                const label = String(locRow.target_location ?? "");
                const loc =
                  workspace.locations.find(
                    (r) => r.comment_id === cid && r.label === label && indexes.docsMap.get(r.document_id)?.role !== "after",
                  ) ?? workspace.locations.find((r) => r.comment_id === cid && indexes.docsMap.get(r.document_id)?.role !== "after");
                return (
                  <div key={idx} className="rm-sub-card">
                    <div className="rs-row" style={{ justifyContent: "space-between" }}>
                      <strong>{label}</strong>
                      {loc && (
                        <button type="button" className="btn btn-surface btn-xs" onClick={() => openLocationInDoc(loc)}>
                          打开章节
                        </button>
                      )}
                    </div>
                    {loc ? (
                      <div className="rm-quote-block">
                        {(indexes.blocksMap.get(loc.block_id)?.text ?? "").slice(loc.start, loc.end)}
                      </div>
                    ) : (
                      <span className="rs-meta">暂无可靠定位，可从左侧“文档”核对。</span>
                    )}
                  </div>
                );
              })}

              <details className="rm-details">
                <summary>拆分、合并与关联说明</summary>
                <div className="rm-details-body">
                  {rmRows(workspace, "atomic_comment_source_spans", "comment_id", cid).map((span, idx) => {
                    const tid = String(span.thread_id);
                    return (
                      <div key={idx} className="rm-sub-card">
                        <div className="rs-row" style={{ justifyContent: "space-between" }}>
                          <button type="button" className="btn btn-surface btn-xs" onClick={() => goToTarget(`thread:${tid}`)}>
                            {shortThreadLabel(indexes.threadsMap, tid)}
                          </button>
                          <button
                            type="button"
                            className="btn btn-surface btn-xs"
                            onClick={() => onFocusRelationFeedback(`relation:${tid}:${cid}`)}
                          >
                            对关联反馈
                          </button>
                        </div>
                        <div className="rm-quote-block">{String(span.excerpt_text ?? "")}</div>
                        {Boolean(span.note) && <span className="rs-meta">{String(span.note)}</span>}
                      </div>
                    );
                  })}
                </div>
              </details>
            </>
          )}
        </div>
      </section>

      <section ref={readingPanelRef} className="rm-reading-card" id="reading-panel">
        <div className="rm-reading-head">
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            aria-expanded={reading.open}
            onClick={() => setReading({ open: !reading.open })}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>稿件阅读与划选批注</span>
            {reading.open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {reading.open && (
            <div className="rs-row" style={{ gap: "6px", flexWrap: "wrap" }}>
              <div className="segmented" role="group" aria-label="阅读模式">
                <button
                  type="button"
                  className={`segmented-btn${reading.mode === "related" ? " on" : ""}`}
                  aria-pressed={reading.mode === "related"}
                  onClick={() => setReading({ mode: "related" })}
                >
                  相关片段
                </button>
                <button
                  type="button"
                  className={`segmented-btn${reading.mode === "document" ? " on" : ""}`}
                  aria-pressed={reading.mode === "document"}
                  onClick={() => setReading({ mode: "document", documentId: activeDoc?.document_id ?? null })}
                >
                  完整文档
                </button>
              </div>

              {reading.mode === "document" && activeDoc && (
                <select
                  className="select-compact"
                  aria-label="文档章节"
                  value={String(activeRange?.start ?? 0)}
                  onChange={(e) => setReading({ start: Number(e.target.value) })}
                >
                  {docRanges.map((r) => (
                    <option key={r.start} value={String(r.start)}>
                      {r.title}
                    </option>
                  ))}
                </select>
              )}

              <div className="rs-row" style={{ gap: "2px" }}>
                <button
                  type="button"
                  className="icon-btn icon-btn-xs"
                  aria-label="缩小阅读字号"
                  disabled={reading.zoom <= 80}
                  onClick={() => setReading({ zoom: Math.max(80, reading.zoom - 10) })}
                >
                  <Minus size={13} />
                </button>
                <span className="rs-meta" style={{ minWidth: "36px", textAlign: "center" }}>
                  {reading.zoom}%
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-xs"
                  aria-label="放大阅读字号"
                  disabled={reading.zoom >= 140}
                  onClick={() => setReading({ zoom: Math.min(140, reading.zoom + 10) })}
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>
          )}
        </div>

        {reading.open && (
          <div
            id="reading"
            className="rm-reading-body"
            style={{ "--rm-zoom": String(reading.zoom / 100) } as React.CSSProperties}
            onMouseUp={(e) => {
              if (!(e.target as Element).closest("button")) onCaptureSelection();
            }}
            onKeyUp={(e) => {
              if (e.shiftKey && e.key.startsWith("Arrow")) onCaptureSelection();
            }}
          >
            {reading.mode === "document" && activeDoc && activeRange ? (
              <>
                <div className="rs-row" style={{ justifyContent: "space-between" }}>
                  <strong>{activeDoc.title}</strong>
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setShowRawDoc((v) => !v)}>
                    {showRawDoc ? "隐藏原文" : "查看冻结原文"}
                  </button>
                </div>
                {groupFlowBlocks(activeDoc.blocks.slice(activeRange.start, activeRange.end)).map((grp, i) =>
                  renderBlockGroup(grp, `doc-${i}`),
                )}
                {showRawDoc && <div className="doc-block-wrap doc-block">{activeDoc.original_text}</div>}
              </>
            ) : relatedLocations.length === 0 ? (
              <div className="rm-alert-box is-warn">当前意见无可靠定位，可切换“完整文档”核对。</div>
            ) : (
              (() => {
                const displayed = new Set<string>();
                const paired = new Set<string>();
                return relatedLocations.map((location) => {
                  const doc = indexes.docsMap.get(location.document_id);
                  const idx = doc ? doc.blocks.findIndex((b) => b.id === location.block_id) : -1;
                  const nextHeading = doc ? doc.blocks.findIndex((b, i) => i > idx && b.kind === "heading") : -1;
                  const excerptBlocks =
                    doc && idx >= 0 && !displayed.has(location.block_id)
                      ? doc.blocks[idx]!.kind === "heading"
                        ? doc.blocks.slice(idx, Math.min(idx + 4, nextHeading < 0 ? doc.blocks.length : nextHeading))
                        : [doc.blocks[idx]!]
                      : [];
                  excerptBlocks.forEach((b) => displayed.add(b.id));

                  let pairEl: ReactNode = null;
                  if (stage === "round") {
                    const pair = workspace.locations.find((r) => r.location_id === location.paired_location_id);
                    if (pair && !paired.has(pair.location_id)) {
                      paired.add(location.location_id);
                      paired.add(pair.location_id);
                      const beforeLoc = indexes.docsMap.get(location.document_id)?.role === "before" ? location : pair;
                      const afterLoc = beforeLoc === location ? pair : location;
                      pairEl = (
                        <SplitDiffText
                          before={(indexes.blocksMap.get(beforeLoc.block_id)?.text ?? "").slice(beforeLoc.start, beforeLoc.end)}
                          after={(indexes.blocksMap.get(afterLoc.block_id)?.text ?? "").slice(afterLoc.start, afterLoc.end)}
                        />
                      );
                    }
                  }

                  return (
                    <div key={location.location_id} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div className="rs-row" style={{ justifyContent: "space-between" }}>
                        <span className="badge badge-warm">
                          {location.comment_id} · {location.label}
                        </span>
                        <button type="button" className="btn btn-surface btn-xs" onClick={() => openLocationInDoc(location)}>
                          打开章节
                        </button>
                      </div>
                      {groupFlowBlocks(excerptBlocks).map((grp, i) => renderBlockGroup(grp, `${location.location_id}-${i}`))}
                      {pairEl}
                    </div>
                  );
                });
              })()
            )}
          </div>
        )}
      </section>
    </>
  );
}
