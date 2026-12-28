import type { PdfPage } from "./pdf-contract.js";

export const IMAGE_MARK_COLORS = ["red", "amber", "blue", "green", "purple"] as const;
export type ImageMarkColor = (typeof IMAGE_MARK_COLORS)[number];

export const IMAGE_MARK_STROKE_WIDTHS = ["thin", "medium", "thick"] as const;
export type ImageMarkStrokeWidth = (typeof IMAGE_MARK_STROKE_WIDTHS)[number];

export const IMAGE_MARK_LINE_STYLES = ["solid", "dashed"] as const;
export type ImageMarkLineStyle = (typeof IMAGE_MARK_LINE_STYLES)[number];

export const IMAGE_MARK_INTENTS = ["issue", "revise", "question", "suggestion", "layout"] as const;
export type ImageMarkIntent = (typeof IMAGE_MARK_INTENTS)[number];

export const IMAGE_MARK_PRIMITIVE_KINDS = [
  "point",
  "rectangle",
  "ellipse",
  "polygon",
  "arrow",
  "line",
  "freehand",
  "highlighter",
  "callout",
] as const;
export type ImageMarkPrimitiveKind = (typeof IMAGE_MARK_PRIMITIVE_KINDS)[number];

export const MAX_MARK_LABEL_LENGTH = 80;
export const MAX_CALLOUT_TEXT_LENGTH = 160;
export const MAX_POLYGON_POINTS = 256;
export const MAX_STROKE_POINTS = 2048;
export const MIN_GROUP_MARKS = 2;
export const MAX_GROUP_MARKS = 16;

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface ImageMarkStyle {
  color?: ImageMarkColor;
  stroke_width?: ImageMarkStrokeWidth;
  line_style?: ImageMarkLineStyle;
  opacity?: number;
}

interface MarkMeta {
  label?: string;
  intent?: ImageMarkIntent;
  style?: ImageMarkStyle;
}

export type PointMark = { kind: "point"; x: number; y: number } & MarkMeta;
export type RectangleMark = { kind: "rectangle"; x: number; y: number; width: number; height: number } & MarkMeta;
export type EllipseMark = { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number } & MarkMeta;
export type PolygonMark = { kind: "polygon"; points: NormalizedPoint[] } & MarkMeta;
export type ArrowMark = { kind: "arrow"; from: NormalizedPoint; to: NormalizedPoint; double_headed?: boolean } & MarkMeta;
export type LineMark = { kind: "line"; from: NormalizedPoint; to: NormalizedPoint } & MarkMeta;
export type FreehandMark = { kind: "freehand"; points: NormalizedPoint[] } & MarkMeta;
export type HighlighterMark = { kind: "highlighter"; points: NormalizedPoint[]; width?: number } & MarkMeta;
export type CalloutMark = { kind: "callout"; target: NormalizedPoint; box: NormalizedPoint; text: string } & MarkMeta;

export type ImageMarkPrimitive =
  | PointMark
  | RectangleMark
  | EllipseMark
  | PolygonMark
  | ArrowMark
  | LineMark
  | FreehandMark
  | HighlighterMark
  | CalloutMark;

export interface ImageMarkGroup {
  kind: "group";
  marks: ImageMarkPrimitive[];
  label?: string;
  intent?: ImageMarkIntent;
}

export type ImageMark = ImageMarkPrimitive | ImageMarkGroup;

export interface MarkBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface PixelBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface NormalizedBoundsSummary {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export type Grid9Code =
  | "top-left" | "top-center" | "top-right"
  | "middle-left" | "center" | "middle-right"
  | "bottom-left" | "bottom-center" | "bottom-right";

export interface SpatialDirection {
  angle_deg: number;
  compass_zh: string;
  compass_en: string;
  from_region_zh: string;
  to_region_zh: string;
}

export interface SubMarkSpatialSummary {
  sub_id: string;
  kind: ImageMarkPrimitiveKind;
  kind_zh: string;
  label?: string;
  intent?: ImageMarkIntent;
  color?: ImageMarkColor;
  callout_text?: string;
  double_headed?: boolean;
  bounds_norm: NormalizedBoundsSummary;
  bounds_px: PixelBounds | null;
  area_ratio: number;
  region_9grid: { code: Grid9Code; zh: string; en: string };
  direction: SpatialDirection | null;
  summary_zh: string;
}

export interface ImageSpatialSummary {
  mark_kind: ImageMark["kind"];
  sub_mark_count: number;
  bounds_norm: NormalizedBoundsSummary;
  bounds_px: PixelBounds | null;
  area_ratio: number;
  region_9grid: { code: Grid9Code; zh: string; en: string };
  direction: SpatialDirection | null;
  sub_marks: SubMarkSpatialSummary[];
  summary_zh: string;
  summary_en: string;
}

export const IMAGE_SHAPE_LABELS: Record<ImageMark["kind"], string> = {
  point: "点",
  rectangle: "矩形",
  ellipse: "椭圆",
  polygon: "多边形",
  arrow: "箭头",
  line: "直线",
  freehand: "自由画笔",
  highlighter: "荧光笔",
  callout: "引出标签",
  group: "复合标记",
};

export const IMAGE_INTENT_LABELS: Record<ImageMarkIntent, string> = {
  issue: "问题",
  revise: "需修改",
  question: "疑问",
  suggestion: "建议",
  layout: "排版",
};

export const IMAGE_INTENT_DEFAULT_COLOR: Record<ImageMarkIntent, ImageMarkColor> = {
  issue: "red",
  revise: "amber",
  question: "blue",
  suggestion: "green",
  layout: "purple",
};

export const IMAGE_COLOR_LABELS: Record<ImageMarkColor, string> = {
  red: "红",
  amber: "橙",
  blue: "蓝",
  green: "绿",
  purple: "紫",
};

const EPS = 1e-9;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnit(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function roundCoord(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(clampUnit(value) * factor) / factor;
}

export function roundNumber(value: number, digits = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function assertAllowedKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  label: string,
): void {
  const allowed = new Set([...required, ...optional]);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new Error(`${label}包含未知字段 ${key}。`);
  }
  for (const key of required) {
    if (!(key in value)) throw new Error(`${label}缺少字段 ${key}。`);
  }
}

function validatePoint(value: unknown, label: string): NormalizedPoint {
  if (!isObject(value)) throw new Error(`${label}必须是对象。`);
  assertAllowedKeys(value, ["x", "y"], [], label);
  if (!isUnit(value.x) || !isUnit(value.y)) throw new Error(`${label}必须使用 [0, 1] 归一化坐标。`);
  return { x: value.x, y: value.y };
}

function validateStyle(value: unknown, label: string): ImageMarkStyle {
  if (!isObject(value)) throw new Error(`${label}必须是对象。`);
  assertAllowedKeys(value, [], ["color", "stroke_width", "line_style", "opacity"], label);
  const style: ImageMarkStyle = {};
  if (value.color !== undefined) {
    if (typeof value.color !== "string" || !(IMAGE_MARK_COLORS as readonly string[]).includes(value.color)) {
      throw new Error(`${label}.color 不受支持。`);
    }
    style.color = value.color as ImageMarkColor;
  }
  if (value.stroke_width !== undefined) {
    if (typeof value.stroke_width !== "string" || !(IMAGE_MARK_STROKE_WIDTHS as readonly string[]).includes(value.stroke_width)) {
      throw new Error(`${label}.stroke_width 不受支持。`);
    }
    style.stroke_width = value.stroke_width as ImageMarkStrokeWidth;
  }
  if (value.line_style !== undefined) {
    if (typeof value.line_style !== "string" || !(IMAGE_MARK_LINE_STYLES as readonly string[]).includes(value.line_style)) {
      throw new Error(`${label}.line_style 不受支持。`);
    }
    style.line_style = value.line_style as ImageMarkLineStyle;
  }
  if (value.opacity !== undefined) {
    if (typeof value.opacity !== "number" || !Number.isFinite(value.opacity) || value.opacity < 0.1 || value.opacity > 1) {
      throw new Error(`${label}.opacity 必须在 0.1 到 1 之间。`);
    }
    style.opacity = value.opacity;
  }
  return style;
}

function validateMeta(value: Record<string, unknown>, label: string): MarkMeta {
  const meta: MarkMeta = {};
  if (value.label !== undefined) {
    if (typeof value.label !== "string" || value.label.trim().length === 0 || value.label.length > MAX_MARK_LABEL_LENGTH) {
      throw new Error(`${label}.label 必须为 1 到 ${String(MAX_MARK_LABEL_LENGTH)} 个字符的非空文本。`);
    }
    meta.label = value.label;
  }
  if (value.intent !== undefined) {
    if (typeof value.intent !== "string" || !(IMAGE_MARK_INTENTS as readonly string[]).includes(value.intent)) {
      throw new Error(`${label}.intent 不受支持。`);
    }
    meta.intent = value.intent as ImageMarkIntent;
  }
  if (value.style !== undefined) {
    meta.style = validateStyle(value.style, `${label}.style`);
  }
  return meta;
}

function pointsHaveDistinctCoords(points: readonly NormalizedPoint[]): boolean {
  const first = points[0];
  if (!first) return false;
  return points.some((point) => point.x !== first.x || point.y !== first.y);
}

export function polygonSignedArea(points: readonly NormalizedPoint[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

const META_OPTIONAL_KEYS = ["label", "intent", "style"] as const;

export function normalizePrimitiveMark(value: unknown): ImageMarkPrimitive {
  if (!isObject(value)) throw new Error("图片标记必须是对象。");
  const kind = value.kind;
  if (kind === "point") {
    assertAllowedKeys(value, ["kind", "x", "y"], META_OPTIONAL_KEYS, "点标记");
    if (!isUnit(value.x) || !isUnit(value.y)) throw new Error("点标记必须使用归一化坐标。");
    return { kind: "point", x: value.x, y: value.y, ...validateMeta(value, "点标记") };
  }
  if (kind === "rectangle") {
    assertAllowedKeys(value, ["kind", "x", "y", "width", "height"], META_OPTIONAL_KEYS, "矩形标记");
    if (!isUnit(value.x) || !isUnit(value.y) || !isUnit(value.width) || !isUnit(value.height)) {
      throw new Error("矩形标记必须使用归一化坐标。");
    }
    if (value.width <= 0 || value.height <= 0 || value.x + value.width > 1 + EPS || value.y + value.height > 1 + EPS) {
      throw new Error("矩形标记必须位于图片内且有面积。");
    }
    return { kind: "rectangle", x: value.x, y: value.y, width: value.width, height: value.height, ...validateMeta(value, "矩形标记") };
  }
  if (kind === "ellipse") {
    assertAllowedKeys(value, ["kind", "cx", "cy", "rx", "ry"], META_OPTIONAL_KEYS, "椭圆标记");
    if (!isUnit(value.cx) || !isUnit(value.cy) || !isUnit(value.rx) || !isUnit(value.ry)) {
      throw new Error("椭圆标记必须使用归一化坐标。");
    }
    if (
      value.rx <= 0 || value.ry <= 0 ||
      value.cx - value.rx < -EPS || value.cx + value.rx > 1 + EPS ||
      value.cy - value.ry < -EPS || value.cy + value.ry > 1 + EPS
    ) {
      throw new Error("椭圆标记必须位于图片内且有面积。");
    }
    return { kind: "ellipse", cx: value.cx, cy: value.cy, rx: value.rx, ry: value.ry, ...validateMeta(value, "椭圆标记") };
  }
  if (kind === "polygon") {
    assertAllowedKeys(value, ["kind", "points"], META_OPTIONAL_KEYS, "多边形标记");
    if (!Array.isArray(value.points) || value.points.length < 3 || value.points.length > MAX_POLYGON_POINTS) {
      throw new Error(`多边形标记需要 3 至 ${String(MAX_POLYGON_POINTS)} 个顶点。`);
    }
    const points = value.points.map((point, index) => validatePoint(point, `多边形顶点 ${String(index + 1)}`));
    if (polygonSignedArea(points) <= 1e-8) {
      throw new Error("多边形标记需要围成有效面积。");
    }
    return { kind: "polygon", points, ...validateMeta(value, "多边形标记") };
  }
  if (kind === "arrow") {
    assertAllowedKeys(value, ["kind", "from", "to"], [...META_OPTIONAL_KEYS, "double_headed"], "箭头标记");
    const from = validatePoint(value.from, "箭头起点");
    const to = validatePoint(value.to, "箭头终点");
    if (from.x === to.x && from.y === to.y) throw new Error("箭头标记需要两个不同端点。");
    if (value.double_headed !== undefined && typeof value.double_headed !== "boolean") {
      throw new Error("箭头 double_headed 必须是布尔值。");
    }
    return {
      kind: "arrow",
      from,
      to,
      ...(value.double_headed !== undefined ? { double_headed: value.double_headed } : {}),
      ...validateMeta(value, "箭头标记"),
    };
  }
  if (kind === "line") {
    assertAllowedKeys(value, ["kind", "from", "to"], META_OPTIONAL_KEYS, "直线标记");
    const from = validatePoint(value.from, "直线起点");
    const to = validatePoint(value.to, "直线终点");
    if (from.x === to.x && from.y === to.y) throw new Error("直线标记需要两个不同端点。");
    return { kind: "line", from, to, ...validateMeta(value, "直线标记") };
  }
  if (kind === "freehand") {
    assertAllowedKeys(value, ["kind", "points"], META_OPTIONAL_KEYS, "自由画笔");
    if (!Array.isArray(value.points) || value.points.length < 2 || value.points.length > MAX_STROKE_POINTS) {
      throw new Error(`自由画笔需要 2 至 ${String(MAX_STROKE_POINTS)} 个点。`);
    }
    const points = value.points.map((point, index) => validatePoint(point, `自由画笔点 ${String(index + 1)}`));
    if (!pointsHaveDistinctCoords(points)) throw new Error("自由画笔需要不同的点。");
    return { kind: "freehand", points, ...validateMeta(value, "自由画笔") };
  }
  if (kind === "highlighter") {
    assertAllowedKeys(value, ["kind", "points"], [...META_OPTIONAL_KEYS, "width"], "荧光笔标记");
    if (!Array.isArray(value.points) || value.points.length < 2 || value.points.length > MAX_STROKE_POINTS) {
      throw new Error(`荧光笔需要 2 至 ${String(MAX_STROKE_POINTS)} 个点。`);
    }
    const points = value.points.map((point, index) => validatePoint(point, `荧光笔点 ${String(index + 1)}`));
    if (!pointsHaveDistinctCoords(points)) throw new Error("荧光笔需要不同的点。");
    if (value.width !== undefined && (typeof value.width !== "number" || !Number.isFinite(value.width) || value.width < 0.005 || value.width > 0.12)) {
      throw new Error("荧光笔笔宽必须在 0.005 到 0.12 之间。");
    }
    return {
      kind: "highlighter",
      points,
      ...(value.width !== undefined ? { width: value.width } : {}),
      ...validateMeta(value, "荧光笔标记"),
    };
  }
  if (kind === "callout") {
    assertAllowedKeys(value, ["kind", "target", "box", "text"], META_OPTIONAL_KEYS, "引出标签");
    const target = validatePoint(value.target, "引出锚点");
    const box = validatePoint(value.box, "标签框位置");
    if (typeof value.text !== "string" || value.text.trim().length === 0 || value.text.length > MAX_CALLOUT_TEXT_LENGTH) {
      throw new Error(`引出标签正文必须为 1 至 ${String(MAX_CALLOUT_TEXT_LENGTH)} 个字符的非空文本。`);
    }
    return { kind: "callout", target, box, text: value.text, ...validateMeta(value, "引出标签") };
  }
  throw new Error("图片标记类型不受支持。");
}

export function normalizeMark(value: unknown): ImageMark {
  if (!isObject(value)) throw new Error("图片标记必须是对象。");
  if (value.kind === "group") {
    assertAllowedKeys(value, ["kind", "marks"], ["label", "intent"], "复合标记");
    if (!Array.isArray(value.marks) || value.marks.length < MIN_GROUP_MARKS || value.marks.length > MAX_GROUP_MARKS) {
      throw new Error(`复合标记需要 ${String(MIN_GROUP_MARKS)} 至 ${String(MAX_GROUP_MARKS)} 个子图形。`);
    }
    const marks = value.marks.map((item) => {
      if (isObject(item) && item.kind === "group") throw new Error("复合标记不支持嵌套。");
      return normalizePrimitiveMark(item);
    });
    const meta = validateMeta(value, "复合标记");
    return {
      kind: "group",
      marks,
      ...(meta.label !== undefined ? { label: meta.label } : {}),
      ...(meta.intent !== undefined ? { intent: meta.intent } : {}),
    };
  }
  return normalizePrimitiveMark(value);
}

export function flattenMarkPrimitives(mark: ImageMark): ImageMarkPrimitive[] {
  return mark.kind === "group" ? mark.marks : [mark];
}

export function markIntent(mark: ImageMark): ImageMarkIntent | undefined {
  if (mark.intent) return mark.intent;
  if (mark.kind === "group") return mark.marks.find((item) => item.intent)?.intent;
  return undefined;
}

export function markPrimaryColor(mark: ImageMark): ImageMarkColor | undefined {
  if (mark.kind !== "group") {
    if (mark.style?.color) return mark.style.color;
    if (mark.intent) return IMAGE_INTENT_DEFAULT_COLOR[mark.intent];
    return undefined;
  }
  for (const item of mark.marks) {
    if (item.style?.color) return item.style.color;
  }
  const intent = markIntent(mark);
  return intent ? IMAGE_INTENT_DEFAULT_COLOR[intent] : undefined;
}

export function primitiveBounds(mark: ImageMarkPrimitive): MarkBounds {
  if (mark.kind === "point") return { x: mark.x, y: mark.y, width: 0, height: 0 };
  if (mark.kind === "rectangle") return { x: mark.x, y: mark.y, width: mark.width, height: mark.height };
  if (mark.kind === "ellipse") {
    return {
      x: clampUnit(mark.cx - mark.rx),
      y: clampUnit(mark.cy - mark.ry),
      width: clampUnit(mark.rx * 2),
      height: clampUnit(mark.ry * 2),
    };
  }
  if (mark.kind === "arrow" || mark.kind === "line") {
    return {
      x: Math.min(mark.from.x, mark.to.x),
      y: Math.min(mark.from.y, mark.to.y),
      width: Math.abs(mark.to.x - mark.from.x),
      height: Math.abs(mark.to.y - mark.from.y),
    };
  }
  if (mark.kind === "callout") {
    return {
      x: Math.min(mark.target.x, mark.box.x),
      y: Math.min(mark.target.y, mark.box.y),
      width: Math.abs(mark.box.x - mark.target.x),
      height: Math.abs(mark.box.y - mark.target.y),
    };
  }
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const p of mark.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, width: Math.max(0, maxX - minX), height: Math.max(0, maxY - minY) };
}

export function markBounds(mark: ImageMark): MarkBounds {
  if (mark.kind !== "group") return primitiveBounds(mark);
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const child of mark.marks) {
    const b = primitiveBounds(child);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }
  return { x: minX, y: minY, width: Math.max(0, maxX - minX), height: Math.max(0, maxY - minY) };
}

export function primitiveBadgePosition(mark: ImageMarkPrimitive): NormalizedPoint {
  if (mark.kind === "point") return { x: mark.x, y: mark.y };
  if (mark.kind === "arrow" || mark.kind === "line") return { x: mark.from.x, y: mark.from.y };
  if (mark.kind === "callout") return { x: mark.target.x, y: mark.target.y };
  const b = primitiveBounds(mark);
  return { x: b.x, y: b.y };
}

export function markBadgePosition(mark: ImageMark): NormalizedPoint {
  if (mark.kind === "group") {
    const first = mark.marks[0];
    return first ? primitiveBadgePosition(first) : { x: 0, y: 0 };
  }
  return primitiveBadgePosition(mark);
}

export function movePrimitive(mark: ImageMarkPrimitive, dx: number, dy: number): ImageMarkPrimitive {
  const bounds = primitiveBounds(mark);
  const clampedDx = Math.max(-bounds.x, Math.min(1 - bounds.x - bounds.width, dx));
  const clampedDy = Math.max(-bounds.y, Math.min(1 - bounds.y - bounds.height, dy));
  if (mark.kind === "point") {
    return { ...mark, x: roundCoord(mark.x + clampedDx), y: roundCoord(mark.y + clampedDy) };
  }
  if (mark.kind === "rectangle") {
    return { ...mark, x: roundCoord(mark.x + clampedDx), y: roundCoord(mark.y + clampedDy) };
  }
  if (mark.kind === "ellipse") {
    return { ...mark, cx: roundCoord(mark.cx + clampedDx), cy: roundCoord(mark.cy + clampedDy) };
  }
  if (mark.kind === "arrow" || mark.kind === "line") {
    return {
      ...mark,
      from: { x: roundCoord(mark.from.x + clampedDx), y: roundCoord(mark.from.y + clampedDy) },
      to: { x: roundCoord(mark.to.x + clampedDx), y: roundCoord(mark.to.y + clampedDy) },
    };
  }
  if (mark.kind === "callout") {
    return {
      ...mark,
      target: { x: roundCoord(mark.target.x + clampedDx), y: roundCoord(mark.target.y + clampedDy) },
      box: { x: roundCoord(mark.box.x + clampedDx), y: roundCoord(mark.box.y + clampedDy) },
    };
  }
  return {
    ...mark,
    points: mark.points.map((p) => ({ x: roundCoord(p.x + clampedDx), y: roundCoord(p.y + clampedDy) })),
  };
}

export function moveMark(mark: ImageMark, dx: number, dy: number): ImageMark {
  if (mark.kind !== "group") return movePrimitive(mark, dx, dy);
  const bounds = markBounds(mark);
  const clampedDx = Math.max(-bounds.x, Math.min(1 - bounds.x - bounds.width, dx));
  const clampedDy = Math.max(-bounds.y, Math.min(1 - bounds.y - bounds.height, dy));
  return {
    ...mark,
    marks: mark.marks.map((child) => movePrimitive(child, clampedDx, clampedDy)),
  };
}

export function resizeRectangle(
  mark: RectangleMark,
  handle: string,
  point: NormalizedPoint,
  keepAspect = false,
): RectangleMark {
  let left = mark.x;
  let right = mark.x + mark.width;
  let top = mark.y;
  let bottom = mark.y + mark.height;
  if (handle.includes("w")) left = Math.min(point.x, right - 0.002);
  if (handle.includes("e")) right = Math.max(point.x, left + 0.002);
  if (handle.includes("n")) top = Math.min(point.y, bottom - 0.002);
  if (handle.includes("s")) bottom = Math.max(point.y, top + 0.002);
  if (keepAspect && handle.length === 2) {
    const ratio = mark.width / Math.max(0.0001, mark.height);
    const w = right - left;
    const h = bottom - top;
    if (w / Math.max(0.0001, h) > ratio) {
      const targetW = h * ratio;
      if (handle.includes("w")) left = right - targetW;
      else right = left + targetW;
    } else {
      const targetH = w / ratio;
      if (handle.includes("n")) top = bottom - targetH;
      else bottom = top + targetH;
    }
  }
  left = clampUnit(left);
  right = clampUnit(right);
  top = clampUnit(top);
  bottom = clampUnit(bottom);
  return {
    ...mark,
    x: roundCoord(left),
    y: roundCoord(top),
    width: roundCoord(Math.max(0.002, right - left)),
    height: roundCoord(Math.max(0.002, bottom - top)),
  };
}

export function resizeEllipse(
  mark: EllipseMark,
  handle: string,
  point: NormalizedPoint,
  keepAspect = false,
): EllipseMark {
  const asRect: RectangleMark = {
    kind: "rectangle",
    x: clampUnit(mark.cx - mark.rx),
    y: clampUnit(mark.cy - mark.ry),
    width: Math.max(0.002, Math.min(1, mark.rx * 2)),
    height: Math.max(0.002, Math.min(1, mark.ry * 2)),
  };
  const next = resizeRectangle(asRect, handle, point, keepAspect);
  const rx = roundCoord(Math.max(0.001, next.width / 2));
  const ry = roundCoord(Math.max(0.001, next.height / 2));
  const cx = roundCoord(Math.max(rx, Math.min(1 - rx, next.x + rx)));
  const cy = roundCoord(Math.max(ry, Math.min(1 - ry, next.y + ry)));
  return { ...mark, cx, cy, rx, ry };
}

export function resizePointsShape<T extends FreehandMark | HighlighterMark | PolygonMark>(
  mark: T,
  originalBounds: MarkBounds,
  handle: string,
  point: NormalizedPoint,
): T {
  const hasH = handle.includes("w") || handle.includes("e");
  const hasV = handle.includes("n") || handle.includes("s");
  let left = originalBounds.x;
  let right = originalBounds.x + originalBounds.width;
  let top = originalBounds.y;
  let bottom = originalBounds.y + originalBounds.height;
  if (handle.includes("w")) left = Math.min(point.x, right - 0.002);
  if (handle.includes("e")) right = Math.max(point.x, left + 0.002);
  if (handle.includes("n")) top = Math.min(point.y, bottom - 0.002);
  if (handle.includes("s")) bottom = Math.max(point.y, top + 0.002);
  left = clampUnit(left);
  right = clampUnit(right);
  top = clampUnit(top);
  bottom = clampUnit(bottom);
  const nextWidth = Math.max(0.002, right - left);
  const nextHeight = Math.max(0.002, bottom - top);
  const sourceWidth = Math.max(0.002, originalBounds.width);
  const sourceHeight = Math.max(0.002, originalBounds.height);
  return {
    ...mark,
    points: mark.points.map((source) => ({
      x: hasH ? roundCoord(left + ((source.x - originalBounds.x) / sourceWidth) * nextWidth) : source.x,
      y: hasV ? roundCoord(top + ((source.y - originalBounds.y) / sourceHeight) * nextHeight) : source.y,
    })),
  };
}

export function resizeFreehand(
  mark: FreehandMark,
  originalBounds: MarkBounds,
  handle: string,
  point: NormalizedPoint,
): FreehandMark {
  return resizePointsShape(mark, originalBounds, handle, point);
}

/** Snap a segment endpoint to the nearest angle increment (default 15 deg) in pixel-aspect space. */
export function snapAnglePoint(
  from: NormalizedPoint,
  to: NormalizedPoint,
  aspect = 1,
  stepDeg = 15,
): NormalizedPoint {
  const dx = (to.x - from.x) * aspect;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return to;
  const step = (stepDeg * Math.PI) / 180;
  const snapped = Math.round(Math.atan2(dy, dx) / step) * step;
  return {
    x: roundCoord(clampUnit(from.x + (Math.cos(snapped) * dist) / aspect)),
    y: roundCoord(clampUnit(from.y + Math.sin(snapped) * dist)),
  };
}

/** Ramer-Douglas-Peucker simplification for smooth, compact freehand/highlighter strokes. */
export function simplifyStroke(points: readonly NormalizedPoint[], epsilon = 0.0016): NormalizedPoint[] {
  if (points.length <= 3) return points.map((p) => ({ x: roundCoord(p.x), y: roundCoord(p.y) }));
  const perpendicularDistance = (p: NormalizedPoint, a: NormalizedPoint, b: NormalizedPoint): number => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };
  const rdp = (slice: readonly NormalizedPoint[]): NormalizedPoint[] => {
    const first = slice[0];
    const last = slice[slice.length - 1];
    if (!first || !last) return [...slice];
    let maxDist = 0;
    let index = 0;
    for (let i = 1; i < slice.length - 1; i += 1) {
      const candidate = slice[i];
      if (!candidate) continue;
      const dist = perpendicularDistance(candidate, first, last);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (maxDist > epsilon) {
      const left = rdp(slice.slice(0, index + 1));
      const right = rdp(slice.slice(index));
      return [...left.slice(0, -1), ...right];
    }
    return [first, last];
  };
  const reduced = rdp(points);
  const bounded = reduced.length <= MAX_STROKE_POINTS
    ? reduced
    : reduced.filter((_, idx) => idx === 0 || idx === reduced.length - 1 || idx % 2 === 0);
  return bounded.map((p) => ({ x: roundCoord(p.x), y: roundCoord(p.y) }));
}

export const simplifyFreehand = simplifyStroke;

export function smoothStrokeSvgPath(points: readonly NormalizedPoint[], width: number, height: number): string {
  const first = points[0];
  if (!first) return "";
  if (points.length === 1) return `M ${(first.x * width).toFixed(2)} ${(first.y * height).toFixed(2)}`;
  const second = points[1];
  if (points.length === 2 && second) {
    return `M ${(first.x * width).toFixed(2)} ${(first.y * height).toFixed(2)} L ${(second.x * width).toFixed(2)} ${(second.y * height).toFixed(2)}`;
  }
  const parts: string[] = [`M ${(first.x * width).toFixed(2)} ${(first.y * height).toFixed(2)}`];
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i];
    const next = points[i + 1];
    if (!curr || !next) continue;
    const mx = ((curr.x + next.x) * 0.5 * width).toFixed(2);
    const my = ((curr.y + next.y) * 0.5 * height).toFixed(2);
    parts.push(`Q ${(curr.x * width).toFixed(2)} ${(curr.y * height).toFixed(2)} ${mx} ${my}`);
  }
  const last = points[points.length - 1];
  if (last) parts.push(`L ${(last.x * width).toFixed(2)} ${(last.y * height).toFixed(2)}`);
  return parts.join(" ");
}

export function arrowHeadPolygon(from: NormalizedPoint, to: NormalizedPoint, maxLength = 14, spread = 6): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1) return "";
  const length = Math.min(maxLength, distance * 0.45);
  const actualSpread = Math.min(spread, length * 0.55);
  const ux = dx / distance;
  const uy = dy / distance;
  const baseX = to.x - ux * length;
  const baseY = to.y - uy * length;
  return `${to.x.toFixed(2)},${to.y.toFixed(2)} ${(baseX - uy * actualSpread).toFixed(2)},${(baseY + ux * actualSpread).toFixed(2)} ${(baseX + uy * actualSpread).toFixed(2)},${(baseY - ux * actualSpread).toFixed(2)}`;
}

const GRID_9_ZH: Record<Grid9Code, string> = {
  "top-left": "左上",
  "top-center": "中上",
  "top-right": "右上",
  "middle-left": "左中",
  center: "中央",
  "middle-right": "右中",
  "bottom-left": "左下",
  "bottom-center": "中下",
  "bottom-right": "右下",
};

const GRID_9_EN: Record<Grid9Code, string> = {
  "top-left": "top-left",
  "top-center": "top-center",
  "top-right": "top-right",
  "middle-left": "middle-left",
  center: "center",
  "middle-right": "middle-right",
  "bottom-left": "bottom-left",
  "bottom-center": "bottom-center",
  "bottom-right": "bottom-right",
};

export function classifyGrid9(cx: number, cy: number): { code: Grid9Code; zh: string; en: string } {
  const col = cx < 1 / 3 ? "left" : cx > 2 / 3 ? "right" : "center";
  const row = cy < 1 / 3 ? "top" : cy > 2 / 3 ? "bottom" : "middle";
  const code = (row === "middle" && col === "center" ? "center" : `${row}-${col}`) as Grid9Code;
  return { code, zh: GRID_9_ZH[code], en: GRID_9_EN[code] };
}

function compassDirection(from: NormalizedPoint, to: NormalizedPoint): SpatialDirection {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angle = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
  const dirs: Array<{ zh: string; en: string }> = [
    { zh: "正右", en: "east" },
    { zh: "右下", en: "south-east" },
    { zh: "正下", en: "south" },
    { zh: "左下", en: "south-west" },
    { zh: "正左", en: "west" },
    { zh: "左上", en: "north-west" },
    { zh: "正上", en: "north" },
    { zh: "右上", en: "north-east" },
  ];
  const idx = Math.round(angle / 45) % 8;
  const chosen = dirs[idx] ?? { zh: "正右", en: "east" };
  return {
    angle_deg: angle,
    compass_zh: chosen.zh,
    compass_en: chosen.en,
    from_region_zh: classifyGrid9(from.x, from.y).zh,
    to_region_zh: classifyGrid9(to.x, to.y).zh,
  };
}

function toBoundsSummary(bounds: MarkBounds): NormalizedBoundsSummary {
  return {
    x: roundCoord(bounds.x),
    y: roundCoord(bounds.y),
    width: roundCoord(bounds.width),
    height: roundCoord(bounds.height),
    cx: roundCoord(bounds.x + bounds.width * 0.5),
    cy: roundCoord(bounds.y + bounds.height * 0.5),
  };
}

function toPixelBounds(bounds: NormalizedBoundsSummary, imageSize?: ImageDimensions | null): PixelBounds | null {
  if (!imageSize || imageSize.width <= 0 || imageSize.height <= 0) return null;
  const x = Math.round(bounds.x * imageSize.width);
  const y = Math.round(bounds.y * imageSize.height);
  const width = Math.round(bounds.width * imageSize.width);
  const height = Math.round(bounds.height * imageSize.height);
  return {
    x,
    y,
    width,
    height,
    cx: Math.round(bounds.cx * imageSize.width),
    cy: Math.round(bounds.cy * imageSize.height),
  };
}

function primitiveAreaRatio(mark: ImageMarkPrimitive): number {
  if (mark.kind === "rectangle") return roundNumber(mark.width * mark.height, 4);
  if (mark.kind === "ellipse") return roundNumber(Math.PI * mark.rx * mark.ry, 4);
  if (mark.kind === "polygon") return roundNumber(polygonSignedArea(mark.points), 4);
  const b = primitiveBounds(mark);
  return roundNumber(b.width * b.height, 4);
}

function pct(value: number): string {
  return `${String(Math.round(value * 100))}%`;
}

function formatPxBox(px: PixelBounds | null, imageSize?: ImageDimensions | null): string {
  if (!px || !imageSize) return "";
  if (px.width === 0 && px.height === 0) return `，像素 (${String(px.cx)}, ${String(px.cy)}) / ${String(imageSize.width)}×${String(imageSize.height)}`;
  return `，像素框 [${String(px.x)}, ${String(px.y)}, ${String(px.x + px.width)}, ${String(px.y + px.height)}] / ${String(imageSize.width)}×${String(imageSize.height)}`;
}

function summarizePrimitive(
  mark: ImageMarkPrimitive,
  subId: string,
  imageSize?: ImageDimensions | null,
): SubMarkSpatialSummary {
  const b = toBoundsSummary(primitiveBounds(mark));
  const px = toPixelBounds(b, imageSize);
  const area = primitiveAreaRatio(mark);
  const region = classifyGrid9(b.cx, b.cy);
  const kindZh = IMAGE_SHAPE_LABELS[mark.kind];
  let direction: SpatialDirection | null = null;
  let summaryZh = "";

  if (mark.kind === "point") {
    summaryZh = `${kindZh}位于${region.zh} (${pct(mark.x)}, ${pct(mark.y)})${formatPxBox(px, imageSize)}`;
  } else if (mark.kind === "arrow" || mark.kind === "line") {
    direction = compassDirection(mark.from, mark.to);
    const kindDesc = mark.kind === "arrow" && mark.double_headed ? "双向箭头" : kindZh;
    summaryZh = `${kindDesc}由${direction.from_region_zh} (${pct(mark.from.x)}, ${pct(mark.from.y)}) 指向${direction.to_region_zh} (${pct(mark.to.x)}, ${pct(mark.to.y)})，方向${direction.compass_zh}${formatPxBox(px, imageSize)}`;
  } else if (mark.kind === "callout") {
    direction = compassDirection(mark.box, mark.target);
    const targetRegion = classifyGrid9(mark.target.x, mark.target.y);
    summaryZh = `${kindZh}「${mark.text}」指向${targetRegion.zh} (${pct(mark.target.x)}, ${pct(mark.target.y)})${formatPxBox(px, imageSize)}`;
  } else {
    const areaPct = area >= 0.001 ? `，面积占比约 ${(area * 100).toFixed(1)}%` : "";
    summaryZh = `${kindZh}位于${region.zh}（水平 ${pct(b.x)}–${pct(b.x + b.width)}，垂直 ${pct(b.y)}–${pct(b.y + b.height)}${areaPct}）${formatPxBox(px, imageSize)}`;
  }
  if (mark.label) summaryZh += `，标签「${mark.label}」`;

  return {
    sub_id: subId,
    kind: mark.kind,
    kind_zh: kindZh,
    ...(mark.label ? { label: mark.label } : {}),
    ...(mark.intent ? { intent: mark.intent } : {}),
    ...(mark.style?.color ? { color: mark.style.color } : {}),
    ...(mark.kind === "callout" ? { callout_text: mark.text } : {}),
    ...(mark.kind === "arrow" && mark.double_headed ? { double_headed: true } : {}),
    bounds_norm: b,
    bounds_px: px,
    area_ratio: area,
    region_9grid: region,
    direction,
    summary_zh: summaryZh,
  };
}

export function describeSpatialRegion(mark: ImageMark, imageSize?: ImageDimensions | null): ImageSpatialSummary {
  const primitives = flattenMarkPrimitives(mark);
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const subMarks = primitives.map((item, idx) =>
    summarizePrimitive(item, primitives.length > 1 ? letters[idx] ?? String(idx + 1) : "a", imageSize),
  );
  const boundsNorm = toBoundsSummary(markBounds(mark));
  const boundsPx = toPixelBounds(boundsNorm, imageSize);
  const region = classifyGrid9(boundsNorm.cx, boundsNorm.cy);
  const firstSub = subMarks[0];
  const areaRatio = mark.kind === "group"
    ? roundNumber(boundsNorm.width * boundsNorm.height, 4)
    : (firstSub?.area_ratio ?? 0);
  const direction = mark.kind === "group" ? null : (firstSub?.direction ?? null);

  let summaryZh: string;
  let summaryEn: string;
  if (mark.kind === "group") {
    const parts = subMarks.map((sub) => `[${sub.sub_id}] ${sub.summary_zh}`).join("；");
    summaryZh = `复合标记（共 ${String(subMarks.length)} 处图形，整体覆盖${region.zh}区域）：${parts}`;
    summaryEn = `Composite mark (${String(subMarks.length)} shapes, overall ${region.en}, norm box [${String(boundsNorm.x)}, ${String(boundsNorm.y)}, ${String(roundCoord(boundsNorm.x + boundsNorm.width))}, ${String(roundCoord(boundsNorm.y + boundsNorm.height))}])`;
  } else {
    summaryZh = firstSub?.summary_zh ?? "";
    summaryEn = `${mark.kind} in ${region.en} (norm [${String(boundsNorm.x)}, ${String(boundsNorm.y)}, ${String(roundCoord(boundsNorm.x + boundsNorm.width))}, ${String(roundCoord(boundsNorm.y + boundsNorm.height))}]${boundsPx && imageSize ? `, px [${String(boundsPx.x)}, ${String(boundsPx.y)}, ${String(boundsPx.x + boundsPx.width)}, ${String(boundsPx.y + boundsPx.height)}] of ${String(imageSize.width)}x${String(imageSize.height)}` : ""})`;
  }

  return {
    mark_kind: mark.kind,
    sub_mark_count: subMarks.length,
    bounds_norm: boundsNorm,
    bounds_px: boundsPx,
    area_ratio: areaRatio,
    region_9grid: region,
    direction,
    sub_marks: subMarks,
    summary_zh: summaryZh,
    summary_en: summaryEn,
  };
}

/** Extract frozen PDF words intersecting or immediately adjacent to an image mark on a PDF page. */
export function extractOverlappingPdfText(
  mark: ImageMark,
  page: Pick<PdfPage, "words">,
  blocksById: ReadonlyMap<string, { text: string }>,
  maxChars = 600,
): string | null {
  if (!page.words.length) return null;
  const boxes = flattenMarkPrimitives(mark).map((item) => {
    const b = primitiveBounds(item);
    const pad = b.width < 0.015 && b.height < 0.015 ? 0.025 : 0.008;
    return {
      left: Math.max(0, b.x - pad),
      top: Math.max(0, b.y - pad),
      right: Math.min(1, b.x + b.width + pad),
      bottom: Math.min(1, b.y + b.height + pad),
    };
  });
  const tokens: string[] = [];
  let length = 0;
  for (const word of page.words) {
    const wx1 = word.x;
    const wy1 = word.y;
    const wx2 = word.x + word.width;
    const wy2 = word.y + word.height;
    const overlaps = boxes.some((box) => wx1 <= box.right && wx2 >= box.left && wy1 <= box.bottom && wy2 >= box.top);
    if (!overlaps) continue;
    const block = blocksById.get(word.block_id);
    if (!block) continue;
    const slice = block.text.slice(word.start, word.end).trim();
    if (!slice) continue;
    if (length + slice.length + 1 > maxChars) {
      tokens.push("…");
      break;
    }
    tokens.push(slice);
    length += slice.length + 1;
  }
  return tokens.length > 0 ? tokens.join(" ") : null;
}
