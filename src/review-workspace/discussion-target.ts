import type { ReviewWorkspaceItem } from "./contracts.js";
import { checkTextAnchorSpan, documentSide, getFlowGroup, type SpanBlock, type SpanDocument, type TextSpanAnchor } from "./flow-span.js";
import {
  describeSpatialRegion,
  extractOverlappingPdfText,
  IMAGE_INTENT_LABELS,
  markIntent,
  type ImageMark,
} from "./image-mark-contract.js";
import type { PdfPage } from "./pdf-contract.js";

export const MAX_DISCUSSION_TARGETS = 4;
export const MAX_DISCUSSION_NOTES = 12000;
export const MAX_DISCUSSION_QUESTION = 4000;

export const MAX_REVISION_TEXT = 2000;
export const MAX_REVISION_NOTE = 500;
export interface RevisionStatus {
  id: string;
  turn_id: string;
  status: "waiting" | "executing" | "verified" | "rejected" | "blocked" | "cancelled" | "expired" | "published";
}

export function revisionPending(status?: RevisionStatus["status"]) {
  return status === "waiting" || status === "executing";
}

export function revisionSource(doc: {
  blocks: { id: string; kind: string; source_path: string | null }[];
  comparison?: { base_path: string };
  pdf?: { pages: { text_ids: string[] }[] };
}, anchor: DiscussionTarget & { exact_quote: string }) {
  if (anchor.kind === "image" || (anchor.kind === "text" && anchor.end_block_id) ||
      !anchor.exact_quote.trim() || anchor.exact_quote.length > MAX_REVISION_TEXT) return;
  const block = doc.blocks.find(b => b.id === anchor.block_id);
  const source = block?.source_path;
  if (!source || block.kind === "image" || source === doc.comparison?.base_path ||
      /\.pdf$/i.test(source) || doc.pdf?.pages.some(page => page.text_ids.includes(anchor.block_id))) return;
  return source;
}

type Position = DiscussionTarget & { snapshot_id: string; mark?: unknown };

// Prefix and suffix describe the surrounding text, not the position.
export function sameDiscussionPosition(a: Position, b: Position) {
  if (a.kind !== b.kind || a.snapshot_id !== b.snapshot_id || a.block_id !== b.block_id) return false;
  if (a.kind === "text" && b.kind === "text")
    return a.end_block_id === b.end_block_id && a.start === b.start && a.end === b.end;
  if (a.kind === "image" && b.kind === "image") return JSON.stringify(a.mark) === JSON.stringify(b.mark);
  return true;
}

type DiscussionTarget =
  | ({ kind: "text" } & TextSpanAnchor)
  | { kind: "whole"; block_id: string }
  | { kind: "image"; block_id: string; mark?: ImageMark };

function buildImageMarkSummary(
  doc: SpanDocument & { blocks: SpanBlock[]; pdf?: { pages: readonly PdfPage[] } },
  target: Extract<DiscussionTarget, { kind: "image" }>,
): string | undefined {
  if (!target.mark) return undefined;
  const spatial = describeSpatialRegion(target.mark);
  const intent = markIntent(target.mark);
  const parts: string[] = [];
  if (intent) parts.push(`[${IMAGE_INTENT_LABELS[intent]}]`);
  parts.push(spatial.summary_zh);
  const page = doc.pdf?.pages.find((p) => p.image_id === target.block_id);
  if (page) {
    const blocksById = new Map(doc.blocks.map((b) => [b.id, b]));
    const pdfText = extractOverlappingPdfText(target.mark, page, blocksById, 320);
    if (pdfText) parts.push(`框选区域 PDF 文字：「${pdfText}」`);
  }
  return parts.join(" ");
}

// The browser preview and the coordinator event must quote the same frozen paragraphs.
export function discussionContext(
  doc: SpanDocument & { blocks: SpanBlock[]; pdf?: { pages: readonly PdfPage[] } },
  target: DiscussionTarget,
) {
  const index = doc.blocks.findIndex(block => block.id === target.block_id);
  if (index < 0) throw new Error("Unknown discussion target");
  let paragraph: string;
  if (target.kind === "text") {
    const checked = checkTextAnchorSpan(doc.blocks, target, { allowAdjacentParagraphs: true, document: doc });
    if (!checked.ok) throw new Error(checked.error);
    paragraph = checked.span.paragraph;
  } else {
    paragraph = getFlowGroup(doc.blocks, target.block_id).map(block => block.text).join("");
  }
  const imageSummary = target.kind === "image" ? buildImageMarkSummary(doc, target) : undefined;
  const extra = imageSummary ? { image_mark_summary: imageSummary } : {};
  if (doc.pdf) {
    const page = doc.pdf.pages.find(p => p.image_id === target.block_id || p.text_ids.includes(target.block_id));
    if (!page) return { paragraph, side: "LaTeX", label: "源稿", ...extra };
    const endId = target.kind === "text" && target.end_block_id;
    const end = endId && doc.pdf.pages.find(p => p.text_ids.includes(endId));
    const range = end && end !== page ? String(page.number) + "–" + String(end.number) : String(page.number);
    return { paragraph, side: "PDF", label: "第 " + range + " 页", page: page.number, ...(end && end !== page ? { end_page: end.number } : {}), ...extra };
  }
  const side = documentSide(doc, target.block_id);
  let heading = index;
  while (heading >= 0 && doc.blocks[heading]?.kind !== "heading") heading--;
  return { paragraph, side, label: doc.blocks[heading]?.text.slice(0, 240) || "正文", ...extra };
}

export function resolveAgentLocation(
  item: ReviewWorkspaceItem,
  workspace: { document: { blocks: SpanBlock[] } },
  indexes: {
    locations: ReadonlyMap<string, { block_id: string; start: number; end: number }>;
    blockMap: ReadonlyMap<string, SpanBlock>;
  },
): { blockId: string; start: number; end: number } | null {
  const explicit = indexes.locations.get(item.item_id);
  if (explicit) return { blockId: explicit.block_id, start: explicit.start, end: explicit.end };
  const target = item.target;
  if (target.kind === "quote") {
    const quoted = indexes.blockMap.get(target.block_id);
    if (!quoted) return null;
    const start = quoted.text.indexOf(target.exact_quote);
    if (start === -1) return null;
    return { blockId: quoted.id, start, end: start + target.exact_quote.length };
  }
  if (target.kind === "block") {
    const block = indexes.blockMap.get(target.block_id);
    return block ? { blockId: block.id, start: 0, end: block.text.length } : null;
  }
  if (target.kind === "section") {
    const heading = workspace.document.blocks.find((candidate) => candidate.kind === "heading" && candidate.text === target.heading);
    return heading ? { blockId: heading.id, start: 0, end: heading.text.length } : null;
  }
  return null;
}
