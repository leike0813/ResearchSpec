import type { z } from "zod";
import type { RevisionMasterStageSchema } from "./revision-master.js";

export const HUMANIZER_CAPABILITIES = new Set([
  "check-paper-humanization-review",
  "transform-paper-humanization-revision",
]);

export type RevisionMasterReviewStage = z.infer<typeof RevisionMasterStageSchema>;

export const REVISION_MASTER_STAGES = new Map<string, readonly RevisionMasterReviewStage[]>([
  ["transform-review-response-comment-atomization", ["coverage"]],
  ["design-review-response-workboard-planning", ["board"]],
  ["generation-review-response-round", ["strategy", "round"]],
]);

export function reviewTemplateNames(id: string): ("index.html" | "revision-master.html")[] {
  if (HUMANIZER_CAPABILITIES.has(id)) return ["index.html"];
  const stages = REVISION_MASTER_STAGES.get(id);
  if (!stages) return [];
  // Board and round also expose the generic page for existing workspace recovery.
  return stages.includes("coverage") ? ["revision-master.html"] : ["index.html", "revision-master.html"];
}
