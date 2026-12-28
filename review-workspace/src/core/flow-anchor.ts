import {
  buildTextAnchorSpan,
  canSpanFlowRange,
  checkTextAnchorSpan,
  getFlowGroup,
  isFlowInlineAtomic,
  isFlowSelectableBlock,
  isUtf16Boundary,
  sameTableCell,
  type ResolvedTextSpan,
  type SpanOptions,
  type SpanSlice,
} from "../../../src/review-workspace/flow-span";
import type { CommentAnchor, ReviewBlock, TextAnchor } from "./types";

export { getFlowGroup, isFlowInlineAtomic, sameTableCell };

function toTextAnchor(span: ResolvedTextSpan, snapshotId: string): TextAnchor {
  return {
    kind: "text",
    snapshot_id: snapshotId,
    block_id: span.block_id,
    ...(span.end_block_id !== undefined ? { end_block_id: span.end_block_id } : {}),
    start: span.start,
    end: span.end,
    exact_quote: span.exact_quote,
    prefix: span.prefix,
    suffix: span.suffix,
  };
}

export function makeFlowTextAnchor(
  blocks: readonly ReviewBlock[],
  startBlockId: string,
  rawStart: number,
  endBlockId: string,
  rawEnd: number,
  snapshotId: string,
  options?: SpanOptions,
): TextAnchor | null {
  const span = buildTextAnchorSpan(blocks, startBlockId, rawStart, endBlockId, rawEnd, options);
  return span ? toTextAnchor(span, snapshotId) : null;
}

export function validateFlowTextAnchor(
  blocks: readonly ReviewBlock[],
  anchor: TextAnchor,
  snapshotId: string,
  options?: SpanOptions,
): string | null {
  if (anchor.snapshot_id !== snapshotId) return "指向的冻结快照已不匹配。";
  const checked = checkTextAnchorSpan(blocks, anchor, options);
  return checked.ok ? null : checked.error;
}

export function expandAnchorToBlockSlices(
  blocks: readonly ReviewBlock[],
  anchor: CommentAnchor,
): SpanSlice[] {
  if (anchor.kind === "text") {
    const checked = checkTextAnchorSpan(blocks, anchor, { allowAdjacentParagraphs: true });
    return checked.ok ? checked.span.slices : [];
  }
  const block = blocks.find(b => b.id === anchor.block_id);
  return block ? [{ blockId: block.id, start: 0, end: block.text.length }] : [];
}

interface FlowPosition {
  blockIndex: number;
  offset: number;
}

/** Enumerate all valid atomic boundary stops across a flow group (never splitting inline formulas/citations). */
function flowBoundaryStops(group: readonly ReviewBlock[]): FlowPosition[] {
  const stops: FlowPosition[] = [];
  for (let i = 0; i < group.length; i += 1) {
    const blk = group[i]!;
    if (!isFlowSelectableBlock(blk)) break;
    if (isFlowInlineAtomic(blk)) {
      stops.push({ blockIndex: i, offset: 0 });
      stops.push({ blockIndex: i, offset: blk.text.length });
    } else {
      for (let pos = 0; pos <= blk.text.length; pos += 1) {
        if (!isUtf16Boundary(blk.text, pos)) continue;
        stops.push({ blockIndex: i, offset: pos });
      }
    }
  }
  return stops;
}

function positionToLinear(group: readonly ReviewBlock[], blockIndex: number, offset: number): number {
  let sum = 0;
  for (let i = 0; i < blockIndex; i += 1) sum += group[i]!.text.length;
  return sum + offset;
}

export function stepFlowBoundary(
  blocks: readonly ReviewBlock[],
  anchor: TextAnchor,
  endpoint: "start" | "end",
  action: "prev" | "next" | "home" | "end",
  snapshotId: string,
): TextAnchor | null {
  const group = getFlowGroup(blocks, anchor.block_id);
  const sIdx = group.findIndex((b) => b.id === anchor.block_id);
  const eIdx = group.findIndex((b) => b.id === (anchor.end_block_id ?? anchor.block_id));
  if (sIdx < 0 || eIdx < sIdx) return null;

  const stops = flowBoundaryStops(group);
  if (stops.length < 2) return null;

  const curStartLin = positionToLinear(group, sIdx, anchor.start);
  const curEndLin = positionToLinear(group, eIdx, anchor.end);

  // Deduplicate stops that share the same linear boundary (end of block i == start of block i+1)
  const uniqueStops: Array<{ linear: number; asStart: FlowPosition; asEnd: FlowPosition }> = [];
  for (const pos of stops) {
    const linear = positionToLinear(group, pos.blockIndex, pos.offset);
    const existing = uniqueStops[uniqueStops.length - 1];
    if (existing && existing.linear === linear) {
      existing.asStart = pos;
    } else {
      uniqueStops.push({ linear, asStart: pos, asEnd: pos });
    }
  }

  const curIdx = uniqueStops.findIndex((st) => st.linear === (endpoint === "start" ? curStartLin : curEndLin));
  if (curIdx < 0) return null;

  let targetIdx = curIdx;
  if (action === "home") targetIdx = 0;
  else if (action === "end") targetIdx = uniqueStops.length - 1;
  else targetIdx = curIdx + (action === "prev" ? -1 : 1);

  while (targetIdx >= 0 && targetIdx < uniqueStops.length) {
    const candidate = uniqueStops[targetIdx]!;
    const nextStartPos = endpoint === "start" ? candidate.asStart : { blockIndex: sIdx, offset: anchor.start };
    const nextEndPos = endpoint === "end" ? candidate.asEnd : { blockIndex: eIdx, offset: anchor.end };
    const nextStartLin = endpoint === "start" ? candidate.linear : curStartLin;
    const nextEndLin = endpoint === "end" ? candidate.linear : curEndLin;
    if (nextStartLin >= nextEndLin) return null;
    const built = makeFlowTextAnchor(
      blocks,
      group[nextStartPos.blockIndex]!.id,
      nextStartPos.offset,
      group[nextEndPos.blockIndex]!.id,
      nextEndPos.offset,
      snapshotId,
    );
    if (built && (built.block_id !== anchor.block_id || built.end_block_id !== anchor.end_block_id || built.start !== anchor.start || built.end !== anchor.end)) {
      return built;
    }
    if (action === "home" || action === "end") break;
    targetIdx += action === "prev" ? -1 : 1;
  }
  return null;
}

export function makeWholeFlowTextAnchor(blocks: readonly ReviewBlock[], blockId: string, snapshotId: string): TextAnchor | null {
  const group = getFlowGroup(blocks, blockId);
  if (group.length <= 1 || !canSpanFlowRange(group, 0, group.length - 1)) return null;
  const first = group[0]!;
  const last = group[group.length - 1]!;
  return makeFlowTextAnchor(blocks, first.id, 0, last.id, last.text.length, snapshotId);
}
