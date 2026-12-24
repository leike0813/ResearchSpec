import { validateFlowTextAnchor } from "./flow-anchor";
import type {
  ReviewBlock,
  RMBusinessRow,
  RMDraft,
  RMFeedbackBase,
  RMFeedbackCategory,
  RMFeedbackMap,
  RMResult,
  RMScope,
  RMStage,
  RMWorkspace,
} from "./types";

export const RM_CATEGORIES: readonly RMFeedbackCategory[] = [
  "dispositions",
  "annotations",
  "confirmations",
  "seen",
  "focus_requests",
  "overall_note",
];

export const RM_STAGE_NAMES: Record<RMStage, string> = {
  coverage: "意见覆盖",
  board: "整体工作板",
  strategy: "当前策略",
  round: "本轮改稿与回复",
};

export const RM_CATEGORY_NAMES: Record<RMFeedbackCategory, string> = {
  dispositions: "处置与请求",
  annotations: "独立批注",
  confirmations: "内部确认",
  seen: "本轮已看完",
  focus_requests: "切换焦点请求",
  overall_note: "整体说明",
};

export const RM_DISP_LABELS: Record<string, string> = {
  include: "认可",
  adjust: "需调整",
  defer: "暂缓",
  exclude: "不采用",
};

export const RM_STATE_NAMES: Record<string, string> = {
  todo: "待处理",
  blocked: "阻断",
  ready: "可审阅",
  in_progress: "处理中",
  done: "完成",
  yes: "是",
  no: "否",
  high: "高",
  medium: "中",
  low: "低",
  covered: "已覆盖",
  uncovered: "未覆盖",
  primary: "主要",
  supporting: "支持",
  duplicate_filtered: "重复来源",
  completed: "完成",
  draft: "草案",
  pending: "待处理",
  conflict: "需核对",
  accepted: "已接收",
};

export function emptyFeedback(): RMFeedbackMap {
  return {
    dispositions: [],
    annotations: [],
    confirmations: [],
    seen: [],
    focus_requests: [],
    overall_note: [],
  };
}

export function rmRows(workspace: RMWorkspace, table: string, field: string, value: unknown): RMBusinessRow[] {
  return (workspace.business[table] ?? []).filter((row) => row[field] === value);
}

export function isCommentBlocked(workspace: RMWorkspace, cid: string): boolean {
  const state = rmRows(workspace, "atomic_comment_state", "comment_id", cid)[0];
  return (
    state?.status === "blocked" ||
    state?.evidence_gap === "yes" ||
    rmRows(workspace, "comment_blockers", "comment_id", cid).length > 0 ||
    rmRows(workspace, "strategy_card_evidence_items", "comment_id", cid).some((row) => row.available_now === "no")
  );
}

export function isCommentUnlocated(workspace: RMWorkspace, cid: string): boolean {
  return workspace.locations.filter((row) => row.comment_id === cid).length === 0;
}

export function isActiveStrategyBlocked(workspace: RMWorkspace): boolean {
  const active = workspace.context.active_comment_id;
  if (!active) return true;
  const hasComment = (workspace.business.atomic_comments ?? []).some((row) => row.comment_id === active);
  if (!hasComment) return true;
  if (rmRows(workspace, "strategy_cards", "comment_id", active).length === 0) return true;
  return isCommentBlocked(workspace, active);
}

export function isConfirmationBlocked(
  workspace: RMWorkspace,
  scope: RMScope,
  feedback: RMFeedbackMap,
  scopesMap: ReadonlyMap<string, RMScope>,
): boolean {
  if (scope.baseline.unresolved?.length) return true;
  if (scope.kind === "strategy" && isActiveStrategyBlocked(workspace)) return true;
  const strategyAtoms = scope.kind === "strategy" ? (scope.baseline.tables.atomic_comments ?? []) : [];
  const targets = new Set<string>([
    ...scope.target_ids,
    ...strategyAtoms.map((row) => `comment:${String(row.comment_id ?? "")}`),
  ]);
  const links = workspace.business.raw_thread_atomic_links ?? [];
  const overlaps = (row: RMFeedbackBase): boolean => {
    if (row.target_id.startsWith("comment:")) return targets.has(row.target_id);
    if (row.target_id.startsWith("relation:")) {
      const parts = row.target_id.split(":");
      return targets.has(`comment:${parts.at(-1) ?? ""}`) || targets.has(`thread:${parts[1] ?? ""}`) || targets.has(row.target_id);
    }
    if (row.target_id.startsWith("thread:")) {
      return (
        targets.has(row.target_id) ||
        links.some((edge) => `thread:${String(edge.thread_id ?? "")}` === row.target_id && targets.has(`comment:${String(edge.comment_id ?? "")}`))
      );
    }
    return row.scope_id === scope.scope_id || Boolean(scopesMap.get(row.scope_id)?.target_ids.some((target) => targets.has(target)));
  };
  return (
    feedback.dispositions.some((row) => overlaps(row) && (row.action === "adjust" || row.action === "defer" || row.note.trim().length > 0)) ||
    feedback.annotations.some(overlaps) ||
    feedback.overall_note.some((row) => overlaps(row) && row.note.trim().length > 0)
  );
}

export function isValidFeedbackEntry(entry: unknown, scopesMap: ReadonlyMap<string, RMScope>): entry is RMFeedbackBase {
  if (typeof entry !== "object" || entry === null) return false;
  const rec = entry as Record<string, unknown>;
  if (typeof rec.feedback_id !== "string" || typeof rec.note !== "string" || typeof rec.scope_id !== "string" || typeof rec.target_id !== "string") {
    return false;
  }
  const scope = scopesMap.get(rec.scope_id);
  return Boolean(scope && (rec.target_id === `scope:${scope.scope_id}` || scope.target_ids.includes(rec.target_id)));
}

export function stripBlockedConfirmations(
  workspace: RMWorkspace,
  feedback: RMFeedbackMap,
  scopesMap: ReadonlyMap<string, RMScope>,
): RMFeedbackMap {
  const nextConfirmations = feedback.confirmations.filter((row) => {
    const scope = scopesMap.get(row.scope_id);
    return Boolean(scope && !isConfirmationBlocked(workspace, scope, feedback, scopesMap));
  });
  if (nextConfirmations.length === feedback.confirmations.length) return feedback;
  return { ...feedback, confirmations: nextConfirmations };
}

export function prepareRMResult(
  workspace: RMWorkspace,
  draft: RMDraft,
  scopesMap: ReadonlyMap<string, RMScope>,
  blocksMap: ReadonlyMap<string, ReviewBlock>,
  makeId: () => string,
): { ok: true; result: RMResult } | { ok: false; error: string } {
  const feedback = stripBlockedConfirmations(workspace, structuredClone(draft.feedback), scopesMap);
  const result: RMResult = {
    schema_version: "revision-master-review-result.v1",
    workspace,
    snapshot_id: workspace.snapshot_id,
    result_id: makeId(),
    draft_id: draft.draft_id,
    export_revision: draft.export_revision + 1,
    exported_at: new Date().toISOString(),
    feedback,
  };
  const entries = RM_CATEGORIES.flatMap((cat) => feedback[cat]);
  if (entries.some((row) => !isValidFeedbackEntry(row, scopesMap)) || new Set(entries.map((row) => row.feedback_id)).size !== entries.length) {
    return { ok: false, error: "反馈引用无法核对，请交回 Agent 检查。" };
  }
  for (const row of feedback.annotations) {
    if (row.anchor) {
      const block = blocksMap.get(row.anchor.block_id);
      const doc = workspace.documents.find((d) => d.blocks.some((b) => b.id === row.anchor?.block_id));
      if (!block || !doc || row.anchor.snapshot_id !== workspace.snapshot_id) {
        return { ok: false, error: "批注锚点无法核对，请交回 Agent。" };
      }
      if (row.anchor.kind === "text") {
        if (validateFlowTextAnchor(doc.blocks, row.anchor, workspace.snapshot_id) !== null) {
          return { ok: false, error: "批注锚点无法核对，请交回 Agent。" };
        }
      } else if (block.text !== row.anchor.exact_quote) {
        return { ok: false, error: "批注锚点无法核对，请交回 Agent。" };
      }
    }
  }
  return { ok: true, result };
}
