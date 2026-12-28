export interface PdfWord {
  block_id: string;
  start: number;
  end: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfPage {
  number: number;
  width: number;
  height: number;
  crop: [number, number, number, number];
  rotation: 0 | 90 | 180 | 270;
  image_id: string;
  text_ids: string[];
  words: PdfWord[];
  ambiguous: boolean;
  image_sha256: string;
}

export interface PdfDocument {
  source_path: string;
  sha256: string;
  pages: PdfPage[];
}

type RecordValue = Record<string, unknown>;
interface Context {
  blocks: readonly unknown[];
  files: readonly unknown[];
  assetIds: readonly unknown[];
  source?: unknown;
}

function record(value: unknown): value is RecordValue {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function shape<T extends object>(value: unknown, keys: readonly (keyof T)[]): value is T {
  return record(value) && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

const digest = (value: unknown) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const pdfId = (value: unknown) => typeof value === "string" && value.trim().length > 0;
const wordKeys: (keyof PdfWord)[] = ["block_id", "start", "end", "x", "y", "width", "height"];
const pageKeys: (keyof PdfPage)[] = ["number", "width", "height", "crop", "rotation", "image_id", "image_sha256", "ambiguous", "text_ids", "words"];

// Both importers run this check. Reject at the first error, before indexing untrusted word arrays.
export function pdfContractErrors(value: unknown, context: Context): { path: (string | number)[]; message: string }[] {
  const fail = (message: string, ...path: (string | number)[]) => [{ message, path }];
  if (!shape<PdfDocument>(value, ["source_path", "sha256", "pages"]) ||
      typeof value.source_path !== "string" || !digest(value.sha256) ||
      !context.files.some(f => record(f) && f.path === value.source_path && f.sha256 === value.sha256) ||
      !Array.isArray(value.pages) || !value.pages.length) return fail("PDF 来源、摘要或页清单无效。");
  const source = context.source;
  const native = record(source) && source.format === "pdf";
  if (record(source) && (native ? source.entry_path !== value.source_path :
      (source.entry_path === value.source_path || !["latex", "latex-project"].includes(String(source.format)))))
    return fail("只有 PDF 原稿或已确认的 LaTeX 输出可以携带原页。");

  const assets = new Set(context.assetIds);
  const textIds: string[] = [], imageIds: string[] = [];
  const blocks = new Map<string, RecordValue>();
  for (const b of context.blocks) {
    if (record(b) && typeof b.id === "string" && b.source_path === value.source_path) blocks.set(b.id, b);
  }
  for (const [i, page] of value.pages.entries()) {
    const invalid = (reason: string) => fail("第 " + String(i + 1) + " 页" + reason, "pages", i);
    if (!shape<PdfPage>(page, pageKeys) || page.number !== i + 1 || ![0, 90, 180, 270].includes(page.rotation) ||
        !Array.isArray(page.crop) || page.crop.length !== 4 || !page.crop.every(Number.isFinite) ||
        !Number.isFinite(page.width) || !Number.isFinite(page.height) || page.width <= 0 || page.height <= 0 ||
        !Array.isArray(page.text_ids) || !Array.isArray(page.words) || typeof page.ambiguous !== "boolean")
      return invalid("的页序、尺寸或字段无效。");
    const [x1, y1, x2, y2] = page.crop;
    const sideways = page.rotation % 180 !== 0;
    // pdfinfo rounds CropBox edges to hundredths of a point.
    if (x2 <= x1 || y2 <= y1 || Math.abs(x2 - x1 - (sideways ? page.height : page.width)) > 0.02 ||
        Math.abs(y2 - y1 - (sideways ? page.width : page.height)) > 0.02) return invalid("裁切框与旋转后尺寸不符。");
    const image = blocks.get(page.image_id);
    if (!pdfId(page.image_id) || image?.kind !== "image" || image.resource_id !== page.image_id ||
        !digest(page.image_sha256) || assets.has(page.image_id) || typeof image.text !== "string" || !image.text.trim())
      return invalid("的页图引用无效。");
    imageIds.push(page.image_id);

    let index = 0;
    for (const id of page.text_ids) {
      const block = blocks.get(id);
      const text = block?.text;
      if (!pdfId(id) || block?.kind !== "paragraph" || typeof text !== "string" || !text.trim())
        return invalid("的文字块无效。");
      textIds.push(id);
      let offset = 0;
      while (index < page.words.length && page.words[index]?.block_id === id) {
        const w = page.words[index++];
        if (!shape<PdfWord>(w, wordKeys) || !Number.isSafeInteger(w.start) || !Number.isSafeInteger(w.end) ||
            w.start < offset || w.end <= w.start || w.end > text.length || text.slice(offset, w.start).trim() ||
            (text.codePointAt(w.end - 1) ?? 0) > 0xffff ||
            ![w.x, w.y, w.width, w.height].every(Number.isFinite) || w.x < 0 || w.y < 0 ||
            w.width <= 0 || w.height <= 0 || w.x + w.width > 1 || w.y + w.height > 1)
          return invalid("的文字范围或矩形无效。");
        offset = w.end;
      }
      if (text.slice(offset).trim()) return invalid("文字层缺失。");
    }
    if (index !== page.words.length) return invalid("文字层与页面块顺序不符。");
  }
  const ids = textIds.concat(imageIds);
  const first = context.blocks.length - ids.length;
  if ((native && first !== 0) || (record(source) && !native && first < 1) ||
      blocks.size !== ids.length || new Set(ids).size !== ids.length ||
      ids.some((id, i) => blocks.get(id) !== context.blocks[first + i]))
    return fail("PDF 文字和页图须按页序排列且归属唯一。");
  return [];
}

export function pdfSpanError(doc: { pdf?: PdfDocument }, anchor: { block_id: string; end_block_id?: string }): string | null {
  const { pdf } = doc;
  const { block_id, end_block_id } = anchor;
  if (!pdf || !end_block_id || block_id === end_block_id) return null;
  let inside = false;
  for (const page of pdf.pages) {
    if (page.image_id === block_id || page.image_id === end_block_id) return "不能跨越图像。";
    const start = page.text_ids.includes(block_id);
    const end = page.text_ids.includes(end_block_id);
    if ((inside || start || end) && (page.ambiguous || !page.text_ids.length)) return "阅读顺序不明，请分区选择。";
    if ((start && end) || (inside && (start || end))) return null;
    if (start || end) inside = true;
  }
  return inside ? "不能跨源选择。" : null;
}
