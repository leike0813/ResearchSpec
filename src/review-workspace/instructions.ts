import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { z } from "zod";

import { CAPABILITY_ROOT, PACKAGE_ROOT, capabilityResourcePath } from "../capabilities/registry.js";
import { REVIEW_DISCUSSION, REVIEW_MANUSCRIPT, REVIEW_OFFER, REVIEW_SCOPE } from "../manuscript-guidance.js";
import type { ReviewWorkspaceAdapter } from "./contracts.js";
import { RevisionMasterStageSchema } from "./revision-master.js";

const ADAPTERS = new Map<string, ReviewWorkspaceAdapter>([
  ["paper-humanizer", "paper-humanizer"],
  ["review-response", "review-response"],
]);

const HUMANIZER_CAPABILITIES = new Set([
  "check-paper-humanization-review",
  "transform-paper-humanization-revision",
]);

const ANNOTATION_INTAKE_CAPABILITIES = new Set([
  "academic-paper",
  "generation-manuscript-drafting",
  "transform-revision-roadmap-parsing",
  "transform-revision-patching",
]);

type RevisionMasterReviewStage = z.infer<typeof RevisionMasterStageSchema>;

const REVISION_MASTER_STAGES = new Map<string, readonly RevisionMasterReviewStage[]>([
  ["transform-review-response-comment-atomization", ["coverage"]],
  ["design-review-response-workboard-planning", ["board"]],
  ["generation-review-response-round", ["strategy", "round"]],
]);

export function revisionMasterResources(stage: RevisionMasterReviewStage) {
  const owner = [...REVISION_MASTER_STAGES].find(([, stages]) => stages.includes(stage));
  if (!owner) throw new Error("No package for the selected review stage.");
  const root = path.join(CAPABILITY_ROOT, owner[0]);
  const assetPath = packageAsset(root, "review-workspace", "revision-master.html");
  const toolPath = packageAsset(root, "workbench", "review_workbench.py");
  if (!assetPath || !toolPath) throw new Error("Missing packaged revision-master resources.");
  return { assetPath, toolPath };
}

const CAPABILITY_ADAPTERS = new Map<string, ReviewWorkspaceAdapter>([
  ...[...HUMANIZER_CAPABILITIES].map((id) => [id, "paper-humanizer"] as const),
  ...[...REVISION_MASTER_STAGES.keys()].map((id) => [id, "review-response"] as const),
  ...[...ANNOTATION_INTAKE_CAPABILITIES].map((id) => [id, "annotation-intake"] as const),
]);

export const reviewSessionTool = fileURLToPath(new URL("./session-cli.js", import.meta.url));
export const reviewPreparationTool = fileURLToPath(new URL("./prepare-cli.js", import.meta.url));
export const reviewTemplate = path.join(PACKAGE_ROOT, "review-workspace", "index.html");

function preparation(adapter: ReviewWorkspaceAdapter) {
  const extra = {
    "annotation-intake": [],
    "paper-humanizer": ["--plan", "PLAN.json"],
    "review-response": ["--context", "CONTEXT.json"],
  }[adapter];
  return {
    prepare_tool_path: existsSync(reviewPreparationTool) ? reviewPreparationTool : null,
    prepare_args: ["node", reviewPreparationTool, "--project-root", adapter === "review-response" ? "TASK_ROOT" : "ROOT", "--entry", "MANUSCRIPT", ...extra],
  };
}

const BASE_SESSION_INSTRUCTION = "After browser selection, substitute project-relative files in prepare_args. Generic preparation automatically embeds readable local images referenced by the manuscript. Use --source only for additional supporting files not resolved by the tool. Run node <prepare_tool_path> --help for options. Check warnings and retain workspace_path. Create one task grant from the returned session_args following the network and discussion rules above. review_ready returns session_id, url, result_path, history_dir, cursor and discussion, where discussion reflects actual availability. Resume after a pause or restart with the same session tool, --project-root ROOT --session ID --resume. Publish a newly prepared snapshot with its new session_args plus --session ID --publish. The fixed address, URL and grant stay in use, and the reviewer refreshes to load the current snapshot. For receipt-only sessions, run a separate background session tool command with --project-root ROOT --session ID --wait-once [--after CURSOR] only when the host can wake the coordinator. Start at 0, keep the last processed cursor through restarts and retry a timeout at that same cursor. It prints review_saved with its new cursor and exits. Otherwise read the fixed files when the user returns. Continue each waiter from the prior cursor and validate every immutable history_path. Use --session ID --revoke as above when finishing or changing scope. Offline download is explicit. The session writes advisory files only.";

const GENERIC_SESSION_INSTRUCTION = BASE_SESSION_INSTRUCTION + " When discussion is available, a question keeps its main anchor and may add up to three validated same-publication targets plus an optional parent question ID. Converting a reply to an annotation selects one primary target. Only explicitly saved annotations enter the review result; chat records and user_note do not.";

const GENERIC_PAGE_INSTRUCTION = REVIEW_MANUSCRIPT + " Draft sync is separate and off by default. Only with informed approval use --draft-sync on for a new generic grant. Anyone with the link can read and edit unsent work over unencrypted HTTP. Private host storage survives pauses until replaced or revoked. Back up before publishing or revoking. For explicitly requested rounds explain exposure of feedback excerpts, use --start-series, then --round-summary FILE and --round-from FILE with each actual --submission UUID in receipt order, plus --responses FILE for replies. Check omissions and preserve unsent drafts before publishing. Historical full texts are separate: explain that link holders can keep copies, obtain explicit approval for the exact set and repeat --share-edition UUID on the session tool including the current edition. Publication resets sharing; --hide-history stops it." + " The generic page automatically embeds local images referenced by the manuscript, autosaves browser-local drafts after a brief pause and every five seconds during continuous input, including annotation edits, offers three reading presets, supports confirmed reselection across adjacent prose and dragging boundaries within a paragraph, and offers a full-canvas image annotation studio with point, rectangle, ellipse, polygon, arrow, line, freehand, highlighter, callout, and composite multi-shape marks on captured images. When a submitted result includes image annotations, inspect its derived image_evidence_path (summary.md, manifest.json, annotated overview and ROI crop visuals) alongside result.json; for offline results, run prepare_tool --image-evidence RESULT_JSON.";

const REVIEW_CHOICE_PREFIX = REVIEW_OFFER + " " + REVIEW_SCOPE + " Only the coordinator may launch the session. ";

const REVIEW_PROMPT = {
  owner: "coordinator",
  offer: ["browser", "dialogue"],
  task_network_choice: ["local", "lan"],
} as const;

const PAPER_HUMANIZER_INSTRUCTION = REVIEW_CHOICE_PREFIX + "Use --plan FILE for the humanization plan. For a verified candidate use --entry CANDIDATE --base BASE with the plan. Ask separately before each render that executes project scripts, filters or computation, and render approved projects in a temporary copy. Keep unreliable conversion as visible raw source. Validate the exported result against the retained workspace; compare current source with the frozen source set. If changed, show differences and affected feedback and ask before mutation. For unchanged source, locate comments by quote/context and ask when ambiguous. Re-read current instructions before formal action. " + GENERIC_PAGE_INSTRUCTION + " " + GENERIC_SESSION_INSTRUCTION + " " + REVIEW_DISCUSSION;

const ANNOTATION_INTAKE_INSTRUCTION = REVIEW_CHOICE_PREFIX + "Prepare Markdown, text, QMD, HTML, LaTeX (including projects), DOCX or PDF for comments without inventing items. PDF defaults to frozen original pages. Keep pdf-pages.json beside workspace.json and share offline_path for offline review. With a confirmed matching existing LaTeX output use --linked-pdf FILE. Never infer that mapping or compile. Use --pdf-text for explicit text fallback. Use --candidate FILE only for a real annotation set. Inspect each side with --inspect before supplying --alignment FILE for bilingual review. Validate feedback against the retained workspace and current sources before applying accepted edits through the owning task. " + GENERIC_PAGE_INSTRUCTION + " " + GENERIC_SESSION_INSTRUCTION + " " + REVIEW_DISCUSSION;

const REVISION_MASTER_INSTRUCTION = REVIEW_CHOICE_PREFIX + "Prepare one frozen revision-master business snapshot inside its task workspace outside researchspec/ from the task-local SQLite truth and captured sources. Use the shared template at review_workspace.asset_path for the session. Review one of the four stages: coverage mapping, whole workboard, current strategy, or round revision/response. The page keeps only browser-local drafts and exports a complete revision-master-review-result.v1. Internal confirmation is explicit and scoped to coverage, the whole board, or the current strategy; a round seen marker is separate and never implies confirmation. Validate the exported result against the retained snapshot and each scope's semantic dependencies before applying accepted feedback through the package-local runtime, committing the processing receipt with the semantic write. Never treat page state as semantic or workflow truth. Formal Gate verdicts and Decision choices stay in Agent dialogue with separate human confirmation. " + BASE_SESSION_INSTRUCTION;

const REVISION_MASTER_CONTEXT_INSTRUCTION = REVIEW_CHOICE_PREFIX + "Prepare the independent revision-master review handoffs in the owning review-response node: coverage mapping, whole workboard, current strategy, and round revision/response. The owning node names the actual package resource, so this context advertises no package path. Snapshot preparation, result validation, and accepted semantic writes stay with the Agent; formal Gate verdicts and Decision choices remain separate human confirmations in dialogue.";

function packageAsset(packageRoot: string | undefined, ...relative: string[]): string | null {
  if (!packageRoot) return null;
  const candidate = path.join(packageRoot, capabilityResourcePath(packageRoot, relative.join("/")));
  return existsSync(candidate) ? candidate : null;
}

export function reviewWorkspaceInstruction(input: {
  profileId: string;
  selector: string;
  capabilityId?: string;
  packageRoot?: string;
}) {
  const adapter = ADAPTERS.get(input.profileId)
    ?? (input.capabilityId === undefined ? undefined : CAPABILITY_ADAPTERS.get(input.capabilityId));
  if (!adapter) return undefined;
  const sessionToolPath = existsSync(reviewSessionTool) ? reviewSessionTool : null;

  if (adapter === "review-response") {
    const stages = input.capabilityId === undefined ? undefined : REVISION_MASTER_STAGES.get(input.capabilityId);
    if (input.capabilityId !== undefined && stages === undefined) return undefined;
    const handoff = stages !== undefined;
    return {
      schema_version: "1" as const,
      adapter,
      selector: input.selector,
      surface: "local-session" as const,
      prompt: REVIEW_PROMPT,
      ...(handoff ? preparation(adapter) : {}),
      session_tool_path: sessionToolPath,
      asset_path: handoff ? packageAsset(input.packageRoot, "review-workspace", "revision-master.html") : null,
      tool_path: handoff ? packageAsset(input.packageRoot, "workbench", "review_workbench.py") : null,
      guide_path: handoff ? packageAsset(input.packageRoot, "workbench", "README.md") : null,
      descriptor_schema: "revision-master-review-workspace.v1" as const,
      result_schema: "revision-master-review-result.v1" as const,
      review_stages: stages ?? null,
      mutation_authority: "researchspec-cli-only" as const,
      instruction: handoff ? REVISION_MASTER_INSTRUCTION : REVISION_MASTER_CONTEXT_INSTRUCTION,
    };
  }

  const assetPath = adapter === "annotation-intake"
    ? (existsSync(reviewTemplate) ? reviewTemplate : null)
    : input.capabilityId && input.packageRoot && HUMANIZER_CAPABILITIES.has(input.capabilityId)
      ? packageAsset(input.packageRoot, "review-workspace", "index.html")
      : null;
  return {
    schema_version: "1" as const,
    adapter,
    selector: input.selector,
    surface: "local-session" as const,
    prompt: REVIEW_PROMPT,
    ...preparation(adapter),
    session_tool_path: sessionToolPath,
    asset_path: assetPath,
    descriptor_schema: "review-workspace.v2" as const,
    result_schema: "review-workspace-result.v2" as const,
    mutation_authority: "researchspec-cli-only" as const,
    instruction: adapter === "annotation-intake" ? ANNOTATION_INTAKE_INSTRUCTION : PAPER_HUMANIZER_INSTRUCTION,
  };
}
