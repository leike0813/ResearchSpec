import path from "node:path";
import { z } from "zod";

import { AnnotationSetCandidateSchema, type AnnotationSetCandidate } from "../core/contracts/annotation.js";
import { sha256 } from "../core/workspace/write-plan.js";
import type { ReviewDisposition, ReviewWorkspaceItem } from "./contracts.js";
import { assembleReviewWorkspace, type FrozenSourceSet } from "./prepare.js";
import type { ReviewBlock, ReviewTextFormatSchema, ReviewWorkspaceV2 } from "./v2.js";

const NonEmptySchema = z.string().trim().min(1);

export const PaperHumanizerPlanItemSchema = z.strictObject({
  item_id: NonEmptySchema,
  finding_ids: z.array(NonEmptySchema),
  locators: z.array(NonEmptySchema).min(1),
  operation: NonEmptySchema,
  paragraph_edit: z.union([
    z.strictObject({ move: NonEmptySchema, before: NonEmptySchema, cross_section: z.boolean().optional() }),
    z.strictObject({ move: NonEmptySchema, after: NonEmptySchema, cross_section: z.boolean().optional() }),
    z.strictObject({ merge: NonEmptySchema }),
    z.strictObject({ split: NonEmptySchema, offset: z.number().int().positive() }),
  ]).optional(),
  expected_effect: NonEmptySchema,
  preservation_constraints: z.array(NonEmptySchema),
  risk: NonEmptySchema,
  recommendation: z.enum(["include", "optional", "defer"]),
  disposition: z.enum(["include", "exclude", "pending"]),
});

export const PaperHumanizerPlanSchema = z.strictObject({
  summary: z.string(),
  user_constraints: z.array(z.string()),
  items: z.array(PaperHumanizerPlanItemSchema).min(1),
});

export const ReviewResponseWorkboardItemSchema = z.strictObject({
  comment_id: NonEmptySchema,
  title: NonEmptySchema,
  source_text: z.string().min(1),
  source_pointer: z.string(),
  target_locations: z.array(NonEmptySchema).min(1),
  status: NonEmptySchema,
  priority: NonEmptySchema,
  evidence_gap: z.string(),
  user_confirmation_needed: z.boolean(),
  next_action: NonEmptySchema,
  proposed_text: z.string().nullable().optional(),
});

export const ReviewResponseWorkboardSchema = z.strictObject({
  items: z.array(ReviewResponseWorkboardItemSchema).min(1),
});

export interface ReviewManuscriptInput {
  path: string;
  content: string;
  format?: z.infer<typeof ReviewTextFormatSchema>;
  expectedSha256?: string;
}

interface ProjectionContext {
  workspaceId: string;
  title: string;
  manuscript: ReviewManuscriptInput;
  manuscriptRef?: ReviewWorkspaceV2["manuscript"];
  selector?: string;
  formalAction?: ReviewWorkspaceV2["workflow"]["formal_action"];

  frozen: FrozenSourceSet;
  blocks: ReviewBlock[];
  assets?: ReviewWorkspaceV2["assets"];
  itemLocations?: NonNullable<ReviewWorkspaceV2["document"]["item_locations"]>;
  bilingual?: ReviewWorkspaceV2["document"]["bilingual"];
}

function checkSource(frozen: FrozenSourceSet, manuscript: ReviewManuscriptInput, required?: string) {
  const actual = sha256(manuscript.content);
  if ((required !== undefined && required !== actual) ||
      (manuscript.expectedSha256 !== undefined && manuscript.expectedSha256 !== actual) ||
      frozen.files.find(file => file.path === manuscript.path)?.sha256 !== actual) {
    throw new Error(`Frozen source hash does not match ${manuscript.path}.`);
  }
}

function project(input: ProjectionContext, adapter: ReviewWorkspaceV2["adapter"], items: ReviewWorkspaceItem[], requiredHash?: string, comparison?: ReviewWorkspaceV2["document"]["comparison"]) {
  const { frozen, manuscript, title, blocks, assets, itemLocations, bilingual } = input;
  if (frozen.workspace_id !== input.workspaceId || frozen.entry_path !== manuscript.path) throw new Error("Frozen source identity does not match the manuscript.");
  checkSource(frozen, manuscript, requiredHash);
  return assembleReviewWorkspace({
    frozen, manuscriptRef: input.manuscriptRef, format: manuscript.format ?? inferFormat(manuscript.path), adapter, title, blocks, assets,
    items, itemLocations, bilingual, comparison,
    workflow: { selector: input.selector, formal_action: input.formalAction },
  });
}

export function paperHumanizerComparisonReviewWorkspaceV2(input: ProjectionContext & {
  plan: z.input<typeof PaperHumanizerPlanSchema>;
  base: ReviewManuscriptInput;
  baseBlocks: ReviewBlock[];
}): ReviewWorkspaceV2 {
  if (input.base.path === input.manuscript.path) throw new Error("Comparison base and candidate need distinct frozen paths.");
  checkSource(input.frozen, input.base);
  if (input.baseBlocks.length === 0 || input.baseBlocks.length !== input.blocks.length) throw new Error("Comparison block counts differ.");
  const rows = input.baseBlocks.map((base, index) => {
    const candidate = input.blocks[index];
    if (!candidate || base.kind !== candidate.kind || base.level !== candidate.level || base.source_path !== input.base.path || candidate.source_path !== input.manuscript.path) {
      throw new Error(`Comparison blocks differ at ${String(index)}.`);
    }
    return { before_block_id: `before-${base.id}`, after_block_id: `after-${candidate.id}` };
  });
  const blocks = [
    ...input.baseBlocks.map((block) => ({ ...block, id: `before-${block.id}` })),
    ...input.blocks.map((block) => ({ ...block, id: `after-${block.id}` })),
  ];
  return project({
    ...input, blocks,
    itemLocations: input.itemLocations?.map(location => ({ ...location, block_id: `after-${location.block_id}` })),
  }, "paper-humanizer", planItems(input.plan), undefined, { base_path: input.base.path, rows });
}

export function annotationCandidateReviewWorkspaceV2(input: ProjectionContext & {
  candidate: AnnotationSetCandidate;
}): ReviewWorkspaceV2 {
  const candidate = AnnotationSetCandidateSchema.parse(input.candidate);
  return project(input, "annotation-intake", candidate.annotations.map((annotation) => ({
    item_id: annotation.annotation_id,
    title: annotation.expected_action,
    source_text: annotation.raw_body,
    source_pointer: annotation.source_pointer,
    target: annotation.target,
    recommendation: {
      action: annotation.expected_action,
      rationale: annotation.agent_interpretation,
      proposed_text: null,
      risk: annotation.semantic_impact.level === "ordinary"
        ? "ordinary"
        : `high: ${annotation.semantic_impact.categories.join(", ")}`,
    },
    initial_disposition: "pending",
    metadata: {
      source_ref: annotation.source_ref,
      semantic_impact: annotation.semantic_impact,
      clarification: annotation.clarification,
    },
  })), candidate.manuscript.sha256);
}

export function paperHumanizerReviewWorkspaceV2(input: ProjectionContext & {
  plan: z.input<typeof PaperHumanizerPlanSchema>;
}): ReviewWorkspaceV2 {
  return project(input, "paper-humanizer", planItems(input.plan));
}

function planItems(raw: z.input<typeof PaperHumanizerPlanSchema>): ReviewWorkspaceItem[] {
  const plan = PaperHumanizerPlanSchema.parse(raw);
  return plan.items.map((item) => ({
    item_id: item.item_id,
    title: item.operation,
    source_text: item.finding_ids.length > 0 ? item.finding_ids.join(", ") : item.operation,
    source_pointer: item.locators.join(" | "),
    target: { kind: "locator", label: item.locators.join(" | ") },
    recommendation: {
      action: item.operation,
      rationale: item.expected_effect,
      proposed_text: null,
      risk: item.risk,
    },
    initial_disposition: item.disposition,
    metadata: {
      finding_ids: item.finding_ids,
      locators: item.locators,
      preservation_constraints: item.preservation_constraints,
      ...(item.paragraph_edit ? { paragraph_edit: item.paragraph_edit } : {}),
      recommendation: item.recommendation,
      plan_summary: plan.summary,
      user_constraints: plan.user_constraints,
    },
  }));
}

export function reviewResponseReviewWorkspaceV2(input: ProjectionContext & {
  workboard: z.input<typeof ReviewResponseWorkboardSchema>;
}): ReviewWorkspaceV2 {
  const workboard = ReviewResponseWorkboardSchema.parse(input.workboard);
  return project(input, "review-response", workboard.items.map((item) => ({
    item_id: item.comment_id,
    title: item.title,
    source_text: item.source_text,
    source_pointer: item.source_pointer,
    target: { kind: "locator", label: item.target_locations.join(" | ") },
    recommendation: {
      action: item.next_action,
      rationale: item.evidence_gap || "No evidence gap recorded.",
      proposed_text: item.proposed_text ?? null,
      risk: item.priority,
    },
    initial_disposition: dispositionFromStatus(item.status),
    metadata: {
      status: item.status,
      priority: item.priority,
      evidence_gap: item.evidence_gap,
      user_confirmation_needed: item.user_confirmation_needed,
      target_locations: item.target_locations,
    },
  })));
}

function inferFormat(filePath: string): z.infer<typeof ReviewTextFormatSchema> {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".qmd") return "quarto";
  if (extension === ".md" || extension === ".markdown") return "markdown";
  if (extension === ".tex") return "latex";
  return "plain";
}

function dispositionFromStatus(status: string): ReviewDisposition {
  const normalized = status.trim().toLowerCase();
  if (["include", "accepted", "approved", "ready"].includes(normalized)) return "include";
  if (["exclude", "rejected", "closed"].includes(normalized)) return "exclude";
  if (["defer", "deferred", "blocked"].includes(normalized)) return "defer";
  if (["revise", "revision", "needs_revision"].includes(normalized)) return "revise";
  return "pending";
}
