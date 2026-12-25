import type { ImageAnchor, ImageMark, NormalizedPoint, ReviewBlock } from "./types";

export const IMAGE_SHAPE_LABELS: Record<ImageMark["kind"], string> = {
  point: "点",
  rectangle: "矩形",
  arrow: "箭头",
  freehand: "自由画笔",
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnit(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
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

function normalizedPoint(value: unknown, label: string): NormalizedPoint {
  assertKeys(value, ["x", "y"], label);
  if (!isUnit(value.x) || !isUnit(value.y)) throw new Error(`${label}必须使用归一化坐标。`);
  return { x: value.x, y: value.y };
}

export function normalizeMark(value: unknown): ImageMark {
  if (!isObject(value)) throw new Error("图片标记必须是对象。");
  if (value.kind === "point") {
    assertKeys(value, ["kind", "x", "y"], "点标记");
    if (!isUnit(value.x) || !isUnit(value.y)) throw new Error("点标记必须使用归一化坐标。");
    return { kind: "point", x: value.x, y: value.y };
  }
  if (value.kind === "rectangle") {
    assertKeys(value, ["kind", "x", "y", "width", "height"], "矩形标记");
    if (!isUnit(value.x) || !isUnit(value.y) || !isUnit(value.width) || !isUnit(value.height)) {
      throw new Error("矩形标记必须使用归一化坐标。");
    }
    if (value.width === 0 || value.height === 0 || value.x + value.width > 1 || value.y + value.height > 1) {
      throw new Error("矩形标记必须位于图片内且有面积。");
    }
    return { kind: "rectangle", x: value.x, y: value.y, width: value.width, height: value.height };
  }
  if (value.kind === "arrow") {
    assertKeys(value, ["kind", "from", "to"], "箭头标记");
    const from = normalizedPoint(value.from, "箭头起点");
    const to = normalizedPoint(value.to, "箭头终点");
    if (from.x === to.x && from.y === to.y) throw new Error("箭头标记需要两个不同端点。");
    return { kind: "arrow", from, to };
  }
  if (value.kind === "freehand") {
    assertKeys(value, ["kind", "points"], "自由画笔");
    if (!Array.isArray(value.points) || value.points.length < 2 || value.points.length > 2048) {
      throw new Error("自由画笔需要 2 至 2048 个点。");
    }
    const points = value.points.map((point, index) => normalizedPoint(point, `自由画笔点 ${index + 1}`));
    const first = points[0];
    if (!first || points.every((point) => point.x === first.x && point.y === first.y)) {
      throw new Error("自由画笔需要不同的点。");
    }
    return { kind: "freehand", points };
  }
  throw new Error("图片标记类型不受支持。");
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
  const kind = anchor?.mark?.kind;
  return `${kind ? IMAGE_SHAPE_LABELS[kind] : "图片"}标记`;
}

export interface MarkBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function markBounds(mark: ImageMark): MarkBounds {
  if (mark.kind === "point") return { x: mark.x, y: mark.y, width: 0, height: 0 };
  if (mark.kind === "rectangle") return { x: mark.x, y: mark.y, width: mark.width, height: mark.height };
  if (mark.kind === "arrow") {
    return {
      x: Math.min(mark.from.x, mark.to.x),
      y: Math.min(mark.from.y, mark.to.y),
      width: Math.abs(mark.to.x - mark.from.x),
      height: Math.abs(mark.to.y - mark.from.y),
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

export function markBadgePosition(mark: ImageMark): NormalizedPoint {
  if (mark.kind === "point") return { x: mark.x, y: mark.y };
  if (mark.kind === "arrow") return { x: mark.from.x, y: mark.from.y };
  const b = markBounds(mark);
  return { x: b.x, y: b.y };
}

export function moveMark(mark: ImageMark, dx: number, dy: number): ImageMark {
  const bounds = markBounds(mark);
  const clampedDx = Math.max(-bounds.x, Math.min(1 - bounds.x - bounds.width, dx));
  const clampedDy = Math.max(-bounds.y, Math.min(1 - bounds.y - bounds.height, dy));
  if (mark.kind === "point") {
    return { kind: "point", x: mark.x + clampedDx, y: mark.y + clampedDy };
  }
  if (mark.kind === "rectangle") {
    return { ...mark, x: mark.x + clampedDx, y: mark.y + clampedDy };
  }
  if (mark.kind === "arrow") {
    return {
      kind: "arrow",
      from: { x: mark.from.x + clampedDx, y: mark.from.y + clampedDy },
      to: { x: mark.to.x + clampedDx, y: mark.to.y + clampedDy },
    };
  }
  return {
    kind: "freehand",
    points: mark.points.map((p) => ({ x: p.x + clampedDx, y: p.y + clampedDy })),
  };
}

export function resizeRectangle(mark: Extract<ImageMark, { kind: "rectangle" }>, handle: string, point: NormalizedPoint): ImageMark {
  let left = mark.x;
  let right = mark.x + mark.width;
  let top = mark.y;
  let bottom = mark.y + mark.height;
  if (handle.includes("w")) left = Math.min(point.x, right - 0.002);
  if (handle.includes("e")) right = Math.max(point.x, left + 0.002);
  if (handle.includes("n")) top = Math.min(point.y, bottom - 0.002);
  if (handle.includes("s")) bottom = Math.max(point.y, top + 0.002);
  left = Math.max(0, left);
  right = Math.min(1, right);
  top = Math.max(0, top);
  bottom = Math.min(1, bottom);
  return { kind: "rectangle", x: left, y: top, width: right - left, height: bottom - top };
}

export function resizeFreehand(
  mark: Extract<ImageMark, { kind: "freehand" }>,
  originalBounds: MarkBounds,
  handle: string,
  point: NormalizedPoint,
): ImageMark {
  const anchorX = handle.includes("w") ? originalBounds.x + originalBounds.width : originalBounds.x;
  const anchorY = handle.includes("n") ? originalBounds.y + originalBounds.height : originalBounds.y;
  const nextWidth = Math.max(0.002, Math.abs(point.x - anchorX));
  const nextHeight = Math.max(0.002, Math.abs(point.y - anchorY));
  const left = Math.max(0, Math.min(1 - nextWidth, Math.min(anchorX, point.x)));
  const top = Math.max(0, Math.min(1 - nextHeight, Math.min(anchorY, point.y)));
  const sourceWidth = Math.max(0.002, originalBounds.width);
  const sourceHeight = Math.max(0.002, originalBounds.height);
  return {
    kind: "freehand",
    points: mark.points.map((source) => ({
      x: left + ((source.x - originalBounds.x) / sourceWidth) * nextWidth,
      y: top + ((source.y - originalBounds.y) / sourceHeight) * nextHeight,
    })),
  };
}

/** Ramer-Douglas-Peucker simplification for smooth, compact freehand strokes. */
export function simplifyFreehand(points: readonly NormalizedPoint[], epsilon = 0.0016): NormalizedPoint[] {
  if (points.length <= 3) return [...points];
  const perpendicularDistance = (p: NormalizedPoint, a: NormalizedPoint, b: NormalizedPoint): number => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };
  const rdp = (slice: readonly NormalizedPoint[]): NormalizedPoint[] => {
    const first = slice[0]!;
    const last = slice[slice.length - 1]!;
    let maxDist = 0;
    let index = 0;
    for (let i = 1; i < slice.length - 1; i += 1) {
      const dist = perpendicularDistance(slice[i]!, first, last);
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
  return reduced.length <= 2048 ? reduced : reduced.filter((_, idx) => idx === 0 || idx === reduced.length - 1 || idx % 2 === 0);
}

export function arrowHeadPolygon(from: NormalizedPoint, to: NormalizedPoint): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1) return "";
  const length = Math.min(14, distance * 0.45);
  const spread = 6;
  const ux = dx / distance;
  const uy = dy / distance;
  const baseX = to.x - ux * length;
  const baseY = to.y - uy * length;
  return `${to.x},${to.y} ${baseX - uy * spread},${baseY + ux * spread} ${baseX + uy * spread},${baseY - ux * spread}`;
}
