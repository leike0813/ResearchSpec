import { useRef } from "react";
import { markBadgePosition } from "../../core/image-mark-math";
import type { ReviewAsset, UserComment } from "../../core/types";
import type { CanvasRotation } from "./useCanvasViewport";

interface CanvasMinimapProps {
  asset: ReviewAsset;
  comments: readonly UserComment[];
  selectedId: string | null;
  naturalSize: { width: number; height: number };
  viewportSize: { width: number; height: number };
  zoom: number;
  pan: { x: number; y: number };
  rotation: CanvasRotation;
  onPanChange(nextPan: { x: number; y: number }): void;
}

const MINI_MAX_W = 152;
const MINI_MAX_H = 104;

export function CanvasMinimap({
  asset,
  comments,
  selectedId,
  naturalSize,
  viewportSize,
  zoom,
  pan,
  rotation,
  onPanChange,
}: CanvasMinimapProps) {
  const draggingRef = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);

  if (naturalSize.width <= 0 || naturalSize.height <= 0 || viewportSize.width <= 0 || viewportSize.height <= 0) {
    return null;
  }

  const effW = rotation % 180 === 0 ? naturalSize.width : naturalSize.height;
  const effH = rotation % 180 === 0 ? naturalSize.height : naturalSize.width;
  const renderedW = effW * zoom;
  const renderedH = effH * zoom;
  if (renderedW <= viewportSize.width * 1.08 && renderedH <= viewportSize.height * 1.08) {
    return null;
  }

  const scale = Math.min(MINI_MAX_W / effW, MINI_MAX_H / effH);
  const miniW = Math.max(40, Math.round(effW * scale));
  const miniH = Math.max(30, Math.round(effH * scale));

  // Viewport rectangle inside effective image coordinates [0..effW, 0..effH]
  const visW = Math.min(effW, viewportSize.width / zoom);
  const visH = Math.min(effH, viewportSize.height / zoom);
  const centerImgX = effW * 0.5 - pan.x / zoom;
  const centerImgY = effH * 0.5 - pan.y / zoom;
  const rectLeft = Math.max(0, Math.min(effW - visW, centerImgX - visW * 0.5)) * scale;
  const rectTop = Math.max(0, Math.min(effH - visH, centerImgY - visH * 0.5)) * scale;
  const rectW = Math.max(10, Math.min(miniW, visW * scale));
  const rectH = Math.max(10, Math.min(miniH, visH * scale));

  const panToClient = (clientX: number, clientY: number) => {
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ry = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    onPanChange({
      x: (0.5 - rx) * effW * zoom,
      y: (0.5 - ry) * effH * zoom,
    });
  };

  const rotateNormalized = (x: number, y: number) => {
    if (rotation === 90) return { x: 1 - y, y: x };
    if (rotation === 180) return { x: 1 - x, y: 1 - y };
    if (rotation === 270) return { x: y, y: 1 - x };
    return { x, y };
  };

  return (
    <div
      ref={boxRef}
      className="img-wb-minimap"
      style={{ width: `${String(miniW)}px`, height: `${String(miniH)}px` }}
      role="presentation"
      title="缩略导航图（点击或拖动定位）"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        draggingRef.current = true;
        if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
        panToClient(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (!draggingRef.current) return;
        event.stopPropagation();
        panToClient(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        draggingRef.current = false;
        event.stopPropagation();
      }}
    >
      <img
        src={`data:${asset.mime};base64,${asset.base64}`}
        alt=""
        draggable={false}
        style={{
          width: `${String(naturalSize.width * scale)}px`,
          height: `${String(naturalSize.height * scale)}px`,
          transform: `translate(-50%, -50%) rotate(${String(rotation)}deg)`,
        }}
      />
      {comments.map((comment) => {
        if (comment.anchor.kind !== "image") return null;
        const pos = markBadgePosition(comment.anchor.mark);
        const mapped = rotateNormalized(pos.x, pos.y);
        return (
          <span
            key={comment.comment_id}
            className={`img-wb-minimap-dot${comment.comment_id === selectedId ? " is-active" : ""}`}
            style={{ left: `${(mapped.x * 100).toFixed(1)}%`, top: `${(mapped.y * 100).toFixed(1)}%` }}
          />
        );
      })}
      <div
        className="img-wb-minimap-viewport"
        style={{
          left: `${rectLeft.toFixed(1)}px`,
          top: `${rectTop.toFixed(1)}px`,
          width: `${rectW.toFixed(1)}px`,
          height: `${rectH.toFixed(1)}px`,
        }}
      />
    </div>
  );
}
