import { pdfSpanError, type PdfDocument } from "./pdf-contract.js";

export interface SpanTableCoords {
  id: number;
  row: number;
  column: number;
  header: boolean;
  rowspan?: number;
  colspan?: number;
}

export interface SpanBlock {
  id: string;
  kind: string;
  text: string;
  flow?: number;
  list_item?: true;
  source_path: string | null;
  table?: SpanTableCoords;
  display?: boolean;
}

export interface SpanDocument {
  pdf?: PdfDocument;
  comparison?: { rows: readonly { before_block_id: string; after_block_id?: string }[] };
  bilingual?: { rows: readonly { source: readonly string[]; translation: readonly string[] }[] };
}

export interface TextSpanAnchor {
  block_id: string;
  end_block_id?: string;
  start: number;
  end: number;
  exact_quote: string;
  prefix: string;
  suffix: string;
}

export interface SpanSlice {
  blockId: string;
  start: number;
  end: number;
}

export interface SpanOptions {
  allowAdjacentParagraphs?: boolean;
  document?: SpanDocument;
}

export interface ResolvedTextSpan extends TextSpanAnchor {
  mode: "single" | "flow" | "paragraphs";
  slices: SpanSlice[];
  paragraph: string;
  before: string;
  after: string;
}

export type SpanCheck = { ok: true; span: ResolvedTextSpan } | { ok: false; error: string };

function flowBlock(blocks: readonly SpanBlock[], index: number): SpanBlock {
  const block = blocks[index];
  if (!block) throw new RangeError("Missing flow block");
  return block;
}

const CONTEXT_UNITS = 24;
const PARAGRAPH_SEPARATOR = "\n\n";

export function sameTableCell(a: SpanTableCoords | undefined, b: SpanTableCoords | undefined): boolean {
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

export function isFlowInlineAtomic(block: SpanBlock): boolean {
  return (block.kind === "formula" && block.display !== true) || block.kind === "citation";
}

export function isFlowSelectableBlock(block: SpanBlock): boolean {
  if (block.kind === "image") return false;
  if (block.kind === "formula") return block.display !== true;
  return true;
}

export function canSpanFlowRange(group: readonly SpanBlock[], startIdx: number, endIdx: number): boolean {
  if (startIdx < 0 || endIdx < startIdx || endIdx >= group.length) return false;
  for (let i = startIdx; i <= endIdx; i += 1) {
    if (!isFlowSelectableBlock(flowBlock(group, i))) return false;
  }
  return true;
}

export function isUtf16Boundary(text: string, offset: number): boolean {
  return Number.isInteger(offset) && offset >= 0 && offset <= text.length &&
    (text.codePointAt(offset - 1) ?? 0) <= 0xffff;
}

function contextBefore(text: string, offset: number): string {
  let from = Math.max(0, offset - CONTEXT_UNITS);
  if (from > 0 && !isUtf16Boundary(text, from)) from -= 1;
  return text.slice(from, offset);
}

function contextAfter(text: string, offset: number): string {
  let to = Math.min(text.length, offset + CONTEXT_UNITS);
  if (to < text.length && !isUtf16Boundary(text, to)) to += 1;
  return text.slice(offset, to);
}

function flowBounds(blocks: readonly SpanBlock[], index: number): readonly [number, number] {
  let start = index;
  let end = index;
  while (start > 0 && sameFlowAdjacent(flowBlock(blocks, start - 1), flowBlock(blocks, index))) start--;
  while (end + 1 < blocks.length && sameFlowAdjacent(flowBlock(blocks, end + 1), flowBlock(blocks, index))) end++;
  return [start, end];
}

export function getFlowGroup<T extends SpanBlock>(blocks: readonly T[], blockId: string): T[] {
  const index = blocks.findIndex((block) => block.id === blockId);
  if (index < 0) return [];
  const [start, end] = flowBounds(blocks, index);
  return blocks.slice(start, end + 1);
}

function sameFlowAdjacent(a: SpanBlock, b: SpanBlock): boolean {
  return a.flow !== undefined && a.flow === b.flow && a.source_path === b.source_path && sameTableCell(a.table, b.table);
}

// Paired rows are immutable for the lifetime of the frozen document.
const sides = new WeakMap<SpanDocument, Map<string, string>>();
export function documentSide(doc: SpanDocument, id: string) {
  if (!doc.comparison && !doc.bilingual) return undefined;
  let index = sides.get(doc);
  if (!index) {
    index = new Map();
    for (const row of doc.comparison?.rows ?? []) {
      index.set(row.before_block_id, "左稿");
      if (row.after_block_id) index.set(row.after_block_id, "右稿");
    }
    for (const row of doc.bilingual?.rows ?? []) {
      for (const block of row.source) index.set(block, "原文");
      for (const block of row.translation) index.set(block, "译文");
    }
    sides.set(doc, index);
  }
  return index.get(id);
}

function isProse(blocks: readonly SpanBlock[], first: number, last: number): boolean {
  let hasText = false;
  for (let i = first; i <= last; i++) {
    const block = flowBlock(blocks, i);
    if (block.table || block.list_item || (block.kind !== "paragraph" && !isFlowInlineAtomic(block))) return false;
    if (block.kind === "paragraph") hasText = true;
    if (i === last || !sameFlowAdjacent(block, flowBlock(blocks, i + 1))) {
      if (!hasText) return false;
      hasText = false;
    }
  }
  return true;
}

function spanText(blocks: readonly SpanBlock[], startIdx: number, endIdx: number, startOffset: number, endOffset: number): string {
  let text = "";
  for (let i = startIdx; i <= endIdx; i += 1) {
    const block = flowBlock(blocks, i);
    if (i > startIdx && !sameFlowAdjacent(flowBlock(blocks, i - 1), block)) text += PARAGRAPH_SEPARATOR;
    const from = i === startIdx ? startOffset : 0;
    const to = i === endIdx ? endOffset : block.text.length;
    text += block.text.slice(from, to);
  }
  return text;
}

// Normalize browser ranges once. Imported anchors must match these normalized
// endpoints exactly, including the whole extent of any inline atom.
export function buildTextAnchorSpan(
  blocks: readonly SpanBlock[], startId: string, start: number, endId: string, end: number,
  options: SpanOptions = {},
): ResolvedTextSpan | null {
  let a = blocks.findIndex(block => block.id === startId);
  let b = startId === endId ? a : blocks.findIndex(block => block.id === endId);
  if (a < 0 || b < 0) return null;
  if (a > b || (a === b && start > end)) {
    [a, b] = [b, a];
    [start, end] = [end, start];
  }
  if (!isUtf16Boundary(flowBlock(blocks, a).text, start) || !isUtf16Boundary(flowBlock(blocks, b).text, end)) return null;
  while (a < b && start === flowBlock(blocks, a).text.length) {
    a++;
    start = 0;
  }
  while (a < b && !end) end = flowBlock(blocks, --b).text.length;
  if ((a === b && start >= end) || !canSpanFlowRange(blocks, a, b)) return null;
  const first = flowBlock(blocks, a);
  const last = flowBlock(blocks, b);
  const [left, flowEnd] = flowBounds(blocks, a);
  const right = b <= flowEnd ? flowEnd : flowBounds(blocks, b)[1];
  const mode = a === b ? "single" : b <= flowEnd ? "flow" : "paragraphs";
  if (mode === "paragraphs") {
    if (!options.allowAdjacentParagraphs || !first.source_path || !isProse(blocks, left, right)) return null;
    for (let i = a; i <= b; i++) if (flowBlock(blocks, i).source_path !== first.source_path) return null;
  }
  const doc = options.document;
  if (a !== b && doc?.pdf && pdfSpanError(doc, { block_id: first.id, end_block_id: last.id })) return null;
  if (a !== b && (doc?.comparison || doc?.bilingual)) {
    const side = documentSide(doc, first.id);
    if (!side) return null;
    for (let i = a + 1; i <= b; i++) if (documentSide(doc, flowBlock(blocks, i).id) !== side) return null;
  }
  if (isFlowInlineAtomic(first)) start = 0;
  if (isFlowInlineAtomic(last)) end = last.text.length;
  const exact_quote = spanText(blocks, a, b, start, end);
  if (!exact_quote.trim()) return null;
  const before = mode === "flow" ? spanText(blocks, left, a, 0, start) : first.text.slice(0, start);
  const after = mode === "flow" ? spanText(blocks, b, right, end, flowBlock(blocks, right).text.length) : last.text.slice(end);
  const slices = blocks.slice(a, b + 1).map((block, i) => ({
    blockId: block.id, start: i === 0 ? start : 0, end: i + a === b ? end : block.text.length,
  }));
  return {
    mode, block_id: first.id, ...(a !== b ? { end_block_id: last.id } : {}), start, end, exact_quote,
    before, after,
    prefix: contextBefore(before, before.length), suffix: contextAfter(after, 0), slices,
    paragraph: spanText(blocks, left, right, 0, flowBlock(blocks, right).text.length),
  };
}

export function checkTextAnchorSpan(
  blocks: readonly SpanBlock[], anchor: TextSpanAnchor, options: SpanOptions = {},
): SpanCheck {
  const span = buildTextAnchorSpan(blocks, anchor.block_id, anchor.start, anchor.end_block_id ?? anchor.block_id, anchor.end, options);
  if (!span || span.block_id !== anchor.block_id || span.end_block_id !== anchor.end_block_id ||
      span.start !== anchor.start || span.end !== anchor.end || span.exact_quote !== anchor.exact_quote) {
    return { ok: false, error: "选区边界或引文与冻结正文不一致。" };
  }
  if (typeof anchor.prefix !== "string" || typeof anchor.suffix !== "string" ||
      !span.before.endsWith(anchor.prefix) || !span.after.startsWith(anchor.suffix)) {
    return { ok: false, error: "选区上下文与冻结正文不一致。" };
  }
  return { ok: true, span };
}
