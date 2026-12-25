import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpRight,
  CircleDot,
  Hand,
  Maximize2,
  Pencil,
  Redo2,
  RotateCcw,
  Square,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  arrowHeadPolygon,
  IMAGE_SHAPE_LABELS,
  markBadgePosition,
  markBounds,
  moveMark,
  normalizeMark,
  resizeFreehand,
  resizeRectangle,
  simplifyFreehand,
  type MarkBounds,
} from "../core/image-mark-math";
import type { ImageMark, NormalizedPoint, ReviewAsset, ReviewBlock, UserComment } from "../core/types";

type ToolKind = ImageMark["kind"] | "pan" | null;

interface DragDraw {
  mode: "draw";
  tool: ImageMark["kind"];
  start: NormalizedPoint;
  mark: ImageMark;
  moved: boolean;
  redrawId: string | null;
}

interface DragModify {
  mode: "modify";
  id: string;
  start: NormalizedPoint;
  original: ImageMark;
  mark: ImageMark;
  handle: string | null;
  bounds: MarkBounds;
  moved: boolean;
}

interface ImageAnnotatorModalProps {
  open: boolean;
  block: ReviewBlock | null;
  asset: ReviewAsset | null;
  comments: UserComment[];
  initialSelectedId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onClose(): void;
  onUndo(): void;
  onRedo(): void;
  onCreateMarkComment(mark: ImageMark, body: string): string;
  onUpdateMarkComment(commentId: string, patch: { mark?: ImageMark; body?: string }): void;
  onDeleteMarkComment(commentId: string): void;
}

const TOOLS: Array<{ kind: ImageMark["kind"]; label: string; icon: typeof CircleDot }> = [
  { kind: "point", label: "标记点", icon: CircleDot },
  { kind: "rectangle", label: "矩形", icon: Square },
  { kind: "arrow", label: "箭头", icon: ArrowUpRight },
  { kind: "freehand", label: "画笔", icon: Pencil },
];

export function ImageAnnotatorModal({
  open,
  block,
  asset,
  comments,
  initialSelectedId,
  canUndo,
  canRedo,
  onClose,
  onUndo,
  onRedo,
  onCreateMarkComment,
  onUpdateMarkComment,
  onDeleteMarkComment,
}: ImageAnnotatorModalProps) {
  const [activeTool, setActiveTool] = useState<ToolKind>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [redrawId, setRedrawId] = useState<string | null>(null);
  const [pendingMark, setPendingMark] = useState<ImageMark | null>(null);
  const [draftBody, setDraftBody] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [drag, setDrag] = useState<DragDraw | DragModify | null>(null);
  const [panningDrag, setPanningDrag] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const imgRef = useRef<HTMLImageElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const dragRef = useRef<DragDraw | DragModify | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const updateDrag = (next: DragDraw | DragModify | null) => {
    dragRef.current = next;
    setDrag(next);
  };
  const updatePanDrag = (next: { startX: number; startY: number; origX: number; origY: number } | null) => {
    panDragRef.current = next;
    setPanningDrag(next);
  };

  useEffect(() => {
    if (open) {
      setSelectedId(initialSelectedId);
      setPendingMark(null);
      setActiveTool(null);
      setRedrawId(null);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      const selected = comments.find((c) => c.comment_id === initialSelectedId);
      setDraftBody(selected?.body ?? "");
    }
  }, [open, initialSelectedId, block?.id]);

  const selectedComment = useMemo(
    () => (selectedId ? comments.find((c) => c.comment_id === selectedId) ?? null : null),
    [comments, selectedId],
  );

  useEffect(() => {
    if (!pendingMark && selectedComment) {
      setDraftBody(selectedComment.body);
    } else if (!pendingMark && !selectedComment) {
      setDraftBody("");
    }
  }, [selectedComment, pendingMark]);

  const measureImage = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const width = img.clientWidth || img.naturalWidth || 200;
    const height = img.clientHeight || img.naturalHeight || 200;
    setStageSize({ width, height });
  }, []);

  useEffect(() => {
    if (!open || !imgRef.current) return;
    const ro = new ResizeObserver(() => measureImage());
    ro.observe(imgRef.current);
    measureImage();
    return () => ro.disconnect();
  }, [open, asset?.id, measureImage]);

  const normalizedFromEvent = useCallback((event: React.PointerEvent): NormalizedPoint => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height))),
    };
  }, []);

  const handleViewportWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.25, Math.min(4, Number((z * factor).toFixed(3)))));
  };

  const handleSurfacePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (activeTool === "pan") {
      event.preventDefault();
      pointerIdRef.current = event.pointerId;
      if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
      updatePanDrag({ startX: event.clientX, startY: event.clientY, origX: pan.x, origY: pan.y });
      return;
    }
    const point = normalizedFromEvent(event);
    const targetEl = event.target as Element;
    const handleEl = targetEl.closest<Element>("[data-image-handle]");
    const shapeEl = targetEl.closest<Element>("[data-image-mark-id]");

    if (activeTool) {
      let mark: ImageMark;
      if (activeTool === "point") mark = { kind: "point", x: point.x, y: point.y };
      else if (activeTool === "rectangle") mark = { kind: "rectangle", x: point.x, y: point.y, width: 0, height: 0 };
      else if (activeTool === "arrow") mark = { kind: "arrow", from: point, to: { ...point } };
      else mark = { kind: "freehand", points: [point, { ...point }] };
      updateDrag({ mode: "draw", tool: activeTool, start: point, mark, moved: false, redrawId });
    } else if (handleEl && selectedComment && selectedComment.anchor.kind === "image") {
      const orig = selectedComment.anchor.mark;
      updateDrag({
        mode: "modify",
        id: selectedComment.comment_id,
        start: point,
        original: orig,
        mark: orig,
        handle: handleEl.getAttribute("data-image-handle"),
        bounds: markBounds(orig),
        moved: false,
      });
    } else if (shapeEl) {
      const id = shapeEl.getAttribute("data-image-mark-id");
      const found = comments.find((c) => c.comment_id === id);
      if (!found || found.anchor.kind !== "image") return;
      setSelectedId(found.comment_id);
      setPendingMark(null);
      updateDrag({
        mode: "modify",
        id: found.comment_id,
        start: point,
        original: found.anchor.mark,
        mark: found.anchor.mark,
        handle: null,
        bounds: markBounds(found.anchor.mark),
        moved: false,
      });
    } else {
      setSelectedId(null);
      setPendingMark(null);
      return;
    }
    event.preventDefault();
    pointerIdRef.current = event.pointerId;
    if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSurfacePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    const currentPan = panDragRef.current;
    if (currentPan) {
      setPan({
        x: currentPan.origX + (event.clientX - currentPan.startX),
        y: currentPan.origY + (event.clientY - currentPan.startY),
      });
      return;
    }
    const prev = dragRef.current;
    if (!prev) return;
    const point = normalizedFromEvent(event);
    let next: DragDraw | DragModify = prev;
    if (prev.mode === "draw") {
      const dx = Math.abs(point.x - prev.start.x);
      const dy = Math.abs(point.y - prev.start.y);
      if (!prev.moved && dx + dy < 0.004) return;
      if (prev.tool === "rectangle") {
        next = {
          ...prev,
          moved: true,
          mark: {
            kind: "rectangle",
            x: Math.min(prev.start.x, point.x),
            y: Math.min(prev.start.y, point.y),
            width: Math.abs(point.x - prev.start.x),
            height: Math.abs(point.y - prev.start.y),
          },
        };
      } else if (prev.tool === "arrow") {
        next = { ...prev, moved: true, mark: { kind: "arrow", from: prev.start, to: point } };
      } else if (prev.tool === "freehand" && prev.mark.kind === "freehand") {
        const last = prev.mark.points[prev.mark.points.length - 1]!;
        if (Math.hypot((point.x - last.x) * stageSize.width, (point.y - last.y) * stageSize.height) < 2) return;
        const nextPoints = [...prev.mark.points, point];
        if (nextPoints.length > 2048) nextPoints.splice(1, 1);
        next = { ...prev, moved: true, mark: { kind: "freehand", points: nextPoints } };
      } else {
        next = { ...prev, moved: true };
      }
    } else {
      const pixels = Math.hypot((point.x - prev.start.x) * stageSize.width, (point.y - prev.start.y) * stageSize.height);
      if (!prev.moved && pixels < 3) return;
      const dx = point.x - prev.start.x;
      const dy = point.y - prev.start.y;
      let nextMark: ImageMark;
      if (!prev.handle) {
        nextMark = moveMark(prev.original, dx, dy);
      } else if (prev.original.kind === "point") {
        nextMark = { kind: "point", x: point.x, y: point.y };
      } else if (prev.original.kind === "rectangle") {
        nextMark = resizeRectangle(prev.original, prev.handle, point);
      } else if (prev.original.kind === "arrow") {
        nextMark =
          prev.handle === "from"
            ? { kind: "arrow", from: point, to: prev.original.to }
            : { kind: "arrow", from: prev.original.from, to: point };
      } else {
        nextMark = resizeFreehand(prev.original, prev.bounds, prev.handle, point);
      }
      next = { ...prev, moved: true, mark: nextMark };
    }
    updateDrag(next);
  };

  const handleSurfacePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    pointerIdRef.current = null;
    if (panDragRef.current) {
      updatePanDrag(null);
      return;
    }
    const finished = dragRef.current;
    if (!finished) return;
    const point = normalizedFromEvent(event);
    updateDrag(null);
    setActiveTool(null);
    setRedrawId(null);

    if (finished.mode === "modify" && !finished.moved) {
      setSelectedId(finished.id);
      return;
    }

    let finalMark = finished.mark;
    if (finished.mode === "draw") {
      if (finished.tool === "rectangle") {
        finalMark = {
          kind: "rectangle",
          x: Math.min(finished.start.x, point.x),
          y: Math.min(finished.start.y, point.y),
          width: Math.abs(point.x - finished.start.x),
          height: Math.abs(point.y - finished.start.y),
        };
      } else if (finished.tool === "arrow") {
        finalMark = { kind: "arrow", from: finished.start, to: point };
      } else if (finished.tool === "freehand" && finished.mark.kind === "freehand") {
        const raw = [...finished.mark.points, point];
        finalMark = { kind: "freehand", points: simplifyFreehand(raw) };
      }
    }

    let validMark: ImageMark;
    try {
      validMark = normalizeMark(finalMark);
    } catch {
      return;
    }

    if (finished.mode === "modify") {
      onUpdateMarkComment(finished.id, { mark: validMark });
      setSelectedId(finished.id);
      return;
    }
    if (finished.redrawId) {
      onUpdateMarkComment(finished.redrawId, { mark: validMark });
      setSelectedId(finished.redrawId);
      return;
    }
    setPendingMark(validMark);
    setSelectedId(null);
    setDraftBody("");
    requestAnimationFrame(() => bodyInputRef.current?.focus());
  };

  const commitSideEditor = () => {
    const trimmed = draftBody.trim();
    if (!trimmed) return;
    if (pendingMark) {
      const createdId = onCreateMarkComment(pendingMark, draftBody);
      setPendingMark(null);
      setSelectedId(createdId);
      return;
    }
    if (selectedComment) {
      onUpdateMarkComment(selectedComment.comment_id, { body: draftBody });
    }
  };

  const renderShapeSvg = (mark: ImageMark) => {
    const w = stageSize.width;
    const h = stageSize.height;
    if (mark.kind === "point") {
      const cx = mark.x * w;
      const cy = mark.y * h;
      return (
        <>
          <circle className="image-mark-shape-hit" cx={cx} cy={cy} r={14} />
          <circle className="image-mark-shape-line" cx={cx} cy={cy} r={6} />
        </>
      );
    }
    if (mark.kind === "rectangle") {
      const x = mark.x * w;
      const y = mark.y * h;
      const rw = mark.width * w;
      const rh = mark.height * h;
      return (
        <>
          <rect className="image-mark-shape-hit" x={x} y={y} width={rw} height={rh} />
          <rect className="image-mark-shape-line" x={x} y={y} width={rw} height={rh} />
        </>
      );
    }
    if (mark.kind === "arrow") {
      const from = { x: mark.from.x * w, y: mark.from.y * h };
      const to = { x: mark.to.x * w, y: mark.to.y * h };
      const head = arrowHeadPolygon(from, to);
      return (
        <>
          <line className="image-mark-shape-hit" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
          {head && <polygon className="image-mark-shape-hit" points={head} />}
          <line className="image-mark-shape-line" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
          {head && <polygon className="image-mark-shape-line" points={head} />}
        </>
      );
    }
    const pts = mark.points.map((p) => `${p.x * w},${p.y * h}`).join(" ");
    return (
      <>
        <polyline className="image-mark-shape-hit" points={pts} />
        <polyline className="image-mark-shape-line" points={pts} />
      </>
    );
  };

  const renderHandles = (mark: ImageMark) => {
    const w = stageSize.width;
    const h = stageSize.height;
    const handles: Array<{ id: string; p: NormalizedPoint; label: string }> = [];
    if (mark.kind === "point") {
      handles.push({ id: "move", p: mark, label: "移动点标记" });
    } else if (mark.kind === "rectangle") {
      handles.push(
        { id: "nw", p: { x: mark.x, y: mark.y }, label: "缩放左上方" },
        { id: "ne", p: { x: mark.x + mark.width, y: mark.y }, label: "缩放右上方" },
        { id: "sw", p: { x: mark.x, y: mark.y + mark.height }, label: "缩放左下方" },
        { id: "se", p: { x: mark.x + mark.width, y: mark.y + mark.height }, label: "缩放右下方" },
      );
    } else if (mark.kind === "arrow") {
      handles.push(
        { id: "from", p: mark.from, label: "移动箭头起点" },
        { id: "to", p: mark.to, label: "移动箭头终点" },
      );
    } else {
      const b = markBounds(mark);
      handles.push(
        { id: "nw", p: { x: b.x, y: b.y }, label: "缩放自由画笔" },
        { id: "ne", p: { x: b.x + b.width, y: b.y }, label: "缩放自由画笔" },
        { id: "sw", p: { x: b.x, y: b.y + b.height }, label: "缩放自由画笔" },
        { id: "se", p: { x: b.x + b.width, y: b.y + b.height }, label: "缩放自由画笔" },
      );
    }
    return (
      <g className="image-mark-selection">
        {handles.map((item) => (
          <circle
            key={item.id}
            className="image-mark-handle"
            cx={item.p.x * w}
            cy={item.p.y * h}
            r={6}
            data-image-handle={item.id}
            aria-label={item.label}
          />
        ))}
      </g>
    );
  };

  const hoveredComment = hoveredId ? comments.find((c) => c.comment_id === hoveredId) : null;
  const activeDraftMark = drag?.mode === "draw" ? drag.mark : pendingMark;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="rs-dialog-overlay" />
        <Dialog.Content id="modal" className="rs-dialog-content is-wide" aria-describedby={undefined}>
          <div className="rs-dialog-head">
            <Dialog.Title id="modalTitle" className="rs-dialog-title rs-truncate">
              {block?.text || "图片批注"}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="icon-btn" id="closeModal" aria-label="关闭">
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>

          {block && asset && (
            <div className="img-wb-layout" id="viewer">
              <div className="img-wb-main">
                <div className="img-wb-toolbar" role="toolbar" aria-label="图片标注工具栏">
                  <div className="rs-row" style={{ gap: "4px" }}>
                    {TOOLS.map((tool) => {
                      const Icon = tool.icon;
                      const isOn = activeTool === tool.kind;
                      return (
                        <button
                          key={tool.kind}
                          type="button"
                          className={`btn btn-xs ${isOn ? "btn-primary" : "btn-surface"}`}
                          data-image-tool={tool.kind}
                          aria-pressed={isOn}
                          onClick={() => {
                            setActiveTool(isOn ? null : tool.kind);
                            setRedrawId(null);
                          }}
                        >
                          <Icon size={13} aria-hidden="true" />
                          <span>{tool.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className={`btn btn-xs ${activeTool === "pan" ? "btn-primary" : "btn-surface"}`}
                      aria-pressed={activeTool === "pan"}
                      title="拖动画布"
                      onClick={() => setActiveTool(activeTool === "pan" ? null : "pan")}
                    >
                      <Hand size={13} aria-hidden="true" />
                      <span>平移</span>
                    </button>
                  </div>

                  <div className="rs-row" style={{ gap: "4px" }}>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label="缩小画布"
                      onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.2).toFixed(2))))}
                    >
                      <ZoomOut size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      title="复位缩放与位置"
                      onClick={() => {
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label="放大画布"
                      onClick={() => setZoom((z) => Math.min(4, Number((z + 0.2).toFixed(2))))}
                    >
                      <ZoomIn size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label="适应窗口"
                      title="适应窗口"
                      onClick={() => {
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                    >
                      <Maximize2 size={13} />
                    </button>
                    <span className="header-divider" style={{ height: "14px" }} />
                    <button type="button" className="icon-btn icon-btn-xs" aria-label="撤销" disabled={!canUndo} onClick={onUndo}>
                      <Undo2 size={14} />
                    </button>
                    <button type="button" className="icon-btn icon-btn-xs" aria-label="重做" disabled={!canRedo} onClick={onRedo}>
                      <Redo2 size={14} />
                    </button>
                  </div>
                </div>

                <div
                  className={`img-wb-viewport${activeTool === "pan" ? " is-panning" : ""}${panningDrag ? " is-dragging" : ""}`}
                  onWheel={handleViewportWheel}
                >
                  <div
                    className="img-wb-stage"
                    style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
                  >
                    <img
                      ref={imgRef}
                      src={`data:${asset.mime};base64,${asset.base64}`}
                      alt={block.text || "图片"}
                      onLoad={measureImage}
                    />
                    <div
                      className={`img-wb-surface${activeTool && activeTool !== "pan" ? " is-drawing" : ""}`}
                      role="group"
                      aria-label="图片标记画布"
                      onPointerDown={handleSurfacePointerDown}
                      onPointerMove={handleSurfacePointerMove}
                      onPointerUp={handleSurfacePointerUp}
                      onPointerCancel={() => {
                        updateDrag(null);
                        updatePanDrag(null);
                        pointerIdRef.current = null;
                      }}
                    >
                      <svg
                        ref={svgRef}
                        className="image-mark-svg"
                        viewBox={`0 0 ${Math.max(1, stageSize.width)} ${Math.max(1, stageSize.height)}`}
                        width={stageSize.width}
                        height={stageSize.height}
                      >
                        {comments.map((comment, idx) => {
                          if (comment.anchor.kind !== "image") return null;
                          const mark = drag?.mode === "modify" && drag.id === comment.comment_id ? drag.mark : comment.anchor.mark;
                          const isActive = comment.comment_id === selectedId;
                          const badge = markBadgePosition(mark);
                          return (
                            <g key={comment.comment_id}>
                              <g
                                className={`image-mark-shape${isActive ? " is-active" : ""}`}
                                data-image-mark-id={comment.comment_id}
                                data-mark-kind={mark.kind}
                                role="button"
                                tabIndex={0}
                                aria-label={`${comment.body} · ${IMAGE_SHAPE_LABELS[mark.kind]}`}
                                onMouseEnter={() => setHoveredId(comment.comment_id)}
                                onMouseLeave={() => setHoveredId((prev) => (prev === comment.comment_id ? null : prev))}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    setSelectedId(comment.comment_id);
                                    setPendingMark(null);
                                  }
                                }}
                              >
                                {renderShapeSvg(mark)}
                                <circle
                                  className="image-mark-badge-bg"
                                  cx={badge.x * stageSize.width}
                                  cy={Math.max(10, badge.y * stageSize.height - 10)}
                                  r={9}
                                />
                                <text
                                  className="image-mark-badge-text"
                                  x={badge.x * stageSize.width}
                                  y={Math.max(10, badge.y * stageSize.height - 10)}
                                >
                                  {idx + 1}
                                </text>
                              </g>
                              {isActive && renderHandles(mark)}
                            </g>
                          );
                        })}

                        {activeDraftMark && (
                          <g className="image-mark-shape is-active" data-image-mark-id="__draft" data-mark-kind={activeDraftMark.kind}>
                            {renderShapeSvg(activeDraftMark)}
                          </g>
                        )}
                      </svg>
                    </div>
                  </div>

                  {hoveredComment && (
                    <div className="img-wb-hover-tip" role="status">
                      {hoveredComment.body}
                    </div>
                  )}
                </div>
              </div>

              <div className="img-wb-side">
                <div className="img-wb-side-head">
                  <span>图片标记</span>
                  <span className="badge badge-muted">{comments.length}</span>
                </div>

                {(pendingMark || selectedComment) && (
                  <div className="img-wb-side-editor">
                    <div className="rs-row" style={{ justifyContent: "space-between" }}>
                      <span className="badge badge-user">
                        {pendingMark
                          ? `新建 · ${IMAGE_SHAPE_LABELS[pendingMark.kind]}`
                          : selectedComment?.anchor.kind === "image"
                            ? `${selectedComment.comment_id} · ${IMAGE_SHAPE_LABELS[selectedComment.anchor.mark.kind]}`
                            : selectedComment?.comment_id}
                      </span>
                      {selectedComment && !pendingMark && selectedComment.anchor.kind === "image" && (
                        <div className="rs-row" style={{ gap: "4px" }}>
                          <button
                            type="button"
                            className="btn btn-surface btn-xs"
                            title="重绘此标记"
                            onClick={() => {
                              if (selectedComment.anchor.kind !== "image") return;
                              setActiveTool(selectedComment.anchor.mark.kind);
                              setRedrawId(selectedComment.comment_id);
                            }}
                          >
                            <RotateCcw size={12} />
                            <span>重绘</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            title="删除此标记"
                            onClick={() => {
                              onDeleteMarkComment(selectedComment.comment_id);
                              setSelectedId(null);
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                    <textarea
                      ref={bodyInputRef}
                      id="image-mark-body"
                      aria-label="图片标记批注正文"
                      placeholder="输入对此处图像的审阅意见…"
                      rows={3}
                      value={draftBody}
                      onChange={(event) => setDraftBody(event.target.value)}
                      onKeyDown={(event) => {
                        if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
                          event.preventDefault();
                          commitSideEditor();
                        }
                      }}
                    />
                    <div className="rs-row" style={{ justifyContent: "flex-end", gap: "6px" }}>
                      {pendingMark && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => {
                            setPendingMark(null);
                            setDraftBody("");
                          }}
                        >
                          取消
                        </button>
                      )}
                      <button
                        type="button"
                        id="image-mark-confirm"
                        className="btn btn-primary btn-xs"
                        disabled={!draftBody.trim()}
                        onClick={commitSideEditor}
                      >
                        {pendingMark ? "保存标记" : "更新内容"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="img-wb-side-list">
                  {comments.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-state-title">尚无图像标记</div>
                      <div className="empty-state-desc">在左侧选择点、矩形、箭头或画笔工具直接在图上标注。</div>
                    </div>
                  ) : (
                    comments.map((comment, idx) => (
                      <div
                        key={comment.comment_id}
                        className={`img-wb-item${comment.comment_id === selectedId ? " is-active" : ""}`}
                        onClick={() => {
                          setPendingMark(null);
                          setSelectedId(comment.comment_id);
                        }}
                      >
                        <div className="rs-row" style={{ justifyContent: "space-between" }}>
                          <span className="badge badge-user">
                            #{idx + 1} · {comment.anchor.kind === "image" ? IMAGE_SHAPE_LABELS[comment.anchor.mark.kind] : "图片"}
                          </span>
                          <span className="rs-meta">{comment.comment_id}</span>
                        </div>
                        <div style={{ fontSize: "13px", color: "var(--fg)" }}>{comment.body}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
