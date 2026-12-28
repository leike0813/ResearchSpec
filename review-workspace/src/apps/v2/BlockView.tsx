import { CitationPreview } from "./CitationPreview";
import { Pencil } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DiffRange } from "../../core/diff";
import { buildSafeMathElement } from "../../core/mathml";
import type { BlockRun, ReviewAsset, ReviewBlock, TextMarkKind } from "../../core/types";
import { WHOLE_KINDS } from "../../core/v2-contract";
import { MarkSvgLayer } from "../../kit/image-annotator/MarkSvgLayer";
import { useV2Store } from "./store";

function InlineImageFrame({ block, asset }: { block: ReviewBlock; asset: ReviewAsset }) {
  const comments = useV2Store((s) => s.comments);
  const openImageModal = useV2Store((s) => s.openImageModal);
  const [imgSize, setImgSize] = useState({ width: 0, height: 0 });
  const imgComments = useMemo(
    () => comments.filter((c) => c.anchor.kind === "image" && c.anchor.block_id === block.id),
    [comments, block.id],
  );
  return (
    <span
      className="block-image-frame"
      onDoubleClick={(event) => {
        event.stopPropagation();
        openImageModal(block.id, imgComments[0]?.comment_id ?? null);
      }}
    >
      <img
        src={`data:${asset.mime};base64,${asset.base64}`}
        alt={block.text || "图片"}
        loading="lazy"
        onLoad={(event) => {
          const el = event.currentTarget;
          setImgSize({
            width: el.naturalWidth || el.clientWidth || 240,
            height: el.naturalHeight || el.clientHeight || 180,
          });
        }}
      />
      {imgComments.length > 0 && imgSize.width > 0 && (
        <span className="block-image-overlay" data-inline-image-overlay={block.id}>
          <MarkSvgLayer stageSize={imgSize} comments={imgComments} readOnly />
        </span>
      )}
      {imgComments.length > 0 && (
        <button
          type="button"
          className="block-image-badge"
          title="打开图片标注工作室"
          onClick={(event) => {
            event.stopPropagation();
            openImageModal(block.id, imgComments[0]?.comment_id ?? null);
          }}
        >
          {imgComments.length} 处标记
        </button>
      )}
    </span>
  );
}

export interface RenderedMark {
  id: string;
  start: number;
  end: number;
  mine: boolean;
  active: boolean;
  discussion?: boolean;
}

const KIND_LABEL: Record<string, string> = {
  heading: "标题",
  paragraph: "正文",
  "table-cell": "表格单元格",
  footnote: "脚注",
  bibliography: "参考文献",
  code: "代码",
  "raw-source": "原始 LaTeX",
  formula: "公式",
  image: "图片",
  citation: "文内引用",
};

function wholeLabel(kind: string): string {
  if (kind === "image") return "图片批注";
  if (kind === "citation") return "引用批注";
  if (kind === "formula") return "公式批注";
  if (kind === "table-cell") return "整格批注";
  if (kind === "paragraph" || kind === "heading") return "批注此块";
  return `${KIND_LABEL[kind] ?? kind}批注`;
}

function wrapTextRunMark(node: ReactNode, mark: TextMarkKind, key: string): ReactNode {
  switch (mark) {
    case "strong":
      return <strong key={key}>{node}</strong>;
    case "emphasis":
      return <em key={key}>{node}</em>;
    case "code":
      return <code key={key}>{node}</code>;
    case "subscript":
      return <sub key={key}>{node}</sub>;
    case "superscript":
      return <sup key={key}>{node}</sup>;
    case "link":
      return (
        <span key={key} className="mk-link" role="link" aria-disabled="true">
          {node}
        </span>
      );
  }
}

export function findSearchRanges(text: string, query: string): Array<{ start: number; end: number }> {
  if (!query) return [];
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const out: Array<{ start: number; end: number }> = [];
  let idx = 0;
  while ((idx = lower.indexOf(q, idx)) !== -1) {
    out.push({ start: idx, end: idx + q.length });
    idx += q.length;
  }
  return out;
}

export function renderSegmentedText(
  block: ReviewBlock,
  marks: readonly RenderedMark[],
  diffs: readonly DiffRange[],
  searchQuery: string,
  isCurrentHitBlock: boolean,
  onOpenMarks: (entries: RenderedMark[], event: React.MouseEvent | React.KeyboardEvent) => void,
  word?: { start: number; end: number; hits: ReturnType<typeof findSearchRanges> },
): ReactNode {
  const runs: BlockRun[] = block.runs.length > 0 ? block.runs : [{ text: block.text, marks: [] }];
  const runOffsets: number[] = [];
  let offset = 0;
  for (const run of runs) {
    runOffsets.push(offset);
    offset += run.text.length;
  }
  const hits = word?.hits ?? findSearchRanges(block.text, searchQuery);
  const points: number[] = [0, block.text.length];
  runs.forEach((run, i) => {
    points.push(runOffsets[i]!, runOffsets[i]! + run.text.length);
  });
  for (const m of marks) points.push(m.start, m.end);
  for (const d of diffs) points.push(d.start, d.end);
  for (const h of hits) points.push(h.start, h.end);

  const from = word?.start ?? 0;
  const to = word?.end ?? block.text.length;
  const cuts = [...new Set([from, to, ...points.filter((p) => p > from && p < to)])].sort((a, b) => a - b);
  const isBefore = block.id.startsWith("before-");
  const pieces: ReactNode[] = [];

  for (let i = 0; i < cuts.length - 1; i += 1) {
    const start = cuts[i]!;
    const end = cuts[i + 1]!;
    if (end <= start) continue;
    const text = block.text.slice(start, end);
    let runIndex = 0;
    for (let r = 0; r < runs.length; r += 1) {
      if (start >= runOffsets[r]!) runIndex = r;
    }
    let node: ReactNode = text;
    const runMarks = runs[runIndex]?.marks ?? [];
    for (let m = runMarks.length - 1; m >= 0; m -= 1) {
      node = wrapTextRunMark(node, runMarks[m]!, `m-${i}-${m}`);
    }
    if (hits.some((h) => start >= h.start && end <= h.end)) {
      node = (
        <span key={`h-${i}`} className={`search-hit${isCurrentHitBlock ? " is-current" : ""}`}>
          {node}
        </span>
      );
    }
    if (diffs.some((d) => start >= d.start && end <= d.end)) {
      node = (
        <span key={`d-${i}`} className={isBefore ? "diff-before" : "diff-after"}>
          {node}
        </span>
      );
    }
    const covering = marks.filter((m) => m.start < end && m.end > start);
    const cover = covering.filter(m => !m.discussion);
    if (covering.length > cover.length) {
      node = <span className="discussion-quote">{node}</span>;
    }
    if (cover.length > 0) {
      const isMine = cover.every((entry) => entry.mine);
      const isOverlap = cover.length > 1;
      const isActive = cover.some((entry) => entry.active);
      const cls = [isOverlap ? "overlap" : "", isMine ? "mine" : "", isActive ? "active" : ""].filter(Boolean).join(" ");
      const coverSnapshot = cover.slice();
      node = (
        <mark
          key={`k-${i}`}
          className={cls || undefined}
          data-annotations={cover.map(m => m.id).join(" ")}
          data-overlap-count={isOverlap ? String(cover.length) : undefined}
          tabIndex={0}
          role="button"
          aria-label={isOverlap ? `${cover.length} 条批注，按回车查看` : `批注 ${cover[0]!.id}，按回车查看`}
          onClick={(event) => {
            if (String(window.getSelection()?.toString() ?? "").length > 0) return;
            event.stopPropagation();
            onOpenMarks(coverSnapshot, event);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.stopPropagation();
              onOpenMarks(coverSnapshot, event);
            }
          }}
        >
          {node}
        </mark>
      );
    } else {
      node = <span key={`s-${i}`}>{node}</span>;
    }
    pieces.push(node);
  }
  return pieces;
}

function SafeMathView({ block, isInline }: { block: ReviewBlock; isInline: boolean }) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const hasMathRef = useRef(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren();
    const mathEl = buildSafeMathElement(block, isInline);
    hasMathRef.current = Boolean(mathEl);
    if (mathEl) host.append(mathEl);
  }, [block, isInline]);

  return <span ref={hostRef} className="math-host" />;
}

interface BlockViewProps {
  citationTarget?: ReviewBlock;
  onJumpCitation(id: string, focus: boolean): void;
  block: ReviewBlock;
  inline?: boolean;
  asset?: ReviewAsset;
  marks: RenderedMark[];
  diffs: DiffRange[];
  searchQuery: string;
  isCurrentHit: boolean;
  isFlashing: boolean;
  onAddWhole(blockId: string): void;
  onDiscussBlock?: (blockId: string) => void;
  onOpenMarks(entries: RenderedMark[], event: React.MouseEvent | React.KeyboardEvent): void;
  onOpenObjectMenu(block: ReviewBlock, rect: DOMRect): void;
  registerBlockEl(blockId: string, el: HTMLElement | null): void;
}

export const BlockView = memo(function BlockView({
  block,
  inline = false,
  citationTarget,
  onJumpCitation,
  asset,
  marks,
  diffs,
  searchQuery,
  isCurrentHit,
  isFlashing,
  onAddWhole,
  onDiscussBlock,
  onOpenMarks,
  onOpenObjectMenu,
  registerBlockEl,
}: BlockViewProps) {
  const isObject = WHOLE_KINDS.has(block.kind);
  const label = wholeLabel(block.kind);
  const annotations = marks.filter(mark => !mark.discussion);
  const hasMarks = annotations.length > 0;
  const isActive = marks.some((m) => m.active);
  const inlineMine = inline && isObject && hasMarks && annotations.every((m) => m.mine);
  const inlineOverlap = inline && isObject && annotations.length > 1;
  const wrapClass = [
    "review-block",
    block.kind,
    block.list_item ? "list-item" : "",
    inline ? "inline" : "",
    isObject ? "obj" : "",
    hasMarks ? "targeted" : "",
    inline && isObject && hasMarks ? "inline-marked" : "",
    inlineMine ? "mine" : "",
    inlineOverlap ? "overlap" : "",
    isActive ? "active" : "",
    isFlashing ? "flash" : "",
    marks.length !== annotations.length ? "discussing" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const textContent = renderSegmentedText(block, marks, diffs, searchQuery, isCurrentHit, onOpenMarks);

  const handleObjectActivate = (event: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>) => {
    if (!isObject) return;
    if ("button" in event) {
      if ((event.target as Element).closest("mark")) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
    }
    if (inline && hasMarks) {
      onOpenMarks(annotations, event);
      return;
    }
    onOpenObjectMenu(block, event.currentTarget.getBoundingClientRect());
  };

  const renderInner = () => {
    if (block.kind === "image") {
      return (
        <>
          {asset ? (
            <InlineImageFrame block={block} asset={asset} />
          ) : (
            <span className="kind-note">无法加载图片</span>
          )}
          <span className="text-target" data-text-target="" data-block-id={block.id} tabIndex={-1}>
            {textContent}
          </span>
        </>
      );
    }
    if (block.kind === "formula") {
      const canRenderMath = Boolean(block.mathml || (block.display === undefined && block.text.length < 4096));
      return (
        <>
          {canRenderMath && <SafeMathView block={block} isInline={inline} />}
          <span className="text-target tex-source" data-text-target="" data-block-id={block.id} tabIndex={-1} hidden={canRenderMath}>
            {textContent}
          </span>
        </>
      );
    }
    const commonProps = {
      className: "text-target",
      "data-text-target": "",
      "data-block-id": block.id,
      tabIndex: isObject ? -1 : block.kind === "heading" ? -1 : 0,
      id: block.kind === "heading" ? `section-${block.id}` : undefined,
      "data-heading": block.kind === "heading" ? block.id : undefined,
    };
    if (inline || block.kind === "citation") return <span {...commonProps}>{textContent}</span>;
    if (block.kind === "heading") {
      const lvl = Math.min(4, Math.max(1, block.level ?? 1));
      if (lvl === 1) return <h1 {...commonProps}>{textContent}</h1>;
      if (lvl === 2) return <h2 {...commonProps}>{textContent}</h2>;
      if (lvl === 3) return <h3 {...commonProps}>{textContent}</h3>;
      return <h4 {...commonProps}>{textContent}</h4>;
    }
    if (block.kind === "code" || block.kind === "raw-source") return <pre {...commonProps}>{textContent}</pre>;
    if (block.kind === "table-cell") return <div {...commonProps}>{textContent}</div>;
    return <p {...commonProps}>{textContent}</p>;
  };

  const WrapTag = inline ? "span" : "div";

  const content = (
    <WrapTag
      ref={(node: HTMLElement | null) => registerBlockEl(block.id, node)}
      className={wrapClass}
      data-block-wrap={block.id}
      data-block-id={block.id}
      tabIndex={isObject ? 0 : undefined}
      role={isObject ? "button" : undefined}
      aria-label={isObject ? `${label} · ${block.text}` : undefined}
      onClick={isObject ? handleObjectActivate : undefined}
      onKeyDown={
        isObject
          ? (event) => {
              if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                handleObjectActivate(event);
              }
            }
          : undefined
      }
    >
      {!isObject && !inline && (
        <button
          type="button"
          className="whole"
          title={label}
          aria-label={label}
          onClick={(event) => {
            event.stopPropagation();
            onAddWhole(block.id);
          }}
        >
          <Pencil size={11} aria-hidden="true" />
          <span>{label}</span>
        </button>
      )}
      {onDiscussBlock && !inline && !isObject && <button type="button" className="discuss-whole"
        onClick={() => onDiscussBlock(block.id)}>讨论整段</button>}
      {renderInner()}
      {block.note && <span className="kind-note">{block.note}</span>}
    </WrapTag>
  );
  return citationTarget ? (
    <CitationPreview target={citationTarget} onJump={id => onJumpCitation(id, true)}>{content}</CitationPreview>
  ) : content;
});
