import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpRight,
  Circle,
  CircleDot,
  Eye,
  EyeOff,
  Hand,
  Highlighter,
  Lock,
  Maximize2,
  MessageSquareText,
  Minimize2,
  Minus,
  MousePointer2,
  Pencil,
  Pentagon,
  Redo2,
  RotateCcw,
  RotateCw,
  Square,
  Undo2,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clampUnit,
  flattenMarkPrimitives,
  IMAGE_COLOR_LABELS,
  IMAGE_INTENT_DEFAULT_COLOR,
  IMAGE_MARK_COLORS,
  markBounds,
  MAX_GROUP_MARKS,
  movePrimitive,
  normalizeMark,
  primitiveBounds,
  resizeEllipse,
  resizePointsShape,
  resizeRectangle,
  roundCoord,
  simplifyStroke,
  snapAnglePoint,
  type MarkBounds,
} from "../core/image-mark-math";
import type {
  ImageMark,
  ImageMarkColor,
  ImageMarkLineStyle,
  ImageMarkPrimitive,
  ImageMarkPrimitiveKind,
  ImageMarkStrokeWidth,
  NormalizedPoint,
  ReviewAsset,
  ReviewBlock,
  UserComment,
} from "../core/types";
import { CanvasMinimap } from "./image-annotator/CanvasMinimap";
import { InspectorPanel } from "./image-annotator/InspectorPanel";
import { MarkSvgLayer, renderShapeSvg } from "./image-annotator/MarkSvgLayer";
import { useCanvasViewport } from "./image-annotator/useCanvasViewport";

export { renderShapeSvg };

type ToolKind = ImageMarkPrimitiveKind | "select" | "pan";

interface DragDraw {
  mode: "draw";
  tool: Exclude<ImageMarkPrimitiveKind, "polygon">;
  start: NormalizedPoint;
  mark: ImageMarkPrimitive;
  moved: boolean;
  redrawId: string | null;
  redrawSubIndex: number;
  appendTarget: "pending" | "selected" | null;
}

interface DragModify {
  mode: "modify";
  id: string;
  subIndex: number;
  start: NormalizedPoint;
  original: ImageMark;
  originalPrim: ImageMarkPrimitive;
  mark: ImageMark;
  handle: string | null;
  bounds: MarkBounds;
  moved: boolean;
}

export interface ImageAnnotatorModalProps {
  open: boolean;
  block: ReviewBlock | null;
  asset: ReviewAsset | null;
  comments: UserComment[];
  initialSelectedId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  canDiscuss?: boolean;
  onClose(): void;
  onUndo(): void;
  onRedo(): void;
  onCreateMarkComment(mark: ImageMark, body: string): string;
  onUpdateMarkComment(commentId: string, patch: { mark?: ImageMark; body?: string }): void;
  onDeleteMarkComment(commentId: string): void;
  onDiscussComment?: (comment: UserComment) => void;
}

const DRAW_TOOLS: Array<{ kind: ImageMarkPrimitiveKind; key: string; label: string; icon: typeof CircleDot }> = [
  { kind: "point", key: "P", label: "点", icon: CircleDot },
  { kind: "rectangle", key: "R", label: "矩形", icon: Square },
  { kind: "ellipse", key: "O", label: "椭圆", icon: Circle },
  { kind: "polygon", key: "G", label: "多边形", icon: Pentagon },
  { kind: "arrow", key: "A", label: "箭头", icon: ArrowUpRight },
  { kind: "line", key: "L", label: "直线", icon: Minus },
  { kind: "freehand", key: "B", label: "画笔", icon: Pencil },
  { kind: "highlighter", key: "M", label: "荧光笔", icon: Highlighter },
  { kind: "callout", key: "T", label: "引出标签", icon: MessageSquareText },
];

const SHORTCUT_TO_TOOL: Record<string, ToolKind> = {
  v: "select",
  h: "pan",
  p: "point",
  r: "rectangle",
  o: "ellipse",
  g: "polygon",
  a: "arrow",
  l: "line",
  b: "freehand",
  m: "highlighter",
  t: "callout",
};

const ZOOM_PRESETS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4] as const;

function mergeIntoGroup(existing: ImageMark, added: ImageMarkPrimitive): ImageMark {
  if (existing.kind === "group") {
    if (existing.marks.length >= MAX_GROUP_MARKS) return existing;
    return { ...existing, marks: [...existing.marks, added] };
  }
  return {
    kind: "group",
    marks: [existing, added],
    ...(existing.label ? { label: existing.label } : {}),
    ...(existing.intent ? { intent: existing.intent } : {}),
  };
}

function replaceSubMark(existing: ImageMark, subIndex: number, nextPrim: ImageMarkPrimitive): ImageMark {
  if (existing.kind !== "group") return nextPrim;
  return {
    ...existing,
    marks: existing.marks.map((item, idx) => (idx === subIndex ? nextPrim : item)),
  };
}

function isEditableFocus(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function ImageAnnotatorModal({
  open,
  block,
  asset,
  comments,
  initialSelectedId,
  canUndo,
  canRedo,
  canDiscuss = false,
  onClose,
  onUndo,
  onRedo,
  onCreateMarkComment,
  onUpdateMarkComment,
  onDeleteMarkComment,
  onDiscussComment,
}: ImageAnnotatorModalProps) {
  const [activeTool, setActiveTool] = useState<ToolKind>("select");
  const [toolLocked, setToolLocked] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [defaultColor, setDefaultColor] = useState<ImageMarkColor>("red");
  const [defaultStroke, setDefaultStroke] = useState<ImageMarkStrokeWidth>("medium");
  const [defaultLineStyle, setDefaultLineStyle] = useState<ImageMarkLineStyle>("solid");
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [selectedSubIndex, setSelectedSubIndex] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [redrawTarget, setRedrawTarget] = useState<{ id: string; subIndex: number } | null>(null);
  const [appendingMode, setAppendingMode] = useState(false);
  const [pendingMark, setPendingMark] = useState<ImageMark | null>(null);
  const [polygonPoints, setPolygonPoints] = useState<NormalizedPoint[]>([]);
  const [cursorNorm, setCursorNorm] = useState<NormalizedPoint | null>(null);
  const [draftBody, setDraftBody] = useState("");
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const [hideAllMarks, setHideAllMarks] = useState(false);
  const [peekClean, setPeekClean] = useState(false);
  const [spacePanning, setSpacePanning] = useState(false);
  const [drag, setDrag] = useState<DragDraw | DragModify | null>(null);
  const [panningDrag, setPanningDrag] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const dragRef = useRef<DragDraw | DragModify | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const viewport = useCanvasViewport({
    open,
    assetKey: block && asset ? `${block.id}:${asset.id}` : undefined,
    viewportRef,
    imgRef,
    svgRef,
  });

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
      setSelectedSubIndex(0);
      setPendingMark(null);
      setPolygonPoints([]);
      setActiveTool("select");
      setRedrawTarget(null);
      setAppendingMode(false);
      setHiddenIds(new Set());
      setHideAllMarks(false);
      setPeekClean(false);
      setSpacePanning(false);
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

  const makeStyleMeta = useCallback(
    (kind: ImageMarkPrimitiveKind): Partial<Pick<ImageMarkPrimitive, "style">> => {
      const style: NonNullable<ImageMarkPrimitive["style"]> = {};
      if (defaultColor !== "red" || kind === "highlighter") style.color = defaultColor;
      if (defaultStroke !== "medium") style.stroke_width = defaultStroke;
      if (defaultLineStyle !== "solid") style.line_style = defaultLineStyle;
      if (kind === "highlighter") style.opacity = 0.36;
      return Object.keys(style).length > 0 ? { style } : {};
    },
    [defaultColor, defaultStroke, defaultLineStyle],
  );

  const commitDrawnPrimitive = useCallback(
    (
      rawPrim: ImageMarkPrimitive,
      context: { redraw: { id: string; subIndex: number } | null; appendTarget: "pending" | "selected" | null },
    ) => {
      let validPrim: ImageMarkPrimitive;
      try {
        const validated = normalizeMark(rawPrim);
        if (validated.kind === "group") return;
        validPrim = validated;
      } catch {
        return;
      }

      if (context.redraw) {
        const targetComment = comments.find((c) => c.comment_id === context.redraw?.id);
        if (targetComment && targetComment.anchor.kind === "image") {
          const updated = replaceSubMark(targetComment.anchor.mark, context.redraw.subIndex, validPrim);
          onUpdateMarkComment(targetComment.comment_id, { mark: updated });
          setSelectedId(targetComment.comment_id);
          setSelectedSubIndex(context.redraw.subIndex);
        }
        setRedrawTarget(null);
        if (!toolLocked) setActiveTool("select");
        return;
      }

      if (context.appendTarget === "pending" && pendingMark) {
        const merged = mergeIntoGroup(pendingMark, validPrim);
        setPendingMark(merged);
        setSelectedSubIndex(flattenMarkPrimitives(merged).length - 1);
        setAppendingMode(false);
        if (!toolLocked) setActiveTool("select");
        return;
      }

      if (context.appendTarget === "selected" && selectedComment && selectedComment.anchor.kind === "image") {
        const merged = mergeIntoGroup(selectedComment.anchor.mark, validPrim);
        onUpdateMarkComment(selectedComment.comment_id, { mark: merged });
        setSelectedSubIndex(flattenMarkPrimitives(merged).length - 1);
        setAppendingMode(false);
        if (!toolLocked) setActiveTool("select");
        return;
      }

      setPendingMark(validPrim);
      setSelectedId(null);
      setSelectedSubIndex(0);
      setDraftBody(validPrim.kind === "callout" ? validPrim.text : "");
      if (!toolLocked) setActiveTool("select");
      requestAnimationFrame(() => bodyInputRef.current?.focus());
    },
    [comments, onUpdateMarkComment, pendingMark, selectedComment, toolLocked],
  );

  const finalizePolygon = useCallback(() => {
    if (polygonPoints.length < 3) {
      setPolygonPoints([]);
      return;
    }
    const prim: ImageMarkPrimitive = {
      kind: "polygon",
      points: polygonPoints.map((p) => ({ x: roundCoord(p.x), y: roundCoord(p.y) })),
      ...makeStyleMeta("polygon"),
    };
    const appendTarget = appendingMode ? (pendingMark ? "pending" : selectedComment ? "selected" : null) : null;
    setPolygonPoints([]);
    commitDrawnPrimitive(prim, { redraw: redrawTarget, appendTarget });
  }, [appendingMode, commitDrawnPrimitive, makeStyleMeta, pendingMark, polygonPoints, redrawTarget, selectedComment]);

  const effectivePanMode = activeTool === "pan" || spacePanning;

  // Keyboard shortcuts inside modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableFocus(event.target)) return;
      const lower = event.key.toLowerCase();
      if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        setSpacePanning(true);
        return;
      }
      if (event.key === "\\" && !event.repeat) {
        setPeekClean(true);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && lower === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          if (canRedo) onRedo();
        } else if (canUndo) {
          onUndo();
        }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && lower === "y") {
        event.preventDefault();
        if (canRedo) onRedo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "0") {
        event.preventDefault();
        viewport.fitToWindow();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "1") {
        event.preventDefault();
        viewport.zoomActualSize();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        viewport.zoomByStep(1.25);
        return;
      }
      if (event.key === "-") {
        event.preventDefault();
        viewport.zoomByStep(0.8);
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        viewport.fitToWindow();
        return;
      }
      if (event.key === "1") {
        event.preventDefault();
        viewport.zoomActualSize();
        return;
      }
      if (lower === "f" && selectedComment?.anchor.kind === "image") {
        event.preventDefault();
        viewport.focusBounds(markBounds(selectedComment.anchor.mark));
        return;
      }
      if (event.key === "Enter" && activeTool === "polygon" && polygonPoints.length >= 3) {
        event.preventDefault();
        finalizePolygon();
        return;
      }
      if (event.key === "Backspace" && activeTool === "polygon" && polygonPoints.length > 0) {
        event.preventDefault();
        setPolygonPoints((prev) => prev.slice(0, -1));
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selectedComment && !pendingMark) {
        event.preventDefault();
        onDeleteMarkComment(selectedComment.comment_id);
        setSelectedId(null);
        return;
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key) && selectedComment?.anchor.kind === "image" && !pendingMark) {
        event.preventDefault();
        const step = event.shiftKey ? 0.015 : 0.003;
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        const mark = selectedComment.anchor.mark;
        const prims = flattenMarkPrimitives(mark);
        const idx = Math.min(selectedSubIndex, prims.length - 1);
        const moved = movePrimitive(prims[idx]!, dx, dy);
        onUpdateMarkComment(selectedComment.comment_id, { mark: replaceSubMark(mark, idx, moved) });
        return;
      }
      if (event.key === "Escape") {
        if (polygonPoints.length > 0) {
          event.preventDefault();
          event.stopPropagation();
          setPolygonPoints([]);
          return;
        }
        if (appendingMode || redrawTarget) {
          event.preventDefault();
          event.stopPropagation();
          setAppendingMode(false);
          setRedrawTarget(null);
          setActiveTool("select");
          return;
        }
        if (activeTool !== "select") {
          event.preventDefault();
          event.stopPropagation();
          setActiveTool("select");
          return;
        }
      }
      const mapped = SHORTCUT_TO_TOOL[lower];
      if (mapped) {
        event.preventDefault();
        setActiveTool(mapped);
        if (mapped !== "polygon") setPolygonPoints([]);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpacePanning(false);
      if (event.key === "\\") setPeekClean(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    activeTool,
    appendingMode,
    canRedo,
    canUndo,
    finalizePolygon,
    onDeleteMarkComment,
    onRedo,
    onUndo,
    onUpdateMarkComment,
    open,
    pendingMark,
    polygonPoints.length,
    redrawTarget,
    selectedComment,
    selectedSubIndex,
    viewport,
  ]);

  const handleViewportWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey || Math.abs(event.deltaX) < 1) {
      const factor = event.deltaY < 0 ? 1.14 : 0.88;
      viewport.zoomByStep(factor, event.clientX, event.clientY);
    } else {
      viewport.setPan((prev) => ({ x: prev.x - event.deltaX, y: prev.y - event.deltaY }));
    }
  };

  const handleViewportPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button === 1 || (event.button === 0 && effectivePanMode)) {
      event.preventDefault();
      pointerIdRef.current = event.pointerId;
      if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
      updatePanDrag({ startX: event.clientX, startY: event.clientY, origX: viewport.pan.x, origY: viewport.pan.y });
      return;
    }
    if (event.button !== 0) return;

    const point = viewport.clientToNormalized(event.clientX, event.clientY);
    const targetEl = event.target as Element;
    const handleEl = targetEl.closest<Element>("[data-image-handle]");
    const shapeEl = targetEl.closest<Element>("[data-image-mark-id]");
    const subEl = targetEl.closest<Element>("[data-sub-mark-index]");

    if (activeTool === "polygon") {
      event.preventDefault();
      if (polygonPoints.length >= 3) {
        const first = polygonPoints[0]!;
        const distPx = Math.hypot(
          (point.x - first.x) * viewport.naturalSize.width * viewport.zoom,
          (point.y - first.y) * viewport.naturalSize.height * viewport.zoom,
        );
        if (distPx <= 14) {
          finalizePolygon();
          return;
        }
      }
      setPolygonPoints((prev) => [...prev, { x: roundCoord(point.x), y: roundCoord(point.y) }]);
      return;
    }

    if (activeTool !== "select" && activeTool !== "pan") {
      const styleMeta = makeStyleMeta(activeTool);
      let mark: ImageMarkPrimitive;
      if (activeTool === "point") {
        mark = { kind: "point", x: roundCoord(point.x), y: roundCoord(point.y), ...styleMeta };
      } else if (activeTool === "rectangle") {
        mark = { kind: "rectangle", x: point.x, y: point.y, width: 0, height: 0, ...styleMeta };
      } else if (activeTool === "ellipse") {
        mark = { kind: "ellipse", cx: point.x, cy: point.y, rx: 0, ry: 0, ...styleMeta };
      } else if (activeTool === "arrow") {
        mark = { kind: "arrow", from: point, to: { ...point }, ...styleMeta };
      } else if (activeTool === "line") {
        mark = { kind: "line", from: point, to: { ...point }, ...styleMeta };
      } else if (activeTool === "highlighter") {
        mark = { kind: "highlighter", points: [point, { ...point }], width: 0.026, ...styleMeta };
      } else if (activeTool === "callout") {
        const box = {
          x: roundCoord(clampUnit(point.x + (point.x > 0.78 ? -0.1 : 0.1))),
          y: roundCoord(clampUnit(point.y + (point.y < 0.18 ? 0.08 : -0.07))),
        };
        mark = { kind: "callout", target: point, box, text: "标注", ...styleMeta };
      } else {
        mark = { kind: "freehand", points: [point, { ...point }], ...styleMeta };
      }
      const appendTarget = appendingMode ? (pendingMark ? "pending" : selectedComment ? "selected" : null) : null;
      updateDrag({
        mode: "draw",
        tool: activeTool,
        start: point,
        mark,
        moved: false,
        redrawId: redrawTarget?.id ?? null,
        redrawSubIndex: redrawTarget?.subIndex ?? 0,
        appendTarget,
      });
    } else if (handleEl && selectedComment && selectedComment.anchor.kind === "image") {
      const subIndex = Number(handleEl.getAttribute("data-handle-sub-index") ?? 0);
      const orig = selectedComment.anchor.mark;
      const prims = flattenMarkPrimitives(orig);
      const origPrim = prims[Math.min(subIndex, prims.length - 1)]!;
      updateDrag({
        mode: "modify",
        id: selectedComment.comment_id,
        subIndex,
        start: point,
        original: orig,
        originalPrim: origPrim,
        mark: orig,
        handle: handleEl.getAttribute("data-image-handle"),
        bounds: primitiveBounds(origPrim),
        moved: false,
      });
    } else if (shapeEl) {
      const id = shapeEl.getAttribute("data-image-mark-id");
      const found = comments.find((c) => c.comment_id === id);
      if (!found || found.anchor.kind !== "image") return;
      const subIndex = subEl ? Number(subEl.getAttribute("data-sub-mark-index") ?? 0) : 0;
      const prims = flattenMarkPrimitives(found.anchor.mark);
      const safeSub = Math.min(subIndex, prims.length - 1);
      setSelectedId(found.comment_id);
      setSelectedSubIndex(safeSub);
      setPendingMark(null);
      updateDrag({
        mode: "modify",
        id: found.comment_id,
        subIndex: safeSub,
        start: point,
        original: found.anchor.mark,
        originalPrim: prims[safeSub]!,
        mark: found.anchor.mark,
        handle: null,
        bounds: primitiveBounds(prims[safeSub]!),
        moved: false,
      });
    } else {
      setSelectedId(null);
      setSelectedSubIndex(0);
      setPendingMark(null);
      return;
    }

    event.preventDefault();
    pointerIdRef.current = event.pointerId;
    if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleViewportPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = viewport.clientToNormalized(event.clientX, event.clientY);
    setCursorNorm(point);
    if (pointerIdRef.current !== event.pointerId) return;

    const currentPan = panDragRef.current;
    if (currentPan) {
      viewport.setPan({
        x: currentPan.origX + (event.clientX - currentPan.startX),
        y: currentPan.origY + (event.clientY - currentPan.startY),
      });
      return;
    }
    const prev = dragRef.current;
    if (!prev) return;
    const aspect = viewport.naturalSize.width / Math.max(1, viewport.naturalSize.height);

    let next: DragDraw | DragModify = prev;
    if (prev.mode === "draw") {
      const dx = Math.abs(point.x - prev.start.x);
      const dy = Math.abs(point.y - prev.start.y);
      if (!prev.moved && dx + dy < 0.004) return;
      if (prev.tool === "rectangle" && prev.mark.kind === "rectangle") {
        let rx1 = prev.start.x;
        let ry1 = prev.start.y;
        let rx2 = point.x;
        let ry2 = point.y;
        if (event.shiftKey) {
          const s = Math.max(Math.abs(rx2 - rx1) * aspect, Math.abs(ry2 - ry1));
          rx2 = clampUnit(rx1 + Math.sign(rx2 - rx1 || 1) * (s / aspect));
          ry2 = clampUnit(ry1 + Math.sign(ry2 - ry1 || 1) * s);
        }
        if (event.altKey) {
          const hw = Math.abs(rx2 - rx1);
          const hh = Math.abs(ry2 - ry1);
          rx1 = clampUnit(prev.start.x - hw);
          rx2 = clampUnit(prev.start.x + hw);
          ry1 = clampUnit(prev.start.y - hh);
          ry2 = clampUnit(prev.start.y + hh);
        }
        next = {
          ...prev,
          moved: true,
          mark: {
            ...prev.mark,
            x: roundCoord(Math.min(rx1, rx2)),
            y: roundCoord(Math.min(ry1, ry2)),
            width: roundCoord(Math.abs(rx2 - rx1)),
            height: roundCoord(Math.abs(ry2 - ry1)),
          },
        };
      } else if (prev.tool === "ellipse" && prev.mark.kind === "ellipse") {
        const ex1 = prev.start.x;
        const ey1 = prev.start.y;
        let ex2 = point.x;
        let ey2 = point.y;
        if (event.shiftKey) {
          const s = Math.max(Math.abs(ex2 - ex1) * aspect, Math.abs(ey2 - ey1));
          ex2 = clampUnit(ex1 + Math.sign(ex2 - ex1 || 1) * (s / aspect));
          ey2 = clampUnit(ey1 + Math.sign(ey2 - ey1 || 1) * s);
        }
        const left = Math.min(ex1, ex2);
        const right = Math.max(ex1, ex2);
        const top = Math.min(ey1, ey2);
        const bottom = Math.max(ey1, ey2);
        const rx = roundCoord(Math.min((right - left) * 0.5, 0.5));
        const ry = roundCoord(Math.min((bottom - top) * 0.5, 0.5));
        next = {
          ...prev,
          moved: true,
          mark: {
            ...prev.mark,
            cx: roundCoord(Math.max(rx, Math.min(1 - rx, left + rx))),
            cy: roundCoord(Math.max(ry, Math.min(1 - ry, top + ry))),
            rx,
            ry,
          },
        };
      } else if ((prev.tool === "arrow" && prev.mark.kind === "arrow") || (prev.tool === "line" && prev.mark.kind === "line")) {
        const endPt = event.shiftKey ? snapAnglePoint(prev.start, point, aspect, 15) : point;
        next = { ...prev, moved: true, mark: { ...prev.mark, from: prev.start, to: endPt } };
      } else if (prev.tool === "callout" && prev.mark.kind === "callout") {
        next = { ...prev, moved: true, mark: { ...prev.mark, target: prev.start, box: { x: roundCoord(point.x), y: roundCoord(point.y) } } };
      } else if ((prev.tool === "freehand" && prev.mark.kind === "freehand") || (prev.tool === "highlighter" && prev.mark.kind === "highlighter")) {
        const last = prev.mark.points[prev.mark.points.length - 1]!;
        if (
          Math.hypot(
            (point.x - last.x) * viewport.naturalSize.width * viewport.zoom,
            (point.y - last.y) * viewport.naturalSize.height * viewport.zoom,
          ) < 2
        ) {
          return;
        }
        const nextPoints = [...prev.mark.points, point];
        if (nextPoints.length > 2048) nextPoints.splice(1, 1);
        next = { ...prev, moved: true, mark: { ...prev.mark, points: nextPoints } };
      } else {
        next = { ...prev, moved: true };
      }
    } else {
      const pixels = Math.hypot(
        (point.x - prev.start.x) * viewport.naturalSize.width * viewport.zoom,
        (point.y - prev.start.y) * viewport.naturalSize.height * viewport.zoom,
      );
      if (!prev.moved && pixels < 3) return;
      const dx = point.x - prev.start.x;
      const dy = point.y - prev.start.y;
      let nextPrim: ImageMarkPrimitive;
      const origPrim = prev.originalPrim;
      if (!prev.handle) {
        nextPrim = movePrimitive(origPrim, dx, dy);
      } else if (origPrim.kind === "point") {
        nextPrim = { ...origPrim, x: roundCoord(point.x), y: roundCoord(point.y) };
      } else if (origPrim.kind === "rectangle") {
        nextPrim = resizeRectangle(origPrim, prev.handle, point, event.shiftKey);
      } else if (origPrim.kind === "ellipse") {
        nextPrim = resizeEllipse(origPrim, prev.handle, point, event.shiftKey);
      } else if (origPrim.kind === "arrow" || origPrim.kind === "line") {
        const fixed = prev.handle === "from" ? origPrim.to : origPrim.from;
        const movedPt = event.shiftKey ? snapAnglePoint(fixed, point, aspect, 15) : { x: roundCoord(point.x), y: roundCoord(point.y) };
        nextPrim = prev.handle === "from" ? { ...origPrim, from: movedPt } : { ...origPrim, to: movedPt };
      } else if (origPrim.kind === "callout") {
        const movedPt = { x: roundCoord(point.x), y: roundCoord(point.y) };
        nextPrim = prev.handle === "target" ? { ...origPrim, target: movedPt } : { ...origPrim, box: movedPt };
      } else if (origPrim.kind === "polygon" && prev.handle.startsWith("v:")) {
        const idx = Number(prev.handle.slice(2));
        nextPrim = {
          ...origPrim,
          points: origPrim.points.map((p, i) => (i === idx ? { x: roundCoord(point.x), y: roundCoord(point.y) } : p)),
        };
      } else {
        nextPrim = resizePointsShape(origPrim, prev.bounds, prev.handle, point);
      }
      next = { ...prev, moved: true, mark: replaceSubMark(prev.original, prev.subIndex, nextPrim) };
    }
    updateDrag(next);
  };

  const handleViewportPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    pointerIdRef.current = null;
    if (panDragRef.current) {
      updatePanDrag(null);
      return;
    }
    const finished = dragRef.current;
    if (!finished) return;
    const point = viewport.clientToNormalized(event.clientX, event.clientY);
    updateDrag(null);

    if (finished.mode === "modify") {
      if (!finished.moved) {
        setSelectedId(finished.id);
        setSelectedSubIndex(finished.subIndex);
        return;
      }
      try {
        const valid = normalizeMark(finished.mark);
        onUpdateMarkComment(finished.id, { mark: valid });
        setSelectedId(finished.id);
        setSelectedSubIndex(finished.subIndex);
      } catch {
        /* ignore invalid drag */
      }
      return;
    }

    let finalPrim: ImageMarkPrimitive = finished.mark;
    if (finished.tool === "rectangle" && finalPrim.kind === "rectangle") {
      const w = Math.abs(point.x - finished.start.x);
      const h = Math.abs(point.y - finished.start.y);
      finalPrim = {
        ...finalPrim,
        x: roundCoord(Math.min(finished.start.x, point.x)),
        y: roundCoord(Math.min(finished.start.y, point.y)),
        width: roundCoord(w),
        height: roundCoord(h),
      };
    } else if (finished.tool === "ellipse" && finalPrim.kind === "ellipse") {
      const left = Math.min(finished.start.x, point.x);
      const right = Math.max(finished.start.x, point.x);
      const top = Math.min(finished.start.y, point.y);
      const bottom = Math.max(finished.start.y, point.y);
      const rx = roundCoord(Math.min((right - left) * 0.5, 0.5));
      const ry = roundCoord(Math.min((bottom - top) * 0.5, 0.5));
      finalPrim = {
        ...finalPrim,
        cx: roundCoord(Math.max(rx, Math.min(1 - rx, left + rx))),
        cy: roundCoord(Math.max(ry, Math.min(1 - ry, top + ry))),
        rx,
        ry,
      };
    } else if ((finished.tool === "arrow" && finalPrim.kind === "arrow") || (finished.tool === "line" && finalPrim.kind === "line")) {
      const aspect = viewport.naturalSize.width / Math.max(1, viewport.naturalSize.height);
      const endPt = event.shiftKey ? snapAnglePoint(finished.start, point, aspect, 15) : { x: roundCoord(point.x), y: roundCoord(point.y) };
      finalPrim = {
        ...finalPrim,
        from: { x: roundCoord(finished.start.x), y: roundCoord(finished.start.y) },
        to: endPt,
      };
    } else if ((finished.tool === "freehand" && finalPrim.kind === "freehand") || (finished.tool === "highlighter" && finalPrim.kind === "highlighter")) {
      const raw = [...finalPrim.points, point];
      finalPrim = { ...finalPrim, points: simplifyStroke(raw) };
    }

    commitDrawnPrimitive(finalPrim, {
      redraw: finished.redrawId ? { id: finished.redrawId, subIndex: finished.redrawSubIndex } : null,
      appendTarget: finished.appendTarget,
    });
  };

  const commitSideEditor = () => {
    const trimmed = draftBody.trim();
    if (!trimmed) return;
    if (pendingMark) {
      const createdId = onCreateMarkComment(pendingMark, draftBody);
      setPendingMark(null);
      setSelectedId(createdId);
      setSelectedSubIndex(0);
      setAppendingMode(false);
      return;
    }
    if (selectedComment) {
      onUpdateMarkComment(selectedComment.comment_id, { body: draftBody });
    }
  };

  const handleUpdateActiveMark = (next: ImageMark) => {
    try {
      const valid = normalizeMark(next);
      if (pendingMark) {
        setPendingMark(valid);
      } else if (selectedComment) {
        onUpdateMarkComment(selectedComment.comment_id, { mark: valid });
      }
    } catch {
      /* ignore intermediate invalid state */
    }
  };

  const hoveredComment = hoveredId ? comments.find((c) => c.comment_id === hoveredId) : null;
  const activeDraftMark = drag?.mode === "draw" ? drag.mark : pendingMark;
  const effectiveHideAll = hideAllMarks || peekClean;

  const toolHint = appendingMode
    ? "追加图形模式：在画布上绘制下一个图形将并入当前批注（Esc 退出）"
    : redrawTarget
      ? "重绘模式：在画布上绘制新位置替换原图形（Esc 取消）"
      : activeTool === "polygon"
        ? "单击添加顶点，双击、点回起点或按 Enter 闭合，Backspace 撤回顶点"
        : activeTool === "rectangle" || activeTool === "ellipse"
          ? "拖拽绘制 · 按住 Shift 锁定正方形/正圆 · Alt 中心绘制 · 空格平移"
          : activeTool === "arrow" || activeTool === "line"
            ? "拖拽绘制 · 按住 Shift 吸附 15° 角度 · 空格平移"
            : activeTool === "callout"
              ? "点击指向目标并拖出标签位置 · 右侧可编辑文字"
              : "滚轮以指针为中心缩放 · 空格/中键平移 · 按住 \\ 预览原图 · F 聚焦选中标注";

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="rs-dialog-overlay" />
        <Dialog.Content
          id="modal"
          className={`rs-dialog-content is-image-studio${fullscreen ? " is-fullscreen" : ""}`}
          aria-describedby={undefined}
        >
          <div className="rs-dialog-head img-wb-head">
            <div className="rs-row" style={{ gap: "8px", minWidth: 0 }}>
              <Dialog.Title id="modalTitle" className="rs-dialog-title rs-truncate">
                {block?.text || "图片标注工作室"}
              </Dialog.Title>
              {viewport.naturalSize.width > 0 && (
                <span className="badge badge-muted hide-narrow">
                  {viewport.naturalSize.width} × {viewport.naturalSize.height} px
                </span>
              )}
              {viewport.rotation !== 0 && (
                <span className="badge badge-warm">视图旋转 {viewport.rotation}°</span>
              )}
            </div>
            <div className="rs-row" style={{ gap: "4px" }}>
              <button
                type="button"
                className="icon-btn"
                title={fullscreen ? "退出全屏" : "全屏画布"}
                aria-label={fullscreen ? "退出全屏" : "全屏画布"}
                onClick={() => setFullscreen((f) => !f)}
              >
                {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
              <Dialog.Close asChild>
                <button type="button" className="icon-btn" id="closeModal" aria-label="关闭">
                  <X size={16} />
                </button>
              </Dialog.Close>
            </div>
          </div>

          {block && asset && (
            <div className="img-wb-layout" id="viewer">
              <div className="img-wb-main">
                <div className="img-wb-toolbar" role="toolbar" aria-label="图片标注工具栏">
                  <div className="rs-row img-wb-tool-group">
                    <button
                      type="button"
                      className={`btn btn-xs ${activeTool === "select" ? "btn-primary" : "btn-surface"}`}
                      data-image-tool="select"
                      aria-pressed={activeTool === "select"}
                      title="选择与编辑 (V)"
                      onClick={() => {
                        setActiveTool("select");
                        setPolygonPoints([]);
                      }}
                    >
                      <MousePointer2 size={13} aria-hidden="true" />
                      <span className="hide-narrow">选择</span>
                    </button>
                    <button
                      type="button"
                      className={`btn btn-xs ${activeTool === "pan" ? "btn-primary" : "btn-surface"}`}
                      data-image-tool="pan"
                      aria-pressed={activeTool === "pan"}
                      title="抓手平移画布 (H 或按住空格)"
                      onClick={() => {
                        setActiveTool(activeTool === "pan" ? "select" : "pan");
                        setPolygonPoints([]);
                      }}
                    >
                      <Hand size={13} aria-hidden="true" />
                    </button>
                    <span className="header-divider" style={{ height: "16px" }} />
                    {DRAW_TOOLS.map((tool) => {
                      const Icon = tool.icon;
                      const isOn = activeTool === tool.kind;
                      return (
                        <button
                          key={tool.kind}
                          type="button"
                          className={`btn btn-xs ${isOn ? "btn-primary" : "btn-surface"}`}
                          data-image-tool={tool.kind}
                          aria-pressed={isOn}
                          title={`${tool.label} (${tool.key})`}
                          onClick={() => {
                            setActiveTool(isOn ? "select" : tool.kind);
                            setPolygonPoints([]);
                            if (!appendingMode) setRedrawTarget(null);
                          }}
                        >
                          <Icon size={13} aria-hidden="true" />
                          <span>{tool.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className={`icon-btn icon-btn-xs${toolLocked ? " is-pressed" : ""}`}
                      aria-pressed={toolLocked}
                      title={toolLocked ? "已锁定连续绘制（点击关闭）" : "锁定工具连续绘制"}
                      onClick={() => setToolLocked((v) => !v)}
                    >
                      {toolLocked ? <Lock size={13} /> : <Unlock size={13} />}
                    </button>
                  </div>

                  <div className="rs-row img-wb-tool-group">
                    <div className="rs-row" style={{ gap: "3px" }} role="group" aria-label="默认标注颜色">
                      {IMAGE_MARK_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`img-wb-color-dot${defaultColor === color ? " is-active" : ""}`}
                          data-mark-color={color}
                          aria-label={`默认颜色：${IMAGE_COLOR_LABELS[color]}`}
                          title={`默认颜色：${IMAGE_COLOR_LABELS[color]}`}
                          onClick={() => setDefaultColor(color)}
                        />
                      ))}
                    </div>
                    <select
                      className="img-wb-compact-select"
                      aria-label="默认线宽"
                      value={defaultStroke}
                      onChange={(event) => setDefaultStroke(event.target.value as ImageMarkStrokeWidth)}
                    >
                      <option value="thin">细线</option>
                      <option value="medium">中线</option>
                      <option value="thick">粗线</option>
                    </select>
                    <select
                      className="img-wb-compact-select"
                      aria-label="默认线型"
                      value={defaultLineStyle}
                      onChange={(event) => setDefaultLineStyle(event.target.value as ImageMarkLineStyle)}
                    >
                      <option value="solid">实线</option>
                      <option value="dashed">虚线</option>
                    </select>
                    <span className="header-divider" style={{ height: "16px" }} />
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label="逆时针旋转 90°"
                      title="视图逆时针旋转 90°（不改动原坐标）"
                      onClick={() => viewport.rotateBy(-90)}
                    >
                      <RotateCcw size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label="顺时针旋转 90°"
                      title="视图顺时针旋转 90°（不改动原坐标）"
                      onClick={() => viewport.rotateBy(90)}
                    >
                      <RotateCw size={13} />
                    </button>
                    <button
                      type="button"
                      className={`icon-btn icon-btn-xs${effectiveHideAll ? " is-pressed" : ""}`}
                      aria-pressed={effectiveHideAll}
                      aria-label={effectiveHideAll ? "显示所有标注" : "隐藏所有标注对比原图"}
                      title="隐藏/显示所有标注（也可按住 \\ 键临时预览原图）"
                      onClick={() => setHideAllMarks((v) => !v)}
                    >
                      {effectiveHideAll ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <span className="header-divider" style={{ height: "16px" }} />
                    <button type="button" className="icon-btn icon-btn-xs" aria-label="撤销" title="撤销 (Ctrl/⌘+Z)" disabled={!canUndo} onClick={onUndo}>
                      <Undo2 size={14} />
                    </button>
                    <button type="button" className="icon-btn icon-btn-xs" aria-label="重做" title="重做 (Ctrl/⌘+Shift+Z)" disabled={!canRedo} onClick={onRedo}>
                      <Redo2 size={14} />
                    </button>
                  </div>
                </div>

                <div
                  ref={viewportRef}
                  className={`img-wb-viewport${effectivePanMode ? " is-panning" : ""}${panningDrag ? " is-dragging" : ""}`}
                  onWheel={handleViewportWheel}
                  onPointerDown={handleViewportPointerDown}
                  onPointerMove={handleViewportPointerMove}
                  onPointerUp={handleViewportPointerUp}
                  onPointerLeave={() => setCursorNorm(null)}
                  onPointerCancel={() => {
                    updateDrag(null);
                    updatePanDrag(null);
                    pointerIdRef.current = null;
                  }}
                  onDoubleClick={() => {
                    if (activeTool === "polygon" && polygonPoints.length >= 3) {
                      finalizePolygon();
                    }
                  }}
                >
                  <div
                    className="img-wb-stage"
                    style={{
                      width: viewport.naturalSize.width > 0 ? `${String(viewport.naturalSize.width)}px` : undefined,
                      height: viewport.naturalSize.height > 0 ? `${String(viewport.naturalSize.height)}px` : undefined,
                      transform: `translate(${viewport.pan.x}px, ${viewport.pan.y}px) scale(${viewport.zoom}) rotate(${viewport.rotation}deg)`,
                    }}
                  >
                    <img
                      ref={imgRef}
                      src={`data:${asset.mime};base64,${asset.base64}`}
                      alt={block.text || "图片"}
                      draggable={false}
                      onLoad={viewport.measure}
                    />
                    <div
                      className={`img-wb-surface${activeTool !== "select" && !effectivePanMode ? " is-drawing" : ""}`}
                      role="group"
                      aria-label="图片标记画布"
                    >
                      <MarkSvgLayer
                        svgRef={svgRef}
                        stageSize={viewport.naturalSize}
                        zoom={viewport.zoom}
                        comments={comments}
                        hiddenIds={hiddenIds}
                        hideAll={effectiveHideAll}
                        selectedId={selectedId}
                        selectedSubIndex={selectedSubIndex}
                        overrideMark={drag?.mode === "modify" ? { id: drag.id, mark: drag.mark } : null}
                        draftMark={activeDraftMark}
                        polygonDraft={
                          activeTool === "polygon" && polygonPoints.length > 0
                            ? { points: polygonPoints, cursor: cursorNorm, color: defaultColor }
                            : null
                        }
                        onSelectComment={(id, subIdx) => {
                          setSelectedId(id);
                          setSelectedSubIndex(subIdx ?? 0);
                          setPendingMark(null);
                        }}
                        onHoverComment={setHoveredId}
                      />
                    </div>
                  </div>

                  {hoveredComment && !drag && !panningDrag && (
                    <div className="img-wb-hover-tip" role="status">
                      {hoveredComment.body}
                    </div>
                  )}

                  {activeTool === "polygon" && polygonPoints.length >= 3 && (
                    <div className="img-wb-poly-bar">
                      <span>已选 {polygonPoints.length} 个顶点</span>
                      <button type="button" className="btn btn-primary btn-xs" onClick={finalizePolygon}>
                        闭合多边形 (Enter)
                      </button>
                      <button type="button" className="btn btn-secondary btn-xs" onClick={() => setPolygonPoints([])}>
                        取消
                      </button>
                    </div>
                  )}

                  <CanvasMinimap
                    asset={asset}
                    comments={comments}
                    selectedId={selectedId}
                    naturalSize={viewport.naturalSize}
                    viewportSize={viewport.viewportSize}
                    zoom={viewport.zoom}
                    pan={viewport.pan}
                    rotation={viewport.rotation}
                    onPanChange={viewport.setPan}
                  />
                </div>

                <div className="img-wb-statusbar">
                  <div className="rs-row" style={{ gap: "4px" }}>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label="缩小画布"
                      onClick={() => viewport.zoomByStep(0.8)}
                    >
                      <ZoomOut size={13} />
                    </button>
                    <select
                      className="img-wb-compact-select"
                      aria-label="画布缩放比例"
                      value={ZOOM_PRESETS.some((p) => Math.abs(p - viewport.zoom) < 0.01) ? String(ZOOM_PRESETS.find((p) => Math.abs(p - viewport.zoom) < 0.01)) : "custom"}
                      onChange={(event) => {
                        const val = event.target.value;
                        if (val === "fit") viewport.fitToWindow();
                        else if (val === "width") viewport.fitToWidth();
                        else if (val !== "custom") viewport.zoomAtPoint(Number(val));
                      }}
                    >
                      <option value="custom">{Math.round(viewport.zoom * 100)}%</option>
                      <option value="fit">适应窗口 (0)</option>
                      <option value="width">适应宽度</option>
                      {ZOOM_PRESETS.map((p) => (
                        <option key={p} value={String(p)}>
                          {Math.round(p * 100)}%
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label="放大画布"
                      onClick={() => viewport.zoomByStep(1.25)}
                    >
                      <ZoomIn size={13} />
                    </button>
                    <button type="button" className="btn btn-ghost btn-xs" title="适应窗口 (0)" onClick={() => viewport.fitToWindow()}>
                      适应
                    </button>
                    <button type="button" className="btn btn-ghost btn-xs" title="原始像素 100% (1)" onClick={() => viewport.zoomActualSize()}>
                      1:1
                    </button>
                  </div>

                  <span className="img-wb-status-hint rs-truncate">{toolHint}</span>

                  <span className="img-wb-coords hide-narrow">
                    {cursorNorm && viewport.naturalSize.width > 0
                      ? `(${String(Math.round(cursorNorm.x * viewport.naturalSize.width))}, ${String(Math.round(cursorNorm.y * viewport.naturalSize.height))}) · ${(cursorNorm.x * 100).toFixed(1)}%, ${(cursorNorm.y * 100).toFixed(1)}%`
                      : `${String(viewport.naturalSize.width)}×${String(viewport.naturalSize.height)} px`}
                  </span>
                </div>
              </div>

              <InspectorPanel
                comments={comments}
                selectedComment={selectedComment}
                selectedSubIndex={selectedSubIndex}
                pendingMark={pendingMark}
                appendingMode={appendingMode}
                draftBody={draftBody}
                bodyInputRef={bodyInputRef}
                naturalSize={viewport.naturalSize}
                hiddenIds={hiddenIds}
                canDiscuss={canDiscuss}
                onSelectComment={(id) => {
                  setPendingMark(null);
                  setAppendingMode(false);
                  setSelectedId(id);
                  setSelectedSubIndex(0);
                }}
                onSelectSubIndex={setSelectedSubIndex}
                onDraftBodyChange={setDraftBody}
                onCommitEditor={commitSideEditor}
                onCancelPending={() => {
                  setPendingMark(null);
                  setAppendingMode(false);
                  setDraftBody("");
                }}
                onUpdateActiveMark={handleUpdateActiveMark}
                onStartAppendShape={() => {
                  setAppendingMode(true);
                  if (activeTool === "select" || activeTool === "pan") setActiveTool("rectangle");
                }}
                onCancelAppendShape={() => {
                  setAppendingMode(false);
                  setActiveTool("select");
                }}
                onRedrawSelected={() => {
                  if (!selectedComment || selectedComment.anchor.kind !== "image") return;
                  const prims = flattenMarkPrimitives(selectedComment.anchor.mark);
                  const idx = Math.min(selectedSubIndex, prims.length - 1);
                  const prim = prims[idx]!;
                  setRedrawTarget({ id: selectedComment.comment_id, subIndex: idx });
                  setActiveTool(prim.kind);
                  setDefaultColor(prim.style?.color ?? (prim.intent ? IMAGE_INTENT_DEFAULT_COLOR[prim.intent] : defaultColor));
                }}
                onDeleteSelected={() => {
                  if (!selectedComment) return;
                  onDeleteMarkComment(selectedComment.comment_id);
                  setSelectedId(null);
                  setAppendingMode(false);
                }}
                onFocusComment={(comment) => {
                  setPendingMark(null);
                  setSelectedId(comment.comment_id);
                  setSelectedSubIndex(0);
                  if (comment.anchor.kind === "image") {
                    viewport.focusBounds(markBounds(comment.anchor.mark));
                  }
                }}
                onToggleHidden={(id) => {
                  setHiddenIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  });
                }}
                onDiscussComment={onDiscussComment}
              />
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
