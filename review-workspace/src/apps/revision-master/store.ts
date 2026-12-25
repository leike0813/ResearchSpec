import { create } from "zustand";
import { createEmptyHistory, pushHistory, stepRedo, stepUndo, type HistoryStacks } from "../../core/history";
import {
  emptyFeedback,
  isConfirmationBlocked,
  isValidFeedbackEntry,
  prepareRMResult,
  RM_CATEGORIES,
  rmRows,
  stripBlockedConfirmations,
} from "../../core/revision-master-contract";
import { createDualChannelSaver, downloadJsonFile, storageGet, storageSet, type DualChannelSaver } from "../../core/storage";
import type {
  ReviewBlock,
  RMBusinessRow,
  RMDispositionAction,
  RMDocument,
  RMDraft,
  RMFeedbackCategory,
  RMFeedbackMap,
  RMResult,
  RMScope,
  RMStage,
  RMWorkspace,
  TextAnchor,
  WholeAnchor,
} from "../../core/types";
import { notifyToast } from "../../kit/toast";

export interface RMIndexes {
  docsMap: Map<string, RMDocument>;
  blocksMap: Map<string, ReviewBlock>;
  scopesMap: Map<string, RMScope>;
  commentsMap: Map<string, RMBusinessRow>;
  threadsMap: Map<string, RMBusinessRow>;
}

export interface RMReadingState {
  open: boolean;
  mode: "related" | "document";
  documentId: string | null;
  start: number;
  zoom: number;
}

export interface RMStoreState {
  workspace: RMWorkspace | null;
  indexes: RMIndexes | null;
  parseError: string | null;

  stage: RMStage;
  selected: string;
  selectedThread: string | null;
  coverageDocId: string | null;
  feedbackTarget: string;
  leftTab: "comments" | "documents";
  tier2Tab: "notes" | "overall" | "recorded";
  searchQuery: string;
  reviewerFilter: string;
  statusFilter: string;
  reading: RMReadingState;
  confirmChecked: Record<string, boolean>;

  draft: RMDraft;
  history: HistoryStacks<RMFeedbackMap>;
  storageAvailable: boolean;
  draftDirty: boolean;
  submitting: boolean;
  submittedBanner: { revision: number; path: string } | null;
  statusMessage: string;

  // Actions
  initFromEmbedded(): void;
  setStage(stage: RMStage): void;
  goToTarget(target: string): void;
  setCoverageDocId(docId: string): void;
  setFeedbackTarget(target: string): void;
  setLeftTab(tab: "comments" | "documents"): void;
  setTier2Tab(tab: "notes" | "overall" | "recorded"): void;
  setSearchQuery(q: string): void;
  setReviewerFilter(v: string): void;
  setStatusFilter(v: string): void;
  setReading(patch: Partial<RMReadingState>): void;
  openDocumentAt(docId: string, start: number): void;
  setConfirmChecked(scopeId: string, checked: boolean): void;
  setStatusMessage(msg: string): void;

  // Feedback mutations
  saveDisposition(targetId: string, action: RMDispositionAction | "", note: string, coalesce?: boolean): void;
  addAnnotation(targetId: string, note: string, anchor: TextAnchor | WholeAnchor | null): void;
  updateAnnotation(feedbackId: string, note: string): void;
  deleteFeedback(category: RMFeedbackCategory, feedbackId: string): void;
  saveOverallNote(note: string, coalesce?: boolean): void;
  requestFocusSwitch(targetId: string): void;
  confirmCurrentScope(): void;
  revokeCurrentConfirmation(): void;
  toggleRoundSeen(): void;

  // Undo/redo & submission
  undo(): void;
  redo(): void;
  dismissSubmittedBanner(): void;
  downloadResult(): void;
  submitResult(): Promise<void>;
  flushDraftNow(): boolean;
}

function makeUuid(): string {
  const bridge = window.researchspecReviewSession;
  if (bridge?.uuid) return bridge.uuid();
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `rm-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function rmStorageKey(w: RMWorkspace): string {
  return `revision-master:${w.workspace_id}:${w.snapshot_id}`;
}

function buildRMIndexes(w: RMWorkspace): RMIndexes {
  return {
    docsMap: new Map(w.documents.map((d) => [d.document_id, d])),
    blocksMap: new Map(w.documents.flatMap((d) => d.blocks.map((b) => [b.id, b]))),
    scopesMap: new Map(w.scopes.map((s) => [s.scope_id, s])),
    commentsMap: new Map((w.business.atomic_comments ?? []).map((r) => [String(r.comment_id), r])),
    threadsMap: new Map((w.business.raw_review_threads ?? []).map((r) => [String(r.thread_id), r])),
  };
}

export function resolveCurrentScope(w: RMWorkspace, indexes: RMIndexes, stage: RMStage): RMScope {
  const id = stage === "strategy" ? `strategy:${w.context.active_comment_id ?? ""}` : stage;
  return indexes.scopesMap.get(id) ?? indexes.scopesMap.get("board") ?? w.scopes[0]!;
}

export function resolveScopeForStage(w: RMWorkspace, indexes: RMIndexes, stage: RMStage): RMScope | null {
  const id = stage === "strategy" ? `strategy:${w.context.active_comment_id ?? ""}` : stage;
  return indexes.scopesMap.get(id) ?? null;
}

export function resolveTargetScope(w: RMWorkspace, indexes: RMIndexes, stage: RMStage, target: string): RMScope {
  const current = resolveCurrentScope(w, indexes, stage);
  if (current.target_ids.includes(target) || target === `scope:${current.scope_id}`) return current;
  return w.scopes.find((s) => s.kind !== "strategy" && s.target_ids.includes(target)) ?? current;
}

export function computeSelectedComments(w: RMWorkspace, selected: string, selectedThread: string | null): string[] {
  if (selected.startsWith("comment:")) return [selected.slice(8)];
  if (!selectedThread) return [];
  return rmRows(w, "raw_thread_atomic_links", "thread_id", selectedThread).map((r) => String(r.comment_id));
}

let retryResultCache: RMResult | null = null;
let saver: DualChannelSaver | null = null;

export const useRMStore = create<RMStoreState>((set, get) => {
  const persistNow = (): boolean => {
    const { workspace, draft } = get();
    if (!workspace) return false;
    const savedAt = new Date().toISOString();
    const ok = storageSet(rmStorageKey(workspace), JSON.stringify({ ...draft, saved_at: savedAt }));
    set({ storageAvailable: ok, draftDirty: !ok });
    return ok;
  };

  saver = createDualChannelSaver(persistNow, 260, 5000);

  const commitFeedback = (nextFeedback: RMFeedbackMap, coalesceKey?: string) => {
    const { workspace, indexes, draft, history } = get();
    if (!workspace || !indexes) return;
    retryResultCache = null;
    const cleaned = stripBlockedConfirmations(workspace, nextFeedback, indexes.scopesMap);
    set({
      history: pushHistory(history, draft.feedback, { coalesceKey }),
      draft: { ...draft, feedback: cleaned },
      draftDirty: true,
    });
    saver?.schedule();
  };

  const makeEntry = (target: string, note: string) => {
    const { workspace, indexes, stage } = get();
    if (!workspace || !indexes) return { feedback_id: makeUuid(), scope_id: "", target_id: target, note };
    const scope = resolveTargetScope(workspace, indexes, stage, target);
    return {
      feedback_id: makeUuid(),
      scope_id: scope.scope_id,
      target_id: scope.target_ids.includes(target) ? target : `scope:${scope.scope_id}`,
      note,
    };
  };

  return {
    workspace: null,
    indexes: null,
    parseError: null,
    stage: "coverage",
    selected: "scope:coverage",
    selectedThread: null,
    coverageDocId: null,
    feedbackTarget: "scope:coverage",
    leftTab: "comments",
    tier2Tab: "notes",
    searchQuery: "",
    reviewerFilter: "",
    statusFilter: "",
    reading: { open: false, mode: "related", documentId: null, start: 0, zoom: 100 },
    confirmChecked: {},

    draft: { draft_id: makeUuid(), export_revision: 0, feedback: emptyFeedback() },
    history: createEmptyHistory<RMFeedbackMap>(),
    storageAvailable: true,
    draftDirty: false,
    submitting: false,
    submittedBanner: null,
    statusMessage: "",

    initFromEmbedded() {
      const scriptEl = document.getElementById("revision-master-data");
      let parsed: unknown;
      try {
        parsed = JSON.parse(scriptEl?.textContent ?? "");
      } catch {
        set({ parseError: "请打开 Agent 已准备好的审阅 HTML。" });
        return;
      }
      if (typeof parsed !== "object" || parsed === null || (parsed as Record<string, unknown>).schema_version !== "revision-master-review-workspace.v1") {
        set({ parseError: "审阅件格式无法识别。" });
        return;
      }
      const w = parsed as RMWorkspace;
      const indexes = buildRMIndexes(w);
      const atoms = w.business.atomic_comments ?? [];
      const threads = w.business.raw_review_threads ?? [];
      const links = w.business.raw_thread_atomic_links ?? [];
      const selected = w.context.active_comment_id
        ? `comment:${w.context.active_comment_id}`
        : atoms[0]
          ? `comment:${String(atoms[0].comment_id)}`
          : "scope:coverage";
      const selectedThread =
        String(links.find((row) => selected === `comment:${String(row.comment_id)}`)?.thread_id ?? threads[0]?.thread_id ?? "") || null;

      let draft: RMDraft = { draft_id: makeUuid(), export_revision: 0, feedback: emptyFeedback() };
      let storageAvailable = true;
      let statusMessage = "";
      const stored = storageGet(rmStorageKey(w));
      if (!stored.ok) {
        storageAvailable = false;
      } else if (stored.value) {
        try {
          const saved = JSON.parse(stored.value) as RMDraft;
          if (
            saved &&
            typeof saved.draft_id === "string" &&
            Number.isInteger(saved.export_revision) &&
            saved.export_revision >= 0 &&
            RM_CATEGORIES.every((cat) => Array.isArray(saved.feedback?.[cat]))
          ) {
            const ids = RM_CATEGORIES.flatMap((cat) => saved.feedback[cat].map((e) => e.feedback_id));
            if (new Set(ids).size === ids.length && RM_CATEGORIES.every((cat) => saved.feedback[cat].every((e) => isValidFeedbackEntry(e, indexes.scopesMap)))) {
              draft = { ...saved, feedback: stripBlockedConfirmations(w, saved.feedback, indexes.scopesMap) };
            } else {
              statusMessage = "已保存草稿与当前快照不匹配，已打开原始候选。";
            }
          }
        } catch {
          statusMessage = "已保存草稿解析失败，已打开原始候选。";
        }
      }

      const stage = w.context.stage;
      const defaultTarget = stage === "round" && selectedThread ? `thread:${selectedThread}` : selected;
      const origDocs = w.business.review_comment_source_documents ?? [];
      const coverageDocId =
        String(
          rmRows(w, "raw_thread_source_spans", "thread_id", selectedThread)[0]?.source_document_id ??
            origDocs[0]?.source_document_id ??
            "",
        ) || null;

      document.title = w.title;
      set({
        workspace: w,
        indexes,
        parseError: null,
        stage,
        selected,
        selectedThread,
        coverageDocId,
        feedbackTarget: defaultTarget,
        draft,
        storageAvailable,
        draftDirty: false,
        statusMessage,
        history: createEmptyHistory(),
      });
    },

    setStage(stage) {
      const { workspace, indexes, selected, selectedThread } = get();
      if (!workspace || !indexes) return;
      const scope = resolveCurrentScope(workspace, indexes, stage);
      const defaultTarget = stage === "round" && selectedThread ? `thread:${selectedThread}` : selected;
      const validTarget =
        resolveTargetScope(workspace, indexes, stage, defaultTarget).target_ids.includes(defaultTarget) || defaultTarget.startsWith("scope:")
          ? defaultTarget
          : `scope:${scope.scope_id}`;
      set({ stage, feedbackTarget: validTarget });
    },

    goToTarget(target) {
      const { workspace, indexes, stage, selected, selectedThread } = get();
      if (!workspace || !indexes) return;
      let nextSelected = selected;
      let nextThread = selectedThread;
      if (target.startsWith("thread:")) {
        nextThread = target.slice(7);
        const related = rmRows(workspace, "raw_thread_atomic_links", "thread_id", nextThread);
        if (!related.some((r) => nextSelected === `comment:${String(r.comment_id)}`)) {
          nextSelected = related[0] ? `comment:${String(related[0].comment_id)}` : target;
        }
      } else {
        nextSelected = target;
        if (target.startsWith("comment:")) {
          const cid = target.slice(8);
          const links = rmRows(workspace, "raw_thread_atomic_links", "comment_id", cid);
          if (!links.some((r) => r.thread_id === nextThread)) {
            nextThread = links[0] ? String(links[0].thread_id) : null;
          }
        }
      }
      const nextFeedbackTarget = stage === "round" && nextThread ? `thread:${nextThread}` : nextSelected;
      set((state) => ({
        selected: nextSelected,
        selectedThread: nextThread,
        feedbackTarget: nextFeedbackTarget,
        reading: { ...state.reading, mode: "related" },
      }));
    },

    setCoverageDocId(docId) {
      set({ coverageDocId: docId });
    },

    setFeedbackTarget(target) {
      set({ feedbackTarget: target });
    },

    setLeftTab(tab) {
      set({ leftTab: tab });
    },

    setTier2Tab(tab) {
      set({ tier2Tab: tab });
    },

    setSearchQuery(q) {
      set({ searchQuery: q });
    },

    setReviewerFilter(v) {
      set({ reviewerFilter: v });
    },

    setStatusFilter(v) {
      set({ statusFilter: v });
    },

    setReading(patch) {
      set((state) => ({ reading: { ...state.reading, ...patch } }));
    },

    openDocumentAt(docId, start) {
      set((state) => ({
        reading: { ...state.reading, open: true, mode: "document", documentId: docId, start },
      }));
    },

    setConfirmChecked(scopeId, checked) {
      set((state) => ({ confirmChecked: { ...state.confirmChecked, [scopeId]: checked } }));
    },

    setStatusMessage(msg) {
      set({ statusMessage: msg });
    },

    saveDisposition(targetId, action, note, coalesce = false) {
      const { draft } = get();
      const trimmed = note.trim();
      if (!action) {
        const next: RMFeedbackMap = {
          ...draft.feedback,
          dispositions: draft.feedback.dispositions.filter((r) => r.target_id !== targetId),
        };
        commitFeedback(next);
        return;
      }
      const effectiveAction: RMDispositionAction = action === "adjust" && !trimmed ? "defer" : action;
      const entry = { ...makeEntry(targetId, note), action: effectiveAction };
      const existingIdx = draft.feedback.dispositions.findIndex(
        (r) => r.scope_id === entry.scope_id && r.target_id === entry.target_id,
      );
      const nextList = [...draft.feedback.dispositions];
      if (existingIdx >= 0) {
        nextList[existingIdx] = { ...entry, feedback_id: nextList[existingIdx]!.feedback_id };
      } else {
        nextList.push(entry);
      }
      commitFeedback({ ...draft.feedback, dispositions: nextList }, coalesce ? `disp:${targetId}` : undefined);
      if (action === "adjust" && !trimmed && !coalesce) {
        notifyToast("请补充调整说明；当前暂记为“暂缓”待核对。");
      }
    },

    addAnnotation(targetId, note, anchor) {
      const trimmed = note.trim();
      if (!trimmed) return;
      const { draft } = get();
      const entry = { ...makeEntry(targetId, trimmed), anchor };
      commitFeedback({ ...draft.feedback, annotations: [...draft.feedback.annotations, entry] });
      notifyToast("已保存独立批注");
    },

    updateAnnotation(feedbackId, note) {
      const trimmed = note.trim();
      if (!trimmed) return;
      const { draft } = get();
      const next = draft.feedback.annotations.map((row) =>
        row.feedback_id === feedbackId ? { ...row, note: trimmed } : row,
      );
      commitFeedback({ ...draft.feedback, annotations: next });
      notifyToast("批注已更新");
    },

    deleteFeedback(category, feedbackId) {
      const { draft } = get();
      const next: RMFeedbackMap = {
        ...draft.feedback,
        [category]: draft.feedback[category].filter((item) => item.feedback_id !== feedbackId),
      };
      commitFeedback(next);
      notifyToast("已移除反馈记录", { undo: () => get().undo() });
    },

    saveOverallNote(note, coalesce = false) {
      const { workspace, indexes, stage, draft } = get();
      if (!workspace || !indexes) return;
      const scope = resolveCurrentScope(workspace, indexes, stage);
      const trimmed = note.trim();
      let nextOverall = draft.feedback.overall_note.filter((r) => r.scope_id !== scope.scope_id);
      if (trimmed) {
        const prior = draft.feedback.overall_note.find((r) => r.scope_id === scope.scope_id);
        nextOverall = [
          ...nextOverall,
          {
            feedback_id: prior?.feedback_id ?? makeUuid(),
            scope_id: scope.scope_id,
            target_id: `scope:${scope.scope_id}`,
            note,
          },
        ];
      }
      commitFeedback({ ...draft.feedback, overall_note: nextOverall }, coalesce ? `overall:${scope.scope_id}` : undefined);
    },

    requestFocusSwitch(targetId) {
      if (!targetId.startsWith("comment:")) return;
      const { draft } = get();
      const entry = makeEntry(targetId, `请评估切换执行焦点到 ${targetId.slice(8)}`);
      const idx = draft.feedback.focus_requests.findIndex(
        (r) => r.scope_id === entry.scope_id && r.target_id === entry.target_id,
      );
      const nextList = [...draft.feedback.focus_requests];
      if (idx >= 0) nextList[idx] = { ...entry, feedback_id: nextList[idx]!.feedback_id };
      else nextList.push(entry);
      commitFeedback({ ...draft.feedback, focus_requests: nextList });
      notifyToast("已记录焦点切换请求（当前执行焦点未改变）");
    },

    confirmCurrentScope() {
      const { workspace, indexes, stage, draft } = get();
      if (!workspace || !indexes || stage === "round") return;
      const scope = resolveCurrentScope(workspace, indexes, stage);
      if (scope.kind === "round") return;
      if (isConfirmationBlocked(workspace, scope, draft.feedback, indexes.scopesMap)) {
        notifyToast("存在未决反馈或补材阻断，暂不可确认该范围。");
        return;
      }
      const prior = draft.feedback.confirmations.find((r) => r.scope_id === scope.scope_id);
      const nextItem = {
        feedback_id: prior?.feedback_id ?? makeUuid(),
        scope_id: scope.scope_id,
        target_id: `scope:${scope.scope_id}`,
        note: "",
        kind: scope.kind,
        members: [...scope.target_ids],
      };
      const nextList = draft.feedback.confirmations.filter((r) => r.scope_id !== scope.scope_id);
      nextList.push(nextItem);
      commitFeedback({ ...draft.feedback, confirmations: nextList });
      notifyToast("已记录本阶段范围确认建议");
    },

    revokeCurrentConfirmation() {
      const { workspace, indexes, stage, draft } = get();
      if (!workspace || !indexes) return;
      const scope = resolveCurrentScope(workspace, indexes, stage);
      commitFeedback({
        ...draft.feedback,
        confirmations: draft.feedback.confirmations.filter((r) => r.scope_id !== scope.scope_id),
      });
      set((state) => ({ confirmChecked: { ...state.confirmChecked, [scope.scope_id]: false } }));
    },

    toggleRoundSeen() {
      const { draft } = get();
      const seen = draft.feedback.seen.some((r) => r.scope_id === "round");
      const nextSeen = seen
        ? draft.feedback.seen.filter((r) => r.scope_id !== "round")
        : [
            ...draft.feedback.seen,
            { feedback_id: makeUuid(), scope_id: "round", target_id: "scope:round", note: "" },
          ];
      commitFeedback({ ...draft.feedback, seen: nextSeen });
    },

    undo() {
      const { history, draft, workspace, indexes } = get();
      if (!workspace || !indexes) return;
      const res = stepUndo(history, draft.feedback);
      if (!res) return;
      retryResultCache = null;
      set({
        history: res.stacks,
        draft: { ...draft, feedback: stripBlockedConfirmations(workspace, res.value, indexes.scopesMap) },
        draftDirty: true,
      });
      saver?.schedule();
    },

    redo() {
      const { history, draft, workspace, indexes } = get();
      if (!workspace || !indexes) return;
      const res = stepRedo(history, draft.feedback);
      if (!res) return;
      retryResultCache = null;
      set({
        history: res.stacks,
        draft: { ...draft, feedback: stripBlockedConfirmations(workspace, res.value, indexes.scopesMap) },
        draftDirty: true,
      });
      saver?.schedule();
    },

    dismissSubmittedBanner() {
      set({ submittedBanner: null });
    },

    downloadResult() {
      const { workspace, indexes, draft } = get();
      if (!workspace || !indexes) return;
      const prepared = prepareRMResult(workspace, draft, indexes.scopesMap, indexes.blocksMap, makeUuid);
      if (!prepared.ok) {
        set({ statusMessage: prepared.error });
        notifyToast(prepared.error);
        return;
      }
      downloadJsonFile(prepared.result, `revision-master-${workspace.snapshot_id}-${prepared.result.export_revision}.json`);
      set({ draft: { ...draft, export_revision: prepared.result.export_revision }, statusMessage: "已发起备用下载。" });
      saver?.flush();
      notifyToast(`已发起备用下载（#${prepared.result.export_revision}）`);
    },

    async submitResult() {
      const bridge = window.researchspecReviewSession;
      const { workspace, indexes, draft, submitting } = get();
      if (!bridge || !workspace || !indexes || submitting) return;
      let result = retryResultCache;
      if (!result) {
        const prepared = prepareRMResult(workspace, draft, indexes.scopesMap, indexes.blocksMap, makeUuid);
        if (!prepared.ok) {
          set({ statusMessage: prepared.error });
          notifyToast(prepared.error);
          return;
        }
        result = prepared.result;
      }
      retryResultCache = result;
      set({ submitting: true });
      try {
        const receipt = await bridge.submit(result);
        if (!receipt || typeof receipt.result_path !== "string" || !receipt.result_path) {
          throw new Error("审阅服务未返回保存路径。");
        }
        retryResultCache = null;
        const msg = `已提交完整结果；结果文件：${receipt.result_path}`;
        set({
          draft: { ...get().draft, export_revision: result.export_revision },
          submittedBanner: { revision: result.export_revision, path: receipt.result_path },
          statusMessage: msg,
        });
        saver?.flush();
        notifyToast(`修订建议已提交 #${result.export_revision}`);
      } catch (error) {
        const msg = `提交失败，草稿仍保留；可重试。${error instanceof Error ? ` ${error.message}` : ""}`;
        set({ statusMessage: msg });
        notifyToast(msg);
      } finally {
        set({ submitting: false });
      }
    },

    flushDraftNow() {
      return saver ? saver.flush() : false;
    },
  };
});
