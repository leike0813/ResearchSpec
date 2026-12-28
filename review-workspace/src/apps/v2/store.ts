import { resolveAgentLocation } from "../../../../src/review-workspace/discussion-target";
import { issueState } from "../../../../src/review-workspace/round-contract";
import type {
  Assessment,
  Evidence,
  IssueState,
  ReviewRound,
  RoundIssue,
  RoundResponse,
} from "../../../../src/review-workspace/round-contract";
import { create } from "zustand";
import { createDraftSync, type SyncStatus } from "./draft-sync";
import { computeWorkspaceComparisonDiffs, type DiffRange } from "../../core/diff";
import { expandAnchorToBlockSlices } from "../../core/flow-anchor";
import { createEmptyHistory, pushHistory, stepRedo, stepUndo, type HistoryStacks } from "../../core/history";
import { describeImageAnchor } from "../../core/image-mark-math";
import {
  createDualChannelSaver,
  downloadJsonFile,
  loadUiPrefs,
  saveUiPrefs,
  storageGet,
  storageRemove,
  storageSet,
  type DualChannelSaver,
} from "../../core/storage";
import type {
  CommentAnchor,
  DraftContent,
  ImageMark,
  ItemDecisionDraft,
  ItemLocation,
  ReviewAsset,
  ReviewBlock,
  ReviewDisposition,
  ReviewItem,
  ReviewResultV2,
  ReviewWorkspaceV2,
  TextAnchor,
  UserComment,
} from "../../core/types";
import {
  buildResult,
  DISPOSITIONS,
  isDraftAnchorUsable,
  isObject,
  isUsableComment,
  makeWholeAnchor,
  validateResultAgainstWorkspace,
  validateWorkspace,
} from "../../core/v2-contract";
import { notifyToast } from "../../kit/toast";
import {
  assessmentForRound,
  canAssessIssue,
  canResolveIssue,
  collectAssessments,
  sameAssessment,
  validStoredAssessment,
} from "./round";

const embedded = typeof document === "undefined" ? null : document.getElementById("pdf-pages");
const pdfBundle = embedded ? JSON.parse(embedded.textContent!) as {
  snapshot: string; images: Record<string, string>; workspace?: ReviewWorkspaceV2;
} : null;
embedded?.remove();
export const offlineWorkspace = pdfBundle?.workspace;

export type ReadingPoint = { block: string; before: boolean; offset: number; viewport: number };
export type ScrollStop = ReadingPoint & { query: string; hit: number };

export interface DerivedIndexes {
  bibliography: Map<string, ReviewBlock | undefined>;
  before: Set<string>;
  blockMap: Map<string, ReviewBlock>;
  assetMap: Map<string, ReviewAsset>;
  pdfPages: Map<string, number>;
  positions: Map<string, number>;
  sections: Map<string, string | null>;
  locations: Map<string, ItemLocation>;
  diffRanges: Record<string, DiffRange[]>;
  changedRowCount: number;
  changedBlockIds: Set<string>;
}

export interface RoundEntryView {
  issue: RoundIssue;
  response?: RoundResponse;
  assessment?: Assessment;
  lastSubmitted?: Assessment;
  state: IssueState;
  canResolve: boolean;
  sectionLabel: string;
  ordinal: number;
}

export interface UnifiedReviewEntry {
  id: string;
  origin: "agent" | "user" | "round";
  item?: ReviewItem;
  comment?: UserComment;
  round?: RoundEntryView;
  location: { blockId: string; start: number; end: number } | null;
  section: string | null;
  sectionLabel?: string;
  title: string;
  body: string;
  quote: string;
}

export interface ActiveComposerState {
  anchor: CommentAnchor;
  originalAnchor: CommentAnchor;
  commentId: string | null;
  body: string;
  reselecting: boolean;
}

export interface PendingSelection {
  workspaceId: string;
  anchor: TextAnchor;
  backwards: boolean;
  touch: boolean;
}

interface HistorySnapshot {
  comments: UserComment[];
  decisions: Record<string, ItemDecisionDraft>;
  assessments: Record<string, Assessment>;
  activeId: string | null;
}

export interface V2StoreState {
  workspace: ReviewWorkspaceV2 | null;
  indexes: DerivedIndexes | null;
  comments: UserComment[];
  decisions: Record<string, ItemDecisionDraft>;
  assessments: Record<string, Assessment>;
  lastSubmittedAssessments: Record<string, Assessment>;
  commentSeq: number;
  overallNote: string;
  exportRevision: number;
  activeId: string | null;
  forcedId: string | null;
  expandedIds: Record<string, boolean>;
  collapsedGroups: Record<string, boolean>;

  // Filter & Search
  originFilter: "all" | "agent" | "user" | "round";
  dispositionFilter: "all" | ReviewDisposition;
  roundStateFilter: "all" | IssueState;
  cardSearch: string;
  docSearch: string;
  docHitIndex: number;

  // Reading view state
  pdfVisible: boolean;
  pdfPage: number;
  showComparison: boolean;
  onlyChangedDiffs: boolean;
  paperZoom: number;
  tocFolded: boolean;
  scrollStops: ScrollStop[];
  readPercent: number;
  currentSectionId: string | null;

  // Interactive overlays
  pendingSelection: PendingSelection | null;
  composer: ActiveComposerState | null;
  imageModal: { blockId: string; selectedCommentId: string | null } | null;
  formulaSourceBlockId: string | null;

  // Draft & Session status
  storageAvailable: boolean;
  draftDirty: boolean;
  syncStatus?: SyncStatus;
  restorePoint?: ReadingPoint;
  readingPoint?: ReadingPoint;
  savePoint(point: ReadingPoint): void;
  lastSavedAt: string | null;
  submitting: boolean;
  submittedBanner: { revision: number; path: string } | null;

  // Undo / Redo
  history: HistoryStacks<HistorySnapshot>;

  // Actions
  importRawWorkspace(raw: unknown): boolean;
  setActiveId(id: string | null, opts?: { forceVisible?: boolean }): void;
  toggleExpanded(id: string, forceOpen?: boolean): void;
  toggleGroupCollapsed(key: string, collapsed: boolean): void;
  setFilters(patch: {
    originFilter?: "all" | "agent" | "user" | "round";
    dispositionFilter?: "all" | ReviewDisposition;
    roundStateFilter?: "all" | IssueState;
    cardSearch?: string;
  }): void;
  resetCardFilters(): void;
  setDocSearch(query: string): void;
  setDocHitIndex(index: number): void;
  setShowComparison(show: boolean): void;
  setOnlyChangedDiffs(only: boolean): void;
  setPaperZoom(zoom: number): void;
  setTocFolded(folded: boolean): void;
  pushScrollStop(point: ReadingPoint): void;
  popScrollStop(): ScrollStop | null;
  setPendingSelection(sel: PendingSelection | null): void;

  // Composer & comments
  openComposerForText(anchor: TextAnchor): void;
  openComposerForWhole(blockId: string): void;
  openComposerForEdit(comment: UserComment): void;
  setComposerBody(body: string): void;
  setComposerAnchor(anchor: CommentAnchor, stopReselect?: boolean): void;
  setComposerReselecting(flag: boolean): void;
  closeComposer(persist?: boolean): void;
  saveComposer(fromDiscussion?: Pick<UserComment, "anchor" | "body">): UserComment | null;

  // Image modal & formula modal
  openImageModal(blockId: string, selectedCommentId?: string | null): void;
  closeImageModal(): void;
  createImageMarkComment(blockId: string, mark: ImageMark, body: string): string;
  updateImageMarkComment(commentId: string, patch: { mark?: ImageMark; body?: string }): void;
  setFormulaSourceBlockId(blockId: string | null): void;

  // Mutations
  setItemDisposition(itemId: string, disposition: ReviewDisposition): void;
  setItemNote(itemId: string, note: string): void;
  setItemProposedText(itemId: string, proposedText: string | null): void;
  setAssessment(issueId: string, decision: Assessment["decision"] | null): void;
  setAssessmentReason(issueId: string, reason: string): void;
  revertAssessment(issueId: string): void;
  removeComment(commentId: string): void;
  setOverallNote(value: string): void;
  undo(): void;
  redo(): void;
  clearDraft(): void;
  dismissSubmittedBanner(): void;
  prepareValidatedResult(): ReviewResultV2 | null;
  downloadResult(): boolean;
  submitResult(): Promise<boolean>;
  flushDraftNow(): boolean;
}

function v2StorageKey(workspace: ReviewWorkspaceV2): string {
  return `researchspec-review-v2:${workspace.workspace_id}:${workspace.snapshot_id}`;
}

function buildIndexes(workspace: ReviewWorkspaceV2): DerivedIndexes {
  const blockMap = new Map<string, ReviewBlock>();
  const assetMap = new Map<string, ReviewAsset>();
  const positions = new Map<string, number>();
  const sections = new Map<string, string | null>();
  const locations = new Map<string, ItemLocation>();
  const bibliography = new Map<string, ReviewBlock | undefined>();
  const before = new Set<string>();
  let heading: string | null = null;

  workspace.document.blocks.forEach((block, idx) => {
    blockMap.set(block.id, block);
    if (block.kind === "bibliography" && block.resource_id) {
      bibliography.set(block.resource_id, bibliography.has(block.resource_id) ? undefined : block);
    }
    positions.set(block.id, idx);
    if (block.kind === "heading" && block.level !== null && block.level <= 4) heading = block.id;
    sections.set(block.id, heading);
  });
  for (const asset of workspace.assets) assetMap.set(asset.id, asset);
  const pdfPages = new Map<string, number>();
  const pdf = workspace.document.pdf;
  if (pdf) {
    let position = workspace.document.blocks.length - pdf.pages.reduce((n, page) => n + page.text_ids.length + 1, 0);
    for (const page of pdf.pages) {
      for (const id of [...page.text_ids, page.image_id]) {
        pdfPages.set(id, page.number);
        positions.set(id, position++);
        sections.set(id, null);
      }
      if (pdfBundle?.snapshot === workspace.snapshot_id && (!offlineWorkspace || offlineWorkspace.document.pdf === pdf)) {
        const base64 = pdfBundle.images[page.image_id];
        if (typeof base64 === "string" && base64) assetMap.set(page.image_id, { id: page.image_id, mime: "image/jpeg", source_path: pdf.source_path, base64 });
      }
    }
  }
  for (const loc of workspace.document.item_locations ?? []) locations.set(loc.item_id, loc);

  if (workspace.document.comparison) {
    workspace.document.comparison.rows.forEach((row, i) => {
      before.add(row.before_block_id);
      positions.set(row.before_block_id, i * 2);
      positions.set(row.after_block_id, i * 2 + 1);
      sections.set(row.before_block_id, sections.get(row.after_block_id) ?? null);
    });
  }
  if (workspace.document.bilingual) {
    let pos = 0;
    for (const row of workspace.document.bilingual.rows) {
      for (const id of row.translation) before.add(id);
      const sec = sections.get(row.source[0] ?? "") ?? null;
      for (const id of [...row.source, ...row.translation]) {
        positions.set(id, pos++);
        sections.set(id, sec);
      }
    }
  }
  const { rangesByBlock, changedRowCount, changedBlockIds } = computeWorkspaceComparisonDiffs(workspace);
  return { bibliography, before, blockMap, assetMap, pdfPages, positions, sections, locations, diffRanges: rangesByBlock, changedRowCount, changedBlockIds };
}

export function resolveUserLocation(
  comment: UserComment,
  workspace: ReviewWorkspaceV2,
): { blockId: string; start: number; end: number } | null {
  const slices = expandAnchorToBlockSlices(workspace.document.blocks, comment.anchor);
  const first = slices[0];
  if (!first) return null;
  return { blockId: first.blockId, start: first.start, end: first.end };
}

function locateEvidenceInWorkspace(
  evidence: Evidence | undefined,
  indexes: DerivedIndexes,
): { blockId: string; start: number; end: number } | null {
  if (!evidence?.block_id || !evidence.quote) return null;
  const block = indexes.blockMap.get(evidence.block_id);
  if (!block) return null;
  const start = block.text.indexOf(evidence.quote);
  if (start < 0) return null;
  return { blockId: block.id, start, end: start + evidence.quote.length };
}

function resolveRoundLocation(
  issue: RoundIssue,
  round: ReviewRound,
  workspace: ReviewWorkspaceV2,
  indexes: DerivedIndexes,
): { blockId: string; start: number; end: number } | null {
  const response = issue.response;
  if (response?.after && response.target_id === round.edition_id) {
    const location = locateEvidenceInWorkspace(response.after, indexes);
    if (location) return location;
  }
  if (response?.before && response.baseline_id === round.edition_id) {
    const location = locateEvidenceInWorkspace(response.before, indexes);
    if (location) return location;
  }
  if (issue.origin.workspace_id === workspace.workspace_id) {
    return locateEvidenceInWorkspace(
      { block_id: issue.origin.block_id, quote: issue.origin.quote },
      indexes,
    );
  }
  return null;
}

export function computeUnifiedEntries(
  workspace: ReviewWorkspaceV2 | null,
  indexes: DerivedIndexes | null,
  comments: UserComment[],
  assessments: Record<string, Assessment> = {},
  lastSubmittedAssessments: Record<string, Assessment> = {},
): UnifiedReviewEntry[] {
  if (!workspace || !indexes) return [];
  const list: UnifiedReviewEntry[] = [];
  for (const item of workspace.items) {
    const loc = resolveAgentLocation(item, workspace, indexes);
    list.push({
      id: item.item_id,
      origin: "agent",
      item,
      location: loc,
      section: loc ? (indexes.sections.get(loc.blockId) ?? null) : null,
      title: item.title,
      body: item.recommendation.action,
      quote: item.source_text,
    });
  }
  for (const comment of comments) {
    const loc = resolveUserLocation(comment, workspace);
    list.push({
      id: comment.comment_id,
      origin: "user",
      comment,
      location: loc,
      section: loc ? (indexes.sections.get(loc.blockId) ?? null) : null,
      title: indexes.pdfPages.has(comment.anchor.block_id)
        ? "PDF · 第 " + indexes.pdfPages.get(comment.anchor.block_id) + " 页" : comment.comment_id,
      body: comment.body,
      quote:
        comment.anchor.kind === "image"
          ? `${describeImageAnchor(comment.anchor)} · ${comment.anchor.exact_quote}`
          : comment.anchor.exact_quote,
    });
  }
  const round = workspace.round;
  if (round) {
    for (const issue of round.issues) {
      const assessment = assessmentForRound(round, issue, assessments[issue.issue_id]);
      const lastSubmitted = assessmentForRound(round, issue, lastSubmittedAssessments[issue.issue_id]);
      const location = resolveRoundLocation(issue, round, workspace, indexes);
      const headingId = location ? (indexes.sections.get(location.blockId) ?? null) : null;
      const headingText = headingId ? (indexes.blockMap.get(headingId)?.text ?? "") : "";
      const sectionLabel = issue.section?.trim() || headingText;
      list.push({
        id: issue.issue_id,
        origin: "round",
        round: {
          issue,
          response: issue.response,
          assessment,
          lastSubmitted,
          state: issueState(issue, assessment),
          canResolve: canResolveIssue(issue),
          sectionLabel: headingText || sectionLabel,
          ordinal: round.ordinal,
        },
        location,
        section: headingId,
        sectionLabel: headingText || sectionLabel,
        title: issue.origin.comment_id ? "原意见 " + issue.origin.comment_id : "跨轮意见",
        body: issue.body,
        quote: issue.origin.quote,
      });
    }
  }
  list.sort((a, b) => {
    const ai = a.location ? (indexes.positions.get(a.location.blockId) ?? Infinity) : Infinity;
    const bi = b.location ? (indexes.positions.get(b.location.blockId) ?? Infinity) : Infinity;
    if (ai !== bi) return ai - bi;
    return (a.location?.start ?? 0) - (b.location?.start ?? 0);
  });
  return list;
}

export function getHeadingBlocks(workspace: ReviewWorkspaceV2): ReviewBlock[] {
  const { comparison, bilingual } = workspace.document;
  if (bilingual) {
    return workspace.document.blocks.filter(
      (b) => b.kind === "heading" && b.level !== null && b.level <= 4 && b.source_path === workspace.source.entry_path,
    );
  }
  const after = comparison ? new Set(comparison.rows.map((r) => r.after_block_id)) : null;
  return workspace.document.blocks.filter(
    (b) => b.kind === "heading" && b.level !== null && b.level <= 4 && (!after || after.has(b.id)),
  );
}

let retryResultCache: ReviewResultV2 | null = null;
let saver: DualChannelSaver | null = null;

function commentSeqFromId(id: string): number {
  const match = /^U-(\d+)$/.exec(id);
  return match && Number.isSafeInteger(Number(match[1])) ? Number(match[1]) : 0;
}

function maxUsedCommentSeq(workspace: ReviewWorkspaceV2, comments: UserComment[]): number {
  let max = 0;
  for (const item of workspace.items) max = Math.max(max, commentSeqFromId(item.item_id));
  for (const comment of comments) max = Math.max(max, commentSeqFromId(comment.comment_id));
  for (const issue of workspace.round?.issues ?? []) max = Math.max(max, commentSeqFromId(issue.origin.comment_id));
  return max;
}

function nextCommentId(
  workspace: ReviewWorkspaceV2,
  comments: UserComment[],
  seq: number,
): { id: string; seq: number } {
  const idx = Math.max(seq, maxUsedCommentSeq(workspace, comments)) + 1;
  return { id: `U-${String(idx).padStart(3, "0")}`, seq: idx };
}

export let sync: ReturnType<typeof createDraftSync> | undefined;

export function projectDraft(state: V2StoreState): DraftContent {
  return {
    comments: state.comments, decisions: state.decisions, comment_seq: state.commentSeq,
    overall_note: state.overallNote,
    ...(state.workspace?.round && { assessments: state.assessments, last_submitted_assessments: state.lastSubmittedAssessments }),
    editor: state.composer ? { anchor: state.composer.anchor, comment_id: state.composer.commentId, body: state.composer.body } : null,
    position: state.readingPoint,
  };
}

function restoreFields(workspace: ReviewWorkspaceV2, saved?: Record<string, unknown>) {
  const decisions: Record<string, ItemDecisionDraft> = {};
  for (const item of workspace.items) {
    decisions[item.item_id] = {
      disposition: item.initial_disposition,
      note: "",
      proposed_text: item.recommendation.proposed_text,
    };
  }
  let comments: UserComment[] = [];
  const assessments: Record<string, Assessment> = {};
  const lastSubmittedAssessments: Record<string, Assessment> = {};
  let commentSeq = maxUsedCommentSeq(workspace, []);
  let overallNote = "";
  let exportRevision = 0;
  let lastSavedAt: string | null = null;
  let restoredComposer: ActiveComposerState | null = null;

  if (saved) {
    if (typeof saved.saved_at === "string") lastSavedAt = saved.saved_at;
    if (typeof saved.overall_note === "string") overallNote = saved.overall_note;
    if (typeof saved.export_revision === "number" && Number.isInteger(saved.export_revision) && saved.export_revision >= 0) {
      exportRevision = saved.export_revision;
    }
    if (Array.isArray(saved.comments)) {
      comments = saved.comments.filter((c) => isUsableComment(c, workspace));
    }
    commentSeq = maxUsedCommentSeq(workspace, comments);
    if (typeof saved.comment_seq === "number" && Number.isSafeInteger(saved.comment_seq) && saved.comment_seq >= 0) {
      commentSeq = Math.max(commentSeq, saved.comment_seq);
    }
    if (isObject(saved.decisions)) {
      for (const [id, dec] of Object.entries(saved.decisions)) {
        const base = decisions[id];
        if (Object.hasOwn(decisions, id) && base && isObject(dec) && typeof dec.disposition === "string" && (DISPOSITIONS as readonly string[]).includes(dec.disposition)) {
          decisions[id] = {
            disposition: dec.disposition as ReviewDisposition,
            note: typeof dec.note === "string" ? dec.note : "",
            proposed_text:
              "proposed_text" in dec && (dec.proposed_text === null || typeof dec.proposed_text === "string")
                ? dec.proposed_text
                : base.proposed_text,
          };
        }
      }
    }
    if (workspace.round) {
      const round = workspace.round;
      const issues = new Map(round.issues.map((issue) => [issue.issue_id, issue]));
      const restore = (raw: unknown, target: Record<string, Assessment>) => {
        if (!isObject(raw)) return;
        for (const value of Object.values(raw)) {
          const valid = validStoredAssessment(value, round, issues);
          if (valid) target[valid.issue_id] = valid;
        }
      };
      restore(saved.assessments, assessments);
      restore(saved.last_submitted_assessments, lastSubmittedAssessments);
    }
    if (isObject(saved.editor) && typeof saved.editor.body === "string" && isDraftAnchorUsable(saved.editor.anchor, workspace)) {
      const cid = typeof saved.editor.comment_id === "string" ? saved.editor.comment_id : null;
      const existing = cid ? comments.find((c) => c.comment_id === cid) : null;
      if (cid === null || existing) {
        restoredComposer = {
          anchor: structuredClone(saved.editor.anchor),
          originalAnchor: structuredClone(existing ? existing.anchor : saved.editor.anchor),
          commentId: cid,
          body: saved.editor.body,
          reselecting: false,
        };
      }
    }
  }

  return { comments, decisions, assessments, lastSubmittedAssessments, commentSeq, overallNote,
    exportRevision, lastSavedAt, composer: restoredComposer };
}

export const useV2Store = create<V2StoreState>((set, get) => {
  const persistNow = (localOnly = false): boolean => {
    const state = get();
    if (!state.workspace) return false;
    const savedAt = new Date().toISOString();
    let payload: string;
    try {
      payload = JSON.stringify({
        workspace_id: state.workspace.workspace_id,
        snapshot_id: state.workspace.snapshot_id,
        export_revision: state.exportRevision,
        ...projectDraft(state),
        saved_at: savedAt,
      });
    } catch {
      set({ storageAvailable: false, draftDirty: true });
      return false;
    }
    const ok = storageSet(v2StorageKey(state.workspace), payload);
    if (!localOnly) sync?.changed();
    set({
      storageAvailable: ok,
      draftDirty: !ok,
      lastSavedAt: ok ? savedAt : state.lastSavedAt,
    });
    return ok;
  };

  saver = createDualChannelSaver(persistNow, 180, 5000);

  const scheduleSave = (): void => {
    retryResultCache = null;
    if (!get().draftDirty) set({ draftDirty: true });
    saver?.schedule();
  };

  const snapForHistory = (): HistorySnapshot => {
    const s = get();
    return { comments: s.comments, decisions: s.decisions, assessments: s.assessments, activeId: s.activeId };
  };

  const initialPrefs = loadUiPrefs("v2");

  return {
    workspace: null,
    indexes: null,
    comments: [],
    decisions: {},
    assessments: {},
    lastSubmittedAssessments: {},
    commentSeq: 0,
    overallNote: "",
    exportRevision: 0,
    activeId: null,
    forcedId: null,
    expandedIds: {},
    collapsedGroups: {},

    originFilter: "all",
    dispositionFilter: "all",
    roundStateFilter: "all",
    cardSearch: "",
    docSearch: "",
    docHitIndex: 0,

    pdfVisible: false,
    pdfPage: 1,
    showComparison: true,
    onlyChangedDiffs: false,
    paperZoom: Math.min(200, Math.max(80, initialPrefs.paperZoom ?? 100)),
    readPercent: 0,
    currentSectionId: null,
    tocFolded: false,
    scrollStops: [],

    pendingSelection: null,
    composer: null,
    imageModal: null,
    formulaSourceBlockId: null,

    storageAvailable: true,
    draftDirty: false,
    lastSavedAt: null,
    submitting: false,
    submittedBanner: null,

    history: createEmptyHistory<HistorySnapshot>(),

    importRawWorkspace(raw) {
      if (isObject(raw) && raw.schema_version === "2" && isObject(raw.workspace)) {
        notifyToast("这是导出的审阅结果，请导入 review-workspace.v2 工作区文件。");
        return false;
      }
      let workspace: ReviewWorkspaceV2;
      try {
        workspace = validateWorkspace(raw);
      } catch (error) {
        notifyToast(`工作区校验未通过：${error instanceof Error ? error.message : String(error)}`);
        return false;
      }
      if (get().workspace) saver?.flush();
      saver?.cancel();
      retryResultCache = null;

      const indexes = buildIndexes(workspace);
      sync?.close();
      sync = undefined;
      const stored = storageGet(v2StorageKey(workspace));
      let saved: Record<string, unknown> | undefined;
      try {
        const raw: unknown = JSON.parse(stored.value ?? "null");
        if (isObject(raw) && raw.workspace_id === workspace.workspace_id && raw.snapshot_id === workspace.snapshot_id)
          saved = raw;
      } catch { /* Leave damaged drafts untouched. */ }
      const fields = restoreFields(workspace, saved);
      set({
        workspace,
        indexes,
        ...fields,
        syncStatus: undefined,
        readingPoint: undefined,
        restorePoint: undefined,
        activeId: null,
        forcedId: null,
        expandedIds: {},
        collapsedGroups: {},
        originFilter: "all",
        dispositionFilter: "all",
        roundStateFilter: "all",
        cardSearch: "",
        docSearch: "",
        docHitIndex: 0,
        pdfVisible: Boolean(workspace.document.pdf && workspace.source.format === "pdf"),
        pdfPage: 1,
        showComparison: true,
        onlyChangedDiffs: false,
        scrollStops: [],
        tocFolded: false,
        readPercent: 0,
        currentSectionId: null,
        pendingSelection: null,
        imageModal: null,
        formulaSourceBlockId: null,
        storageAvailable: stored.ok,
        draftDirty: false,
        submittedBanner: null,
        history: createEmptyHistory(),
      });
      const bridge = window.researchspecReviewSession;
      if (bridge?.draft) {
        sync = createDraftSync(workspace, bridge, !!saved, () => projectDraft(get()),
          syncStatus => set({ syncStatus }), (remote, restore) => {
            const draft = remote.draft;
            if (restore && draft) {
              saver?.cancel();
              retryResultCache = null;
              set({ ...restoreFields(workspace, { ...draft }), readingPoint: draft.position, restorePoint: draft.position,
                history: createEmptyHistory(), activeId: null, forcedId: null, pendingSelection: null, imageModal: null });
            }
            set({ exportRevision: remote.export_revision, ...(remote.confirmed && draft?.assessments &&
              { lastSubmittedAssessments: draft.assessments }) });
            if (restore || remote.confirmed) persistNow(true);
          });
        sync.start();
      }
      return true;
    },

    savePoint(point) {
      if (!sync || get().readingPoint === point) return;
      set({ readingPoint: point });
      sync.changed();
    },

    setActiveId(id, opts) {
      set((state) => {
        const nextCollapsed = { ...state.collapsedGroups };
        if (id && opts?.forceVisible && state.workspace && state.indexes) {
          const entry = computeUnifiedEntries(
            state.workspace,
            state.indexes,
            state.comments,
            state.assessments,
            state.lastSubmittedAssessments,
          ).find((e) => e.id === id);
          if (entry) nextCollapsed[entry.section ?? "top"] = false;
        }
        return {
          activeId: id,
          forcedId: opts?.forceVisible ? id : state.forcedId,
          collapsedGroups: nextCollapsed,
        };
      });
    },

    toggleExpanded(id, forceOpen) {
      set((state) => ({
        expandedIds: {
          ...state.expandedIds,
          [id]: forceOpen !== undefined ? forceOpen : !state.expandedIds[id],
        },
      }));
    },

    toggleGroupCollapsed(key, collapsed) {
      set((state) => ({ collapsedGroups: { ...state.collapsedGroups, [key]: collapsed } }));
    },

    setFilters(patch) {
      set((state) => {
        const originFilter = patch.originFilter ?? state.originFilter;
        const roundStateFilter = patch.roundStateFilter
          ?? (patch.originFilter && patch.originFilter !== "round" ? "all" : state.roundStateFilter);
        return {
          originFilter,
          dispositionFilter: patch.dispositionFilter ?? state.dispositionFilter,
          roundStateFilter,
          cardSearch: patch.cardSearch ?? state.cardSearch,
          forcedId: null,
        };
      });
    },

    resetCardFilters() {
      set({ originFilter: "all", dispositionFilter: "all", roundStateFilter: "all", cardSearch: "", forcedId: null });
    },

    setDocSearch(query) {
      set({ docSearch: query, docHitIndex: 0 });
    },

    setDocHitIndex(index) {
      set({ docHitIndex: index });
    },

    setShowComparison(show) {
      set({ showComparison: show });
    },

    setOnlyChangedDiffs(only) {
      set({ onlyChangedDiffs: only });
    },

    setPaperZoom(zoom) {
      const clamped = Math.max(80, Math.min(200, Math.round(zoom)));
      set({ paperZoom: clamped });
      const prev = loadUiPrefs("v2");
      saveUiPrefs("v2", { ...prev, paperZoom: clamped });
    },

    setTocFolded(folded) {
      set({ tocFolded: folded });
    },

    pushScrollStop(point) {
      set((state) => ({ scrollStops: [...state.scrollStops.slice(-19), { ...point, query: state.docSearch, hit: state.docHitIndex }] }));
    },

    popScrollStop() {
      const stops = get().scrollStops;
      if (stops.length === 0) return null;
      const last = stops[stops.length - 1]!;
      set({ scrollStops: stops.slice(0, -1), docSearch: last.query, docHitIndex: last.hit });
      return last;
    },

    setPendingSelection(sel) {
      if (sel || get().pendingSelection) set({ pendingSelection: sel });
    },

    openComposerForText(anchor) {
      if (get().composer) return;
      set({
        pendingSelection: null,
        composer: {
          anchor,
          originalAnchor: structuredClone(anchor),
          commentId: null,
          body: "",
          reselecting: false,
        },
      });
    },

    openComposerForWhole(blockId) {
      const { workspace, indexes } = get();
      if (!workspace || !indexes) return;
      const block = indexes.blockMap.get(blockId);
      if (!block) return;
      const anchor = makeWholeAnchor(block, workspace.snapshot_id);
      set({
        pendingSelection: null,
        composer: {
          anchor,
          originalAnchor: structuredClone(anchor),
          commentId: null,
          body: "",
          reselecting: false,
        },
      });
    },

    openComposerForEdit(comment) {
      if (comment.anchor.kind === "image") {
        set({ imageModal: { blockId: comment.anchor.block_id, selectedCommentId: comment.comment_id } });
        return;
      }
      set({
        pendingSelection: null,
        composer: {
          anchor: structuredClone(comment.anchor),
          originalAnchor: structuredClone(comment.anchor),
          commentId: comment.comment_id,
          body: comment.body,
          reselecting: false,
        },
      });
    },

    setComposerBody(body) {
      set((state) => (state.composer ? { composer: { ...state.composer, body } } : state));
      scheduleSave();
    },

    setComposerAnchor(anchor, stopReselect = true) {
      set((state) =>
        state.composer
          ? {
              composer: {
                ...state.composer,
                anchor: structuredClone(anchor),
                reselecting: stopReselect ? false : state.composer.reselecting,
              },
            }
          : state,
      );
      scheduleSave();
    },

    setComposerReselecting(flag) {
      set((state) => (state.composer ? { composer: { ...state.composer, reselecting: flag } } : state));
    },

    closeComposer(persist = true) {
      set({ composer: null, pendingSelection: null });
      if (persist) saver?.flush();
    },

    saveComposer(fromDiscussion) {
      const { workspace, indexes, composer: editor, comments, history, commentSeq } = get();
      const composer = fromDiscussion ? { ...fromDiscussion, commentId: null } : editor;
      if (!workspace || !indexes || !composer) return null;
      if (!composer.body.trim() || !isDraftAnchorUsable(composer.anchor, workspace)) return null;
      const existing = composer.commentId ? comments.find((c) => c.comment_id === composer.commentId) : null;
      const changed = !existing || existing.body !== composer.body || JSON.stringify(existing.anchor) !== JSON.stringify(composer.anchor);
      const nextHistory = changed ? pushHistory(history, snapForHistory()) : history;
      let saved: UserComment;
      let nextComments: UserComment[];
      let nextSeq = commentSeq;
      if (existing) {
        saved = { ...existing, body: composer.body, anchor: structuredClone(composer.anchor) };
        nextComments = comments.map((c) => (c.comment_id === existing.comment_id ? saved : c));
      } else {
        const allocated = nextCommentId(workspace, comments, commentSeq);
        nextSeq = allocated.seq;
        saved = {
          comment_id: allocated.id,
          origin: "user",
          body: composer.body,
          anchor: structuredClone(composer.anchor),
        };
        nextComments = [...comments, saved];
      }
      set({
        comments: nextComments,
        commentSeq: nextSeq,
        history: nextHistory,
        composer: fromDiscussion ? editor : null,
        activeId: saved.comment_id,
        forcedId: saved.comment_id,
      });
      saver?.flush();
      return saved;
    },

    openImageModal(blockId, selectedCommentId = null) {
      set({ imageModal: { blockId, selectedCommentId }, composer: null, pendingSelection: null });
    },

    closeImageModal() {
      set({ imageModal: null });
    },

    createImageMarkComment(blockId, mark, body) {
      const { workspace, indexes, comments, history, commentSeq } = get();
      if (!workspace || !indexes) return "";
      const block = indexes.blockMap.get(blockId);
      if (!block) return "";
      const anchor: CommentAnchor = {
        ...makeWholeAnchor(block, workspace.snapshot_id),
        kind: "image",
        mark: structuredClone(mark),
      };
      const allocated = nextCommentId(workspace, comments, commentSeq);
      const created: UserComment = {
        comment_id: allocated.id,
        origin: "user",
        body,
        anchor,
      };
      set({
        commentSeq: allocated.seq,
        history: pushHistory(history, snapForHistory()),
        comments: [...comments, created],
        activeId: created.comment_id,
        forcedId: created.comment_id,
      });
      saver?.flush();
      return created.comment_id;
    },

    updateImageMarkComment(commentId, patch) {
      const { comments, history } = get();
      const target = comments.find((c) => c.comment_id === commentId);
      if (!target || target.anchor.kind !== "image") return;
      const nextComments = comments.map((c) => {
        if (c.comment_id !== commentId || c.anchor.kind !== "image") return c;
        return {
          ...c,
          body: patch.body !== undefined ? patch.body : c.body,
          anchor: patch.mark ? { ...c.anchor, mark: structuredClone(patch.mark) } : c.anchor,
        };
      });
      set({
        history: pushHistory(history, snapForHistory()),
        comments: nextComments,
      });
      scheduleSave();
    },

    setFormulaSourceBlockId(blockId) {
      set({ formulaSourceBlockId: blockId });
    },

    setItemDisposition(itemId, disposition) {
      const { decisions, history, expandedIds } = get();
      const current = decisions[itemId];
      if (!current) return;
      const nextDisp: ReviewDisposition = current.disposition === disposition ? "pending" : disposition;
      set({
        history: pushHistory(history, snapForHistory()),
        decisions: { ...decisions, [itemId]: { ...current, disposition: nextDisp } },
        expandedIds: nextDisp === "revise" ? { ...expandedIds, [itemId]: true } : expandedIds,
      });
      scheduleSave();
    },

    setItemNote(itemId, note) {
      const { decisions, history } = get();
      const current = decisions[itemId];
      if (!current) return;
      set({
        history: pushHistory(history, snapForHistory(), { coalesceKey: `note:${itemId}` }),
        decisions: { ...decisions, [itemId]: { ...current, note } },
      });
      scheduleSave();
    },

    setItemProposedText(itemId, proposedText) {
      const { decisions, history } = get();
      const current = decisions[itemId];
      if (!current) return;
      set({
        history: pushHistory(history, snapForHistory(), { coalesceKey: `proposed:${itemId}` }),
        decisions: { ...decisions, [itemId]: { ...current, proposed_text: proposedText } },
      });
      scheduleSave();
    },

    setAssessment(issueId, decision) {
      const { workspace, assessments, history, expandedIds } = get();
      const round = workspace?.round;
      if (!round) return;
      const issue = round.issues.find((item) => item.issue_id === issueId);
      if (!issue) return;
      const current = assessmentForRound(round, issue, assessments[issueId]);
      if (decision === null) {
        if (!current) return;
        const next = { ...assessments };
        delete next[issueId];
        set({
          history: pushHistory(history, snapForHistory()),
          assessments: next,
          forcedId: issueId, expandedIds: { ...expandedIds, [issueId]: true },
        });
        scheduleSave();
        return;
      }
      if (!canAssessIssue(issue)) return;
      if (decision === "resolve" && !canResolveIssue(issue)) {
        notifyToast("证据不足，不能确认解决。");
        return;
      }
      if (current?.decision === decision) return;
      const nextAssessment: Assessment = current
        ? { ...current, decision }
        : {
            issue_id: issue.issue_id,
            response_id: issue.response!.response_id,
            edition_id: round.edition_id,
            decision,
            reason: "",
          };
      set({
        history: pushHistory(history, snapForHistory()),
        assessments: { ...assessments, [issueId]: nextAssessment },
        forcedId: issueId, expandedIds: { ...expandedIds, [issueId]: true },
      });
      scheduleSave();
    },

    setAssessmentReason(issueId, reason) {
      const { workspace, assessments, history } = get();
      const round = workspace?.round;
      if (!round) return;
      const issue = round.issues.find((item) => item.issue_id === issueId);
      const current = issue ? assessmentForRound(round, issue, assessments[issueId]) : undefined;
      if (!current) return;
      set({
        history: pushHistory(history, snapForHistory(), { coalesceKey: `assess:${issueId}` }),
        assessments: { ...assessments, [issueId]: { ...current, reason } },
      });
      scheduleSave();
    },

    revertAssessment(issueId) {
      const { workspace, assessments, lastSubmittedAssessments, history, expandedIds } = get();
      const round = workspace?.round;
      if (!round) return;
      const issue = round.issues.find((item) => item.issue_id === issueId);
      if (!issue) return;
      const previous = assessmentForRound(round, issue, lastSubmittedAssessments[issueId]);
      const current = assessments[issueId];
      if (previous) {
        if (sameAssessment(current, previous)) return;
        set({
          history: pushHistory(history, snapForHistory()),
          assessments: { ...assessments, [issueId]: previous },
          forcedId: issueId, expandedIds: { ...expandedIds, [issueId]: true },
        });
        scheduleSave();
        notifyToast("已恢复上次已提交判断", { undo: () => get().undo() });
        return;
      }
      if (!current) return;
      const next = { ...assessments };
      delete next[issueId];
      set({
        history: pushHistory(history, snapForHistory()),
        assessments: next,
        forcedId: issueId, expandedIds: { ...expandedIds, [issueId]: true },
      });
      scheduleSave();
      notifyToast("已撤销本次核对", { undo: () => get().undo() });
    },

    removeComment(commentId) {
      const { comments, history, activeId, forcedId } = get();
      if (!comments.some((c) => c.comment_id === commentId)) return;
      set({
        history: pushHistory(history, snapForHistory()),
        comments: comments.filter((c) => c.comment_id !== commentId),
        activeId: activeId === commentId ? null : activeId,
        forcedId: forcedId === commentId ? null : forcedId,
      });
      scheduleSave();
      notifyToast("批注已移除", { undo: () => get().undo() });
    },

    setOverallNote(value) {
      set({ overallNote: value });
      scheduleSave();
    },

    undo() {
      const res = stepUndo(get().history, snapForHistory());
      if (!res) return;
      set({
        history: res.stacks,
        comments: res.value.comments,
        decisions: res.value.decisions,
        assessments: res.value.assessments,
        activeId: res.value.activeId,
        forcedId: res.value.activeId,
      });
      scheduleSave();
    },

    redo() {
      const res = stepRedo(get().history, snapForHistory());
      if (!res) return;
      set({
        history: res.stacks,
        comments: res.value.comments,
        decisions: res.value.decisions,
        assessments: res.value.assessments,
        activeId: res.value.activeId,
        forcedId: res.value.activeId,
      });
      scheduleSave();
    },

    clearDraft() {
      const { workspace, lastSubmittedAssessments } = get();
      if (!workspace) return;
      saver?.cancel();
      retryResultCache = null;
      sync?.close();
      sync = undefined;
      storageRemove(v2StorageKey(workspace));
      const { decisions } = restoreFields(workspace);
      set({
        comments: [],
        decisions,
        assessments: lastSubmittedAssessments,
        overallNote: "",
        exportRevision: 0,
        activeId: null,
        forcedId: null,
        composer: null,
        imageModal: null,
        draftDirty: false,
        lastSavedAt: null,
        submittedBanner: null,
        history: createEmptyHistory(),
      });
      set({ syncStatus: undefined });
      notifyToast(window.researchspecReviewSession?.draft ? "已清除本地草稿，刷新后可重新连接主机" : "本地草稿已清除");
    },

    dismissSubmittedBanner() {
      set({ submittedBanner: null });
    },

    prepareValidatedResult() {
      const state = get();
      if (!state.workspace) return null;
      const empty = state.comments.find((c) => !c.body.trim());
      if (empty) {
        notifyToast("请先填写每条批注的正文。");
        set({ activeId: empty.comment_id, forcedId: empty.comment_id });
        return null;
      }
      let assessmentList: Assessment[] | undefined;
      if (state.workspace.round) {
        const incomplete = Object.values(state.assessments).find(a => a.decision === "return" && !a.reason.trim());
        if (incomplete) {
          set({ activeId: incomplete.issue_id, forcedId: incomplete.issue_id });
          notifyToast("请填写退回原因。");
          return null;
        }
        assessmentList = collectAssessments(state.workspace.round, state.assessments);
      }
      try {
        const result = buildResult(
          state.workspace,
          {
            export_revision: state.exportRevision + 1,
            overall_note: state.overallNote,
            decisions: state.decisions,
            comments: state.comments,
            ...(assessmentList ? { assessments: assessmentList } : {}),
          },
          new Date().toISOString(),
        );
        return validateResultAgainstWorkspace(result, state.workspace);
      } catch (error) {
        notifyToast(`结果未通过校验：${error instanceof Error ? error.message : String(error)}`);
        return null;
      }
    },

    downloadResult() {
      const { workspace, prepareValidatedResult } = get();
      if (!workspace) return false;
      const result = prepareValidatedResult();
      if (!result) return false;
      downloadJsonFile(result, `${workspace.workspace_id}-review-result-r${result.export_revision}.json`);
      if (!window.researchspecReviewSession?.draft) set({ exportRevision: result.export_revision });
      saver?.flush();
      notifyToast(`已发起备用下载（#${result.export_revision}）`);
      return true;
    },

    async submitResult() {
      const bridge = window.researchspecReviewSession;
      if (!bridge || get().submitting) return false;
      const result = retryResultCache ?? get().prepareValidatedResult();
      if (!result) return false;
      retryResultCache = result;
      set({ submitting: true });
      try {
        if (bridge.draft && !sync) throw new Error("请刷新页面后重新连接主机");
        const synced = sync ? await sync.submit(result.exported_at) : null;
        const path = synced ? synced.path : (await bridge.submit(result)).result_path;
        const revision = synced?.revision ?? result.export_revision;
        if (typeof path !== "string" || !path) {
          throw new Error("审阅服务未返回保存路径。");
        }
        retryResultCache = null;
        const workspace = get().workspace;
        const submitted = workspace?.round
          ? Object.fromEntries((result.assessments ?? []).map((item) => [item.issue_id, item]))
          : get().lastSubmittedAssessments;
        set({
          exportRevision: revision,
          lastSubmittedAssessments: submitted,
          submittedBanner: { revision, path },
        });
        saver?.flush();
        notifyToast(`已提交结果 #${revision} · ${path}`);
        return true;
      } catch (error) {
        notifyToast(`提交失败，草稿已保留：${error instanceof Error ? error.message : String(error)}`);
        return false;
      } finally {
        set({ submitting: false });
      }
    },

    flushDraftNow() {
      return saver ? saver.flush() : false;
    },
  };
});
