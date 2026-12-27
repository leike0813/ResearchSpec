import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { unzipSync } from "fflate";

import { resolveBoundaryPath } from "../core/runtime/boundary-path.js";
import { readReviewPandocAst, reviewBlocksFromHostHtml, reviewBlocksFromHostLatex } from "./host.js";
import type { PdfDocument } from "./pdf-contract.js";
import { renderNativePdf } from "./pdf-render.js";
import { isReviewImage, prepareReviewImages, readFrozenSource, reviewImageIndex, REVIEW_IMAGE_EXTENSIONS, type FrozenSourceSet } from "./prepare.js";
import { localImagePath, reviewBlocksFromMarkdown, reviewBlocksFromPandocAst, reviewImageReferencesFromMarkdown, reviewImageReferencesFromPandocAst } from "./render.js";
import type { ReviewBlock, ReviewWorkspaceV2 } from "./v2.js";

const execFileAsync = promisify(execFile);
const MIB = 1024 * 1024;
const MAX_TOOL_OUTPUT = 64 * MIB;
const MAX_IMAGE_BYTES = 10 * MIB;
const MAX_REFERENCED_IMAGES = 256;
const MAX_DOCX_MEDIA_BYTES = 64 * MIB;
const MAX_DOCX_ENTRIES = 4096;
const MAX_LATEX_DEPTH = 64;
const MAX_EXPANDED_LATEX = 64 * MIB;

type ReviewImageMime = ReviewWorkspaceV2["assets"][number]["mime"];
type LatexFallback = { text: string; source_path: string; note: string };

interface FrozenDocument {
  path: string;
  bytes: Buffer;
}

interface ImageBundle {
  assets: ReviewWorkspaceV2["assets"];
  imageIds: Record<string, string>;
}

interface LatexExpansion {
  text: string;
  fallbacks: LatexFallback[];
}

export type ReviewDocumentFormat = ReviewWorkspaceV2["source"]["format"];

export interface PrepareReviewDocumentInput {
  workRoot: string;
  frozen: FrozenSourceSet;
  sourcePath?: string;
  format: ReviewDocumentFormat;
  reflowPdf?: boolean;
}

export interface PreparedReviewDocument {
  blocks: ReviewBlock[];
  assets: ReviewWorkspaceV2["assets"];
  pdf?: PdfDocument;
  pdfImages?: Record<string, string>;
  pdfWarning?: string;
}

export interface ReviewSourceDocument {
  path: string;
  format: ReviewDocumentFormat;
  latexEntry?: string;
}

const LATEX_IMAGE_COMMANDS = new Set(["includegraphics"]);
const LATEX_INCLUDE_COMMANDS = new Set(["input", "include"]);

/** Only follow image references in the documents selected for this review. */
export async function discoverReviewSourceFiles(input: {
  projectRoot: string;
  documents: ReviewSourceDocument[];
}): Promise<string[]> {
  const discovered = new Set<string>();
  for (const document of input.documents) {
    const { format } = document;
    const latex = format === "latex" || format === "latex-project";
    if (!latex && !["markdown", "quarto", "qmd", "html"].includes(format)) continue;
    const file = await resolveBoundaryPath(input.projectRoot, document.path, "consume-input");
    let references: string[];
    if (format === "html") {
      references = reviewImageReferencesFromPandocAst(await readReviewPandocAst("html", file.absolutePath));
    } else {
      const source = utf8(await readFile(file.absolutePath), file.relativePath);
      references = latex ? latexImages(source) : reviewImageReferencesFromMarkdown(source);
    }
    const base = path.posix.dirname(document.latexEntry ?? document.path);
    for (const reference of new Set(references)) {
      const decoded = localImagePath(reference);
      if (!decoded) continue;
      const names = latex && !path.posix.extname(decoded)
        ? REVIEW_IMAGE_EXTENSIONS.map(extension => decoded + extension) : [decoded];
      for (const name of names) {
        const candidate = path.posix.join(base, name);
        if (!isReviewImage(candidate)) continue;
        const target = await resolveBoundaryPath(input.projectRoot, candidate, "consume-input").catch(() => undefined);
        if (target) {
          discovered.add(target.relativePath);
          break;
        }
      }
    }
  }
  return [...discovered].sort();
}

function latexImages(source: string): string[] {
  const references: string[] = [];
  let cursor = 0;
  while (cursor < source.length) {
    if (source[cursor] === "%" && !isEscapedLatexCharacter(source, cursor)) {
      const newline = source.indexOf("\n", cursor);
      if (newline < 0) break;
      cursor = newline + 1;
      continue;
    }
    if (source[cursor] !== "\\" || isEscapedLatexCharacter(source, cursor)) {
      cursor += 1;
      continue;
    }
    const image = parseLatexReference(source, cursor, LATEX_IMAGE_COMMANDS);
    if (image?.target.trim()) references.push(image.target);
    cursor = image?.end ?? cursor + 1;
  }
  return references;
}

export async function prepareReviewDocument(input: PrepareReviewDocumentInput): Promise<PreparedReviewDocument> {
  const sourcePath = input.sourcePath ?? input.frozen.entry_path;
  const source = await readFrozenDocument(input.workRoot, input.frozen, sourcePath);
  const imageIds = reviewImageIndex(input.frozen);
  async function withImages(blocks: ReviewBlock[]) {
    const ids = referencedImages(blocks);
    const paths = Object.keys(imageIds).filter((file) => ids.has(imageIds[file]));
    if (paths.length > MAX_REFERENCED_IMAGES) throw new Error("Too many images in this document.");
    const { assets } = await prepareReviewImages(input.workRoot, input.frozen, paths);
    return { blocks, assets };
  }
  switch (input.format) {
    case "markdown":
    case "quarto":
    case "qmd": {
      const text = utf8(source.bytes, source.path);
      return withImages(reviewBlocksFromMarkdown(text, source.path, imageIds));
    }
    case "plain": {
      const paragraphs = utf8(source.bytes, source.path)
        .replace(/\r\n?/g, "\n")
        .split(/\n{2,}/)
        .map((paragraph) => paragraph.replace(/^\n+|\n+$/g, ""))
        .filter((paragraph) => paragraph.trim().length > 0);
      if (paragraphs.length === 0) throw new Error("Frozen plain-text document has no visible text: " + source.path);
      return {
        blocks: paragraphs.map((text, index) => makeBlock("b" + String(index + 1), "paragraph", text, source.path)),
        assets: [],
      };
    }
    case "html": {
      const blocks = await withTempDocument(".html", source.bytes, (htmlPath) =>
        reviewBlocksFromHostHtml({ htmlPath, sourcePath: source.path, imageIds }));
      return withImages(blocks);
    }
    case "docx": {
      return withTempDocument(".docx", source.bytes, async (docxPath) => {
        const embedded = docxImages(source.bytes, source.path);
        const ast = await readReviewPandocAst("docx", docxPath);
        const blocks = reviewBlocksFromPandocAst(ast, source.path, embedded.imageIds, [], "embedded");
        const ids = referencedImages(blocks);
        return { blocks, assets: embedded.assets.filter((asset) => ids.has(asset.id)) };
      });
    }
    case "pdf": {
      return withTempDocument(".pdf", source.bytes, async (pdfPath, temporaryRoot) => {
        if (input.reflowPdf) {
          return preparePdfTextLayout({ pdfPath, sourcePath: source.path, temporaryRoot });
        }
        const native = await renderNativePdf({ pdfPath, sourcePath: source.path, sha256: sha256(source.bytes), temporaryRoot });
        if (native.ok) {
          return { blocks: native.blocks, assets: [], pdf: native.pdf, pdfImages: native.pdfImages };
        }
        try {
          return await preparePdfTextLayout({ pdfPath, sourcePath: source.path, temporaryRoot, warning: native.warning });
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          throw new Error(native.warning + " 无法生成文字或页图：" + detail);
        }
      });
    }
    case "latex":
    case "latex-project": {
      const expansion = await expandLatexProject(input.workRoot, input.frozen, source);
      let blocks: ReviewBlock[];
      try {
        blocks = await withTempDocument(".tex", Buffer.from(expansion.text, "utf8"), async (texPath) => reviewBlocksFromHostLatex({
          texPath,
          sourcePath: source.path,
          imageIds,
          fallbacks: expansion.fallbacks,
        }));
      } catch (error) {
        const note = "Pandoc 无法转换此稿，保留 LaTeX 源码。" + (error instanceof Error ? " " + error.message.slice(0, 180) : "");
        return { blocks: [makeBlock("b1", "raw-source", expansion.text, source.path, note),
          ...expansion.fallbacks.map((fallback, index) => makeBlock("b" + String(index + 2), "raw-source", fallback.text, source.path, fallback.note))], assets: [] };
      }
      return withImages(blocks);
    }
  }
}

function makeBlock(
  id: string,
  kind: ReviewBlock["kind"],
  text: string,
  sourcePath: string | null,
  note: string | null = null,
  resourceId: string | null = null,
): ReviewBlock {
  return {
    id,
    kind,
    text,
    runs: [],
    level: null,
    source_path: sourcePath,
    resource_id: resourceId,
    note,
  };
}

function sha256(value: Buffer | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function utf8(bytes: Buffer, sourcePath: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Frozen review source is not valid UTF-8: " + sourcePath);
  }
}

async function readFrozenDocument(workRoot: string, frozen: FrozenSourceSet, relative: string): Promise<FrozenDocument> {
  if (!relative || path.isAbsolute(relative) || relative.split(/[\\/]/).includes("..")) {
    throw new Error("Invalid frozen review source path: " + relative);
  }
  const manifest = frozen.files.find((file) => file.path === relative);
  if (!manifest) throw new Error("Review source is not in the frozen source set: " + relative);
  const bytes = await readFrozenSource(workRoot, frozen.workspace_id, relative);
  if (sha256(bytes) !== manifest.sha256) throw new Error("Frozen review source changed after capture: " + relative);
  return { path: relative, bytes };
}

async function withTempDocument<T>(
  extension: string,
  bytes: Uint8Array,
  run: (inputPath: string, temporaryRoot: string) => Promise<T>,
): Promise<T> {
  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "researchspec-review-format-"));
  try {
    const inputPath = path.join(temporaryRoot, "source" + extension);
    await writeFile(inputPath, bytes, { flag: "wx" });
    return await run(inputPath, temporaryRoot);
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function runTool(command: string, args: string[], purpose: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync(command, args, { maxBuffer: MAX_TOOL_OUTPUT, timeout: 30_000 });
    return stdout;
  } catch (error) {
    throw commandFailure(purpose, command, error);
  }
}

function commandFailure(purpose: string, command: string, error: unknown): Error {
  const details = error as NodeJS.ErrnoException & { stderr?: string | Buffer };
  if (details.code === "ENOENT") {
    return new Error(purpose + ": " + command + " is not available on this host.");
  }
  const stderr = details.stderr === undefined ? "" : String(details.stderr).trim();
  const message = stderr || (error instanceof Error ? error.message : String(error));
  return new Error(purpose + ": " + command + " failed" + (message ? ": " + message.slice(0, 500) : "."));
}

function imageMime(bytes: Uint8Array): ReviewImageMime | undefined {
  if (bytes.length >= 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "image/png";
  if (bytes.length >= 3
    && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 6
    && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46
    && bytes[3] === 0x38 && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) return "image/gif";
  if (bytes.length >= 12
    && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return undefined;
}

function referencedImages(blocks: ReviewBlock[]): Set<string> {
  return new Set(blocks.flatMap((block) => block.kind === "image" && block.resource_id ? [block.resource_id] : []));
}

function splitPdfPages(output: string): string[] {
  if (!output.includes("\f")) return output.length > 0 ? [output] : [];
  return output.split("\f").slice(0, -1);
}

/** Legacy -layout text path for bilingual pairing, --inspect, --pdf-text and safe fallback. */
async function preparePdfTextLayout(input: {
  pdfPath: string;
  sourcePath: string;
  temporaryRoot: string;
  warning?: string;
}): Promise<PreparedReviewDocument> {
  const stdout = await runTool("pdftotext", ["-layout", "-enc", "UTF-8", input.pdfPath, "-"], "PDF review requires local pdftotext");
  const pages = splitPdfPages(stdout);
  if (pages.length === 0) throw new Error("The frozen PDF contains no pages.");
  const blocks: ReviewBlock[] = [];
  const assets: ReviewWorkspaceV2["assets"] = [];
  let renderedBytes = 0;
  let deliverable = 0;
  for (const [index, page] of pages.entries()) {
    const pageNumber = index + 1;
    const paragraphs = page
      .replace(/\r\n?/g, "\n")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.replace(/^\n+|\n+$/g, ""))
      .filter((paragraph) => paragraph.trim().length > 0);
    if (paragraphs.length > 0) {
      for (const paragraph of paragraphs) {
        blocks.push(makeBlock("b" + String(blocks.length + 1), "paragraph", paragraph, input.sourcePath, "第 " + String(pageNumber) + " 页"));
        deliverable += 1;
      }
      continue;
    }
    const outputPrefix = path.join(input.temporaryRoot, "layout-" + String(pageNumber));
    try {
      await runTool("pdftoppm", ["-f", String(pageNumber), "-l", String(pageNumber), "-singlefile", "-png", "-scale-to", "1800", input.pdfPath, outputPrefix],
        "PDF page " + String(pageNumber) + " has no extractable text and requires pdftoppm");
      const bytes = await readFile(outputPrefix + ".png");
      if (bytes.length > MAX_IMAGE_BYTES) throw new Error("Rendered PDF page exceeds 10 MiB: page " + String(pageNumber));
      renderedBytes += bytes.length;
      if (renderedBytes > MAX_TOOL_OUTPUT) throw new Error("Rendered PDF pages exceed 64 MiB. Review a smaller page range.");
      const id = "page-" + String(pageNumber);
      assets.push({ id, mime: "image/png", base64: bytes.toString("base64"), source_path: input.sourcePath });
      const note = "可按区域标注";
      blocks.push(makeBlock("b" + String(blocks.length + 1), "image", "第 " + String(pageNumber) + " 页无可选文字。", input.sourcePath, note, id));
      deliverable += 1;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      blocks.push(makeBlock("b" + String(blocks.length + 1), "paragraph", "", input.sourcePath,
        "第 " + String(pageNumber) + " 页无可选文字，无法渲染页面图像：" + reason));
    }
  }
  if (deliverable === 0) throw new Error("The frozen PDF has no extractable text or renderable pages.");
  return { blocks, assets, pdfWarning: input.warning };
}

function docxImages(bytes: Buffer, sourcePath: string): ImageBundle {
  if (bytes.length > MAX_TOOL_OUTPUT) throw new Error("Frozen DOCX exceeds 64 MiB.");
  let entries = 0;
  let mediaBytes = 0;
  let media = 0;
  const files = unzipSync(bytes, {
    filter(entry) {
      entries += 1;
      if (entries > MAX_DOCX_ENTRIES) {
        throw new Error("DOCX contains too many archive entries");
      }
      if (entry.name.endsWith("/")) return false;
      if (!entry.name.startsWith("word/media/") || entry.name.includes("\0")) {
        return false;
      }
      const normalized = path.posix.normalize(entry.name);
      if (normalized !== entry.name || path.posix.isAbsolute(entry.name)) {
        throw new Error("DOCX contains an unsafe media path");
      }
      if (entry.originalSize > MAX_IMAGE_BYTES) throw new Error("DOCX embedded image exceeds 10 MiB: " + entry.name);
      media += 1;
      mediaBytes += entry.originalSize;
      if (media > MAX_REFERENCED_IMAGES || mediaBytes > MAX_DOCX_MEDIA_BYTES) {
        throw new Error("DOCX media exceeds the review size limit");
      }
      return true;
    },
  });
  const assets: ReviewWorkspaceV2["assets"] = [];
  const imageIds: Record<string, string> = {};
  for (const [archivePath, data] of Object.entries(files)) {
    const mime = imageMime(data);
    if (!mime) continue;
    if (data.length > MAX_IMAGE_BYTES) throw new Error("DOCX embedded image exceeds 10 MiB: " + archivePath);
    const id = "img-" + sha256(sourcePath + "/" + archivePath).slice(0, 16);
    assets.push({ id, mime, base64: Buffer.from(data).toString("base64"), source_path: sourcePath });
    imageIds[archivePath] = imageIds[archivePath.slice("word/".length)] = id;
  }
  return { assets, imageIds };
}

function resolveFrozenFile(frozen: FrozenSourceSet, fromPath: string, target: string): string | undefined {
  const local = target.trim().replace(/^["']|["']$/g, "");
  if (!local || path.posix.isAbsolute(local) || /[\\:\0]/.test(local)) return undefined;
  const name = local.endsWith(".tex") ? local : local + ".tex";
  for (const base of [frozen.entry_path, fromPath]) {
    const joined = path.posix.join(path.posix.dirname(base), name);
    if (!joined.startsWith("../") && frozen.files.some((file) => file.path === joined)) return joined;
  }
  return undefined;
}

function parseLatexInclude(source: string, start: number): { end: number; target: string; text: string } | null {
  return parseLatexReference(source, start, LATEX_INCLUDE_COMMANDS);
}

function parseLatexReference(
  source: string,
  start: number,
  accepted: ReadonlySet<string>,
): { end: number; target: string; text: string } | null {
  let cursor = start + 1;
  while (cursor < source.length && /[A-Za-z@]/.test(source[cursor] ?? "")) cursor += 1;
  const command = source.slice(start + 1, cursor);
  if (!accepted.has(command)) return null;
  if (source[cursor] === "*") cursor += 1;
  while (cursor < source.length && /\s/.test(source[cursor] ?? "")) cursor += 1;
  if (source[cursor] === "[") {
    cursor += 1;
    let depth = 1;
    while (cursor < source.length && depth > 0) {
      if (source[cursor] === "\\") {
        cursor += 2;
        continue;
      }
      if (source[cursor] === "[") depth += 1;
      if (source[cursor] === "]") depth -= 1;
      cursor += 1;
    }
    while (cursor < source.length && /\s/.test(source[cursor] ?? "")) cursor += 1;
  }
  if (source[cursor] !== "{") return { end: cursor, target: "", text: source.slice(start, cursor) };
  const open = cursor;
  cursor += 1;
  let depth = 1;
  while (cursor < source.length && depth > 0) {
    if (source[cursor] === "\\") {
      cursor += 2;
      continue;
    }
    if (source[cursor] === "{") depth += 1;
    if (source[cursor] === "}") depth -= 1;
    cursor += 1;
  }
  if (depth !== 0) return { end: source.length, target: "", text: source.slice(start) };
  return { end: cursor, target: source.slice(open + 1, cursor - 1), text: source.slice(start, cursor) };
}

async function expandLatexProject(workRoot: string, frozen: FrozenSourceSet, entry: FrozenDocument): Promise<LatexExpansion> {
  const cache = new Map<string, string>([[entry.path, utf8(entry.bytes, entry.path)]]);
  let includeCount = 0;
  const fallbacks: LatexFallback[] = [];

  const load = async (sourcePath: string): Promise<string> => {
    const cached = cache.get(sourcePath);
    if (cached !== undefined) return cached;
    const document = await readFrozenDocument(workRoot, frozen, sourcePath);
    const text = utf8(document.bytes, sourcePath);
    cache.set(sourcePath, text);
    return text;
  };

  const expand = async (sourcePath: string, stack: string[]): Promise<string> => {
    if (stack.length > MAX_LATEX_DEPTH) throw new Error("LaTeX include nesting exceeds " + String(MAX_LATEX_DEPTH) + " files.");
    const source = await load(sourcePath);
    if (++includeCount > 4096) throw new Error("Too many LaTeX includes.");

    let output = "";
    let last = 0;
    let cursor = 0;
    while (cursor < source.length) {
      if (source[cursor] === "%" && !isEscapedLatexCharacter(source, cursor)) {
        const newline = source.indexOf("\n", cursor);
        if (newline < 0) break;
        cursor = newline + 1;
        continue;
      }
      if (source[cursor] !== "\\" || isEscapedLatexCharacter(source, cursor)) {
        cursor += 1;
        continue;
      }
      const command = parseLatexInclude(source, cursor);
      if (!command) {
        cursor += 1;
        continue;
      }
      const targetPath = resolveFrozenFile({ ...frozen, entry_path: entry.path }, sourcePath, command.target);
      output += source.slice(last, cursor);
      if (!targetPath || !targetPath.toLowerCase().endsWith(".tex") || stack.includes(targetPath)) {
        const line = source.slice(0, cursor).split(/\r?\n/).length;
        fallbacks.push({
          text: command.text,
          source_path: entry.path,
          note: sourcePath + " 第 " + String(line) + " 行的引用未展开，请核对原文件。",
        });
      } else {
        output += await expand(targetPath, [...stack, targetPath]);
      }
      if (output.length > MAX_EXPANDED_LATEX) throw new Error("Expanded LaTeX project exceeds 64 MiB.");
      last = command.end;
      cursor = command.end;
    }
    output += source.slice(last);
    if (output.length > MAX_EXPANDED_LATEX) throw new Error("Expanded LaTeX project exceeds 64 MiB.");
    return output;
  };

  const text = await expand(entry.path, [entry.path]);
  return { text, fallbacks };
}

function isEscapedLatexCharacter(source: string, index: number): boolean {
  let backslashes = 0;
  for (let cursor = index - 1; cursor >= 0 && source[cursor] === "\\"; cursor -= 1) backslashes += 1;
  return backslashes % 2 === 1;
}
