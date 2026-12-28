import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import {
  arrowHeadPolygon,
  describeSpatialRegion,
  extractOverlappingPdfText,
  flattenMarkPrimitives,
  IMAGE_INTENT_DEFAULT_COLOR,
  IMAGE_INTENT_LABELS,
  IMAGE_SHAPE_LABELS,
  markBadgePosition,
  markBounds,
  markIntent,
  markPrimaryColor,
  primitiveBadgePosition,
  smoothStrokeSvgPath,
  type ImageDimensions,
  type ImageMark,
  type ImageMarkColor,
  type ImageMarkIntent,
  type ImageMarkPrimitive,
  type ImageSpatialSummary,
} from "./image-mark-contract.js";
import type { PdfPage } from "./pdf-contract.js";
import type { ReviewBlock, ReviewWorkspaceResultV2, ReviewWorkspaceV2 } from "./v2.js";

const execute = promisify(execFile);

const MAX_FIGURES_PER_PACK = 24;
const MAX_CROPS_PER_PACK = 64;
const MAX_RASTER_SIDE = 2000;
const SINGLE_RASTER_TIMEOUT_MS = 4000;
const TOTAL_RASTER_BUDGET_MS = 8000;

export type RasterizerName = "resvg" | "rsvg-convert" | "magick" | "inkscape" | "none";

const COLOR_HEX: Record<ImageMarkColor, { stroke: string; fill: string }> = {
  red: { stroke: "#d93829", fill: "rgba(217, 56, 41, 0.16)" },
  amber: { stroke: "#d97706", fill: "rgba(217, 119, 6, 0.16)" },
  blue: { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.16)" },
  green: { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.16)" },
  purple: { stroke: "#9333ea", fill: "rgba(147, 51, 234, 0.16)" },
};

const DEFAULT_COLOR: ImageMarkColor = "red";
const SVG_FONT_FAMILY = "Noto Sans CJK SC, Source Han Sans SC, PingFang SC, Microsoft YaHei, WenQuanYi Micro Hei, DejaVu Sans, Liberation Sans, Arial, Helvetica, sans-serif";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeFileSlug(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64) || "item";
}

/** Pure Node header parser for PNG, JPEG, GIF, and WebP dimensions. */
export function parseImageDimensions(bytes: Buffer, mime: string): ImageDimensions | null {
  if (mime === "image/png") {
    if (bytes.length < 24 || bytes.readUInt32BE(0) !== 0x89504e47) return null;
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (mime === "image/gif") {
    if (bytes.length < 10 || bytes.toString("ascii", 0, 3) !== "GIF") return null;
    const width = bytes.readUInt16LE(6);
    const height = bytes.readUInt16LE(8);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (mime === "image/jpeg") {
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
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (length < 7) return null;
        const height = bytes.readUInt16BE(offset + 3);
        const width = bytes.readUInt16BE(offset + 5);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      offset += length;
    }
    return null;
  }
  if (mime === "image/webp") {
    if (bytes.length < 30 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") return null;
    const chunk = bytes.toString("ascii", 12, 16);
    if (chunk === "VP8 " && bytes.length >= 30) {
      const width = bytes.readUInt16LE(26) & 0x3fff;
      const height = bytes.readUInt16LE(28) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const bits = bytes.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8X" && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }
  return null;
}

function resolveColor(mark: ImageMarkPrimitive, fallback?: ImageMarkColor): { stroke: string; fill: string } {
  const key = mark.style?.color ?? (mark.intent ? IMAGE_INTENT_DEFAULT_COLOR[mark.intent] : fallback ?? DEFAULT_COLOR);
  return COLOR_HEX[key];
}

function strokeMultiplier(mark: ImageMarkPrimitive): number {
  if (mark.style?.stroke_width === "thin") return 0.72;
  if (mark.style?.stroke_width === "thick") return 1.45;
  return 1;
}

function renderPrimitiveSvg(
  mark: ImageMarkPrimitive,
  size: ImageDimensions,
  baseStroke: number,
  fallbackColor: ImageMarkColor | undefined,
  dimmed: boolean,
): string {
  const { width: w, height: h } = size;
  const { stroke, fill } = resolveColor(mark, fallbackColor);
  const sw = baseStroke * strokeMultiplier(mark);
  const haloSw = sw + Math.max(2, baseStroke * 0.9);
  const dash = mark.style?.line_style === "dashed" ? ` stroke-dasharray="${(sw * 3.2).toFixed(1)} ${(sw * 2.2).toFixed(1)}"` : "";
  const opacity = dimmed ? 0.25 : (mark.style?.opacity ?? 1);
  const parts: string[] = [];

  if (mark.kind === "point") {
    const cx = mark.x * w;
    const cy = mark.y * h;
    const r = Math.max(5, baseStroke * 2.4);
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r + 1.5).toFixed(1)}" fill="#ffffff" fill-opacity="0.9"/>`);
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${stroke}" stroke="#ffffff" stroke-width="${(baseStroke * 0.65).toFixed(1)}"/>`);
  } else if (mark.kind === "rectangle") {
    const x = mark.x * w;
    const y = mark.y * h;
    const rw = mark.width * w;
    const rh = mark.height * h;
    parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="none" stroke="#ffffff" stroke-opacity="0.88" stroke-width="${haloSw.toFixed(1)}"${dash}/>`);
    parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}"${dash}/>`);
  } else if (mark.kind === "ellipse") {
    const cx = mark.cx * w;
    const cy = mark.cy * h;
    const rx = mark.rx * w;
    const ry = mark.ry * h;
    parts.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="#ffffff" stroke-opacity="0.88" stroke-width="${haloSw.toFixed(1)}"${dash}/>`);
    parts.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}"${dash}/>`);
  } else if (mark.kind === "polygon") {
    const pts = mark.points.map((p) => `${(p.x * w).toFixed(1)},${(p.y * h).toFixed(1)}`).join(" ");
    parts.push(`<polygon points="${pts}" fill="none" stroke="#ffffff" stroke-opacity="0.88" stroke-width="${haloSw.toFixed(1)}" stroke-linejoin="round"${dash}/>`);
    parts.push(`<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}" stroke-linejoin="round"${dash}/>`);
  } else if (mark.kind === "arrow" || mark.kind === "line") {
    const from = { x: mark.from.x * w, y: mark.from.y * h };
    const to = { x: mark.to.x * w, y: mark.to.y * h };
    parts.push(`<line x1="${from.x.toFixed(1)}" y1="${from.y.toFixed(1)}" x2="${to.x.toFixed(1)}" y2="${to.y.toFixed(1)}" stroke="#ffffff" stroke-opacity="0.88" stroke-width="${haloSw.toFixed(1)}" stroke-linecap="round"${dash}/>`);
    parts.push(`<line x1="${from.x.toFixed(1)}" y1="${from.y.toFixed(1)}" x2="${to.x.toFixed(1)}" y2="${to.y.toFixed(1)}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round"${dash}/>`);
    if (mark.kind === "arrow") {
      const headLen = Math.max(10, sw * 4.5);
      const headSpread = Math.max(5, sw * 2.1);
      const headTo = arrowHeadPolygon(from, to, headLen, headSpread);
      if (headTo) {
        parts.push(`<polygon points="${headTo}" fill="${stroke}" stroke="#ffffff" stroke-width="${(baseStroke * 0.45).toFixed(1)}" stroke-linejoin="round"/>`);
      }
      if (mark.double_headed) {
        const headFrom = arrowHeadPolygon(to, from, headLen, headSpread);
        if (headFrom) {
          parts.push(`<polygon points="${headFrom}" fill="${stroke}" stroke="#ffffff" stroke-width="${(baseStroke * 0.45).toFixed(1)}" stroke-linejoin="round"/>`);
        }
      }
    }
  } else if (mark.kind === "freehand") {
    const d = smoothStrokeSvgPath(mark.points, w, h);
    parts.push(`<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="0.85" stroke-width="${haloSw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`);
    parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`);
  } else if (mark.kind === "highlighter") {
    const d = smoothStrokeSvgPath(mark.points, w, h);
    const hlWidth = Math.max(sw * 4, (mark.width ?? 0.025) * Math.min(w, h));
    const hlOpacity = dimmed ? 0.12 : (mark.style?.opacity ?? 0.38);
    parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="${hlOpacity.toFixed(2)}" stroke-width="${hlWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    return `<g>${parts.join("")}</g>`;
  } else if (mark.kind === "callout") {
    const tx = mark.target.x * w;
    const ty = mark.target.y * h;
    const bx = mark.box.x * w;
    const by = mark.box.y * h;
    const fontSize = Math.max(12, Math.round(baseStroke * 4.2));
    const text = mark.text.slice(0, 48);
    const approxW = Math.min(w * 0.45, Math.max(fontSize * 3, text.length * fontSize * 0.72 + fontSize * 1.2));
    const boxH = fontSize * 1.7;
    const rx = Math.max(4, Math.min(w - approxW - 4, bx - approxW * 0.5));
    const ry = Math.max(4, Math.min(h - boxH - 4, by - boxH * 0.5));
    parts.push(`<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(rx + approxW * 0.5).toFixed(1)}" y2="${(ry + boxH * 0.5).toFixed(1)}" stroke="#ffffff" stroke-opacity="0.9" stroke-width="${haloSw.toFixed(1)}"/>`);
    parts.push(`<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(rx + approxW * 0.5).toFixed(1)}" y2="${(ry + boxH * 0.5).toFixed(1)}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}"/>`);
    parts.push(`<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${Math.max(4, baseStroke * 1.8).toFixed(1)}" fill="${stroke}" stroke="#ffffff" stroke-width="${(baseStroke * 0.6).toFixed(1)}"/>`);
    parts.push(`<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${approxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="4" fill="#111827" fill-opacity="0.92" stroke="${stroke}" stroke-width="${(sw * 0.8).toFixed(1)}"/>`);
    parts.push(`<text x="${(rx + approxW * 0.5).toFixed(1)}" y="${(ry + boxH * 0.5).toFixed(1)}" dy="0.35em" fill="#ffffff" font-family="${SVG_FONT_FAMILY}" font-size="${String(fontSize)}" font-weight="600" text-anchor="middle">${escapeXml(text)}</text>`);
  }

  return `<g opacity="${opacity.toFixed(2)}">${parts.join("")}</g>`;
}

function renderBadgeSvg(
  label: string,
  x: number,
  y: number,
  size: ImageDimensions,
  baseStroke: number,
  colorHex: string,
  dimmed: boolean,
): string {
  const fontSize = Math.max(11, Math.round(baseStroke * 4.2));
  const padX = Math.max(5, fontSize * 0.45);
  const pillW = Math.max(fontSize * 1.7, label.length * fontSize * 0.68 + padX * 2);
  const pillH = fontSize * 1.55;
  const cx = Math.max(pillW * 0.5 + 3, Math.min(size.width - pillW * 0.5 - 3, x));
  const cy = Math.max(pillH * 0.5 + 3, Math.min(size.height - pillH * 0.5 - 3, y - pillH * 0.7));
  const opacity = dimmed ? 0.3 : 1;
  return `<g opacity="${opacity.toFixed(2)}">` +
    `<rect x="${(cx - pillW * 0.5).toFixed(1)}" y="${(cy - pillH * 0.5).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH * 0.5).toFixed(1)}" fill="${colorHex}" stroke="#ffffff" stroke-width="${Math.max(1.5, baseStroke * 0.55).toFixed(1)}"/>` +
    `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" dy="0.35em" fill="#ffffff" font-family="${SVG_FONT_FAMILY}" font-size="${String(fontSize)}" font-weight="700" text-anchor="middle">${escapeXml(label)}</text>` +
    `</g>`;
}

interface IndexedImageComment {
  index: number;
  comment_id: string;
  body: string;
  mark: ImageMark;
}

export function renderAnnotatedImageSvg(input: {
  mime: string;
  base64: string;
  size: ImageDimensions;
  comments: readonly IndexedImageComment[];
  focusCommentId?: string;
  cropBox?: { x: number; y: number; width: number; height: number };
  headerText?: string;
}): string {
  const { mime, base64, size, comments, focusCommentId, cropBox, headerText } = input;
  const vx = cropBox ? cropBox.x : 0;
  const vy = cropBox ? cropBox.y : 0;
  const vw = cropBox ? cropBox.width : size.width;
  const vh = cropBox ? cropBox.height : size.height;
  const minSide = Math.max(120, Math.min(vw, vh));
  const baseStroke = Math.max(2, Math.min(6, minSide / 240));
  const headerH = headerText ? Math.max(28, Math.round(minSide * 0.065)) : 0;
  const totalH = vh + headerH;
  const letters = "abcdefghijklmnopqrstuvwxyz";

  const overlayParts: string[] = [];
  for (const item of comments) {
    const isDimmed = Boolean(focusCommentId && item.comment_id !== focusCommentId);
    const primitives = flattenMarkPrimitives(item.mark);
    const primaryColorKey = markPrimaryColor(item.mark) ?? DEFAULT_COLOR;
    const primaryHex = COLOR_HEX[primaryColorKey].stroke;
    for (const [subIdx, prim] of primitives.entries()) {
      overlayParts.push(renderPrimitiveSvg(prim, size, baseStroke, primaryColorKey, isDimmed));
      if (primitives.length > 1) {
        const subPos = primitiveBadgePosition(prim);
        const subLabel = `#${String(item.index)}${letters[subIdx] ?? String(subIdx + 1)}`;
        const subColor = resolveColor(prim, primaryColorKey).stroke;
        overlayParts.push(renderBadgeSvg(subLabel, subPos.x * size.width, subPos.y * size.height, size, baseStroke * 0.9, subColor, isDimmed));
      }
    }
    if (primitives.length === 1) {
      const pos = markBadgePosition(item.mark);
      overlayParts.push(renderBadgeSvg(`#${String(item.index)}`, pos.x * size.width, pos.y * size.height, size, baseStroke, primaryHex, isDimmed));
    }
  }

  const headerSvg = headerText
    ? `<rect x="${vx.toFixed(1)}" y="${(vy - headerH).toFixed(1)}" width="${vw.toFixed(1)}" height="${headerH.toFixed(1)}" fill="#111827"/>` +
      `<text x="${(vx + Math.max(10, headerH * 0.4)).toFixed(1)}" y="${(vy - headerH * 0.5).toFixed(1)}" dy="0.35em" fill="#f9fafb" font-family="${SVG_FONT_FAMILY}" font-size="${String(Math.max(12, Math.round(headerH * 0.48)))}" font-weight="600">${escapeXml(headerText)}</text>`
    : "";

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx.toFixed(1)} ${(vy - headerH).toFixed(1)} ${vw.toFixed(1)} ${totalH.toFixed(1)}" width="${String(Math.round(vw))}" height="${String(Math.round(totalH))}">`,
    `<rect x="${vx.toFixed(1)}" y="${vy.toFixed(1)}" width="${vw.toFixed(1)}" height="${vh.toFixed(1)}" fill="#f3f4f6"/>`,
    `<image href="data:${mime};base64,${base64}" x="0" y="0" width="${String(size.width)}" height="${String(size.height)}"/>`,
    ...overlayParts,
    headerSvg,
    `</svg>`,
  ].join("\n");
}

function computeCropBox(mark: ImageMark, size: ImageDimensions): { x: number; y: number; width: number; height: number } {
  const b = markBounds(mark);
  const rawW = b.width * size.width;
  const rawH = b.height * size.height;
  const padX = Math.max(rawW * 0.28, size.width * 0.08, 64);
  const padY = Math.max(rawH * 0.28, size.height * 0.08, 48);
  const minW = Math.min(size.width, Math.max(240, rawW + padX * 2));
  const minH = Math.min(size.height, Math.max(180, rawH + padY * 2));
  const cx = (b.x + b.width * 0.5) * size.width;
  const cy = (b.y + b.height * 0.5) * size.height;
  const x = Math.max(0, Math.min(size.width - minW, cx - minW * 0.5));
  const y = Math.max(0, Math.min(size.height - minH, cy - minH * 0.5));
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(1, Math.round(Math.min(size.width - x, minW))),
    height: Math.max(1, Math.round(Math.min(size.height - y, minH))),
  };
}

let cachedRasterizer: Promise<RasterizerName> | null = null;

export async function detectLocalRasterizer(): Promise<RasterizerName> {
  if (!cachedRasterizer) {
    cachedRasterizer = (async () => {
      const candidates: Array<{ name: Exclude<RasterizerName, "none">; args: string[] }> = [
        { name: "resvg", args: ["--version"] },
        { name: "rsvg-convert", args: ["--version"] },
        { name: "magick", args: ["--version"] },
        { name: "inkscape", args: ["--version"] },
      ];
      for (const candidate of candidates) {
        try {
          await execute(candidate.name, candidate.args, { timeout: 2000, killSignal: "SIGKILL" });
          return candidate.name;
        } catch {
          /* try next */
        }
      }
      return "none";
    })();
  }
  return cachedRasterizer;
}

async function rasterizeSvg(
  rasterizer: RasterizerName,
  svgPath: string,
  pngPath: string,
  width: number,
  height: number,
  deadline: number,
): Promise<boolean> {
  if (rasterizer === "none") return false;
  const remaining = deadline - Date.now();
  if (remaining < 250) return false;
  const scale = Math.min(1, MAX_RASTER_SIDE / Math.max(1, width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const timeout = Math.min(SINGLE_RASTER_TIMEOUT_MS, remaining);
  try {
    if (rasterizer === "resvg") {
      await execute("resvg", ["--width", String(targetW), svgPath, pngPath], { timeout, killSignal: "SIGKILL" });
    } else if (rasterizer === "rsvg-convert") {
      await execute("rsvg-convert", ["-w", String(targetW), "-o", pngPath, svgPath], { timeout, killSignal: "SIGKILL" });
    } else if (rasterizer === "magick") {
      await execute("magick", ["-background", "none", svgPath, "-resize", `${String(targetW)}x`, pngPath], { timeout, killSignal: "SIGKILL" });
    } else {
      await execute("inkscape", [svgPath, "--export-type=png", `--export-filename=${pngPath}`, `--export-width=${String(targetW)}`], { timeout, killSignal: "SIGKILL" });
    }
    const check = await readFile(pngPath);
    return check.length >= 24 && check.readUInt32BE(0) === 0x89504e47;
  } catch {
    await rm(pngPath, { force: true }).catch(() => undefined);
    return false;
  }
}

export interface ImageEvidenceCommentEntry {
  index: number;
  comment_id: string;
  body: string;
  intent: ImageMarkIntent | null;
  intent_zh: string | null;
  label: string | null;
  spatial: ImageSpatialSummary;
  nearby_pdf_text: string | null;
  visual_files: {
    overview_svg: string | null;
    overview_png: string | null;
    crop_svg: string | null;
    crop_png: string | null;
  };
}

export interface ImageEvidenceFigureEntry {
  block_id: string;
  resource_id: string;
  caption: string;
  source_path: string | null;
  pdf_page: number | null;
  image_size: ImageDimensions | null;
  surrounding_context: {
    before_text: string | null;
    after_text: string | null;
  };
  visual_files: {
    overview_svg: string | null;
    overview_png: string | null;
  };
  comments: ImageEvidenceCommentEntry[];
}

export interface ImageAnnotationDigestV1 {
  schema_version: "image-annotation-digest.v1";
  workspace_id: string;
  snapshot_id: string;
  export_revision: number;
  exported_at: string;
  rasterizer: RasterizerName;
  figure_count: number;
  comment_count: number;
  truncated: boolean;
  figures: ImageEvidenceFigureEntry[];
}

function surroundingBlockText(blocks: readonly ReviewBlock[], index: number, direction: -1 | 1): string | null {
  for (let i = index + direction; i >= 0 && i < blocks.length; i += direction) {
    const candidate = blocks[i];
    if (candidate.kind !== "image" && candidate.text.trim().length > 0) {
      return candidate.text.trim().slice(0, 220);
    }
  }
  return null;
}

export function renderImageEvidenceSummaryMarkdown(digest: ImageAnnotationDigestV1, baseDir: string): string {
  const lines: string[] = [
    `# Image Annotation Evidence Summary`,
    ``,
    `- Workspace: \`${digest.workspace_id}\` | Snapshot: \`${digest.snapshot_id}\` | Revision: #${String(digest.export_revision)}`,
    `- Annotated figures: ${String(digest.figure_count)} | Image comments: ${String(digest.comment_count)} | Rasterizer: \`${digest.rasterizer}\``,
    `- Visual reading tip: Inspect each figure's overview image first, then inspect per-comment ROI crops for fine details.`,
    ``,
  ];

  for (const figure of digest.figures) {
    const sizeText = figure.image_size ? `${String(figure.image_size.width)}×${String(figure.image_size.height)} px` : "unknown size";
    const pageText = figure.pdf_page ? ` (PDF Page ${String(figure.pdf_page)})` : "";
    lines.push(`## Figure \`${figure.block_id}\`${pageText} — ${figure.caption || "(untitled image)"}`);
    lines.push(`- Source: ${figure.source_path ?? "(embedded asset)"} | Resource: \`${figure.resource_id}\` | Dimensions: ${sizeText}`);
    const overviewPath = figure.visual_files.overview_png ?? figure.visual_files.overview_svg;
    if (overviewPath) {
      lines.push(`- Overview visual: \`${path.join(baseDir, overviewPath)}\`${figure.visual_files.overview_png && figure.visual_files.overview_svg ? ` (SVG: \`${path.join(baseDir, figure.visual_files.overview_svg)}\`)` : ""}`);
    }
    if (figure.surrounding_context.before_text) lines.push(`- Context before: ${figure.surrounding_context.before_text}`);
    if (figure.surrounding_context.after_text) lines.push(`- Context after: ${figure.surrounding_context.after_text}`);
    lines.push(``);
    for (const comment of figure.comments) {
      const intentTag = comment.intent_zh ? ` [${comment.intent_zh}]` : "";
      const labelTag = comment.label ? ` 「${comment.label}」` : "";
      lines.push(`### #${String(comment.index)} (\`${comment.comment_id}\`)${intentTag}${labelTag}`);
      lines.push(`- Comment: ${comment.body}`);
      lines.push(`- Location: ${comment.spatial.summary_zh}`);
      if (comment.nearby_pdf_text) lines.push(`- Overlapping PDF text: ${comment.nearby_pdf_text}`);
      const cropPath = comment.visual_files.crop_png ?? comment.visual_files.crop_svg;
      if (cropPath) {
        lines.push(`- ROI crop visual: \`${path.join(baseDir, cropPath)}\``);
      }
      lines.push(``);
    }
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

export async function materializeImageEvidencePack(input: {
  result: ReviewWorkspaceResultV2;
  outputDir: string;
  pdfImages?: Record<string, string>;
  rasterize?: boolean;
}): Promise<{
  manifestPath: string;
  summaryPath: string;
  digest: ImageAnnotationDigestV1;
} | null> {
  const { result, outputDir, pdfImages } = input;
  const imageComments = result.comments.filter((c) => c.anchor.kind === "image");
  if (imageComments.length === 0) return null;

  const workspace: ReviewWorkspaceV2 = result.workspace;
  const blockMap = new Map(workspace.document.blocks.map((b, idx) => [b.id, { block: b, index: idx }]));
  const plainBlockMap = new Map(workspace.document.blocks.map((b) => [b.id, b]));
  const assetMap = new Map(workspace.assets.map((a) => [a.id, a]));
  const pdfPageByImageId = new Map<string, PdfPage>(
    (workspace.document.pdf?.pages ?? []).map((page) => [page.image_id, page]),
  );

  const grouped = new Map<string, IndexedImageComment[]>();
  for (const comment of imageComments) {
    if (comment.anchor.kind !== "image") continue;
    const list = grouped.get(comment.anchor.block_id) ?? [];
    list.push({
      index: list.length + 1,
      comment_id: comment.comment_id,
      body: comment.body,
      mark: comment.anchor.mark,
    });
    grouped.set(comment.anchor.block_id, list);
  }

  await mkdir(outputDir, { recursive: true });
  const rasterizer: RasterizerName = input.rasterize === false ? "none" : await detectLocalRasterizer();
  const deadline = Date.now() + TOTAL_RASTER_BUDGET_MS;

  const figures: ImageEvidenceFigureEntry[] = [];
  let figureProcessed = 0;
  let cropsProcessed = 0;
  let truncated = false;

  for (const [blockId, items] of grouped.entries()) {
    const meta = blockMap.get(blockId);
    if (!meta) continue;
    const { block, index: blockIndex } = meta;
    const pdfPage = pdfPageByImageId.get(blockId);
    const asset = block.resource_id ? assetMap.get(block.resource_id) : undefined;
    const base64 = asset?.base64 ?? pdfImages?.[blockId];
    const mime = asset?.mime ?? (pdfPage ? "image/jpeg" : undefined);
    const bytes = base64 ? Buffer.from(base64, "base64") : null;
    const imageSize = bytes && mime ? parseImageDimensions(bytes, mime) : (pdfPage ? { width: Math.round(pdfPage.width), height: Math.round(pdfPage.height) } : null);

    let overviewSvgRel: string | null = null;
    let overviewPngRel: string | null = null;
    const canRenderVisual = Boolean(base64 && mime && imageSize && figureProcessed < MAX_FIGURES_PER_PACK);
    if (figureProcessed >= MAX_FIGURES_PER_PACK) truncated = true;

    if (canRenderVisual && base64 && mime && imageSize) {
      figureProcessed += 1;
      const figSlug = safeFileSlug(blockId);
      overviewSvgRel = `fig-${figSlug}-overview.svg`;
      const overviewSvgAbs = path.join(outputDir, overviewSvgRel);
      const svgContent = renderAnnotatedImageSvg({
        mime,
        base64,
        size: imageSize,
        comments: items,
      });
      await writeFile(overviewSvgAbs, svgContent, "utf8");
      if (rasterizer !== "none") {
        const pngRel = `fig-${figSlug}-overview.png`;
        const pngAbs = path.join(outputDir, pngRel);
        if (await rasterizeSvg(rasterizer, overviewSvgAbs, pngAbs, imageSize.width, imageSize.height, deadline)) {
          overviewPngRel = pngRel;
        }
      }
    }

    const commentEntries: ImageEvidenceCommentEntry[] = [];
    for (const item of items) {
      const spatial = describeSpatialRegion(item.mark, imageSize);
      const intent = markIntent(item.mark) ?? null;
      const nearbyPdf = pdfPage ? extractOverlappingPdfText(item.mark, pdfPage, plainBlockMap) : null;
      let cropSvgRel: string | null = null;
      let cropPngRel: string | null = null;

      if (canRenderVisual && base64 && mime && imageSize && cropsProcessed < MAX_CROPS_PER_PACK) {
        cropsProcessed += 1;
        const cropBox = computeCropBox(item.mark, imageSize);
        const intentPart = intent ? ` [${IMAGE_INTENT_LABELS[intent]}]` : "";
        const pxPart = spatial.bounds_px
          ? ` [${String(spatial.bounds_px.x)},${String(spatial.bounds_px.y)}-${String(spatial.bounds_px.x + spatial.bounds_px.width)},${String(spatial.bounds_px.y + spatial.bounds_px.height)}]`
          : "";
        const headerText = `#${String(item.index)}${intentPart} · ${IMAGE_SHAPE_LABELS[item.mark.kind]} · ${spatial.region_9grid.zh}${pxPart}`;
        const cropSlug = safeFileSlug(`${blockId}-${item.comment_id}`);
        cropSvgRel = `comment-${cropSlug}-crop.svg`;
        const cropSvgAbs = path.join(outputDir, cropSvgRel);
        const cropSvg = renderAnnotatedImageSvg({
          mime,
          base64,
          size: imageSize,
          comments: items,
          focusCommentId: item.comment_id,
          cropBox,
          headerText,
        });
        await writeFile(cropSvgAbs, cropSvg, "utf8");
        if (rasterizer !== "none") {
          const pngRel = `comment-${cropSlug}-crop.png`;
          const pngAbs = path.join(outputDir, pngRel);
          if (await rasterizeSvg(rasterizer, cropSvgAbs, pngAbs, cropBox.width, cropBox.height + 40, deadline)) {
            cropPngRel = pngRel;
          }
        }
      } else if (cropsProcessed >= MAX_CROPS_PER_PACK) {
        truncated = true;
      }

      commentEntries.push({
        index: item.index,
        comment_id: item.comment_id,
        body: item.body,
        intent,
        intent_zh: intent ? IMAGE_INTENT_LABELS[intent] : null,
        label: item.mark.label ?? null,
        spatial,
        nearby_pdf_text: nearbyPdf,
        visual_files: {
          overview_svg: overviewSvgRel,
          overview_png: overviewPngRel,
          crop_svg: cropSvgRel,
          crop_png: cropPngRel,
        },
      });
    }

    figures.push({
      block_id: blockId,
      resource_id: block.resource_id ?? blockId,
      caption: block.text,
      source_path: asset?.source_path ?? block.source_path,
      pdf_page: pdfPage?.number ?? null,
      image_size: imageSize,
      surrounding_context: {
        before_text: surroundingBlockText(workspace.document.blocks, blockIndex, -1),
        after_text: surroundingBlockText(workspace.document.blocks, blockIndex, 1),
      },
      visual_files: {
        overview_svg: overviewSvgRel,
        overview_png: overviewPngRel,
      },
      comments: commentEntries,
    });
  }

  const digest: ImageAnnotationDigestV1 = {
    schema_version: "image-annotation-digest.v1",
    workspace_id: workspace.workspace_id,
    snapshot_id: workspace.snapshot_id,
    export_revision: result.export_revision,
    exported_at: result.exported_at,
    rasterizer,
    figure_count: figures.length,
    comment_count: imageComments.length,
    truncated,
    figures,
  };

  const manifestPath = path.join(outputDir, "manifest.json");
  const summaryPath = path.join(outputDir, "summary.md");
  await writeFile(manifestPath, `${JSON.stringify(digest, null, 2)}\n`, "utf8");
  await writeFile(summaryPath, renderImageEvidenceSummaryMarkdown(digest, outputDir), "utf8");

  return { manifestPath, summaryPath, digest };
}
