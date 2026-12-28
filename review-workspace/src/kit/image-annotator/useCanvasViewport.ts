import { useCallback, useEffect, useRef, useState } from "react";
import { clampUnit, type MarkBounds } from "../../core/image-mark-math";
import type { NormalizedPoint } from "../../core/types";

export type CanvasRotation = 0 | 90 | 180 | 270;

export const MIN_CANVAS_ZOOM = 0.1;
export const MAX_CANVAS_ZOOM = 8;

function clampZoom(value: number): number {
  return Math.max(MIN_CANVAS_ZOOM, Math.min(MAX_CANVAS_ZOOM, Number(value.toFixed(3))));
}

export interface CanvasViewportState {
  zoom: number;
  pan: { x: number; y: number };
  rotation: CanvasRotation;
  naturalSize: { width: number; height: number };
  viewportSize: { width: number; height: number };
  fitZoom: number;
}

export function useCanvasViewport(options: {
  open: boolean;
  assetKey: string | undefined;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  imgRef: React.RefObject<HTMLImageElement | null>;
  svgRef: React.RefObject<SVGSVGElement | null>;
}) {
  const { open, assetKey, viewportRef, imgRef, svgRef } = options;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<CanvasRotation>(0);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const initializedForAssetRef = useRef<string | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const rotationRef = useRef(rotation);
  const naturalRef = useRef(naturalSize);
  const viewportSizeRef = useRef(viewportSize);

  zoomRef.current = zoom;
  panRef.current = pan;
  rotationRef.current = rotation;
  naturalRef.current = naturalSize;
  viewportSizeRef.current = viewportSize;

  const computeFitZoom = useCallback(
    (nat: { width: number; height: number }, vp: { width: number; height: number }, rot: CanvasRotation) => {
      if (nat.width <= 0 || nat.height <= 0 || vp.width <= 0 || vp.height <= 0) return 1;
      const effW = rot % 180 === 0 ? nat.width : nat.height;
      const effH = rot % 180 === 0 ? nat.height : nat.width;
      const padX = Math.min(56, vp.width * 0.08);
      const padY = Math.min(56, vp.height * 0.08);
      const availW = Math.max(80, vp.width - padX);
      const availH = Math.max(80, vp.height - padY);
      return clampZoom(Math.min(availW / effW, availH / effH));
    },
    [],
  );

  const fitZoom = computeFitZoom(naturalSize, viewportSize, rotation);

  const fitToWindow = useCallback(
    (overrideNat?: { width: number; height: number }, overrideVp?: { width: number; height: number }, overrideRot?: CanvasRotation) => {
      const nat = overrideNat ?? naturalRef.current;
      const vp = overrideVp ?? viewportSizeRef.current;
      const rot = overrideRot ?? rotationRef.current;
      const next = computeFitZoom(nat, vp, rot);
      setZoom(next);
      setPan({ x: 0, y: 0 });
    },
    [computeFitZoom],
  );

  const fitToWidth = useCallback(() => {
    const nat = naturalRef.current;
    const vp = viewportSizeRef.current;
    const rot = rotationRef.current;
    if (nat.width <= 0 || vp.width <= 0) return;
    const effW = rot % 180 === 0 ? nat.width : nat.height;
    const next = clampZoom(Math.max(80, vp.width - 48) / effW);
    setZoom(next);
    setPan({ x: 0, y: 0 });
  }, []);

  const zoomActualSize = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const zoomAtPoint = useCallback((nextZoomRaw: number, clientX?: number, clientY?: number) => {
    const nextZoom = clampZoom(nextZoomRaw);
    const oldZoom = zoomRef.current;
    if (nextZoom === oldZoom) return;
    const vpEl = viewportRef.current;
    if (!vpEl || clientX === undefined || clientY === undefined) {
      setZoom(nextZoom);
      return;
    }
    const rect = vpEl.getBoundingClientRect();
    const relX = clientX - (rect.left + rect.width * 0.5);
    const relY = clientY - (rect.top + rect.height * 0.5);
    const curPan = panRef.current;
    const ratio = nextZoom / oldZoom;
    setZoom(nextZoom);
    setPan({
      x: relX - (relX - curPan.x) * ratio,
      y: relY - (relY - curPan.y) * ratio,
    });
  }, [viewportRef]);

  const zoomByStep = useCallback((factor: number, clientX?: number, clientY?: number) => {
    zoomAtPoint(zoomRef.current * factor, clientX, clientY);
  }, [zoomAtPoint]);

  const rotateBy = useCallback((delta: 90 | -90) => {
    const next = (((rotationRef.current + delta) % 360) + 360) % 360 as CanvasRotation;
    setRotation(next);
    const nextFit = computeFitZoom(naturalRef.current, viewportSizeRef.current, next);
    setZoom(nextFit);
    setPan({ x: 0, y: 0 });
  }, [computeFitZoom]);

  const focusBounds = useCallback((bounds: MarkBounds) => {
    const nat = naturalRef.current;
    const vp = viewportSizeRef.current;
    const rot = rotationRef.current;
    if (nat.width <= 0 || nat.height <= 0 || vp.width <= 0 || vp.height <= 0) return;
    const bw = Math.max(0.06, bounds.width) * nat.width;
    const bh = Math.max(0.06, bounds.height) * nat.height;
    const effBw = rot % 180 === 0 ? bw : bh;
    const effBh = rot % 180 === 0 ? bh : bw;
    const currentFit = computeFitZoom(nat, vp, rot);
    const targetZoom = clampZoom(Math.max(currentFit, Math.min(4, Math.min((vp.width * 0.48) / effBw, (vp.height * 0.48) / effBh))));
    const lx = (bounds.x + bounds.width * 0.5 - 0.5) * nat.width;
    const ly = (bounds.y + bounds.height * 0.5 - 0.5) * nat.height;
    let rx = lx;
    let ry = ly;
    if (rot === 90) { rx = -ly; ry = lx; }
    else if (rot === 180) { rx = -lx; ry = -ly; }
    else if (rot === 270) { rx = ly; ry = -lx; }
    setZoom(targetZoom);
    setPan({ x: -rx * targetZoom, y: -ry * targetZoom });
  }, [computeFitZoom]);

  const measure = useCallback(() => {
    const img = imgRef.current;
    const vp = viewportRef.current;
    const nextVp = vp ? { width: vp.clientWidth, height: vp.clientHeight } : viewportSizeRef.current;
    if (vp && (nextVp.width !== viewportSizeRef.current.width || nextVp.height !== viewportSizeRef.current.height)) {
      setViewportSize(nextVp);
    }
    if (!img) return;
    // Support both natural high-res images and test fixtures overriding inline width/height on a 1x1 PNG.
    const styledW = img.style.width ? img.clientWidth : 0;
    const styledH = img.style.height ? img.clientHeight : 0;
    const width = styledW || img.naturalWidth || img.clientWidth || 200;
    const height = styledH || img.naturalHeight || img.clientHeight || 200;
    const nextNat = { width, height };
    if (width !== naturalRef.current.width || height !== naturalRef.current.height) {
      setNaturalSize(nextNat);
    }
    if (assetKey && initializedForAssetRef.current !== assetKey && nextVp.width > 0 && nextVp.height > 0 && width > 0 && height > 0) {
      initializedForAssetRef.current = assetKey;
      const initialFit = computeFitZoom(nextNat, nextVp, 0);
      setZoom(Math.min(initialFit, 2));
      setPan({ x: 0, y: 0 });
      setRotation(0);
    }
  }, [assetKey, computeFitZoom, imgRef, viewportRef]);

  useEffect(() => {
    if (!open) {
      initializedForAssetRef.current = null;
      return;
    }
    const vp = viewportRef.current;
    const img = imgRef.current;
    const ro = new ResizeObserver(() => measure());
    if (vp) ro.observe(vp);
    if (img) ro.observe(img);
    measure();
    return () => ro.disconnect();
  }, [open, assetKey, measure, viewportRef, imgRef]);

  const clientToNormalized = useCallback((clientX: number, clientY: number): NormalizedPoint => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const rot = rotationRef.current;
    if (rot === 0) {
      return {
        x: clampUnit((clientX - rect.left) / Math.max(1, rect.width)),
        y: clampUnit((clientY - rect.top) / Math.max(1, rect.height)),
      };
    }
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const curZoom = Math.max(0.01, zoomRef.current);
    const ux = dx / curZoom;
    const uy = dy / curZoom;
    let lx = ux;
    let ly = uy;
    if (rot === 90) { lx = uy; ly = -ux; }
    else if (rot === 180) { lx = -ux; ly = -uy; }
    else if (rot === 270) { lx = -uy; ly = ux; }
    const nat = naturalRef.current;
    const w = Math.max(1, nat.width);
    const h = Math.max(1, nat.height);
    return {
      x: clampUnit((lx + w * 0.5) / w),
      y: clampUnit((ly + h * 0.5) / h),
    };
  }, [svgRef]);

  return {
    zoom,
    pan,
    rotation,
    naturalSize,
    viewportSize,
    fitZoom,
    setPan,
    setZoom,
    fitToWindow,
    fitToWidth,
    zoomActualSize,
    zoomAtPoint,
    zoomByStep,
    rotateBy,
    focusBounds,
    measure,
    clientToNormalized,
  };
}
