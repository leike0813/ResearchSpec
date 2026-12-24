import { diffArrays } from "diff";
import type { ReviewWorkspaceV2 } from "./types";

export interface DiffRange {
  start: number;
  end: number;
}

export interface DiffSegment {
  text: string;
  kind: "equal" | "removed" | "added";
}

interface Token {
  text: string;
  start: number;
  end: number;
}

function tokenize(text: string): Token[] {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
    return Array.from(segmenter.segment(text), (part) => ({
      text: part.segment,
      start: part.index,
      end: part.index + part.segment.length,
    }));
  }
  const out: Token[] = [];
  const re = /\s+|[A-Za-z0-9_]+|./gu;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    out.push({ text: match[0], start: match.index, end: match.index + match[0].length });
  }
  return out;
}

function mergeAdjacentRanges(ranges: DiffRange[]): DiffRange[] {
  if (ranges.length <= 1) return ranges;
  const merged: DiffRange[] = [ranges[0]!];
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = merged[merged.length - 1]!;
    const curr = ranges[i]!;
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/** Myers word-level diff via `diff` library + Intl.Segmenter for CJK/Latin accuracy without length cutoff. */
export function computeTextDiffRanges(beforeText: string, afterText: string): { before: DiffRange[]; after: DiffRange[] } {
  if (beforeText === afterText) return { before: [], after: [] };
  const leftTokens = tokenize(beforeText);
  const rightTokens = tokenize(afterText);
  const parts = diffArrays(
    leftTokens.map((t) => t.text),
    rightTokens.map((t) => t.text),
  );
  const beforeRanges: DiffRange[] = [];
  const afterRanges: DiffRange[] = [];
  let li = 0;
  let ri = 0;
  for (const part of parts) {
    const count = part.value.length;
    if (part.removed) {
      const first = leftTokens[li];
      const last = leftTokens[li + count - 1];
      if (first && last) beforeRanges.push({ start: first.start, end: last.end });
      li += count;
    } else if (part.added) {
      const first = rightTokens[ri];
      const last = rightTokens[ri + count - 1];
      if (first && last) afterRanges.push({ start: first.start, end: last.end });
      ri += count;
    } else {
      li += count;
      ri += count;
    }
  }
  return { before: mergeAdjacentRanges(beforeRanges), after: mergeAdjacentRanges(afterRanges) };
}

export function computeWordDiffSegments(beforeText: string, afterText: string): {
  before: DiffSegment[];
  after: DiffSegment[];
  hasChanges: boolean;
} {
  if (beforeText === afterText) {
    return {
      before: [{ text: beforeText, kind: "equal" }],
      after: [{ text: afterText, kind: "equal" }],
      hasChanges: false,
    };
  }
  const leftTokens = tokenize(beforeText).map((t) => t.text);
  const rightTokens = tokenize(afterText).map((t) => t.text);
  const parts = diffArrays(leftTokens, rightTokens);
  const before: DiffSegment[] = [];
  const after: DiffSegment[] = [];
  for (const part of parts) {
    const joined = part.value.join("");
    if (!joined) continue;
    if (part.removed) before.push({ text: joined, kind: "removed" });
    else if (part.added) after.push({ text: joined, kind: "added" });
    else {
      before.push({ text: joined, kind: "equal" });
      after.push({ text: joined, kind: "equal" });
    }
  }
  return { before, after, hasChanges: true };
}

export function computeWorkspaceComparisonDiffs(workspace: ReviewWorkspaceV2): {
  rangesByBlock: Record<string, DiffRange[]>;
  changedRowCount: number;
  changedBlockIds: Set<string>;
} {
  const comparison = workspace.document.comparison;
  const rangesByBlock: Record<string, DiffRange[]> = {};
  const changedBlockIds = new Set<string>();
  let changedRowCount = 0;
  if (!comparison) return { rangesByBlock, changedRowCount, changedBlockIds };
  const blocks = new Map(workspace.document.blocks.map((block) => [block.id, block]));
  for (const row of comparison.rows) {
    const before = blocks.get(row.before_block_id);
    const after = blocks.get(row.after_block_id);
    if (!before || !after || before.text === after.text) continue;
    changedRowCount += 1;
    const { before: bRanges, after: aRanges } = computeTextDiffRanges(before.text, after.text);
    if (bRanges.length) {
      rangesByBlock[before.id] = bRanges;
      changedBlockIds.add(before.id);
    }
    if (aRanges.length) {
      rangesByBlock[after.id] = aRanges;
      changedBlockIds.add(after.id);
    }
  }
  return { rangesByBlock, changedRowCount, changedBlockIds };
}
