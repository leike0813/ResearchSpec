import {
  arrowHeadPolygon,
  flattenMarkPrimitives,
  IMAGE_INTENT_DEFAULT_COLOR,
  IMAGE_SHAPE_LABELS,
  markBadgePosition,
  markBounds,
  markPrimaryColor,
  primitiveBadgePosition,
  primitiveBounds,
  smoothStrokeSvgPath,
} from "../../core/image-mark-math";
import type { ImageMark, ImageMarkColor, ImageMarkPrimitive, NormalizedPoint, UserComment } from "../../core/types";

function resolvePrimitiveColor(mark: ImageMarkPrimitive, fallback?: ImageMarkColor): ImageMarkColor {
  if (mark.style?.color) return mark.style.color;
  if (mark.intent) return IMAGE_INTENT_DEFAULT_COLOR[mark.intent];
  return fallback ?? "red";
}

function strokeWidthPx(mark: ImageMarkPrimitive, active: boolean): number {
  const base = mark.style?.stroke_width === "thin" ? 1.6 : mark.style?.stroke_width === "thick" ? 3.4 : 2.3;
  return active ? base + 0.7 : base;
}

export function renderPrimitiveShapeSvg(
  mark: ImageMarkPrimitive,
  stageSize: { width: number; height: number },
  options: { invScale?: number; active?: boolean; fallbackColor?: ImageMarkColor } = {},
) {
  const w = Math.max(1, stageSize.width);
  const h = Math.max(1, stageSize.height);
  const inv = options.invScale ?? 1;
  const color = resolvePrimitiveColor(mark, options.fallbackColor);
  const strokeW = strokeWidthPx(mark, Boolean(options.active));
  const dash = mark.style?.line_style === "dashed" ? `${(strokeW * 3.2).toFixed(1)} ${(strokeW * 2.1).toFixed(1)}` : undefined;
  const opacity = mark.style?.opacity;
  const commonLineProps = {
    className: "image-mark-shape-line",
    vectorEffect: "non-scaling-stroke" as const,
    style: {
      strokeWidth: `${strokeW}px`,
      strokeDasharray: dash,
      opacity,
    },
  };
  const commonHitProps = {
    className: "image-mark-shape-hit",
    vectorEffect: "non-scaling-stroke" as const,
  };

  if (mark.kind === "point") {
    const cx = mark.x * w;
    const cy = mark.y * h;
    return (
      <g data-mark-color={color} data-mark-kind="point">
        <circle {...commonHitProps} cx={cx} cy={cy} r={14 * inv} />
        <circle className="image-mark-point-halo" cx={cx} cy={cy} r={8.5 * inv} />
        <circle {...commonLineProps} cx={cx} cy={cy} r={5.5 * inv} />
      </g>
    );
  }
  if (mark.kind === "rectangle") {
    const x = mark.x * w;
    const y = mark.y * h;
    const rw = mark.width * w;
    const rh = mark.height * h;
    return (
      <g data-mark-color={color} data-mark-kind="rectangle">
        <rect {...commonHitProps} x={x} y={y} width={rw} height={rh} />
        <rect className="image-mark-shape-halo" vectorEffect="non-scaling-stroke" x={x} y={y} width={rw} height={rh} />
        <rect {...commonLineProps} x={x} y={y} width={rw} height={rh} />
      </g>
    );
  }
  if (mark.kind === "ellipse") {
    const cx = mark.cx * w;
    const cy = mark.cy * h;
    const rx = mark.rx * w;
    const ry = mark.ry * h;
    return (
      <g data-mark-color={color} data-mark-kind="ellipse">
        <ellipse {...commonHitProps} cx={cx} cy={cy} rx={rx} ry={ry} />
        <ellipse className="image-mark-shape-halo" vectorEffect="non-scaling-stroke" cx={cx} cy={cy} rx={rx} ry={ry} />
        <ellipse {...commonLineProps} cx={cx} cy={cy} rx={rx} ry={ry} />
      </g>
    );
  }
  if (mark.kind === "polygon") {
    const pts = mark.points.map((p) => `${p.x * w},${p.y * h}`).join(" ");
    return (
      <g data-mark-color={color} data-mark-kind="polygon">
        <polygon {...commonHitProps} points={pts} />
        <polygon className="image-mark-shape-halo" vectorEffect="non-scaling-stroke" points={pts} />
        <polygon {...commonLineProps} points={pts} />
      </g>
    );
  }
  if (mark.kind === "arrow" || mark.kind === "line") {
    const from = { x: mark.from.x * w, y: mark.from.y * h };
    const to = { x: mark.to.x * w, y: mark.to.y * h };
    const headLen = 13 * inv;
    const headSpread = 5.5 * inv;
    const headTo = mark.kind === "arrow" ? arrowHeadPolygon(from, to, headLen, headSpread) : "";
    const headFrom = mark.kind === "arrow" && mark.double_headed ? arrowHeadPolygon(to, from, headLen, headSpread) : "";
    return (
      <g data-mark-color={color} data-mark-kind={mark.kind}>
        <line {...commonHitProps} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
        {headTo && <polygon {...commonHitProps} points={headTo} />}
        {headFrom && <polygon {...commonHitProps} points={headFrom} />}
        <line className="image-mark-shape-halo" vectorEffect="non-scaling-stroke" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
        <line {...commonLineProps} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
        {headTo && <polygon className="image-mark-arrow-head" points={headTo} />}
        {headFrom && <polygon className="image-mark-arrow-head" points={headFrom} />}
      </g>
    );
  }
  if (mark.kind === "highlighter") {
    const d = smoothStrokeSvgPath(mark.points, w, h);
    const hlWidth = Math.max(10 * inv, (mark.width ?? 0.025) * Math.min(w, h));
    return (
      <g data-mark-color={color} data-mark-kind="highlighter">
        <path {...commonHitProps} d={d} style={{ strokeWidth: `${hlWidth}px` }} />
        <path
          className="image-mark-highlighter-line"
          d={d}
          style={{
            strokeWidth: `${hlWidth}px`,
            opacity: mark.style?.opacity ?? 0.36,
          }}
        />
      </g>
    );
  }
  if (mark.kind === "callout") {
    const tx = mark.target.x * w;
    const ty = mark.target.y * h;
    const bx = mark.box.x * w;
    const by = mark.box.y * h;
    const fontSize = 11.5 * inv;
    const text = mark.text.slice(0, 48);
    const pillW = Math.max(fontSize * 3.5, Math.min(260 * inv, text.length * fontSize * 0.78 + fontSize * 1.4));
    const pillH = fontSize * 1.9;
    const rx = Math.max(2 * inv, Math.min(w - pillW - 2 * inv, bx - pillW * 0.5));
    const ry = Math.max(2 * inv, Math.min(h - pillH - 2 * inv, by - pillH * 0.5));
    return (
      <g data-mark-color={color} data-mark-kind="callout">
        <line {...commonHitProps} x1={tx} y1={ty} x2={rx + pillW * 0.5} y2={ry + pillH * 0.5} />
        <line className="image-mark-shape-halo" vectorEffect="non-scaling-stroke" x1={tx} y1={ty} x2={rx + pillW * 0.5} y2={ry + pillH * 0.5} />
        <line {...commonLineProps} x1={tx} y1={ty} x2={rx + pillW * 0.5} y2={ry + pillH * 0.5} />
        <circle className="image-mark-point-halo" cx={tx} cy={ty} r={5.5 * inv} />
        <circle {...commonLineProps} cx={tx} cy={ty} r={3.8 * inv} />
        <rect className="image-mark-callout-box" vectorEffect="non-scaling-stroke" x={rx} y={ry} width={pillW} height={pillH} rx={4 * inv} />
        <text className="image-mark-callout-text" x={rx + pillW * 0.5} y={ry + pillH * 0.52} style={{ fontSize: `${fontSize}px` }}>
          {text}
        </text>
      </g>
    );
  }
  const d = smoothStrokeSvgPath(mark.points, w, h);
  return (
    <g data-mark-color={color} data-mark-kind="freehand">
      <path {...commonHitProps} d={d} />
      <path className="image-mark-shape-halo" vectorEffect="non-scaling-stroke" d={d} />
      <path {...commonLineProps} d={d} />
    </g>
  );
}

/** Unified shape renderer compatible with both full ImageAnnotatorModal and read-only PDF/document overlays. */
export function renderShapeSvg(
  mark: ImageMark,
  stageSize: { width: number; height: number },
  options: { invScale?: number; active?: boolean } = {},
) {
  const primitives = flattenMarkPrimitives(mark);
  const fallbackColor = markPrimaryColor(mark);
  return (
    <>
      {primitives.map((prim, index) => (
        <g key={index} data-sub-mark-index={index}>
          {renderPrimitiveShapeSvg(prim, stageSize, { ...options, fallbackColor })}
        </g>
      ))}
    </>
  );
}

function renderBadge(
  text: string,
  pos: NormalizedPoint,
  stageSize: { width: number; height: number },
  inv: number,
  color: ImageMarkColor,
) {
  const w = Math.max(1, stageSize.width);
  const h = Math.max(1, stageSize.height);
  const fontSize = 10.5 * inv;
  const pillH = 18 * inv;
  const pillW = Math.max(18 * inv, (text.length * 6.8 + 10) * inv);
  const cx = Math.max(pillW * 0.5 + 2 * inv, Math.min(w - pillW * 0.5 - 2 * inv, pos.x * w));
  const cy = Math.max(pillH * 0.5 + 2 * inv, Math.min(h - pillH * 0.5 - 2 * inv, pos.y * h - 12 * inv));
  return (
    <g className="image-mark-badge" data-mark-color={color}>
      <rect
        className="image-mark-badge-bg"
        x={cx - pillW * 0.5}
        y={cy - pillH * 0.5}
        width={pillW}
        height={pillH}
        rx={pillH * 0.5}
        vectorEffect="non-scaling-stroke"
      />
      <text className="image-mark-badge-text" x={cx} y={cy + 0.4 * inv} style={{ fontSize: `${fontSize}px` }}>
        {text}
      </text>
    </g>
  );
}

function renderPrimitiveHandles(
  mark: ImageMarkPrimitive,
  stageSize: { width: number; height: number },
  inv: number,
  subIndex: number,
) {
  const w = Math.max(1, stageSize.width);
  const h = Math.max(1, stageSize.height);
  const r = 5.5 * inv;
  const handles: Array<{ id: string; p: NormalizedPoint; label: string; cursor: string }> = [];
  let showBox: { x: number; y: number; width: number; height: number } | null = null;

  if (mark.kind === "point") {
    handles.push({ id: "move", p: mark, label: "移动点标记", cursor: "move" });
  } else if (mark.kind === "rectangle" || mark.kind === "ellipse") {
    const b = primitiveBounds(mark);
    showBox = b;
    handles.push(
      { id: "nw", p: { x: b.x, y: b.y }, label: "缩放左上", cursor: "nwse-resize" },
      { id: "n", p: { x: b.x + b.width * 0.5, y: b.y }, label: "缩放上边", cursor: "ns-resize" },
      { id: "ne", p: { x: b.x + b.width, y: b.y }, label: "缩放右上", cursor: "nesw-resize" },
      { id: "e", p: { x: b.x + b.width, y: b.y + b.height * 0.5 }, label: "缩放右边", cursor: "ew-resize" },
      { id: "se", p: { x: b.x + b.width, y: b.y + b.height }, label: "缩放右下", cursor: "nwse-resize" },
      { id: "s", p: { x: b.x + b.width * 0.5, y: b.y + b.height }, label: "缩放下边", cursor: "ns-resize" },
      { id: "sw", p: { x: b.x, y: b.y + b.height }, label: "缩放左下", cursor: "nesw-resize" },
      { id: "w", p: { x: b.x, y: b.y + b.height * 0.5 }, label: "缩放左边", cursor: "ew-resize" },
    );
  } else if (mark.kind === "arrow" || mark.kind === "line") {
    handles.push(
      { id: "from", p: mark.from, label: "移动起点", cursor: "move" },
      { id: "to", p: mark.to, label: "移动终点", cursor: "move" },
    );
  } else if (mark.kind === "callout") {
    handles.push(
      { id: "target", p: mark.target, label: "移动指向点", cursor: "move" },
      { id: "box", p: mark.box, label: "移动标签框", cursor: "move" },
    );
  } else if (mark.kind === "polygon") {
    showBox = primitiveBounds(mark);
    mark.points.forEach((pt, idx) => {
      handles.push({ id: `v:${String(idx)}`, p: pt, label: `移动顶点 ${String(idx + 1)}`, cursor: "move" });
    });
  } else {
    const b = primitiveBounds(mark);
    showBox = b;
    handles.push(
      { id: "nw", p: { x: b.x, y: b.y }, label: "缩放左上", cursor: "nwse-resize" },
      { id: "ne", p: { x: b.x + b.width, y: b.y }, label: "缩放右上", cursor: "nesw-resize" },
      { id: "sw", p: { x: b.x, y: b.y + b.height }, label: "缩放左下", cursor: "nesw-resize" },
      { id: "se", p: { x: b.x + b.width, y: b.y + b.height }, label: "缩放右下", cursor: "nwse-resize" },
    );
  }

  return (
    <g className="image-mark-selection">
      {showBox && (
        <rect
          className="image-mark-selection-box"
          x={showBox.x * w}
          y={showBox.y * h}
          width={showBox.width * w}
          height={showBox.height * h}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {handles.map((item) => (
        <circle
          key={item.id}
          className="image-mark-handle"
          cx={item.p.x * w}
          cy={item.p.y * h}
          r={r}
          style={{ cursor: item.cursor }}
          vectorEffect="non-scaling-stroke"
          data-image-handle={item.id}
          data-handle-sub-index={subIndex}
          aria-label={item.label}
        />
      ))}
    </g>
  );
}

export interface MarkSvgLayerProps {
  svgRef?: React.RefObject<SVGSVGElement | null>;
  stageSize: { width: number; height: number };
  zoom?: number;
  comments: readonly UserComment[];
  hiddenIds?: ReadonlySet<string>;
  hideAll?: boolean;
  selectedId?: string | null;
  selectedSubIndex?: number;
  overrideMark?: { id: string; mark: ImageMark } | null;
  draftMark?: ImageMark | null;
  polygonDraft?: { points: readonly NormalizedPoint[]; cursor: NormalizedPoint | null; color: ImageMarkColor } | null;
  readOnly?: boolean;
  onSelectComment?: (commentId: string, subIndex?: number) => void;
  onHoverComment?: (commentId: string | null) => void;
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

export function MarkSvgLayer({
  svgRef,
  stageSize,
  zoom = 1,
  comments,
  hiddenIds,
  hideAll = false,
  selectedId = null,
  selectedSubIndex = 0,
  overrideMark = null,
  draftMark = null,
  polygonDraft = null,
  readOnly = false,
  onSelectComment,
  onHoverComment,
}: MarkSvgLayerProps) {
  const w = Math.max(1, stageSize.width);
  const h = Math.max(1, stageSize.height);
  const inv = 1 / Math.max(0.15, zoom);

  return (
    <svg
      ref={svgRef}
      className="image-mark-svg"
      viewBox={`0 0 ${String(w)} ${String(h)}`}
      width={readOnly ? undefined : stageSize.width}
      height={readOnly ? undefined : stageSize.height}
      aria-hidden={readOnly || undefined}
    >
      {!hideAll &&
        comments.map((comment, idx) => {
          if (comment.anchor.kind !== "image") return null;
          if (hiddenIds?.has(comment.comment_id)) return null;
          const mark = overrideMark && overrideMark.id === comment.comment_id ? overrideMark.mark : comment.anchor.mark;
          const isActive = !readOnly && comment.comment_id === selectedId;
          const primitives = flattenMarkPrimitives(mark);
          const primaryColor = markPrimaryColor(mark) ?? "red";
          const activePrim = isActive ? primitives[Math.min(selectedSubIndex, primitives.length - 1)] : undefined;
          const activePrimIdx = isActive ? Math.min(selectedSubIndex, primitives.length - 1) : 0;

          return (
            <g key={comment.comment_id}>
              <g
                className={`image-mark-shape${isActive ? " is-active" : ""}`}
                data-image-mark-id={comment.comment_id}
                data-mark-kind={mark.kind}
                data-mark-color={primaryColor}
                role={readOnly ? undefined : "button"}
                tabIndex={readOnly ? undefined : 0}
                aria-label={readOnly ? undefined : `${comment.body} · ${IMAGE_SHAPE_LABELS[mark.kind]}`}
                onMouseEnter={readOnly ? undefined : () => onHoverComment?.(comment.comment_id)}
                onMouseLeave={readOnly ? undefined : () => onHoverComment?.(null)}
                onKeyDown={
                  readOnly
                    ? undefined
                    : (event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onSelectComment?.(comment.comment_id, 0);
                        }
                      }
                }
              >
                {primitives.map((prim, subIdx) => (
                  <g key={subIdx} data-sub-mark-index={subIdx}>
                    {renderPrimitiveShapeSvg(prim, stageSize, {
                      invScale: inv,
                      active: isActive && subIdx === activePrimIdx,
                      fallbackColor: primaryColor,
                    })}
                    {primitives.length > 1 &&
                      renderBadge(
                        `${String(idx + 1)}${LETTERS[subIdx] ?? String(subIdx + 1)}`,
                        primitiveBadgePosition(prim),
                        stageSize,
                        inv * 0.92,
                        resolvePrimitiveColor(prim, primaryColor),
                      )}
                  </g>
                ))}
                {primitives.length === 1 &&
                  renderBadge(String(idx + 1), markBadgePosition(mark), stageSize, inv, primaryColor)}
              </g>
              {isActive && primitives.length > 1 && (() => {
                const gb = markBounds(mark);
                return (
                  <rect
                    className="image-mark-group-outline"
                    x={gb.x * w}
                    y={gb.y * h}
                    width={gb.width * w}
                    height={gb.height * h}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })()}
              {isActive && activePrim && renderPrimitiveHandles(activePrim, stageSize, inv, activePrimIdx)}
            </g>
          );
        })}

      {!hideAll && draftMark && (
        <g className="image-mark-shape is-active" data-image-mark-id="__draft" data-mark-kind={draftMark.kind}>
          {renderShapeSvg(draftMark, stageSize, { invScale: inv, active: true })}
        </g>
      )}

      {!hideAll && polygonDraft && polygonDraft.points.length > 0 && (
        <g className="image-mark-shape is-active" data-mark-color={polygonDraft.color} data-mark-kind="polygon">
          <polyline
            className="image-mark-shape-line"
            vectorEffect="non-scaling-stroke"
            style={{ fill: "none", strokeWidth: "2.3px", strokeDasharray: "6 4" }}
            points={[
              ...polygonDraft.points,
              ...(polygonDraft.cursor ? [polygonDraft.cursor] : []),
            ]
              .map((p) => `${p.x * w},${p.y * h}`)
              .join(" ")}
          />
          {polygonDraft.points.map((p, idx) => (
            <circle
              key={idx}
              className={idx === 0 && polygonDraft.points.length >= 3 ? "image-mark-poly-close-node" : "image-mark-handle"}
              cx={p.x * w}
              cy={p.y * h}
              r={(idx === 0 && polygonDraft.points.length >= 3 ? 7.5 : 4.5) * inv}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      )}
    </svg>
  );
}
