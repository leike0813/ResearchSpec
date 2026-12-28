import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import { storageGet, storageSet } from "../../core/storage";
import { useV2Store, type ReadingPoint } from "./store";

export function isPoint(value: unknown): value is ReadingPoint {
  const p = value as ReadingPoint;
  return !!p && typeof p.block === "string" && typeof p.before === "boolean" &&
    Number.isFinite(p.offset) && p.offset >= 0 && p.offset <= 1 &&
    Number.isFinite(p.viewport) && p.viewport >= 0 && p.viewport <= 1;
}

export function useReading(scroll: RefObject<HTMLElement | null>, paper: RefObject<HTMLElement | null>,
  getBlock: (id: string) => HTMLElement | null) {
  const workspace = useV2Store(s => s.workspace);
  const pdfVisible = useV2Store(s => s.pdfVisible);
  const current = useRef<ReadingPoint | null>(null);
  const key = workspace ? "researchspec:reading:" + JSON.stringify([workspace.workspace_id, workspace.snapshot_id]) + (pdfVisible ? ":pdf" : "") : "";
  const navigate = useRef<(point: ReadingPoint, focus: boolean, jump: boolean) => void>(() => {});

  useLayoutEffect(() => {
    const sc = scroll.current;
    const sheet = paper.current;
    const { indexes } = useV2Store.getState();
    if (!sc || !sheet || !indexes) return;
    let frame = 0;
    let timer = 0;
    let pending: ReadingPoint | null = null;
    let rightSide = Boolean(workspace?.document.comparison);
    const onPoint = (event: Event) => {
      const side = event.target instanceof Element && event.target.closest(".compare-side");
      if (side) rightSide = side.matches(":last-child");
    };
    let moved = false;
    const save = () => {
      if (!current.current) return;
      storageSet(key, JSON.stringify(current.current));
      if (moved) useV2Store.getState().savePoint(current.current);
      moved = false;
    };
    const measure = () => {
      frame = 0;
      if (pending || !sc.clientHeight) return;
      const box = sc.getBoundingClientRect();
      const page = sheet.getBoundingClientRect();
      const range = sc.scrollHeight - sc.clientHeight;
      const readPercent = range > 0 ? Math.round(sc.scrollTop * 100 / range) : 100;
      // Hit-test a fixed set of points, independent of document length.
      for (const y of [0.23, 0.28, 0.18, 0.4, 0.55, 0.1, 0.75]) {
        for (const x of rightSide ? [0.75, 0.25, 0.5] : [0.25, 0.75, 0.5]) {
          const top = box.top + sc.clientHeight * y;
          const node = document.elementFromPoint(pdfVisible ? box.left + sc.clientWidth * x : page.left + page.width * x, top)?.closest<HTMLElement>(pdfVisible ? ".pdf-page" : "[data-block-wrap]");
          const block = node?.dataset.blockWrap;
          if (!node || !block || !sheet.contains(node)) continue;
          const rect = node.getBoundingClientRect();
          current.current = { block, before: indexes.before.has(block), viewport: y,
            offset: Math.max(0, Math.min(1, (top - rect.top) / Math.max(1, rect.height))) };
          const currentSectionId = indexes.sections.get(block) ?? null;
          const state = useV2Store.getState();
          const pageNumber = indexes.pdfPages.get(block);
          if (pageNumber && pageNumber !== state.pdfPage) useV2Store.setState({ pdfPage: pageNumber });
          if (state.readPercent !== readPercent || state.currentSectionId !== currentSectionId)
            useV2Store.setState({ readPercent, currentSectionId });
          clearTimeout(timer);
          timer = window.setTimeout(save, 300);
          return;
        }
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const restore = (point: ReadingPoint, focus = false, jump = false) => {
      pending = point;
      rightSide = workspace?.document.comparison ? !point.before : point.before;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (pending !== point) return;
        pending = null;
        const node = getBlock(point.block);
        if (node && node.getClientRects().length) {
          const target = jump ? node.querySelector(".discussion-quote, mark.active, .search-hit") ?? node : node;
          const rect = target.getBoundingClientRect();
          if (pdfVisible && jump && target !== node) sc.scrollLeft += rect.left + rect.width / 2 - sc.getBoundingClientRect().left - sc.clientWidth / 2;
          sc.scrollTop += rect.top + point.offset * rect.height - sc.getBoundingClientRect().top - point.viewport * sc.clientHeight;
          if (focus) (node.matches(".obj, .pdf-page") ? node : node.querySelector<HTMLElement>("[data-text-target]"))?.focus({ preventScroll: true });
        }
        measure();
      });
    };
    navigate.current = restore;
    current.current = null;
    sc.scrollTop = 0;
    try {
      const saved: unknown = JSON.parse(storageGet(key).value ?? "null");
      if (isPoint(saved) && indexes.blockMap.has(saved.block) && indexes.before.has(saved.block) === saved.before) restore(saved);
    } catch { /* Ignore damaged local preferences. */ }
    const cancel = () => { pending = null; cancelAnimationFrame(frame); frame = 0; schedule(); };
    const resize = new ResizeObserver(() => {
      if (pending) return;
      if (current.current && sc.scrollTop > 0) restore(current.current);
      else schedule();
    });
    resize.observe(sc);
    resize.observe(sheet);
    const onScroll = () => { moved = true; schedule(); };
    sc.addEventListener("scroll", onScroll);
    sc.addEventListener("wheel", cancel);
    sc.addEventListener("pointerdown", onPoint);
    sc.addEventListener("focusin", onPoint);
    sc.addEventListener("pointerdown", cancel);
    sc.addEventListener("keydown", cancel);
    window.addEventListener("pagehide", save);
    return () => {
      resize.disconnect();
      sc.removeEventListener("scroll", onScroll);
      sc.removeEventListener("wheel", cancel);
      sc.removeEventListener("pointerdown", onPoint);
      sc.removeEventListener("focusin", onPoint);
      sc.removeEventListener("pointerdown", cancel);
      sc.removeEventListener("keydown", cancel);
      window.removeEventListener("pagehide", save);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      save();
    };
  }, [workspace, key, pdfVisible, getBlock, paper, scroll]);

  const go = useCallback((block: string, focus = false, point?: ReadingPoint, back = false) => {
    const state = useV2Store.getState();
    if (!state.indexes?.blockMap.has(block)) return;
    const before = state.indexes.before.has(block);
    if (!back && current.current) state.pushScrollStop(current.current);
    if (state.workspace?.document.pdf) {
      const page = state.indexes.pdfPages.get(block);
      useV2Store.setState({ pdfPage: page ?? 1, pdfVisible: Boolean(page) });
      if (state.pdfVisible !== Boolean(page)) {
        requestAnimationFrame(() => navigate.current(point ?? { block, before, offset: 0, viewport: 0.12 }, focus, !point));
        return;
      }
    }
    if (before) state.setShowComparison(true);
    if (!getBlock(block)) state.setOnlyChangedDiffs(false);
    if (state.tocFolded) state.setTocFolded(false);
    navigate.current(point ?? { block, before, offset: 0, viewport: 0.23 }, focus, !point);
  }, [getBlock]);
  const restorePoint = useV2Store(state => state.restorePoint);
  useLayoutEffect(() => {
    if (!restorePoint) return;
    useV2Store.setState({ restorePoint: undefined });
    go(restorePoint.block, false, restorePoint, true);
  }, [go, restorePoint]);
  return { key, current, go };
}
