import path from "node:path";

import katex from "katex";
import MarkdownIt from "markdown-it";

import { isSafeReviewMathml, MAX_REVIEW_MATH_TEX_LENGTH, ReviewBlockSchema, type ReviewBlock } from "./v2.js";

type BlockKind = ReviewBlock["kind"];
type ImageIds = Readonly<Record<string, string>>;
type TableCell = NonNullable<ReviewBlock["table"]>;
type Piece =
  | { kind: "text"; text: string; marks: ReviewBlock["runs"][number]["marks"] }
  | { kind: "formula"; text: string; display: boolean }
  | { kind: "image" | "citation"; text: string; resource: string | null };
type BlockOptions = Partial<Pick<ReviewBlock, "level" | "resource_id" | "note" | "runs" | "flow" | "table" | "display" | "mathml">>;
type FlowState = { nextFlow: number; nextTable: number };

function block(id: string, kind: BlockKind, text: string, sourcePath: string | null, options: BlockOptions = {}): ReviewBlock {
  const result: ReviewBlock = {
    id, kind, text, runs: options.runs ?? [], level: options.level ?? null, source_path: sourcePath,
    resource_id: options.resource_id ?? null, note: options.note ?? null,
  };
  if (options.flow !== undefined) result.flow = options.flow;
  if (options.table !== undefined) result.table = options.table;
  if (options.display !== undefined) result.display = options.display;
  if (options.mathml !== undefined) result.mathml = options.mathml;
  return result;
}

const nextId = (blocks: ReviewBlock[]): string => "b" + String(blocks.length + 1);
const asString = (value: unknown): string => typeof value === "string" ? value : "";

function formulaMathml(text: string, display: boolean): { mathml?: string; note: string | null } {
  if (text.length === 0) return { note: "公式为空，保留源码" };
  if (text.length > MAX_REVIEW_MATH_TEX_LENGTH) return { note: "公式源码超出安全长度，保留源码" };
  try {
    const rendered = katex.renderToString(text, {
      output: "mathml",
      displayMode: display,
      throwOnError: true,
      trust: false,
      strict: "error",
      maxExpand: 1000,
      maxSize: 20,
    });
    const start = rendered.indexOf("<math");
    const end = rendered.lastIndexOf("</math>");
    const mathml = start >= 0 && end >= start ? rendered.slice(start, end + "</math>".length) : "";
    if (mathml && isSafeReviewMathml(mathml)) return { mathml, note: null };
    return { note: "公式转换结果未通过安全检查，保留源码" };
  } catch (error) {
    const reason = (error instanceof Error ? error.message : String(error)).replace(/\s+/g, " ").trim().slice(0, 240);
    return { note: reason ? "公式未能安全转换：" + reason : "公式未能安全转换，保留源码" };
  }
}

function decodePath(value: string): string {
  const withoutPrefix = value.replaceAll("\\", "/").replace(/^\.\/+/, "");
  try {
    return decodeURIComponent(withoutPrefix);
  } catch {
    return withoutPrefix;
  }
}

function normalizedPath(value: string): string {
  const withoutPrefix = value.replaceAll("\\", "/").replace(/^\.\/+/, "");
  return path.posix.normalize(withoutPrefix);
}

type ImageBase = "source" | "embedded" | "latex";

export function localImagePath(reference: string): string | undefined {
  try {
    const name = decodeURIComponent(reference.trim().split(/[?#]/, 1)[0]).replaceAll("\\", "/");
    if (name && !name.includes("\0") && !/^(?:[A-Za-z][A-Za-z0-9+.-]*:|\/)/.test(name)) return name;
  } catch { /* Invalid percent encoding remains a visible fallback. */ }
}

function resolveImageId(reference: string | null, sourcePath: string, imageIds: ImageIds, imageBase: ImageBase): { id?: string; note?: string } {
  const decoded = reference && localImagePath(reference);
  if (!decoded) return { note: "图片不是可捕获的本地相对路径" };
  const fromSource = normalizedPath(path.posix.join(path.posix.dirname(sourcePath), decoded));
  const wanted = new Set(imageBase === "source" ? [fromSource] : [normalizedPath(decoded), fromSource]);
  const matched = new Set<string>();
  for (const [key, id] of Object.entries(imageIds)) {
    const name = normalizedPath(decodePath(key));
    if (wanted.has(name) || (imageBase === "latex" && wanted.has(name.slice(0, -path.posix.extname(name).length)))) matched.add(id);
  }
  if (matched.size === 1) return { id: [...matched][0] };
  return { note: matched.size > 1 ? "图片引用对应多个资源，未自动选择" : "图片资源未捕获" };
}

function emitPieces(state: FlowState, blocks: ReviewBlock[], pieces: Piece[], kind: BlockKind, sourcePath: string | null, imageIds: ImageIds, imageBase: ImageBase, level: number | null = null, table?: TableCell): void {
  const start = blocks.length;
  let runs: ReviewBlock["runs"] = [];
  const flush = () => {
    if (runs.length === 0) return;
    const text = runs.map((run) => run.text).join("");
    blocks.push(block(nextId(blocks), kind, text, sourcePath, { runs, level, table }));
    runs = [];
  };
  for (const piece of pieces) {
    if (piece.kind === "text") { runs.push({ text: piece.text, marks: piece.marks }); continue; }
    flush();
    if (piece.kind === "image") {
      const asset = resolveImageId(piece.resource, sourcePath ?? "", imageIds, imageBase);
      if (asset.id) blocks.push(block(nextId(blocks), "image", piece.text || "图片", sourcePath, { resource_id: asset.id, table }));
      else blocks.push(block(nextId(blocks), "raw-source", piece.text || `![图片](${piece.resource ?? ""})`, sourcePath, { note: asset.note, table }));
    } else if (piece.kind === "formula") {
      const safe = formulaMathml(piece.text, piece.display);
      blocks.push(block(nextId(blocks), "formula", piece.text, sourcePath, {
        table, display: piece.display, mathml: safe.mathml, note: safe.note,
      }));
    } else blocks.push(block(nextId(blocks), piece.kind, piece.text, sourcePath, { resource_id: piece.resource, table }));
  }
  flush();
  if (table && blocks.length === start) blocks.push(block(nextId(blocks), "table-cell", "", sourcePath, { table }));
  if (blocks.length - start > 1) {
    const flow = state.nextFlow++;
    for (let index = start; index < blocks.length; index++) blocks[index].flow = flow;
  }
}

function splitCitations(text: string, marks: ReviewBlock["runs"][number]["marks"]): Piece[] {
  const pieces: Piece[] = [];
  const pattern = /\[@([A-Za-z0-9_.:-]+)(?:[^\]]*)\]/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) pieces.push({ kind: "text", text: text.slice(last, match.index), marks });
    pieces.push({ kind: "citation", text: match[0], resource: match[1] ?? null });
    last = match.index + match[0].length;
  }
  if (last < text.length) pieces.push({ kind: "text", text: text.slice(last), marks });
  return pieces;
}

function markdownInline(tokens: ReturnType<typeof markdown.parse>): Piece[] {
  const pieces: Piece[] = [];
  const marks: ReviewBlock["runs"][number]["marks"] = [];
  for (const token of tokens) {
    if (token.type === "strong_open") { marks.push("strong"); continue; }
    if (token.type === "em_open") { marks.push("emphasis"); continue; }
    if (token.type === "link_open") { marks.push("link"); continue; }
    if (token.type === "strong_close" || token.type === "em_close" || token.type === "link_close") { marks.pop(); continue; }
    if (token.type === "image") { pieces.push({ kind: "image", text: token.content, resource: token.attrGet("src") }); continue; }
    if (token.type === "math_inline") { pieces.push({ kind: "formula", text: token.content, display: false }); continue; }
    if (token.type === "softbreak" || token.type === "hardbreak") { pieces.push({ kind: "text", text: "\n", marks: [...marks] }); continue; }
    if (token.type === "code_inline") pieces.push({ kind: "text", text: token.content, marks: ["code"] });
    if (token.type === "text" || token.type === "html_inline") pieces.push(...splitCitations(token.content, [...marks]));
  }
  return pieces;
}

const markdown = new MarkdownIt({ html: false, linkify: false, typographer: true });
markdown.inline.ruler.before("escape", "review_math_inline", (state, silent) => {
  const bracket = state.src.startsWith("\\(", state.pos);
  if (!bracket && (state.src[state.pos] !== "$" || state.src[state.pos + 1] === "$" || state.src[state.pos - 1] === "$")) return false;
  const start = state.pos + (bracket ? 2 : 1);
  const close = bracket ? "\\)" : "$";
  let end = state.src.indexOf(close, start);
  while (end !== -1 && state.src[end - 1] === "\\") end = state.src.indexOf(close, end + 1);
  if (end === -1 || !state.src.slice(start, end).trim()) return false;
  if (!bracket && (/\s/.test(state.src[start]) || /\s/.test(state.src[end - 1]) || /\d/.test(state.src[end + 1]))) return false;
  if (!silent) state.push("math_inline", "math", 0).content = state.src.slice(start, end);
  state.pos = end + close.length;
  return true;
});

markdown.block.ruler.before("paragraph", "review_math_display", (state, startLine, endLine, silent) => {
  const start = state.bMarks[startLine] + state.tShift[startLine];
  const open = state.src.slice(start, start + 2);
  if (open !== "$$" && open !== "\\[") return false;
  const close = open === "$$" ? "$$" : "\\]";
  const closingAt = state.src.indexOf(close, start + 2);
  if (closingAt < 0 || closingAt >= state.eMarks[endLine - 1]) return false;
  let closingLine = startLine;
  while (closingLine < endLine && state.eMarks[closingLine] <= closingAt) closingLine++;
  if (state.src.slice(closingAt + 2, state.eMarks[closingLine]).trim()) return false;
  if (silent) return true;
  const token = state.push("math_display", "math", 0);
  token.content = state.src.slice(start + 2, closingAt).trim();
  token.map = [startLine, closingLine + 1];
  state.line = closingLine + 1;
  return true;
}, { alt: ["paragraph"] });

function extractMarkdownFootnotes(source: string): { source: string; footnotes: Array<{ id: string; text: string }> } {
  const footnotes: Array<{ id: string; text: string }> = [];
  let fence: { marker: string; length: number } | undefined;
  const lines = source.split("\n").map((line) => {
    const tail = line.endsWith("\r") ? line.slice(0, -1) : line;
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(tail);
    if (fenceMatch?.[1]) {
      const marker = fenceMatch[1][0] ?? "";
      if (!fence) {
        fence = { marker, length: fenceMatch[1].length };
        return line;
      }
      if (marker === fence.marker && fenceMatch[1].length >= fence.length && !(fenceMatch[2] ?? "").trim()) {
        fence = undefined;
        return line;
      }
    }
    if (fence) return line;
    const match = /^\[\^([^\]]+)\]:\s*(.*)$/.exec(tail);
    if (!match) return line;
    footnotes.push({ id: match[1] ?? "", text: match[2] ?? "" });
    return "";
  });
  return { source: lines.join("\n"), footnotes };
}

export function reviewImageReferencesFromMarkdown(source: string): string[] {
  const references: string[] = [];
  const collect = (tokens: ReturnType<typeof markdown.parse>) => {
    for (const token of tokens) {
      if (token.type === "image") {
        const reference = token.attrGet("src");
        if (reference) references.push(reference);
      }
      if (token.children) collect(token.children);
    }
  };
  collect(markdown.parse(extractMarkdownFootnotes(source).source, {}));
  return references;
}

export function reviewBlocksFromMarkdown(source: string, sourcePath: string, imageIds: ImageIds = {}, imageBase: ImageBase = "source"): ReviewBlock[] {
  const blocks: ReviewBlock[] = [];
  const state: FlowState = { nextFlow: 0, nextTable: 0 };
  const extracted = extractMarkdownFootnotes(source);
  const tokens = markdown.parse(extracted.source, {});
  let listDepth = 0;
  let kind: BlockKind | null = null;
  let level: number | null = null;
  let tableId: number | null = null;
  let tableRow = -1;
  let tableColumn = 0;
  let inHeader = false;
  let tableCell: TableCell | undefined;
  for (const token of tokens) {
    if (token.type === "list_item_open") { listDepth++; continue; }
    if (token.type === "list_item_close") { listDepth--; continue; }
    if (token.type === "table_open") { tableId = state.nextTable++; tableRow = -1; tableColumn = 0; inHeader = false; continue; }
    if (token.type === "thead_open") { inHeader = true; continue; }
    if (token.type === "tbody_open" || token.type === "thead_close") { inHeader = false; continue; }
    if (token.type === "tr_open" && tableId !== null) { tableRow++; tableColumn = 0; tableCell = undefined; continue; }
    if (token.type === "th_open" || token.type === "td_open") {
      kind = "table-cell"; level = null;
      if (tableId !== null) tableCell = { id: tableId, row: tableRow, column: tableColumn, header: token.type === "th_open" || inHeader };
      continue;
    }
    if (token.type === "th_close" || token.type === "td_close") { tableCell = undefined; tableColumn++; continue; }
    if (token.type === "tr_close") { tableCell = undefined; continue; }
    if (token.type === "table_close") { tableId = null; tableCell = undefined; continue; }
    if (token.type === "heading_open") { kind = "heading"; level = Number(token.tag.slice(1)); continue; }
    if (token.type === "paragraph_open") { kind = "paragraph"; level = null; continue; }
    if (token.type === "fence" || token.type === "code_block") { blocks.push(block(nextId(blocks), "code", token.content, sourcePath)); continue; }
    if (token.type === "math_display") {
      const safe = formulaMathml(token.content, true);
      blocks.push(block(nextId(blocks), "formula", token.content, sourcePath, { display: true, mathml: safe.mathml, note: safe.note }));
      continue;
    }
    if (token.type === "inline" && kind) {
      const first = blocks.length;
      emitPieces(state, blocks, markdownInline(token.children ?? []), kind, sourcePath, imageIds, imageBase, level, kind === "table-cell" ? tableCell : undefined);
      if (listDepth) for (let i = first; i < blocks.length; i++) blocks[i].list_item = true;
    }
  }
  for (const item of extracted.footnotes) blocks.push(block(nextId(blocks), "footnote", `${item.id}: ${item.text}`, sourcePath));
  if (blocks.length === 0) blocks.push(block("b1", "raw-source", source, sourcePath, { note: "未能解析正文" }));
  return blocks;
}

type PandocNode = { t: string; c?: unknown };
const isNode = (value: unknown): value is PandocNode => typeof value === "object" && value !== null && "t" in value && typeof (value as PandocNode).t === "string";
const asArray = (value: unknown): unknown[] => Array.isArray(value) ? value : [];

export function reviewImageReferencesFromPandocAst(ast: unknown): string[] {
  const references: string[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (!isNode(node)) {
      if (typeof node === "object" && node !== null) for (const child of Object.values(node)) walk(child);
      return;
    }
    if (node.t === "Image") {
      const target = asArray(asArray(node.c)[2])[0];
      if (typeof target === "string" && target) references.push(target);
    }
    walk(node.c);
  };
  walk(ast);
  return references;
}

function pandocInline(nodes: unknown[], notes: string[] = []): Piece[] {
  const pieces: Piece[] = [];
  const walk = (node: unknown, marks: ReviewBlock["runs"][number]["marks"] = []) => {
    if (!isNode(node)) return;
    if (node.t === "Str") { pieces.push(...splitCitations(asString(node.c), marks)); return; }
    if (node.t === "Space" || node.t === "SoftBreak" || node.t === "LineBreak") { pieces.push({ kind: "text", text: node.t === "Space" ? " " : "\n", marks }); return; }
    if (node.t === "Code") { pieces.push({ kind: "text", text: asString(asArray(node.c)[1]), marks: [...marks, "code"] }); return; }
    if (node.t === "Math") {
      const value = asArray(node.c);
      pieces.push({ kind: "formula", text: asString(value[1]), display: isNode(value[0]) && value[0].t === "DisplayMath" });
      return;
    }
    if (node.t === "Span") {
      const value = asArray(node.c);
      const classes = asArray(asArray(value[0])[1]);
      if (classes.includes("math")) {
        const raw = pandocInline(asArray(value[1]), notes).map((part) => part.text).join("");
        const display = classes.some((name) => name === "display" || name === "block" || name === "math-display");
        pieces.push({ kind: "formula", text: raw.replace(/^\\[([]/, "").replace(/\\[)\]]$/, ""), display });
      } else for (const child of asArray(value[1])) walk(child, marks);
      return;
    }
    if (node.t === "Image") { const value = asArray(node.c); pieces.push({ kind: "image", text: pandocInline(asArray(value[1]), notes).map((part) => part.text).join(""), resource: asString(asArray(value[2])[0]) }); return; }
    if (node.t === "Cite") {
      const [ids, label] = asArray(node.c);
      const cites = asArray(ids);
      const key = cites.length === 1 ? (cites[0] as { citationId?: string } | undefined)?.citationId : null;
      pieces.push({ kind: "citation", text: pandocInline(asArray(label), notes).map(part => part.text).join("") || "[引用]",
        resource: ReviewBlockSchema.shape.resource_id.safeParse(key).data ?? null });
      return;
    }
    if (node.t === "Note") {
      const content = asArray(node.c).filter(isNode).flatMap((item) => pandocInline(asArray(item.c), notes)).map((part) => part.text).join("");
      notes.push(content);
      pieces.push({ kind: "citation", text: "[脚注 " + String(notes.length) + "]", resource: "note-" + String(notes.length) });
      return;
    }
    const mark = node.t === "Strong" ? "strong" : node.t === "Emph" ? "emphasis" : node.t === "Link" ? "link" : null;
    const children = node.t === "Link" ? asArray(asArray(node.c)[1]) : asArray(node.c);
    for (const child of children) walk(child, mark ? [...marks, mark] as typeof marks : marks);
  };
  for (const node of nodes) walk(node);
  return pieces;
}

export function reviewBlocksFromPandocAst(ast: unknown, sourcePath: string, imageIds: ImageIds = {}, fallbacks: Array<{ text: string; source_path: string; note: string }> = [], imageBase: ImageBase = "source"): ReviewBlock[] {
  const root = ast as { blocks?: unknown[] };
  if (!Array.isArray(root?.blocks)) throw new Error("Pandoc JSON has no blocks.");
  const blocks: ReviewBlock[] = [];
  const notes: string[] = [];
  const state: FlowState = { nextFlow: 0, nextTable: 0 };
  const span = (value: unknown): number => Number.isInteger(value) && Number(value) > 0 && Number(value) <= 1000 ? Number(value) : 1;
  const walk = (node: unknown, table?: TableCell) => {
    if (!isNode(node)) { for (const child of asArray(node)) walk(child, table); return; }
    const value = asArray(node.c);
    if (node.t === "Header") { emitPieces(state, blocks, pandocInline(asArray(value[2]), notes), "heading", sourcePath, imageIds, imageBase, Number(value[0]), table); return; }
    if (node.t === "Para" || node.t === "Plain") { emitPieces(state, blocks, pandocInline(value, notes), table ? "table-cell" : "paragraph", sourcePath, imageIds, imageBase, null, table); return; }
    if (node.t === "CodeBlock") { blocks.push(block(nextId(blocks), "code", asString(value[1]), sourcePath, { table })); return; }
    if (node.t === "RawBlock") { blocks.push(block(nextId(blocks), "raw-source", asString(value[1]), sourcePath, { note: "原始内容", table })); return; }
    if (node.t === "Table") { walkTable(value); return; }
    const first = blocks.length;
    for (const child of value) walk(child, table);
    const ref = node.t === "Div" && asString(asArray(value[0])[0]);
    const key = ref && ref.startsWith("ref-") && ReviewBlockSchema.shape.resource_id.safeParse(ref.slice(4)).data;
    if (key && blocks.length === first + 1 && blocks[first].kind === "paragraph") {
      blocks[first].kind = "bibliography";
      blocks[first].resource_id = key;
    }
    if (node.t === "OrderedList" || node.t === "BulletList" || node.t === "DefinitionList") {
      for (let i = first; i < blocks.length; i++) blocks[i].list_item = true;
    }
  };
  const walkTable = (value: unknown[]) => {
    const tableId = state.nextTable++;
    const rows: Array<{ node: unknown; header: boolean }> = [];
    for (const row of asArray(asArray(value[3])[1])) rows.push({ node: row, header: true });
    for (const body of asArray(value[4])) {
      const bodyValue = asArray(body);
      for (const row of asArray(bodyValue[2])) rows.push({ node: row, header: true });
      for (const row of asArray(bodyValue[3])) rows.push({ node: row, header: false });
      for (const row of asArray(bodyValue[4])) rows.push({ node: row, header: false });
    }
    for (const row of asArray(asArray(value[5])[1])) rows.push({ node: row, header: false });
    const first = blocks.length;
    const occupiedUntil: number[] = [];
    for (const [row, entry] of rows.entries()) {
      const rowValue = isNode(entry.node) && entry.node.t === "Row" ? asArray(entry.node.c) : asArray(entry.node);
      const cells = asArray(rowValue[1]);
      let column = 0;
      for (const cell of cells) {
        while (occupiedUntil[column] > row) column++;
        const cellValue = isNode(cell) && cell.t === "Cell" ? asArray(cell.c) : asArray(cell);
        const rowspan = span(cellValue[2]);
        const colspan = span(cellValue[3]);
        const metadata = { id: tableId, row, column, header: entry.header,
          ...(rowspan > 1 ? { rowspan } : {}), ...(colspan > 1 ? { colspan } : {}) };
        const before = blocks.length;
        for (const child of asArray(cellValue[4])) walk(child, metadata);
        if (blocks.length === before) blocks.push(block(nextId(blocks), "table-cell", "", sourcePath, { table: metadata }));
        if (rowspan > 1) for (let c = column; c < column + colspan; c++) occupiedUntil[c] = row + rowspan;
        column += colspan;
      }
    }
    if (blocks.length === first) blocks.push(block(nextId(blocks), "raw-source", "表格", sourcePath, { note: "未能提取单元格，请核对原稿。" }));
  };
  for (const item of root.blocks) walk(item);
  for (const [index, text] of notes.entries()) blocks.push(block(nextId(blocks), "footnote", String(index + 1) + ": " + text, sourcePath));
  for (const fallback of fallbacks) blocks.push(block(nextId(blocks), "raw-source", fallback.text, fallback.source_path, { note: fallback.note }));
  if (blocks.length === 0) throw new Error("Rendered document has no visible blocks; provide a raw-source fallback.");
  return blocks;
}
