import type { DraftContent, DraftState, ReviewSessionBridge, ReviewWorkspaceV2 } from "../../core/types";

export type SyncPhase = "reading" | "saved" | "saving" | "offline" | "conflict" | "stale" | "pending" | "invalid";
export interface SyncStatus { phase: SyncPhase; remote?: DraftState }

// Compare recovered data independently of property order. Reading preferences never decide a text conflict.
function sameContent(a: DraftContent, b: DraftContent) {
  const key = (draft: DraftContent) => JSON.stringify({ ...draft, position: undefined, last_submitted_assessments: undefined }, (_, value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  });
  return key(a) === key(b);
}

export function createDraftSync(
  workspace: ReviewWorkspaceV2, bridge: ReviewSessionBridge, hadLocal: boolean,
  project: () => DraftContent, status: (state: SyncStatus) => void,
  accept: (state: DraftState, restore: boolean) => void,
) {
  const request = bridge.draft!;
  const identity = { workspace_id: workspace.workspace_id, snapshot_id: workspace.snapshot_id };
  let remote: DraftState | undefined;
  let phase: SyncPhase = "reading";
  let dirty = false;
  let needsChoice = false;
  let closed = false;
  let running: Promise<void> | undefined;
  let committing = false;
  let baseline = JSON.stringify(project());
  const show = (next: SyncPhase) => {
    phase = next;
    if (!closed) status({ phase, remote });
  };
  const fail = (error: unknown) => {
    const code = error instanceof Error ? error.message : "";
    show(code === "stale_review" ? "stale" : ["invalid_review_result", "invalid_draft", "result_too_large"].includes(code) ? "invalid" : "offline");
  };
  const pending = () => !!remote?.submission && !remote.confirmed;
  const base = () => ({ ...identity, draft_revision: remote!.draft_revision, export_revision: remote!.export_revision });

  async function read(conflict = false) {
    show("reading");
    try {
      const next = await request(identity);
      if (closed) return;
      const local = project();
      const changed = JSON.stringify(local) !== baseline;
      const unchangedHost = remote && remote.draft_revision === next.draft_revision && remote.export_revision === next.export_revision;
      remote = next;
      if (needsChoice || conflict || (!unchangedHost && (next.draft ? !sameContent(local, next.draft) ||
          !!next.draft.position && !local.position : hadLocal))) {
        needsChoice = true;
        show("conflict");
        return;
      }
      hadLocal = false;
      accept(next, false);
      show(pending() ? "pending" : "saved");
      if (changed && !pending()) queueSave();
    } catch (error) { fail(error); }
  }

  async function save(draft: DraftContent, exported_at?: string) {
    const payload = { ...base(), draft, save_id: bridge.uuid(),
      ...(exported_at && { submission: { submission_id: bridge.uuid(), exported_at } }) };
    show("saving");
    try {
      remote = await request(payload);
      baseline = JSON.stringify(draft);
    } catch (error) {
      if (error instanceof Error && error.message === "draft_conflict") await read(true);
      else fail(error);
      return false;
    }
    return !closed;
  }

  function queueSave() {
    if (closed || !remote || !["saved", "saving", "invalid"].includes(phase)) return;
    dirty = true;
    if (running || committing) return;
    running = (async () => {
      while (dirty && !closed && !committing) {
        dirty = false;
        const draft = project();
        if (JSON.stringify(draft) !== baseline && !await save(draft)) return;
      }
      show("saved");
    })().finally(() => { running = undefined; if (dirty && phase === "saved") queueSave(); });
  }

  return {
    start: () => void read(),
    close() { closed = true; },
    changed: queueSave,
    reconnect() { if (!running && !committing && phase !== "reading") void read(); },
    load() {
      if (phase !== "conflict" || !remote?.draft) return;
      needsChoice = false;
      hadLocal = false;
      accept(remote, true);
      baseline = JSON.stringify(project());
      show(pending() ? "pending" : "saved");
    },
    overwrite() {
      if (!remote || !["conflict", "pending"].includes(phase)) return;
      needsChoice = false;
      hadLocal = false;
      accept(remote, false);
      baseline = "";
      show("saved");
      queueSave();
    },
    async submit(exportedAt: string): Promise<{ path: string; revision: number }> {
      const draft = project();
      committing = true;
      try {
        await running;
        if (!remote || !["saved", "pending"].includes(phase)) throw new Error("请先核对主机草稿");
        if (pending()) {
          if (!remote.draft || !sameContent(remote.draft, draft)) {
            needsChoice = true;
            show("conflict");
            throw new Error("上次提交尚未确认，请先比较两份草稿");
          }
        } else if (!await save(draft, exportedAt)) throw new Error("未能暂存本次提交");
        const revision = remote.export_revision + 1;
        const submission_id = remote.submission!.submission_id;
        show("saving");
        try {
          const receipt = await request({ ...base(), submission_id }, true);
          remote = { ...remote, confirmed: true, export_revision: revision };
          show("saved");
          return { path: receipt.result_path, revision };
        } catch (error) {
          await read(error instanceof Error && error.message === "draft_conflict");
          if (remote.confirmed && remote.submission?.submission_id === submission_id)
            return { path: bridge.resultPath, revision };
          throw new Error("请核对上次提交状态后重试");
        }
      } finally {
        committing = false;
        if (dirty && phase === "saved") queueSave();
      }
    },
  };
}
