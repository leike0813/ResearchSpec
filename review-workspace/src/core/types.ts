import type {
  ArrowMark,
  CalloutMark,
  EllipseMark,
  FreehandMark,
  HighlighterMark,
  ImageMark,
  ImageMarkColor,
  ImageMarkGroup,
  ImageMarkIntent,
  ImageMarkLineStyle,
  ImageMarkPrimitive,
  ImageMarkPrimitiveKind,
  ImageMarkStrokeWidth,
  ImageMarkStyle,
  LineMark,
  NormalizedPoint,
  PointMark,
  PolygonMark,
  RectangleMark,
} from "../../../src/review-workspace/image-mark-contract.js";
import type { PdfDocument } from "../../../src/review-workspace/pdf-contract.js";
import type { Assessment, ReviewRound } from "../../../src/review-workspace/round-contract.js";

export type {
  ArrowMark,
  CalloutMark,
  EllipseMark,
  FreehandMark,
  HighlighterMark,
  ImageMark,
  ImageMarkColor,
  ImageMarkGroup,
  ImageMarkIntent,
  ImageMarkLineStyle,
  ImageMarkPrimitive,
  ImageMarkPrimitiveKind,
  ImageMarkStrokeWidth,
  ImageMarkStyle,
  LineMark,
  NormalizedPoint,
  PointMark,
  PolygonMark,
  RectangleMark,
};
export type { PdfDocument, PdfPage, PdfWord } from "../../../src/review-workspace/pdf-contract.js";

export type ReviewAdapter = "annotation-intake" | "paper-humanizer" | "review-response";
export type ReviewFormat = "markdown" | "quarto" | "latex" | "latex-project" | "plain" | "qmd" | "html" | "docx" | "pdf";
export type BlockKind =
  | "heading"
  | "paragraph"
  | "table-cell"
  | "footnote"
  | "bibliography"
  | "code"
  | "raw-source"
  | "formula"
  | "image"
  | "citation";
export type TextMarkKind = "strong" | "emphasis" | "code" | "link" | "subscript" | "superscript";
export type ImageMime = "image/png" | "image/jpeg" | "image/gif" | "image/webp";
export type ReviewDisposition = "pending" | "include" | "exclude" | "revise" | "defer";
export type FormalAction = "none" | "gate" | "decision";

export interface BlockRun {
  text: string;
  marks: TextMarkKind[];
}

export interface TableCoords {
  id: number;
  row: number;
  column: number;
  header: boolean;
  rowspan?: number;
  colspan?: number;
}

export interface ReviewBlock {
  id: string;
  kind: BlockKind;
  text: string;
  runs: BlockRun[];
  level: number | null;
  source_path: string | null;
  resource_id: string | null;
  note: string | null;
  flow?: number;
  list_item?: true;
  table?: TableCoords;
  display?: boolean;
  mathml?: string;
}

export interface ReviewAsset {
  id: string;
  mime: ImageMime;
  base64: string;
  source_path: string | null;
}

export interface ReviewSourceFile {
  path: string;
  sha256: string;
}

export type ReviewTarget =
  | { kind: "document" }
  | { kind: "section"; heading: string }
  | { kind: "block"; block_id: string; block_sha256: string }
  | { kind: "quote"; block_id: string; block_sha256: string; exact_quote: string; prefix: string; suffix: string }
  | { kind: "locator"; label: string };

export interface ReviewItem {
  item_id: string;
  title: string;
  source_text: string;
  source_pointer: string;
  target: ReviewTarget;
  recommendation: {
    action: string;
    rationale: string;
    proposed_text: string | null;
    risk: string;
  };
  initial_disposition: ReviewDisposition;
  metadata: Record<string, unknown>;
}

export interface ItemLocation {
  item_id: string;
  block_id: string;
  start: number;
  end: number;
}

export interface ComparisonRow {
  before_block_id: string;
  after_block_id: string;
}

export interface BilingualRow {
  source: string[];
  translation: string[];
}

export interface ReviewWorkspaceV2 {
  schema_version: "2";
  manuscript?: { origin: "spec" | "standalone"; manuscript_id: string };
  round?: ReviewRound;
  workspace_id: string;
  snapshot_id: string;
  adapter: ReviewAdapter;
  title: string;
  source: {
    format: ReviewFormat;
    entry_path: string;
    files: ReviewSourceFile[];
    capture_limitations: string[];
  };
  document: {
    blocks: ReviewBlock[];
    pdf?: PdfDocument;
    item_locations?: ItemLocation[];
    comparison?: {
      base_path: string;
      rows: ComparisonRow[];
    };
    bilingual?: {
      source_language: string;
      translation_language: string;
      translation_path: string;
      rows: BilingualRow[];
    };
  };
  assets: ReviewAsset[];
  items: ReviewItem[];
  workflow: {
    selector: string | null;
    formal_action: FormalAction;
    mutation_authority: "researchspec-cli-only";
    handoff_instruction: string;
  };
}

export interface TextAnchor {
  kind: "text";
  snapshot_id: string;
  block_id: string;
  end_block_id?: string;
  start: number;
  end: number;
  exact_quote: string;
  prefix: string;
  suffix: string;
}

export interface WholeAnchor {
  kind: "whole";
  snapshot_id: string;
  block_id: string;
  exact_quote: string;
  prefix: string;
  suffix: string;
  resource_id: string | null;
}

export interface ImageAnchor {
  kind: "image";
  snapshot_id: string;
  block_id: string;
  exact_quote: string;
  prefix: string;
  suffix: string;
  resource_id: string | null;
  mark: ImageMark;
}

export type CommentAnchor = TextAnchor | WholeAnchor | ImageAnchor;

export interface UserComment {
  comment_id: string;
  origin: "user";
  body: string;
  anchor: CommentAnchor;
}

export interface ItemDecisionDraft {
  disposition: ReviewDisposition;
  note: string;
  proposed_text: string | null;
}

export interface ItemDecisionExport extends ItemDecisionDraft {
  item_id: string;
}

export interface ReviewResultV2 {
  schema_version: "2";
  workspace: ReviewWorkspaceV2;
  snapshot_id: string;
  export_revision: number;
  decisions: ItemDecisionExport[];
  comments: UserComment[];
  assessments?: Assessment[];
  overall_note: string;
  exported_at: string;
}

export interface EditorDraftSnapshot {
  anchor: CommentAnchor;
  comment_id: string | null;
  body: string;
}

export interface DraftContent {
  comment_seq: number;
  assessments?: Record<string, Assessment>;
  last_submitted_assessments?: Record<string, Assessment>;
  position?: { block: string; before: boolean; offset: number; viewport: number };
  overall_note: string;
  decisions: Record<string, ItemDecisionDraft>;
  comments: UserComment[];
  editor: EditorDraftSnapshot | null;
}

export interface DraftState {
  draft_revision: number;
  export_revision: number;
  save_id?: string;
  draft?: DraftContent;
  submission?: { submission_id: string; exported_at: string };
  confirmed: boolean;
}

/* Revision Master v1 Contract Types */
export type RMStage = "coverage" | "board" | "strategy" | "round";
export type RMDispositionAction = "include" | "adjust" | "defer" | "exclude";
export type RMFeedbackCategory =
  | "dispositions"
  | "annotations"
  | "confirmations"
  | "seen"
  | "focus_requests"
  | "overall_note";

export interface RMContext {
  task_id: string;
  selector: string;
  run_id: string;
  node_id: string;
  round_id: string | null;
  stage: RMStage;
  formal_status: string | null;
  active_comment_id: string | null;
}

export interface RMDocument {
  document_id: string;
  title: string;
  source_path: string | null;
  role: "review" | "manuscript" | "before" | "after";
  original_text: string;
  blocks: ReviewBlock[];
}

export interface RMLocation {
  location_id: string;
  comment_id: string;
  document_id: string;
  block_id: string;
  start: number;
  end: number;
  label: string;
  paired_location_id: string | null;
}

export interface RMScope {
  scope_id: string;
  kind: RMStage;
  target_ids: string[];
  baseline: {
    tables: Record<string, Array<Record<string, unknown>>>;
    files: ReviewSourceFile[];
    unresolved?: string[];
  };
}

export interface RMPendingFeedback {
  status: string;
  note: string;
}

export type RMBusinessRow = Record<string, unknown>;

export interface RMWorkspace {
  schema_version: "revision-master-review-workspace.v1";
  workspace_id: string;
  snapshot_id: string;
  title: string;
  context: RMContext;
  business: Record<string, RMBusinessRow[]>;
  scopes: RMScope[];
  sources: {
    files: ReviewSourceFile[];
    capture_limitations: string[];
  };
  documents: RMDocument[];
  assets: ReviewAsset[];
  locations: RMLocation[];
  unresolved: string[];
  next_step: string;
  pending_feedback: RMPendingFeedback[];
}

export interface RMFeedbackBase {
  feedback_id: string;
  scope_id: string;
  target_id: string;
  note: string;
}

export interface RMDispositionEntry extends RMFeedbackBase {
  action: RMDispositionAction;
}

export interface RMAnnotationEntry extends RMFeedbackBase {
  anchor: TextAnchor | WholeAnchor | null;
}

export interface RMConfirmationEntry extends RMFeedbackBase {
  kind: "coverage" | "board" | "strategy";
  members: string[];
}

export interface RMFeedbackMap {
  dispositions: RMDispositionEntry[];
  annotations: RMAnnotationEntry[];
  confirmations: RMConfirmationEntry[];
  seen: RMFeedbackBase[];
  focus_requests: RMFeedbackBase[];
  overall_note: RMFeedbackBase[];
}

export interface RMDraft {
  draft_id: string;
  export_revision: number;
  feedback: RMFeedbackMap;
  saved_at?: string;
}

export interface RMResult {
  schema_version: "revision-master-review-result.v1";
  workspace: RMWorkspace;
  snapshot_id: string;
  result_id: string;
  draft_id: string;
  export_revision: number;
  exported_at: string;
  feedback: RMFeedbackMap;
}

export interface ReviewSessionReceipt {
  submission_id: string;
  result_path: string;
  history_path: string;
  cursor: number;
}

export interface EditionLabel { edition_id: string; ordinal: number }
export interface EditionView extends EditionLabel {
  blocks: ReviewBlock[];
  images: Record<string, string>;
  sides: { role: string; language: string; offset: number }[];
  pages: { image_id: string; number: number }[];
}

export interface ReviewSessionBridge {
  draft?: {
    (payload: unknown): Promise<DraftState>;
    (payload: unknown, commit: true): Promise<ReviewSessionReceipt>;
  };
  history(id: undefined, signal: AbortSignal): Promise<EditionLabel[]>;
  history(id: string, signal: AbortSignal): Promise<EditionView>;
  uuid(): string;
  discuss?(message: unknown, signal: AbortSignal): Promise<unknown>;
  workspace: unknown;
  resultPath: string;
  submit(result: unknown): Promise<ReviewSessionReceipt>;
}

declare global {
  interface Window {
    researchspecReviewSession?: ReviewSessionBridge;
  }
}
