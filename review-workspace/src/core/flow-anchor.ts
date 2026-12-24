import type { CommentAnchor, ReviewBlock, TableCoords, TextAnchor } from "./types";

export interface AnchorBlockSlice {
  blockId: string;
  start: number;
  end: number;
}

export function sameTableCell(a: TableCoords | undefined, b: TableCoords | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.row === b.row &&
    a.column === b.column &&
    a.header === b.header &&
    a.rowspan === b.rowspan &&
    a.colspan === b.colspan
  );
}

export function isFlowInlineAtomic(block: ReviewBlock): boolean {
  return (block.kind === "formula" && block.display !== true) || block.kind === "citation";
}

export function isFlowSelectableBlock(block: ReviewBlock): boolean {
  if (block.kind === "image") return false;
  if (block.kind === "formula") return block.display !== true;
  return true;
}

export function getFlowGroup(blocks: readonly ReviewBlock[], blockId: string): ReviewBlock[] {
  const index = blocks.findIndex((b) => b.id === blockId);
  if (index < 0) return [];
  const target = blocks[index]!;
  if (target.flow === undefined) return [target];
  let start = index;
  while (start > 0) {
    const prev = blocks[start - 1]!;
    if (prev.flow !== target.flow || prev.source_path !== target.source_path || !sameTableCell(prev.table, target.table)) break;
    start -= 1;
  }
  let end = index;
  while (end + 1 < blocks.length) {
    const next = blocks[end + 1]!;
    if (next.flow !== target.flow || next.source_path !== target.source_path || !sameTableCell(next.table, target.table)) break;
    end += 1;
  }
  return blocks.slice(start, end + 1);
}

export function canSpanFlowRange(group: readonly ReviewBlock[], startIdx: number, endIdx: number): boolean {
  if (startIdx < 0 || endIdx < startIdx || endIdx >= group.length) return false;
  for (let i = startIdx; i <= endIdx; i += 1) {
    if (!isFlowSelectableBlock(group[i]!)) return false;
  }
  return true;
}

/**
 * Construct a normalized TextAnchor for either a single block or a contiguous span
 * within one shared flow group (automatically snapping inline formulas/citations
 * atomically and trimming empty boundary slices).
 */
export function makeFlowTextAnchor(
  blocks: readonly ReviewBlock[],
  startBlockId: string,
  rawStart: number,
  endBlockId: string,
  rawEnd: number,
  snapshotId: string,
): TextAnchor | null {
  const group = getFlowGroup(blocks, startBlockId);
  if (group.length === 0) return null;
  let sIdx = group.findIndex((b) => b.id === startBlockId);
  let eIdx = group.findIndex((b) => b.id === endBlockId);
  if (sIdx < 0 || eIdx < 0) return null;

  let start = rawStart;
  let end = rawEnd;
  if (sIdx > eIdx) {
    [sIdx, eIdx] = [eIdx, sIdx];
    [start, end] = [end, start];
  }
  if (!canSpanFlowRange(group, sIdx, eIdx)) return null;

  // Snap atomic inline objects to full boundaries and trim zero-width edges.
  while (sIdx < eIdx) {
    const sb = group[sIdx]!;
    if (isFlowInlineAtomic(sb)) {
      if (start >= sb.text.length && start > 0) {
        sIdx += 1;
        start = 0;
        continue;
      }
      start = 0;
      break;
    }
    if (start >= sb.text.length) {
      sIdx += 1;
      start = 0;
      continue;
    }
    start = Math.max(0, start);
    break;
  }
  while (eIdx > sIdx) {
    const eb = group[eIdx]!;
    if (isFlowInlineAtomic(eb)) {
      if (end <= 0) {
        eIdx -= 1;
        end = group[eIdx]!.text.length;
        continue;
      }
      end = eb.text.length;
      break;
    }
    if (end <= 0) {
      eIdx -= 1;
      end = group[eIdx]!.text.length;
      continue;
    }
    end = Math.min(eb.text.length, end);
    break;
  }

  const startBlock = group[sIdx]!;
  const endBlock = group[eIdx]!;
  if (sIdx === eIdx) {
    if (isFlowInlineAtomic(startBlock)) {
      start = 0;
      end = startBlock.text.length;
    } else {
      start = Math.max(0, Math.min(startBlock.text.length, start));
      end = Math.max(0, Math.min(startBlock.text.length, end));
    }
    if (end <= start) return null;
    const quote = startBlock.text.slice(start, end);
    if (!quote.trim()) return null;
    return {
      kind: "text",
      snapshot_id: snapshotId,
      block_id: startBlock.id,
      start,
      end,
      exact_quote: quote,
      prefix: startBlock.text.slice(Math.max(0, start - 24), start),
      suffix: startBlock.text.slice(end, end + 24),
    };
  }

  if (isFlowInlineAtomic(startBlock)) start = 0;
  if (isFlowInlineAtomic(endBlock)) end = endBlock.text.length;
  if (start >= startBlock.text.length || end <= 0) return null;

  const middle = group.slice(sIdx + 1, eIdx).map((b) => b.text).join("");
  const quote = startBlock.text.slice(start) + middle + endBlock.text.slice(0, end);
  if (!quote.trim()) return null;

  const beforeText = group.slice(0, sIdx).map((b) => b.text).join("") + startBlock.text.slice(0, start);
  const afterText = endBlock.text.slice(end) + group.slice(eIdx + 1).map((b) => b.text).join("");
  return {
    kind: "text",
    snapshot_id: snapshotId,
    block_id: startBlock.id,
    end_block_id: endBlock.id,
    start,
    end,
    exact_quote: quote,
    prefix: beforeText.slice(Math.max(0, beforeText.length - 24)),
    suffix: afterText.slice(0, 24),
  };
}

export function validateFlowTextAnchor(blocks: readonly ReviewBlock[], anchor: TextAnchor, snapshotId: string): string | null {
  if (anchor.snapshot_id !== snapshotId) return "指向的冻结快照已不匹配。";
  const startIdx = blocks.findIndex((b) => b.id === anchor.block_id);
  const startBlock = startIdx >= 0 ? blocks[startIdx] : undefined;
  if (!startBlock) return "指向不存在的块。";

  if (!anchor.end_block_id) {
    if (!Number.isInteger(anchor.start) || anchor.start < 0) return "start 无效。";
    if (!Number.isInteger(anchor.end) || anchor.end < 1) return "end 无效。";
    if (anchor.end <= anchor.start) return "选区为空。";
    if (anchor.end > startBlock.text.length || startBlock.text.slice(anchor.start, anchor.end) !== anchor.exact_quote) {
      return "选文与块文本不一致。";
    }
    if (!startBlock.text.slice(0, anchor.start).endsWith(anchor.prefix) || !startBlock.text.slice(anchor.end).startsWith(anchor.suffix)) {
      return "选区上下文与块文本不一致。";
    }
    return null;
  }

  if (anchor.end_block_id === anchor.block_id) return "多块锚点起止块不能相同。";
  const group = getFlowGroup(blocks, anchor.block_id);
  const sIdx = group.findIndex((b) => b.id === anchor.block_id);
  const eIdx = group.findIndex((b) => b.id === anchor.end_block_id);
  if (sIdx < 0 || eIdx <= sIdx || startBlock.flow === undefined || !canSpanFlowRange(group, sIdx, eIdx)) {
    return "跨块选区必须位于同一段落流内且不包含图片或块级公式。";
  }
  const endBlock = group[eIdx]!;
  if (isFlowInlineAtomic(startBlock)) {
    if (anchor.start !== 0) return "行内对象起点偏移必须为 0。";
  } else if (!Number.isInteger(anchor.start) || anchor.start < 0 || anchor.start >= startBlock.text.length) {
    return "start 无效。";
  }
  if (isFlowInlineAtomic(endBlock)) {
    if (anchor.end !== endBlock.text.length) return "行内对象终点偏移必须覆盖完整对象。";
  } else if (!Number.isInteger(anchor.end) || anchor.end < 1 || anchor.end > endBlock.text.length) {
    return "end 无效。";
  }

  const middle = group.slice(sIdx + 1, eIdx).map((b) => b.text).join("");
  const expected = startBlock.text.slice(anchor.start) + middle + endBlock.text.slice(0, anchor.end);
  if (anchor.exact_quote !== expected) return "跨块选文与冻结正文不一致。";

  const beforeText = group.slice(0, sIdx).map((b) => b.text).join("") + startBlock.text.slice(0, anchor.start);
  const afterText = endBlock.text.slice(anchor.end) + group.slice(eIdx + 1).map((b) => b.text).join("");
  if (!beforeText.endsWith(anchor.prefix) || !afterText.startsWith(anchor.suffix)) {
    return "跨块选区上下文不一致。";
  }
  return null;
}

export function expandAnchorToBlockSlices(blocks: readonly ReviewBlock[], anchor: CommentAnchor): AnchorBlockSlice[] {
  const startIdx = blocks.findIndex((b) => b.id === anchor.block_id);
  if (startIdx < 0) return [];
  const startBlock = blocks[startIdx]!;
  if (anchor.kind !== "text") {
    return [{ blockId: startBlock.id, start: 0, end: startBlock.text.length }];
  }
  if (!anchor.end_block_id) {
    if (startBlock.text.slice(anchor.start, anchor.end) !== anchor.exact_quote) return [];
    return [{ blockId: startBlock.id, start: anchor.start, end: anchor.end }];
  }
  const group = getFlowGroup(blocks, anchor.block_id);
  const sIdx = group.findIndex((b) => b.id === anchor.block_id);
  const eIdx = group.findIndex((b) => b.id === anchor.end_block_id);
  if (sIdx < 0 || eIdx <= sIdx) return [];
  const slices: AnchorBlockSlice[] = [];
  for (let i = sIdx; i <= eIdx; i += 1) {
    const blk = group[i]!;
    const s = i === sIdx ? anchor.start : 0;
    const e = i === eIdx ? anchor.end : blk.text.length;
    if (e > s) slices.push({ blockId: blk.id, start: s, end: e });
  }
  return slices;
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
        // Avoid splitting UTF-16 surrogate pairs
        if (pos > 0 && pos < blk.text.length && /^[\uDC00-\uDFFF]$/.test(blk.text[pos] ?? "")) continue;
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
