import {
  describeSpatialRegion,
  flattenMarkPrimitives,
  IMAGE_INTENT_LABELS,
  IMAGE_SHAPE_LABELS,
  markIntent,
  normalizeMark,
} from "../../../src/review-workspace/image-mark-contract.js";
import type { ImageAnchor, ImageMark, ReviewBlock } from "./types";

export {
  arrowHeadPolygon,
  clampUnit,
  classifyGrid9,
  describeSpatialRegion,
  extractOverlappingPdfText,
  flattenMarkPrimitives,
  IMAGE_COLOR_LABELS,
  IMAGE_INTENT_DEFAULT_COLOR,
  IMAGE_INTENT_LABELS,
  IMAGE_MARK_COLORS,
  IMAGE_MARK_INTENTS,
  IMAGE_MARK_LINE_STYLES,
  IMAGE_MARK_PRIMITIVE_KINDS,
  IMAGE_MARK_STROKE_WIDTHS,
  IMAGE_SHAPE_LABELS,
  markBadgePosition,
  markBounds,
  markIntent,
  markPrimaryColor,
  MAX_CALLOUT_TEXT_LENGTH,
  MAX_GROUP_MARKS,
  MAX_MARK_LABEL_LENGTH,
  MAX_POLYGON_POINTS,
  MAX_STROKE_POINTS,
  MIN_GROUP_MARKS,
  moveMark,
  movePrimitive,
  normalizeMark,
  normalizePrimitiveMark,
  polygonSignedArea,
  primitiveBadgePosition,
  primitiveBounds,
  resizeEllipse,
  resizeFreehand,
  resizePointsShape,
  resizeRectangle,
  roundCoord,
  simplifyFreehand,
  simplifyStroke,
  smoothStrokeSvgPath,
  snapAnglePoint,
  type ImageDimensions,
  type ImageSpatialSummary,
  type MarkBounds,
  type SubMarkSpatialSummary,
} from "../../../src/review-workspace/image-mark-contract.js";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertKeys(value: unknown, keys: readonly string[], label: string): asserts value is Record<string, unknown> {
  if (!isObject(value)) throw new Error(`${label}必须是对象。`);
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new Error(`${label}包含未知字段。`);
  }
  for (const key of keys) {
    if (!(key in value)) throw new Error(`${label}缺少 ${key}。`);
  }
}

export function isValidImageAnchor(anchor: unknown, block: ReviewBlock | undefined, snapshotId: string): anchor is ImageAnchor {
  if (!isObject(anchor) || !block || block.kind !== "image") return false;
  if (
    anchor.kind !== "image" ||
    anchor.snapshot_id !== snapshotId ||
    anchor.resource_id !== block.resource_id ||
    anchor.exact_quote !== block.text
  ) {
    return false;
  }
  try {
    assertKeys(anchor, ["kind", "snapshot_id", "block_id", "exact_quote", "prefix", "suffix", "resource_id", "mark"], "图片批注");
    normalizeMark(anchor.mark);
    return typeof anchor.prefix === "string" && typeof anchor.suffix === "string";
  } catch {
    return false;
  }
}

export function describeImageAnchor(anchor: { mark?: ImageMark } | null | undefined): string {
  const mark = anchor?.mark;
  if (!mark) return "图片标记";
  const spatial = describeSpatialRegion(mark);
  const intent = markIntent(mark);
  const intentPart = intent ? `[${IMAGE_INTENT_LABELS[intent]}] ` : "";
  const shapePart = mark.kind === "group"
    ? `复合标记(${String(flattenMarkPrimitives(mark).length)})`
    : `${IMAGE_SHAPE_LABELS[mark.kind]}标记`;
  const labelPart = mark.label ? `「${mark.label}」` : "";
  return `${intentPart}${shapePart}${labelPart} · ${spatial.region_9grid.zh}`;
}
