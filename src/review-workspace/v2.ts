import { isDeepStrictEqual } from "node:util";
import { z } from "zod";

import {
  ReviewDispositionSchema,
  ReviewWorkspaceAdapterSchema,
  ReviewWorkspaceDecisionSchema,
  ReviewWorkspaceItemSchema,
} from "./contracts.js";

const Id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);
const Hash = z.string().regex(/^[a-f0-9]{64}$/);
const NonEmpty = z.string().trim().min(1);
const RelativePath = z.string().min(1).refine((value) => !value.startsWith("/") && !value.split(/[\\/]/).includes(".."));
const NonNegativeInteger = z.number().int().nonnegative();

export const MAX_REVIEW_MATH_TEX_LENGTH = 8 * 1024;
export const MAX_REVIEW_MATHML_LENGTH = 64 * 1024;
const reviewMathmlTags = new Set([
  "math", "semantics", "annotation", "mrow", "mi", "mn", "mo", "mtext", "mspace",
  "mfrac", "msqrt", "mroot", "msub", "msup", "msubsup", "munder", "mover", "munderover",
  "mtable", "mtr", "mtd", "mstyle", "mpadded", "mphantom", "menclose", "mmultiscripts",
  "mprescripts", "none", "mathchoice", "ms", "mfenced", "maction",
]);
const unsafeReviewMathmlAttributes = new Set(["href", "src", "srcset", "style", "action", "formaction", "xlink:href", "xml:base"]);

/** Accept only a bounded, inert MathML tree, without the KaTeX HTML wrapper. */
export function isSafeReviewMathml(value: string): boolean {
  if (value.length === 0 || value.length > MAX_REVIEW_MATHML_LENGTH || !value.startsWith("<math") || !value.endsWith("</math>")) return false;
  if (!/^<math[\s>]/.test(value) || value.match(/<math[\s>]/g)?.length !== 1 || value.match(/<\/math>/g)?.length !== 1) return false;
  if (/<!--|<![A-Z]|<[?]/i.test(value)) return false;
  const tags = value.match(/<[^>]*>/g) ?? [];
  if (tags.length > 2048) return false;
  for (const tag of tags) {
    const closing = /^<\/([A-Za-z][A-Za-z0-9-]*)>$/.exec(tag);
    if (closing) {
      if (!reviewMathmlTags.has(closing[1] ?? "")) return false;
      continue;
    }
    const match = /^<([A-Za-z][A-Za-z0-9-]*)([^>]*)>$/.exec(tag);
    if (!match || !reviewMathmlTags.has(match[1] ?? "")) return false;
    const attributes = (match[2] ?? "").replace(/=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/g, "=");
    for (const name of attributes.match(/[^\s=/>]+/g) ?? []) {
      const normalized = name.toLowerCase();
      if (normalized.startsWith("on") || unsafeReviewMathmlAttributes.has(normalized)) return false;
    }
  }
  return true;
}

export const ReviewBlockKindSchema = z.enum([
  "heading", "paragraph", "table-cell", "footnote", "bibliography", "code", "raw-source", "formula", "image", "citation",
]);
const MarkSchema = z.enum(["strong", "emphasis", "code", "link", "subscript", "superscript"]);
export const ReviewBlockSchema = z.strictObject({
  id: Id,
  kind: ReviewBlockKindSchema,
  text: z.string(),
  runs: z.array(z.strictObject({ text: z.string(), marks: z.array(MarkSchema) })).default([]),
  level: z.number().int().min(1).max(6).nullable(),
  source_path: RelativePath.nullable(),
  resource_id: Id.nullable(),
  note: z.string().nullable(),
  flow: NonNegativeInteger.optional(),
  table: z.strictObject({
    id: NonNegativeInteger,
    row: NonNegativeInteger,
    column: NonNegativeInteger,
    header: z.boolean(),
    rowspan: z.number().int().min(1).max(1000).optional(),
    colspan: z.number().int().min(1).max(1000).optional(),
  }).optional(),
  display: z.boolean().optional(),
  mathml: z.string().max(MAX_REVIEW_MATHML_LENGTH).optional(),
}).superRefine((block, context) => {
  if (block.runs.length > 0 && block.runs.map((run) => run.text).join("") !== block.text) {
    context.addIssue({ code: "custom", message: "Block runs must match visible text.", path: ["runs"] });
  }
  if ((block.kind === "heading") !== (block.level !== null)) {
    context.addIssue({ code: "custom", message: "Only headings have a level.", path: ["level"] });
  }
  if (block.kind === "image" && !block.resource_id) {
    context.addIssue({ code: "custom", message: "Image block requires an asset ID.", path: ["resource_id"] });
  }
  if (block.display !== undefined && block.kind !== "formula") {
    context.addIssue({ code: "custom", message: "Only formulas have display mode.", path: ["display"] });
  }
  if (block.mathml !== undefined) {
    if (block.kind !== "formula") context.addIssue({ code: "custom", message: "Only formulas have MathML.", path: ["mathml"] });
    if (!isSafeReviewMathml(block.mathml)) context.addIssue({ code: "custom", message: "Formula MathML must be a bounded and inert math tree.", path: ["mathml"] });
  }
});

export const ReviewAssetSchema = z.strictObject({
  id: Id,
  mime: z.enum(["image/png", "image/jpeg", "image/gif", "image/webp"]),
  base64: z.base64(),
  source_path: RelativePath.nullable(),
});

export const ReviewItemLocationSchema = z.strictObject({
  item_id: Id,
  block_id: Id,
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});

const ReviewComparisonSchema = z.strictObject({
  base_path: RelativePath,
  rows: z.array(z.strictObject({ before_block_id: Id, after_block_id: Id })).min(1),
});

const Language = z.string().regex(/^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/);
export const ReviewAlignmentSchema = z.strictObject({
  source_language: Language,
  translation_language: Language,
  translation_path: RelativePath,
  rows: z.array(z.strictObject({
    source: z.array(Id).min(1),
    translation: z.array(Id).min(1),
  })).min(1),
});

export const ReviewTextFormatSchema = z.enum(["markdown", "quarto", "latex", "latex-project", "plain"]);
export const ReviewDocumentFormatSchema = z.enum([...ReviewTextFormatSchema.options, "qmd", "html", "docx", "pdf"]);

export const ReviewWorkspaceV2Schema = z.strictObject({
  schema_version: z.literal("2"),
  workspace_id: Id,
  snapshot_id: Id,
  adapter: ReviewWorkspaceAdapterSchema,
  title: NonEmpty,
  source: z.strictObject({
    format: ReviewDocumentFormatSchema,
    entry_path: RelativePath,
    files: z.array(z.strictObject({ path: RelativePath, sha256: Hash })).min(1),
    capture_limitations: z.array(z.string()),
  }),
  document: z.strictObject({
    blocks: z.array(ReviewBlockSchema).min(1),
    item_locations: z.array(ReviewItemLocationSchema).optional(),
    comparison: ReviewComparisonSchema.optional(),
    bilingual: ReviewAlignmentSchema.optional(),
  }),
  assets: z.array(ReviewAssetSchema),
  items: z.array(ReviewWorkspaceItemSchema),
  workflow: z.strictObject({
    selector: NonEmpty.nullable(),
    formal_action: z.enum(["none", "gate", "decision"]),
    mutation_authority: z.literal("researchspec-cli-only"),
    handoff_instruction: NonEmpty,
  }),
}).superRefine((workspace, context) => {
  const unique = (values: string[]) => new Set(values).size === values.length;
  if (!unique(workspace.source.files.map((file) => file.path))) context.addIssue({ code: "custom", message: "Duplicate source path.", path: ["source", "files"] });
  if (workspace.source.files.some((file, index) => index > 0 && (workspace.source.files[index - 1]?.path ?? "") > file.path)) context.addIssue({ code: "custom", message: "Source paths must be sorted.", path: ["source", "files"] });
  if (!workspace.source.files.some((file) => file.path === workspace.source.entry_path)) context.addIssue({ code: "custom", message: "Entry path missing from source set.", path: ["source", "entry_path"] });
  if (!unique(workspace.document.blocks.map((block) => block.id))) context.addIssue({ code: "custom", message: "Duplicate block ID.", path: ["document", "blocks"] });
  if (!unique(workspace.assets.map((asset) => asset.id))) context.addIssue({ code: "custom", message: "Duplicate asset ID.", path: ["assets"] });
  if (!unique(workspace.items.map((item) => item.item_id))) context.addIssue({ code: "custom", message: "Duplicate item ID.", path: ["items"] });
  const assets = new Set(workspace.assets.map((asset) => asset.id));
  const paths = new Set(workspace.source.files.map((file) => file.path));
  const tableCells = new Map<string, ReviewBlock["table"]>();
  const seenFlows = new Set<number>();
  const seenTables = new Set<number>();
  for (const [index, block] of workspace.document.blocks.entries()) {
    const previous = workspace.document.blocks[index - 1];
    if (block.source_path !== previous?.source_path) {
      tableCells.clear();
      seenFlows.clear();
      seenTables.clear();
    }
    if (block.kind === "image" && block.resource_id && !assets.has(block.resource_id)) context.addIssue({ code: "custom", message: "Missing image asset.", path: ["document", "blocks", index, "resource_id"] });
    if (block.source_path && !paths.has(block.source_path)) context.addIssue({ code: "custom", message: "Block source path not captured.", path: ["document", "blocks", index, "source_path"] });
    if (block.table) {
      const key = `${String(block.table.id)}:${String(block.table.row)}:${String(block.table.column)}`;
      const prior = tableCells.get(key);
      if (prior !== undefined && !isDeepStrictEqual(prior, block.table)) context.addIssue({ code: "custom", message: "Blocks in one table cell must agree.", path: ["document", "blocks", index, "table"] });
      tableCells.set(key, block.table);
      if (previous?.table?.id !== block.table.id) {
        if (seenTables.has(block.table.id)) context.addIssue({ code: "custom", message: "Table IDs must remain contiguous.", path: ["document", "blocks", index, "table", "id"] });
        seenTables.add(block.table.id);
      }
    }
    if (block.flow !== undefined) {
      if (previous?.flow === block.flow && previous.source_path === block.source_path) {
        if (!isDeepStrictEqual(previous.table, block.table)) context.addIssue({ code: "custom", message: "Flow groups cannot cross table cells.", path: ["document", "blocks", index, "table"] });
      } else if (seenFlows.has(block.flow)) context.addIssue({ code: "custom", message: "Flow groups must remain adjacent.", path: ["document", "blocks", index, "flow"] });
      seenFlows.add(block.flow);
    }
  }
  for (const [index, asset] of workspace.assets.entries()) {
    if (asset.source_path && !paths.has(asset.source_path)) context.addIssue({ code: "custom", message: "Asset source path not captured.", path: ["assets", index, "source_path"] });
  }
  const blocks = new Map(workspace.document.blocks.map((block) => [block.id, block]));
  const items = new Map(workspace.items.map((item) => [item.item_id, item]));
  const locations = workspace.document.item_locations ?? [];
  if (!unique(locations.map((location) => location.item_id))) context.addIssue({ code: "custom", message: "Duplicate item display location.", path: ["document", "item_locations"] });
  for (const [index, location] of locations.entries()) {
    const block = blocks.get(location.block_id);
    const item = items.get(location.item_id);
    const locationPath = ["document", "item_locations", index];
    if (!item || !block || location.end < location.start || location.end > (block?.text.length ?? 0)) {
      context.addIssue({ code: "custom", message: "Item display location is invalid.", path: locationPath });
      continue;
    }
    if (item.target.kind === "quote" && block.text.slice(location.start, location.end) !== item.target.exact_quote) {
      context.addIssue({ code: "custom", message: "Displayed quote differs from source target.", path: locationPath });
    }
    if (item.target.kind === "section" && (block.kind !== "heading" || block.text !== item.target.heading)) {
      context.addIssue({ code: "custom", message: "Displayed section differs from source target.", path: locationPath });
    }
  }
  const comparison = workspace.document.comparison;
  const bilingual = workspace.document.bilingual;
  if (bilingual) {
    const path = ["document", "bilingual"];
    if (comparison || bilingual.source_language.toLowerCase() === bilingual.translation_language.toLowerCase()
      || bilingual.translation_path === workspace.source.entry_path || !paths.has(bilingual.translation_path)) {
      context.addIssue({ code: "custom", message: "Expected separate source and translation with distinct languages.", path });
    }
    let index = 0;
    for (const side of ["source", "translation"] as const) {
      const file = side === "source" ? workspace.source.entry_path : bilingual.translation_path;
      for (const row of bilingual.rows) for (const id of row[side]) {
        const block = workspace.document.blocks[index++];
        if (block?.id !== id || block.source_path !== file) {
          context.addIssue({ code: "custom", message: "Bilingual blocks must match each frozen source in order.", path });
          return;
        }
      }
    }
    if (index !== blocks.size) context.addIssue({ code: "custom", message: "Unpaired bilingual content.", path });
  }
  if (comparison) {
    if (workspace.adapter !== "paper-humanizer" || comparison.base_path === workspace.source.entry_path || !paths.has(comparison.base_path)) {
      context.addIssue({ code: "custom", message: "Comparison must bind a separate frozen base file for paper humanization.", path: ["document", "comparison", "base_path"] });
    }
    const before = comparison.rows.map((row) => row.before_block_id);
    const after = comparison.rows.map((row) => row.after_block_id);
    if (!unique(before) || !unique(after) || new Set([...before, ...after]).size !== workspace.document.blocks.length || before.length + after.length !== workspace.document.blocks.length) {
      context.addIssue({ code: "custom", message: "Comparison rows must cover every block exactly once.", path: ["document", "comparison", "rows"] });
    }
    comparison.rows.forEach((row, index) => {
      const base = blocks.get(row.before_block_id);
      const candidate = blocks.get(row.after_block_id);
      if (!base || !candidate || base.kind !== candidate.kind || base.level !== candidate.level || base.source_path !== comparison.base_path || candidate.source_path !== workspace.source.entry_path
        || workspace.document.blocks[index]?.id !== row.before_block_id || workspace.document.blocks[index + comparison.rows.length]?.id !== row.after_block_id) {
        context.addIssue({ code: "custom", message: "Comparison row does not pair matching source blocks.", path: ["document", "comparison", "rows", index] });
      }
    });
  }
});

const ReviewImagePointSchema = z.strictObject({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const ReviewImageMarkSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("point"), x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
  z.strictObject({
    kind: z.literal("rectangle"), x: z.number().min(0).max(1), y: z.number().min(0).max(1),
    width: z.number().positive().max(1), height: z.number().positive().max(1),
  }).superRefine((mark, context) => {
    if (mark.x + mark.width > 1 || mark.y + mark.height > 1) context.addIssue({ code: "custom", message: "Image rectangle must stay inside the image." });
  }),
  z.strictObject({ kind: z.literal("arrow"), from: ReviewImagePointSchema, to: ReviewImagePointSchema }).superRefine((mark, context) => {
    if (mark.from.x === mark.to.x && mark.from.y === mark.to.y) context.addIssue({ code: "custom", message: "Image arrow requires distinct endpoints." });
  }),
  z.strictObject({
    kind: z.literal("freehand"), points: z.array(ReviewImagePointSchema).min(2).max(2048),
  }).superRefine((mark, context) => {
    if (mark.points.every((point) => point.x === mark.points[0]?.x && point.y === mark.points[0]?.y)) context.addIssue({ code: "custom", message: "Image freehand mark requires distinct points." });
  }),
]);

export const ReviewImageAnchorSchema = z.strictObject({
  kind: z.literal("image"),
  snapshot_id: Id,
  block_id: Id,
  exact_quote: z.string(),
  prefix: z.string(),
  suffix: z.string(),
  resource_id: Id,
  mark: ReviewImageMarkSchema,
});

const ReviewTextAnchorSchema = z.strictObject({
  kind: z.literal("text"),
  snapshot_id: Id,
  block_id: Id,
  end_block_id: Id.optional(),
  start: z.number().int().min(0),
  end: z.number().int().min(1),
  exact_quote: z.string().regex(/\S/),
  prefix: z.string(),
  suffix: z.string(),
});
const ReviewWholeAnchorSchema = z.strictObject({ kind: z.literal("whole"), snapshot_id: Id, block_id: Id, exact_quote: z.string(), prefix: z.string(), suffix: z.string(), resource_id: Id.nullable() });

function isFlowInlineAtomic(block: ReviewBlock): boolean {
  return (block.kind === "formula" && block.display !== true) || block.kind === "citation";
}

function isFlowSelectableBlock(block: ReviewBlock): boolean {
  if (block.kind === "image") return false;
  if (block.kind === "formula") return block.display !== true;
  return true;
}

/** Validate either a single-block text anchor or a contiguous same-flow multi-block text anchor. */
export function validateFlowTextAnchorSpan(
  blocks: readonly ReviewBlock[],
  anchor: z.infer<typeof ReviewTextAnchorSchema>,
): string | null {
  const startIdx = blocks.findIndex((b) => b.id === anchor.block_id);
  const startBlock = startIdx >= 0 ? blocks[startIdx] : undefined;
  if (!startBlock) return "Comment target missing.";

  if (anchor.end_block_id === undefined) {
    if (anchor.end <= anchor.start || anchor.end > startBlock.text.length || startBlock.text.slice(anchor.start, anchor.end) !== anchor.exact_quote) {
      return "Selected quote does not match block text.";
    }
    if (!startBlock.text.slice(0, anchor.start).endsWith(anchor.prefix) || !startBlock.text.slice(anchor.end).startsWith(anchor.suffix)) {
      return "Selected context does not match block text.";
    }
    return null;
  }

  if (anchor.end_block_id === anchor.block_id) return "Multi-block anchor must span distinct blocks.";
  const endIdx = blocks.findIndex((b) => b.id === anchor.end_block_id);
  const endBlock = endIdx >= 0 ? blocks[endIdx] : undefined;
  if (!endBlock || endIdx <= startIdx) return "Multi-block anchor end must follow start block.";
  if (startBlock.flow === undefined) return "Multi-block text anchor requires a shared flow group.";

  for (let i = startIdx; i <= endIdx; i++) {
    const curr = blocks[i];
    if (
      !curr ||
      curr.flow !== startBlock.flow ||
      curr.source_path !== startBlock.source_path ||
      !isDeepStrictEqual(curr.table, startBlock.table) ||
      !isFlowSelectableBlock(curr)
    ) {
      return "Multi-block text anchor cannot cross flow groups, table cells, or non-inline objects.";
    }
  }

  if (isFlowInlineAtomic(startBlock)) {
    if (anchor.start !== 0) return "Inline formula or citation start must begin at offset 0.";
  } else if (anchor.start < 0 || anchor.start >= startBlock.text.length) {
    return "Start offset out of bounds.";
  }

  if (isFlowInlineAtomic(endBlock)) {
    if (anchor.end !== endBlock.text.length) return "Inline formula or citation end must cover the full inline object.";
  } else if (anchor.end < 1 || anchor.end > endBlock.text.length) {
    return "End offset out of bounds.";
  }

  const middle = blocks.slice(startIdx + 1, endIdx).map((b) => b.text).join("");
  const expectedQuote = startBlock.text.slice(anchor.start) + middle + endBlock.text.slice(0, anchor.end);
  if (anchor.exact_quote !== expectedQuote) return "Selected quote does not match flow text.";

  let flowStart = startIdx;
  while (flowStart > 0) {
    const prev = blocks[flowStart - 1];
    if (!prev || prev.flow !== startBlock.flow || prev.source_path !== startBlock.source_path || !isDeepStrictEqual(prev.table, startBlock.table)) break;
    flowStart--;
  }
  let flowEnd = endIdx;
  while (flowEnd + 1 < blocks.length) {
    const next = blocks[flowEnd + 1];
    if (!next || next.flow !== startBlock.flow || next.source_path !== startBlock.source_path || !isDeepStrictEqual(next.table, startBlock.table)) break;
    flowEnd++;
  }
  const beforeText = blocks.slice(flowStart, startIdx).map((b) => b.text).join("") + startBlock.text.slice(0, anchor.start);
  const afterText = endBlock.text.slice(anchor.end) + blocks.slice(endIdx + 1, flowEnd + 1).map((b) => b.text).join("");
  if (!beforeText.endsWith(anchor.prefix) || !afterText.startsWith(anchor.suffix)) {
    return "Selected context does not match flow text.";
  }
  return null;
}

/** Text and whole anchors retained by Revision Master. */
export const ReviewTextOrWholeAnchorSchema = z.discriminatedUnion("kind", [ReviewTextAnchorSchema, ReviewWholeAnchorSchema]);

export const ReviewAnchorSchema = z.discriminatedUnion("kind", [
  ReviewTextAnchorSchema,
  ReviewWholeAnchorSchema,
  ReviewImageAnchorSchema,
]);

export const ReviewUserCommentSchema = z.strictObject({
  comment_id: Id,
  origin: z.literal("user"),
  body: NonEmpty,
  anchor: ReviewAnchorSchema,
});

export const ReviewWorkspaceResultV2Schema = z.strictObject({
  schema_version: z.literal("2"),
  workspace: ReviewWorkspaceV2Schema,
  snapshot_id: Id,
  export_revision: z.number().int().min(1),
  decisions: z.array(ReviewWorkspaceDecisionSchema),
  comments: z.array(ReviewUserCommentSchema),
  overall_note: z.string(),
  exported_at: z.iso.datetime({ offset: true }),
}).superRefine((result, context) => {
  const workspace = result.workspace;
  if (result.snapshot_id !== workspace.snapshot_id) context.addIssue({ code: "custom", message: "Snapshot mismatch.", path: ["snapshot_id"] });
  const expected = new Set(workspace.items.map((item) => item.item_id));
  const actual = result.decisions.map((decision) => decision.item_id);
  if (actual.length !== expected.size || new Set(actual).size !== actual.length || actual.some((id) => !expected.has(id))) context.addIssue({ code: "custom", message: "Decisions must cover Agent items once.", path: ["decisions"] });
  if (new Set(result.comments.map((comment) => comment.comment_id)).size !== result.comments.length) context.addIssue({ code: "custom", message: "Duplicate comment ID.", path: ["comments"] });
  const agentIds = new Set(workspace.items.map((item) => item.item_id));
  if (result.comments.some((comment) => agentIds.has(comment.comment_id))) context.addIssue({ code: "custom", message: "User comment ID collides with an Agent item.", path: ["comments"] });
  const blocks = new Map(workspace.document.blocks.map((block) => [block.id, block]));
  for (const [index, comment] of result.comments.entries()) {
    const anchor = comment.anchor;
    const block = blocks.get(anchor.block_id);
    if (!block || anchor.snapshot_id !== workspace.snapshot_id) {
      context.addIssue({ code: "custom", message: "Comment target missing or stale.", path: ["comments", index, "anchor"] });
      continue;
    }
    if (anchor.kind === "text") {
      const flowError = validateFlowTextAnchorSpan(workspace.document.blocks, anchor);
      if (flowError) context.addIssue({ code: "custom", message: flowError, path: ["comments", index, "anchor"] });
    } else if (anchor.kind === "whole") {
      if (anchor.exact_quote !== block.text || anchor.resource_id !== block.resource_id) context.addIssue({ code: "custom", message: "Whole-block context does not match.", path: ["comments", index, "anchor"] });
    } else if (block.kind !== "image" || anchor.exact_quote !== block.text || anchor.resource_id !== block.resource_id) {
      context.addIssue({ code: "custom", message: "Whole-block context does not match.", path: ["comments", index, "anchor"] });
    }
  }
});

export type ReviewWorkspaceV2 = z.infer<typeof ReviewWorkspaceV2Schema>;
export type ReviewBlock = z.infer<typeof ReviewBlockSchema>;
export type ReviewAnchor = z.infer<typeof ReviewAnchorSchema>;
export type ReviewWorkspaceResultV2 = z.infer<typeof ReviewWorkspaceResultV2Schema>;

export function createReviewWorkspaceResultV2(input: {
  workspace: ReviewWorkspaceV2;
  revision: number;
  decisions?: Array<{ item_id: string; disposition: z.infer<typeof ReviewDispositionSchema>; note: string; proposed_text: string | null }>;
  comments?: Array<z.infer<typeof ReviewUserCommentSchema>>;
  overallNote?: string;
  exportedAt: string;
}): ReviewWorkspaceResultV2 {
  const workspace = ReviewWorkspaceV2Schema.parse(input.workspace);
  const decisions = new Map(input.decisions?.map((decision) => [decision.item_id, decision]));
  return ReviewWorkspaceResultV2Schema.parse({
    schema_version: "2", workspace, snapshot_id: workspace.snapshot_id, export_revision: input.revision,
    decisions: workspace.items.map((item) => decisions.get(item.item_id) ?? { item_id: item.item_id, disposition: item.initial_disposition, note: "", proposed_text: item.recommendation.proposed_text }),
    comments: input.comments ?? [], overall_note: input.overallNote ?? "", exported_at: input.exportedAt,
  });
}

export function validateReviewResultAgainstWorkspace(result: unknown, retainedWorkspace: unknown): ReviewWorkspaceResultV2 {
  const workspace = ReviewWorkspaceV2Schema.parse(retainedWorkspace);
  const parsed = ReviewWorkspaceResultV2Schema.parse(result);
  if (!isDeepStrictEqual(parsed.workspace, workspace)) throw new Error("Review result does not match the retained frozen workspace.");
  return parsed;
}
