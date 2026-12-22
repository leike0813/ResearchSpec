import { z } from "zod";

const SafeIdSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);
const Sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const NonEmptySchema = z.string().trim().min(1);

export const ReviewWorkspaceAdapterSchema = z.enum([
  "annotation-intake",
  "paper-humanizer",
  "review-response",
]);

export const ReviewWorkspaceTargetSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("document") }),
  z.strictObject({ kind: z.literal("section"), heading: NonEmptySchema }),
  z.strictObject({ kind: z.literal("block"), block_id: SafeIdSchema, block_sha256: Sha256Schema }),
  z.strictObject({
    kind: z.literal("quote"),
    block_id: SafeIdSchema,
    block_sha256: Sha256Schema,
    exact_quote: z.string().min(1),
    prefix: z.string(),
    suffix: z.string(),
  }),
  z.strictObject({ kind: z.literal("locator"), label: NonEmptySchema }),
]);

export const ReviewDispositionSchema = z.enum(["pending", "include", "exclude", "revise", "defer"]);

export const ReviewWorkspaceItemSchema = z.strictObject({
  item_id: SafeIdSchema,
  title: NonEmptySchema,
  source_text: z.string().min(1),
  source_pointer: z.string(),
  target: ReviewWorkspaceTargetSchema,
  recommendation: z.strictObject({
    action: NonEmptySchema,
    rationale: NonEmptySchema,
    proposed_text: z.string().nullable(),
    risk: NonEmptySchema,
  }),
  initial_disposition: ReviewDispositionSchema,
  metadata: z.record(z.string(), z.unknown()),
});

export const ReviewWorkspaceDecisionSchema = z.strictObject({
  item_id: SafeIdSchema,
  disposition: ReviewDispositionSchema,
  note: z.string(),
  proposed_text: z.string().nullable(),
});

export type ReviewWorkspaceAdapter = z.infer<typeof ReviewWorkspaceAdapterSchema>;
export type ReviewWorkspaceItem = z.infer<typeof ReviewWorkspaceItemSchema>;
export type ReviewDisposition = z.infer<typeof ReviewDispositionSchema>;
