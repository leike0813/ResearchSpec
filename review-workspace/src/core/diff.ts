import { diffArrays } from "diff";
import type { ReviewBlock, ReviewWorkspaceV2 } from "./types.js";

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

export interface ComparisonGroup {
  before: ReviewBlock[];
  after: ReviewBlock[];
  kind: "added" | "removed" | "changed" | "equal" | "uncertain";
  reason?: string;
  segments?: DiffSegment[];
}

function indexEdition(blocks: ReviewBlock[]) {
  let section = "";
  const positions = new Map<string, number>();
  const rows = blocks.map((block, i) => {
    const { kind, text, level, table, resource_id, runs, mathml, display, list_item } = block;
    if (kind === "heading") section = text.slice(0, 300);
    const key = JSON.stringify([section, kind, text, level, table, resource_id, runs, mathml, display, list_item]);
    positions.set(key, positions.has(key) ? -1 : i);
    return { key, section };
  });
  return { rows, positions };
}

// A unique match is safe only if no other unique match crosses it in either direction.
export function compareBlocks(left: ReviewBlock[], right: ReviewBlock[]): ComparisonGroup[] {
  const started = Date.now();
  const overBudget = () => Date.now() - started > 180;
  const fallback = "超出精细比较范围，按原文并列";
  if (left.length + right.length > 20000 ||
      left.concat(right).reduce((n, b) => n + b.text.length + (b.mathml?.length ?? 0), 0) > 2000000)
    return [{ before: left, after: right, kind: "uncertain", reason: fallback }];
  const a = indexEdition(left), b = indexEdition(right);
  const matches: { i: number; j: number; safe: boolean }[] = [];
  let max = -1;
  a.rows.forEach(({ key }, i) => {
    const j = b.positions.get(key);
    if (a.positions.get(key) !== i || j === undefined || j < 0) return;
    matches.push({ i, j, safe: j > max });
    max = Math.max(max, j);
  });
  let min = right.length;
  for (let k = matches.length - 1; k >= 0; k--) {
    const match = matches[k]!;
    match.safe &&= match.j < min;
    min = Math.min(min, match.j);
  }
  const groups: ComparisonGroup[] = [];
  let l = 0, r = 0;
  const gap = (i: number, j: number): ComparisonGroup => {
    const before = left.slice(l, i), after = right.slice(r, j);
    const group = { before, after };
    const uncertain = (reason: string): ComparisonGroup => ({ ...group, kind: "uncertain", reason });
    if (!before.length || !after.length) return { ...group, kind: before.length ? "removed" : "added" };
    if (overBudget()) return uncertain(fallback);
    const x = before[0]!, y = after[0]!;
    if (before.length !== 1 || after.length !== 1 || x.kind !== y.kind ||
        a.positions.get(a.rows[l]!.key) === -1 || b.positions.get(b.rows[r]!.key) === -1 ||
        a.rows[l]!.section !== b.rows[r]!.section || b.positions.has(a.rows[l]!.key) || a.positions.has(b.rows[r]!.key))
      return uncertain("可能重复、移动或拆并，保留两侧原文");
    if (x.kind === "image") return x.resource_id && y.resource_id
      ? { ...group, kind: "changed", reason: "图像或图注变化，未细比" } : uncertain("缺少图像，未细比");
    if (x.table || y.table) {
      if (!x.table || !y.table || JSON.stringify(x.table) !== JSON.stringify(y.table) ||
          (x.table.rowspan ?? 1) > 1 || (x.table.colspan ?? 1) > 1) return uncertain("表格结构复杂，未细比");
    }
    if (x.text.length + y.text.length > 800) return uncertain(fallback);
    if (x.table || y.table) return { ...group, kind: "changed", reason: "单元格变化，按原文并列" };
    if (!["paragraph", "footnote", "bibliography"].includes(x.kind) ||
        x.text === y.text || x.flow !== undefined || y.flow !== undefined || /[$【［[\\]/u.test(x.text + y.text))
      return { ...group, kind: "changed", reason: "保留完整内容，未细比" };
    const parts = diffArrays(tokenize(x.text).map(t => t.text), tokenize(y.text).map(t => t.text));
    const segments: DiffSegment[] = parts.map(p => ({
      text: p.value.join(""), kind: p.added ? "added" : p.removed ? "removed" : "equal",
    }));
    if (!segments.some(s => s.kind === "equal" && /[\p{L}\p{N}]/u.test(s.text)))
      return uncertain("缺少可靠的对应文字");
    return { ...group, kind: "changed", segments };
  };
  for (const { i, j, safe } of matches) {
    if (!safe) continue;
    if (l !== i || r !== j) groups.push(gap(i, j));
    const block = left[i]!;
    const missing = block.kind === "image" && !block.resource_id;
    groups.push({ before: [block], after: [right[j]!], kind: missing ? "uncertain" : "equal",
      ...(missing && { reason: "图像不可用" }) });
    l = i + 1;
    r = j + 1;
  }
  if (l < left.length || r < right.length) groups.push(gap(left.length, right.length));
  return groups;
}
