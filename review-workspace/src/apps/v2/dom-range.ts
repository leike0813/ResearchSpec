import { isFlowInlineAtomic } from "../../core/flow-anchor";
import type { ReviewBlock, TextAnchor } from "../../core/types";

export function rangeOffset(target: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(target);
  range.setEnd(node, offset);
  return range.toString().length;
}

export function pointAtOffset(target: HTMLElement, offset: number): { node: Node; offset: number } {
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, Number(offset) || 0);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const len = node.nodeValue?.length ?? 0;
    if (remaining <= len) return { node, offset: remaining };
    remaining -= len;
  }
  return { node: target, offset: target.childNodes.length };
}

export function rangeForOffsets(target: HTMLElement, start: number, end: number): Range {
  const first = pointAtOffset(target, start);
  const last = pointAtOffset(target, end);
  const range = document.createRange();
  range.setStart(first.node, first.offset);
  range.setEnd(last.node, last.offset);
  return range;
}

export function rangeForTextAnchor(
  getBlockWrap: (blockId: string) => HTMLElement | null,
  blockMap: ReadonlyMap<string, ReviewBlock>,
  anchor: TextAnchor,
): Range | null {
  const startBlock = blockMap.get(anchor.block_id);
  const endBlockId = anchor.end_block_id ?? anchor.block_id;
  const endBlock = blockMap.get(endBlockId);
  const startWrap = getBlockWrap(anchor.block_id);
  const endWrap = getBlockWrap(endBlockId);
  if (!startBlock || !endBlock || !startWrap || !endWrap) return null;

  const range = document.createRange();
  if (isFlowInlineAtomic(startBlock)) {
    range.setStartBefore(startWrap);
  } else {
    const startTarget = startWrap.querySelector<HTMLElement>("[data-text-target]");
    if (!startTarget) return null;
    const p = pointAtOffset(startTarget, anchor.start);
    range.setStart(p.node, p.offset);
  }

  if (isFlowInlineAtomic(endBlock)) {
    range.setEndAfter(endWrap);
  } else {
    const endTarget = endWrap.querySelector<HTMLElement>("[data-text-target]");
    if (!endTarget) return null;
    const p = pointAtOffset(endTarget, anchor.end);
    range.setEnd(p.node, p.offset);
  }
  return range;
}

/** Keep the moving end near the action, even when the other end is off screen. */
export function selectionRect(range: Range, reader: HTMLElement, backwards: boolean, touch: boolean): DOMRect | null {
  const bounds = reader.getBoundingClientRect();
  const view = window.visualViewport;
  const left = Math.max(bounds.left, view?.offsetLeft ?? 0);
  const top = Math.max(bounds.top, view?.offsetTop ?? 0);
  const right = Math.min(bounds.right, (view?.offsetLeft ?? 0) + (view?.width ?? innerWidth));
  const bottom = Math.min(bounds.bottom, (view?.offsetTop ?? 0) + (view?.height ?? innerHeight));
  if (!touch) {
    // The caret gives the logical edge even in mixed left-to-right and right-to-left runs.
    const caret = range.cloneRange();
    caret.collapse(backwards);
    const edge = caret.getBoundingClientRect();
    if (edge.height && edge.left >= left && edge.left < right && edge.top >= top && edge.bottom <= bottom) {
      return new DOMRect(edge.left, edge.top, 1, edge.height);
    }
  }
  const fragments = range.getClientRects();
  for (let n = 0; n < fragments.length; n++) {
    const rect = fragments[backwards ? n : fragments.length - 1 - n]!;
    const y = Math.max(rect.top, top);
    const h = Math.min(rect.bottom, bottom) - y;
    if (h <= 0 || rect.width <= 0 || rect.right <= left || rect.left >= right) continue;
    // Dock opposite native touch handles and the system selection menu.
    if (touch) return new DOMRect((left + right) / 2, y < (top + bottom) / 2 ? bottom - 2 : top + 1, 1, 1);
    const x = backwards ? Math.max(left, rect.left) : Math.min(right, rect.right);
    return new DOMRect(x, y, 1, h);
  }
  return null;
}

export function caretRect(target: HTMLElement, offset: number, end: boolean): DOMRect {
  const position = pointAtOffset(target, offset);
  const range = document.createRange();
  range.setStart(position.node, position.offset);
  range.setEnd(position.node, position.offset);
  let rect = range.getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) {
    const textLen = target.textContent?.length ?? 0;
    const from = end ? Math.max(0, offset - 1) : offset;
    const to = end ? offset : Math.min(textLen, offset + 1);
    rect = rangeForOffsets(target, from, to).getBoundingClientRect();
  }
  if (!rect || (!rect.width && !rect.height)) rect = target.getBoundingClientRect();
  return rect;
}

export function caretRectForEndpoint(
  getBlockWrap: (blockId: string) => HTMLElement | null,
  blockMap: ReadonlyMap<string, ReviewBlock>,
  blockId: string,
  offset: number,
  end: boolean,
): DOMRect | null {
  const block = blockMap.get(blockId);
  const wrap = getBlockWrap(blockId);
  if (!block || !wrap) return null;
  if (isFlowInlineAtomic(block)) {
    return wrap.getBoundingClientRect();
  }
  const target = wrap.querySelector<HTMLElement>("[data-text-target]");
  if (!target) return wrap.getBoundingClientRect();
  return caretRect(target, offset, end);
}

interface CaretPositionCompat {
  offsetNode: Node;
  offset: number;
}

function caretAtClientPoint(x: number, y: number): { container: Node; offset: number } | null {
  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => CaretPositionCompat | null;
  };
  if (doc.caretRangeFromPoint) {
    const r = doc.caretRangeFromPoint(x, y);
    if (r) return { container: r.startContainer, offset: r.startOffset };
  } else if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(x, y);
    if (pos) return { container: pos.offsetNode, offset: pos.offset };
  }
  return null;
}

export function offsetAtPoint(target: HTMLElement, blockTextLength: number, clientX: number, clientY: number): number | null {
  const rect = target.getBoundingClientRect();
  if (clientY <= rect.top) return 0;
  if (clientY >= rect.bottom) return blockTextLength;
  const x = Math.max(rect.left + 1, Math.min(rect.right - 1, clientX));
  const y = Math.max(rect.top + 1, Math.min(rect.bottom - 1, clientY));
  const caret = caretAtClientPoint(x, y);
  if (caret && target.contains(caret.container)) {
    return rangeOffset(target, caret.container, caret.offset);
  }
  if (clientX <= rect.left) return 0;
  if (clientX >= rect.right) return blockTextLength;
  return null;
}

/** Map a viewport pointer coordinate onto a { blockId, offset } within a flow group. */
export function flowPointFromClient(
  getBlockWrap: (blockId: string) => HTMLElement | null,
  group: readonly ReviewBlock[],
  clientX: number,
  clientY: number,
): { blockId: string; offset: number } | null {
  if (group.length === 0) return null;
  const firstWrap = getBlockWrap(group[0]!.id);
  const flowHost = firstWrap?.parentElement;
  if (flowHost) {
    const hostRect = flowHost.getBoundingClientRect();
    if (clientY < hostRect.top) return { blockId: group[0]!.id, offset: 0 };
    if (clientY > hostRect.bottom) {
      const last = group[group.length - 1]!;
      return { blockId: last.id, offset: last.text.length };
    }
  }

  const hitEl = document.elementFromPoint(clientX, clientY);
  const hitWrap = hitEl?.closest<HTMLElement>("[data-block-wrap]");
  if (hitWrap) {
    const hitId = hitWrap.dataset.blockId ?? "";
    const hitBlock = group.find((b) => b.id === hitId);
    if (hitBlock) {
      if (isFlowInlineAtomic(hitBlock)) {
        const rect = hitWrap.getBoundingClientRect();
        const mid = rect.left + rect.width / 2;
        return { blockId: hitBlock.id, offset: clientX < mid ? 0 : hitBlock.text.length };
      }
      const target = hitWrap.querySelector<HTMLElement>("[data-text-target]");
      if (target) {
        const caret = caretAtClientPoint(clientX, clientY);
        if (caret && target.contains(caret.container)) {
          return { blockId: hitBlock.id, offset: rangeOffset(target, caret.container, caret.offset) };
        }
        const off = offsetAtPoint(target, hitBlock.text.length, clientX, clientY);
        if (off !== null) return { blockId: hitBlock.id, offset: off };
      }
    }
  }

  // Fallback for single-block or pointer slightly outside inline text span
  if (group.length === 1) {
    const only = group[0]!;
    const target = firstWrap?.querySelector<HTMLElement>("[data-text-target]");
    if (target) {
      const off = offsetAtPoint(target, only.text.length, clientX, clientY);
      if (off !== null) return { blockId: only.id, offset: off };
    }
  }
  return null;
}

export function setCssHighlightRange(name: string, range: Range | null): void {
  const cssObj = window.CSS as unknown as { highlights?: Map<string, unknown> } | undefined;
  const HighlightCtor = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
  if (!cssObj?.highlights) return;
  if (!range || !HighlightCtor) {
    cssObj.highlights.delete(name);
    return;
  }
  cssObj.highlights.set(name, new HighlightCtor(range));
}
