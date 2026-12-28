import { useCallback, useEffect, useState } from "react";
import { getFlowGroup, makeFlowTextAnchor, stepFlowBoundary } from "../../core/flow-anchor";
import { caretRectForEndpoint, flowPointFromClient, rangeForTextAnchor, setCssHighlightRange } from "./dom-range";
import { useV2Store } from "./store";

interface RangeHandlesProps {
  multiParagraph: boolean;
  getBlockWrap(blockId: string): HTMLElement | null;
  scrollContainer: HTMLElement | null;
}

export function RangeHandles({ getBlockWrap, scrollContainer, multiParagraph }: RangeHandlesProps) {
  const composer = useV2Store((s) => s.composer);
  const workspace = useV2Store((s) => s.workspace);
  const indexes = useV2Store((s) => s.indexes);
  const setComposerAnchor = useV2Store((s) => s.setComposerAnchor);

  const [rects, setRects] = useState<{ start: DOMRect; end: DOMRect } | null>(null);
  const [dragging, setDragging] = useState<boolean>(false);

  const anchor = composer && !composer.reselecting && composer.anchor.kind === "text" ? composer.anchor : null;

  const syncGeometry = useCallback(() => {
    if (!anchor || !indexes) {
      setRects(null);
      setCssHighlightRange("review-range", null);
      return;
    }
    try {
      const range = rangeForTextAnchor(getBlockWrap, indexes.blockMap, anchor);
      setCssHighlightRange("review-range", range);
      if (multiParagraph) {
        setRects(null);
        return;
      }
      const startRect = caretRectForEndpoint(getBlockWrap, indexes.blockMap, anchor.block_id, anchor.start, false);
      const endRect = caretRectForEndpoint(
        getBlockWrap,
        indexes.blockMap,
        anchor.end_block_id ?? anchor.block_id,
        anchor.end,
        true,
      );
      if (startRect && endRect) setRects({ start: startRect, end: endRect });
      else setRects(null);
    } catch {
      setRects(null);
    }
  }, [anchor, indexes, getBlockWrap, multiParagraph]);

  useEffect(() => {
    syncGeometry();
  }, [syncGeometry]);

  useEffect(() => {
    if (!anchor) return;
    const onScrollOrResize = () => syncGeometry();
    scrollContainer?.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      scrollContainer?.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [anchor, scrollContainer, syncGeometry]);

  const startHandleDrag = (endpoint: "start" | "end", event: React.PointerEvent<HTMLButtonElement>) => {
    if (!anchor || !workspace) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.focus({ preventScroll: true });
    if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
    const pointerId = event.pointerId;
    setDragging(true);
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const st = useV2Store.getState();
      const currAnchor = st.composer?.anchor;
      const ws = st.workspace;
      if (!currAnchor || currAnchor.kind !== "text" || !ws) return;
      const group = getFlowGroup(ws.document.blocks, currAnchor.block_id);
      const mapped = flowPointFromClient(getBlockWrap, group, ev.clientX, ev.clientY);
      if (!mapped) return;
      ev.preventDefault();
      const startBlockId = endpoint === "start" ? mapped.blockId : currAnchor.block_id;
      const startOffset = endpoint === "start" ? mapped.offset : currAnchor.start;
      const endBlockId = endpoint === "end" ? mapped.blockId : (currAnchor.end_block_id ?? currAnchor.block_id);
      const endOffset = endpoint === "end" ? mapped.offset : currAnchor.end;
      const sIdx = group.findIndex((b) => b.id === startBlockId);
      const eIdx = group.findIndex((b) => b.id === endBlockId);
      if (sIdx < 0 || eIdx < sIdx || (sIdx === eIdx && startOffset >= endOffset)) return;
      const next = makeFlowTextAnchor(ws.document.blocks, startBlockId, startOffset, endBlockId, endOffset, ws.snapshot_id);
      if (
        next &&
        (next.block_id !== currAnchor.block_id ||
          next.end_block_id !== currAnchor.end_block_id ||
          next.start !== currAnchor.start ||
          next.end !== currAnchor.end)
      ) {
        setComposerAnchor(next, false);
      }
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      setDragging(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleKeyDown = (endpoint: "start" | "end", event: React.KeyboardEvent) => {
    if (!anchor || !workspace) return;
    const action =
      event.key === "ArrowLeft"
        ? "prev"
        : event.key === "ArrowRight"
          ? "next"
          : event.key === "Home"
            ? "home"
            : event.key === "End"
              ? "end"
              : null;
    if (!action) return;
    event.preventDefault();
    const next = stepFlowBoundary(workspace.document.blocks, anchor, endpoint, action, workspace.snapshot_id);
    if (next) setComposerAnchor(next, false);
  };

  if (!anchor || multiParagraph || !workspace || !indexes || !rects) {
    return <div id="range-handles" className="range-handles" hidden />;
  }

  const endBlock = indexes.blockMap.get(anchor.end_block_id ?? anchor.block_id);

  return (
    <div id="range-handles" className={`range-handles${dragging ? " dragging" : ""}`} aria-label="批注范围端点">
      <button
        id="range-start"
        role="slider"
        type="button"
        className="range-handle range-start"
        aria-label="调整批注起点"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, anchor.end - 1)}
        aria-valuenow={anchor.start}
        aria-valuetext={String(anchor.start + 1)}
        style={{
          left: `${rects.start.left}px`,
          top: `${rects.start.top}px`,
          height: `${Math.max(18, rects.start.height)}px`,
        }}
        onPointerDown={(event) => startHandleDrag("start", event)}
        onKeyDown={(event) => handleKeyDown("start", event)}
      >
        <span aria-hidden="true" />
      </button>

      <button
        id="range-end"
        role="slider"
        type="button"
        className="range-handle range-end"
        aria-label="调整批注终点"
        aria-valuemin={anchor.start + 1}
        aria-valuemax={endBlock?.text.length ?? anchor.end}
        aria-valuenow={anchor.end}
        aria-valuetext={String(anchor.end)}
        style={{
          left: `${rects.end.right}px`,
          top: `${rects.end.top}px`,
          height: `${Math.max(18, rects.end.height)}px`,
        }}
        onPointerDown={(event) => startHandleDrag("end", event)}
        onKeyDown={(event) => handleKeyDown("end", event)}
      >
        <span aria-hidden="true" />
      </button>
    </div>
  );
}
