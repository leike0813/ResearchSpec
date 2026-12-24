import { AlertTriangle, PinOff } from "lucide-react";
import { isCommentUnlocated, rmRows } from "../../core/revision-master-contract";
import type { RMBusinessRow, RMWorkspace } from "../../core/types";
import { formatStateValue, RM_FIELD_LABELS } from "./labels";

export function KvList({ data, keys }: { data: RMBusinessRow | undefined; keys: readonly string[] }) {
  return (
    <dl className="kv">
      {keys.map((field) => (
        <div key={field} style={{ display: "contents" }}>
          <dt>{RM_FIELD_LABELS[field] ?? field}</dt>
          <dd>{formatStateValue(data?.[field])}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DataTableSection({
  title,
  data,
  onNavigate,
}: {
  title: string;
  data: RMBusinessRow[];
  onNavigate(target: string): void;
}) {
  if (data.length === 0) return null;
  const fieldKeys = [...new Set(data.flatMap((row) => Object.keys(row)))].filter((field) => !/(?:_order|_sha256)$/.test(field));
  return (
    <details className="rm-details">
      <summary>
        {title} · {data.length}
      </summary>
      <div className="rm-details-body">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {fieldKeys.map((field) => (
                  <th key={field}>{RM_FIELD_LABELS[field] ?? field}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => (
                <tr key={idx}>
                  {fieldKeys.map((field) => {
                    const val = row[field];
                    if ((field === "comment_id" || field === "dependency_comment_id") && val) {
                      return (
                        <td key={field}>
                          <button type="button" className="btn btn-surface btn-xs" onClick={() => onNavigate(`comment:${String(val)}`)}>
                            {String(val)}
                          </button>
                        </td>
                      );
                    }
                    if (field === "thread_id" && val) {
                      return (
                        <td key={field}>
                          <button type="button" className="btn btn-surface btn-xs" onClick={() => onNavigate(`thread:${String(val)}`)}>
                            {String(val)}
                          </button>
                        </td>
                      );
                    }
                    return <td key={field}>{formatStateValue(val)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

export function CommentAlerts({ workspace, cid }: { workspace: RMWorkspace; cid: string | null }) {
  if (!cid) return null;
  const blockers = rmRows(workspace, "comment_blockers", "comment_id", cid);
  const missingEvidence = rmRows(workspace, "strategy_card_evidence_items", "comment_id", cid).filter((r) => r.available_now === "no");
  const unlocated = isCommentUnlocated(workspace, cid);
  if (blockers.length === 0 && missingEvidence.length === 0 && !unlocated) return null;

  const blockerText = [
    ...blockers.map((r) => String(r.message ?? "")),
    ...missingEvidence.map((r) => `缺少材料：${String(r.required_material ?? "")}${r.gap_note ? `（${String(r.gap_note)}）` : ""}`),
  ].join("；");

  return (
    <div id="rm-alerts" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {(blockers.length > 0 || missingEvidence.length > 0) && (
        <div className="rm-alert-box is-danger" role="alert">
          <AlertTriangle size={16} style={{ flex: "none", marginTop: "2px" }} aria-hidden="true" />
          <div>
            <strong>补材阻断：</strong>
            {blockerText}
          </div>
        </div>
      )}
      {unlocated && (
        <div className="rm-alert-box is-warn" role="alert">
          <PinOff size={16} style={{ flex: "none", marginTop: "2px" }} aria-hidden="true" />
          <div>
            <strong>未定位意见：</strong>暂无可靠稿件位置，可通过左侧“文档”核对全文。
          </div>
        </div>
      )}
    </div>
  );
}

export function MaterialsDisclosure({
  workspace,
  cid,
  onNavigate,
}: {
  workspace: RMWorkspace;
  cid: string;
  onNavigate(target: string): void;
}) {
  const blockers = rmRows(workspace, "comment_blockers", "comment_id", cid);
  const suggestions = rmRows(workspace, "supplement_suggestion_items", "comment_id", cid);
  const intake = workspace.business.supplement_intake_items ?? [];
  const landing = rmRows(workspace, "supplement_landing_links", "comment_id", cid);
  const links = rmRows(workspace, "supplement_suggestion_intake_links", "comment_id", cid);
  if (!blockers.length && !suggestions.length && !intake.length && !landing.length && !links.length) return null;

  return (
    <details className="rm-details">
      <summary>补材建议、已接收材料与阻断</summary>
      <div className="rm-details-body">
        {blockers.map((row, idx) => (
          <div key={idx} className="rm-alert-box is-danger">
            {String(row.message ?? "")}
          </div>
        ))}
        {suggestions.map((row, idx) => (
          <div key={idx} className="rm-sub-card">
            <div className="rs-row">
              <strong>{String(row.request_summary ?? "")}</strong>
              <span className="badge badge-warm">{formatStateValue(row.status)}</span>
            </div>
            <p>{String(row.request_recommendation ?? "")}</p>
          </div>
        ))}
        <DataTableSection title="材料接收记录" data={intake} onNavigate={onNavigate} />
        <DataTableSection title="材料使用位置" data={landing} onNavigate={onNavigate} />
        <DataTableSection title="补材与接收关联" data={links} onNavigate={onNavigate} />
      </div>
    </details>
  );
}
