import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import type { PdfDocument, PdfPage, PdfWord } from "./pdf-contract.js";
import type { ReviewBlock } from "./v2.js";

const MIB = 1024 * 1024;
const MAX_PDF_PAGES = 500;
const MAX_PAGE_PIXELS = 5_000_000;
const MAX_TOTAL_PIXELS = 500_000_000;
const MAX_IMAGES_BASE64 = 96 * MIB;
const MAX_TEXT_BYTES = 24 * MIB;
const MAX_INFO_BYTES = 8 * MIB;
const MAX_WORDS = 250_000;
const MAX_TIME_MS = 60_000;
const RENDER_CHUNK = 16;
const SCALE_TO = 2200;

export type NativePdfResult =
  | { ok: true; blocks: ReviewBlock[]; pdf: PdfDocument; pdfImages: Record<string, string> }
  | { ok: false; warning: string };

class PdfBudgetError extends Error {}
type InfoPage = Pick<PdfPage, "crop" | "rotation" | "width" | "height">;
const execute = promisify(execFile);

async function runTool(command: string, args: string[], deadline: number, maxBuffer = 1024 * 1024) {
  const timeout = deadline - Date.now();
  if (timeout > 0) {
    try {
      return await execute(command, args, { timeout, maxBuffer, killSignal: "SIGKILL", encoding: "utf8" });
    } catch (error) {
      const cause = error as NodeJS.ErrnoException & { killed?: boolean };
      if (cause.code === "ENOENT") throw new Error("本机缺少 " + command);
      if (cause.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") throw new Error(command + " 输出超限");
      if (!cause.killed) throw new Error(command + " 转换失败，请检查文件损坏或加密情况");
    }
  }
  throw new PdfBudgetError("PDF conversion exceeded 60 seconds. Split the PDF or retry with --pdf-text.");
}

function parseInfo(output: string): InfoPage[] {
  const count = Number(/^Pages:\s+(\d+)/m.exec(output)?.[1]);
  if (!count) throw new Error("无法确定 PDF 页数");
  if (count > MAX_PDF_PAGES) throw new PdfBudgetError("PDF exceeds 500 pages. Split the PDF or retry with --pdf-text.");
  if (/^Encrypted:\s+yes/im.test(output)) throw new Error("PDF 已加密");
  const rotations = new Map(Array.from(output.matchAll(/^Page\s+(\d+) rot:\s+(-?\d+)/gm), m => [+m[1], +m[2]]));
  const boxes = new Map(Array.from(output.matchAll(/^Page\s+(\d+) CropBox:\s+(.+)$/gm), m =>
    [+m[1], m[2].trim().split(/\s+/).map(Number) as PdfPage["crop"]]));
  return Array.from({ length: count }, (_, i) => {
    const crop = boxes.get(i + 1);
    const rotation = rotations.get(i + 1);
    if (!crop || crop.length !== 4 || !crop.every(Number.isFinite) || crop[2] <= crop[0] || crop[3] <= crop[1] ||
        rotation === undefined || rotation % 90) throw new Error("第 " + String(i + 1) + " 页尺寸或方向无效");
    const w = crop[2] - crop[0], h = crop[3] - crop[1];
    return { crop, rotation: ((rotation % 360 + 360) % 360) as PdfPage["rotation"],
      width: rotation % 180 ? h : w, height: rotation % 180 ? w : h };
  });
}

function decodeXmlText(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (match, entity: string) => {
    if (entity === "amp") return "&";
    if (entity === "lt") return "<";
    if (entity === "gt") return ">";
    if (entity === "quot") return "\"";
    if (entity === "apos") return "'";
    if (entity.startsWith("#x") || entity.startsWith("#X")) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith("#")) return String.fromCodePoint(parseInt(entity.slice(1), 10));
    return match;
  });
}

function readAttribute(attrs: string, name: string): number {
  const match = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*\"([^\"]*)\"", "i").exec(attrs);
  return match ? Number(match[1]) : Number.NaN;
}

function jpegSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) { offset += 1; continue; }
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) break;
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) break;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      if (length < 7) return null;
      return { height: bytes.readUInt16BE(offset + 3), width: bytes.readUInt16BE(offset + 5) };
    }
    offset += length;
  }
  return null;
}

function missingFontsIn(stderr: string): string[] {
  const names = new Set<string>();
  for (const match of stderr.matchAll(/Couldn't find a font for ['"]([^'"]+)['"]/gi)) {
    if (match[1]) names.add(match[1]);
  }
  return [...names];
}

// Poppler emits escaped text in a fixed page/block/line/word vocabulary.
function buildPageText(xml: string, page: InfoPage, number: number) {
  const words: PdfWord[] = [];
  const textBlocks: { id: string; text: string }[] = [];
  const lines: { left: number; right: number; top: number; bottom: number }[] = [];
  let ambiguous = false;
  for (const block of xml.matchAll(/<block\b[^>]*>([\s\S]*?)<\/block>/g)) {
    const id = "pdf-p" + String(number) + "-" + String(textBlocks.length + 1);
    let text = "";
    for (const line of block[1].matchAll(/<line\b[^>]*>([\s\S]*?)<\/line>/g)) {
      let left = 1, right = 0, top = 1, bottom = 0;
      for (const match of line[1].matchAll(/<word\b([^>]*)>([^<]*)<\/word>/g)) {
        const value = decodeXmlText(match[2]);
        if (!value.trim()) continue;
        const x = Math.max(0, readAttribute(match[1], "xMin") / page.width);
        const y = Math.max(0, readAttribute(match[1], "yMin") / page.height);
        const x2 = Math.min(1, readAttribute(match[1], "xMax") / page.width);
        const y2 = Math.min(1, readAttribute(match[1], "yMax") / page.height);
        if (!(x2 > x && y2 > y)) { ambiguous = true; continue; }
        if (value.includes("\uFFFD")) ambiguous = true;
        if (text) text += right ? " " : "\n";
        const start = text.length;
        text += value;
        words.push({ block_id: id, start, end: text.length, x, y, width: x2 - x, height: y2 - y });
        left = Math.min(left, x);
        right = Math.max(right, x2);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y2);
      }
      if (right) lines.push({ left, right, top, bottom });
    }
    if (text) textBlocks.push({ id, text });
  }
  // Compare lines in reading orientation. Dense overlap is itself uncertain.
  if (page.rotation % 180) for (const l of lines) {
    [l.left, l.right, l.top, l.bottom] = [l.top, l.bottom, l.left, l.right];
  }
  lines.sort((a, b) => a.top - b.top);
  for (let i = 0; i < lines.length && !ambiguous; i++) {
    const a = lines[i];
    for (let j = i + 1; j < lines.length && lines[j].top < a.bottom; j++) {
      const b = lines[j];
      if (j - i > 32 || ((a.right <= b.left || b.right <= a.left) &&
          Math.min(a.bottom, b.bottom) - b.top > Math.min(a.bottom - a.top, b.bottom - b.top) / 2)) {
        ambiguous = true;
        break;
      }
    }
  }
  return { textBlocks, words, ambiguous };
}

export async function renderNativePdf(input: {
  pdfPath: string;
  sourcePath: string;
  sha256: string;
  temporaryRoot: string;
}): Promise<NativePdfResult> {
  const deadline = Date.now() + MAX_TIME_MS;
  let pages: InfoPage[];
  try {
    const info = await runTool("pdfinfo", ["-box", "-f", "1", "-l", String(MAX_PDF_PAGES), input.pdfPath], deadline, MAX_INFO_BYTES);
    pages = parseInfo(info.stdout);
  } catch (error) {
    if (error instanceof PdfBudgetError) throw error;
    return { ok: false, warning: "PDF 页面信息读取失败：" + errorMessage(error) + "；改用重排模式。" };
  }

  let estimatedPixels = 0;
  for (const page of pages) {
    const longSide = Math.max(page.width, page.height);
    const shortSide = Math.min(page.width, page.height);
    const maxShort = Math.min(SCALE_TO, Math.ceil((SCALE_TO * shortSide) / longSide) + 1);
    const pixels = SCALE_TO * maxShort;
    if (pixels > MAX_PAGE_PIXELS) {
      throw new PdfBudgetError("Rendered PDF page exceeds 5 MP. Review a smaller page range or retry with --pdf-text.");
    }
    estimatedPixels += pixels;
    if (estimatedPixels > MAX_TOTAL_PIXELS) {
      throw new PdfBudgetError("Rendered PDF pages exceed the 500 MP total budget. Review a smaller page range or retry with --pdf-text.");
    }
  }

  let rawPages: string[] = [];
  let textWarning = "";
  try {
    const { stdout } = await runTool("pdftotext", ["-cropbox", "-bbox-layout", "-enc", "UTF-8", input.pdfPath, "-"],
      deadline, MAX_TEXT_BYTES);
    if ((stdout.match(/<word /g)?.length ?? 0) > MAX_WORDS) throw new Error("词数超限");
    const parsed = Array.from(stdout.matchAll(/<page\b[^>]*>([\s\S]*?)<\/page>/g), m => m[1]);
    if (parsed.length !== pages.length) throw new Error("页数不一致");
    rawPages = parsed;
  } catch (error) {
    if (error instanceof PdfBudgetError) throw error;
    textWarning = "文字提取失败（" + errorMessage(error) + "），可按区域标注。";
  }

  const rendered = new Map<number, { base64: string; sha256: string }>();
  const missingFonts = new Set<string>();
  let totalPixels = 0;
  let totalBase64 = 0;
  let chunkNumber = 0;
  for (let start = 1; start <= pages.length; start += RENDER_CHUNK) {
    const end = Math.min(pages.length, start + RENDER_CHUNK - 1);
    const prefix = path.join(input.temporaryRoot, "page-" + String(chunkNumber));
    chunkNumber += 1;
    let result;
    try {
      result = await runTool("pdftoppm", [
        "-f", String(start), "-l", String(end),
        "-cropbox", "-scale-to", String(SCALE_TO), "-jpeg", "-jpegopt", "quality=90",
        input.pdfPath, prefix,
      ], deadline);
    } catch (error) {
      if (error instanceof PdfBudgetError) throw error;
      return { ok: false, warning: "PDF 原页渲染失败（第 " + String(start) + "–" + String(end) + " 页）：" + errorMessage(error) + "；仅保留文字层。" };
    }
    for (const font of missingFontsIn(result.stderr)) missingFonts.add(font);
    const files = await readdir(input.temporaryRoot);
    const baseName = path.basename(prefix) + "-";
    const found = new Map<number, string>();
    for (const name of files) {
      if (!name.startsWith(baseName) || !name.endsWith(".jpg")) continue;
      const pageNumber = Number(name.slice(baseName.length, -4));
      if (Number.isInteger(pageNumber) && pageNumber >= start && pageNumber <= end) {
        found.set(pageNumber, path.join(input.temporaryRoot, name));
      }
    }
    for (let number = start; number <= end; number += 1) {
      const file = found.get(number);
      if (!file) return { ok: false, warning: "PDF 第 " + String(number) + " 页未生成页面图像，仅保留文字层。" };
      const bytes = await readFile(file);
      const size = jpegSize(bytes);
      if (!size) return { ok: false, warning: "PDF 第 " + String(number) + " 页图像格式无效，仅保留文字层。" };
      const pixels = size.width * size.height;
      if (pixels > MAX_PAGE_PIXELS) {
        throw new PdfBudgetError("Rendered PDF page " + String(number) + " exceeds 5 MP. Review a smaller page range or retry with --pdf-text.");
      }
      totalPixels += pixels;
      if (totalPixels > MAX_TOTAL_PIXELS) {
        throw new PdfBudgetError("Rendered PDF pages exceed the 500 MP total budget. Review a smaller page range or retry with --pdf-text.");
      }
      totalBase64 += Math.ceil(bytes.length / 3) * 4;
      if (totalBase64 > MAX_IMAGES_BASE64) {
        throw new PdfBudgetError("PDF page images exceed the 96 MiB base64 budget. Review a smaller page range or retry with --pdf-text.");
      }
      rendered.set(number, { base64: bytes.toString("base64"), sha256: createHash("sha256").update(bytes).digest("hex") });
    }
  }

  const fontNote = missingFonts.size > 0
    ? "部分字体未找到，原页字形可能缺失：" + [...missingFonts].sort().join("、").slice(0, 120) + "。"
    : null;
  const textBlocks: ReviewBlock[] = [];
  const imageBlocks: ReviewBlock[] = [];
  const pdfPages: PdfPage[] = [];
  const pdfImages: Record<string, string> = {};
  for (const [index, pageInfo] of pages.entries()) {
    const pageNumber = index + 1;
    const image = rendered.get(pageNumber);
    if (!image) return { ok: false, warning: "PDF 第 " + String(pageNumber) + " 页缺少页面图像，仅保留文字层。" };
    const built = buildPageText(rawPages[index] ?? "", pageInfo, pageNumber);
    const imageId = "pdf-page-" + String(pageNumber);
    const hasWords = built.words.length > 0;
    const { ambiguous } = built;
    const noteParts = [];
    if (fontNote) noteParts.push(fontNote);
    if (!hasWords) noteParts.push(textWarning || "无可选文字，可按区域标注。");
    else if (ambiguous) noteParts.push("多栏或文字层不可靠，请分区选择。");
    const imageText = hasWords ? "第 " + String(pageNumber) + " 页" : "第 " + String(pageNumber) + " 页无可选文字。";
    for (const block of built.textBlocks) {
      textBlocks.push({
        id: block.id,
        kind: "paragraph",
        text: block.text,
        runs: [],
        level: null,
        source_path: input.sourcePath,
        resource_id: null,
        note: "第 " + String(pageNumber) + " 页",
      });
    }
    imageBlocks.push({
      id: imageId,
      kind: "image",
      text: imageText,
      runs: [],
      level: null,
      source_path: input.sourcePath,
      resource_id: imageId,
      note: noteParts.length > 0 ? noteParts.join(" ") : null,
    });
    pdfImages[imageId] = image.base64;
    pdfPages.push({
      number: pageNumber,
      width: pageInfo.width,
      height: pageInfo.height,
      crop: pageInfo.crop,
      rotation: pageInfo.rotation,
      image_id: imageId,
      text_ids: built.textBlocks.map(b => b.id),
      words: built.words,
      ambiguous,
      image_sha256: image.sha256,
    });
  }
  return {
    ok: true,
    blocks: [...textBlocks, ...imageBlocks],
    pdf: { source_path: input.sourcePath, sha256: input.sha256, pages: pdfPages },
    pdfImages,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
