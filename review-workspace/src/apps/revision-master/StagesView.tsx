import { isCommentBlocked, RM_DISP_LABELS, RM_STAGE_NAMES, rmRows } from "../../core/revision-master-contract";
import { SplitDiffText } from "../../kit/SplitDiffText";
import { formatStateValue, RM_FIELD_LABELS, shortCommentLabel, shortThreadLabel, formatTargetLabel } from "./labels";
import { CommentAlerts, DataTableSection, KvList, MaterialsDisclosure } from "./SharedWidgets";
import { computeSelectedComments, resolveCurrentScope, useRMStore } from "./store";

interface StagesViewProps {
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}

export function StagesView({ headingRef }: StagesViewProps) {
  const workspace = useRMStore((s) => s.workspace);
  const indexes = useRMStore((s) => s.indexes);
  const stage = useRMStore((s) => s.stage);
  const selected = useRMStore((s) => s.selected);
  const selectedThread = useRMStore((s) => s.selectedThread);
  const coverageDocId = useRMStore((s) => s.coverageDocId);
  const dispositions = useRMStore((s) => s.draft.feedback.dispositions);
  const goToTarget = useRMStore((s) => s.goToTarget);
  const setCoverageDocId = useRMStore((s) => s.setCoverageDocId);

  if (!workspace || !indexes) return null;

  const cid = computeSelectedComments(workspace, selected, selectedThread)[0] ?? null;
  const scope = resolveCurrentScope(workspace, indexes, stage);
  const atoms = workspace.business.atomic_comments ?? [];
  const threads = workspace.business.raw_review_threads ?? [];

  const renderCoverage = () => {
    const originals = workspace.business.review_comment_source_documents ?? [];
    const activeDocId = originals.some((r) => r.source_document_id === coverageDocId)
      ? coverageDocId
      : String(rmRows(workspace, "raw_thread_source_spans", "thread_id", selectedThread)[0]?.source_document_id ?? originals[0]?.source_document_id ?? "");
    const doc = originals.find((r) => r.source_document_id === activeDocId);

    if (!doc) {
      return <div className="rm-alert-box is-warn">原始意见文档尚未准备，请交给助手核对。</div>;
    }

    const chars = Array.from(String(doc.original_text ?? ""));
    const spans = rmRows(workspace, "raw_thread_source_spans", "source_document_id", doc.source_document_id);
    const breaks = [
      ...new Set([0, chars.length, ...spans.flatMap((r) => [Number(r.start_offset ?? 0), Number(r.end_offset ?? 0)])]),
    ].sort((a, c) => a - c);

    let covered = 0;
    let nonDuplicate = 0;
    const segments: Array<{ key: number; text: string; threadId?: string; isDuplicate?: boolean }> = [];
    for (let i = 0; i < breaks.length - 1; i += 1) {
      const start = breaks[i]!;
      const end = breaks[i + 1]!;
      const matches = spans.filter((r) => Number(r.start_offset) <= start && Number(r.end_offset) >= end);
      const primary = matches.find((r) => r.span_role !== "duplicate_filtered") ?? matches[0];
      if (matches.some((r) => r.span_role !== "duplicate_filtered")) nonDuplicate += end - start;
      const text = chars.slice(start, end).join("");
      if (primary) {
        covered += end - start;
        segments.push({
          key: i,
          text,
          threadId: String(primary.thread_id),
          isDuplicate: primary.span_role === "duplicate_filtered",
        });
      } else {
        segments.push({ key: i, text });
      }
    }
    const pct = chars.length ? Math.round((1000 * covered) / chars.length) / 10 : 0;
    const dedupPct = chars.length ? Math.round((1000 * nonDuplicate) / chars.length) / 10 : 0;

    return (
      <>
        <div className="rs-row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <div className="rs-row" style={{ flexWrap: "wrap", gap: "6px" }}>
            {originals.map((orig) => {
              const id = String(orig.source_document_id);
              return (
                <button
                  key={id}
                  type="button"
                  className={`btn btn-xs ${id === activeDocId ? "btn-primary" : "btn-surface"}`}
                  aria-pressed={id === activeDocId}
                  onClick={() => setCoverageDocId(id)}
                >
                  {String(orig.source_label ?? id)}
                </button>
              );
            })}
          </div>
          <span className="badge badge-success">已标注 {pct}%</span>
        </div>

        <div className="legend">
          <span className="covered">■ 已对应修订事项</span>
          <span className="duplicate">■ 重复要求</span>
          <span>■ 未标注</span>
        </div>

        <div className="document-box" aria-label="完整原始意见文档">
          {segments.map((seg) =>
            seg.threadId ? (
              <button
                key={seg.key}
                type="button"
                className={`span ${seg.isDuplicate ? "duplicate" : "covered"}${seg.threadId === selectedThread ? " active" : ""}`}
                onClick={() => {
                  setCoverageDocId(String(doc.source_document_id));
                  const atom = rmRows(workspace, "atomic_comment_source_spans", "thread_id", seg.threadId).find((r) =>
                    String(r.excerpt_text ?? "").includes(seg.text),
                  );
                  goToTarget(atom ? `comment:${String(atom.comment_id)}` : `thread:${seg.threadId}`);
                }}
              >
                {seg.text}
              </button>
            ) : (
              <span key={seg.key}>{seg.text}</span>
            ),
          )}
        </div>

        {selectedThread && (
          <div className="rm-sub-card">
            <h4>当前拆分与合并</h4>
            {rmRows(workspace, "atomic_comment_source_spans", "thread_id", selectedThread).map((row, idx) => {
              const rowCid = String(row.comment_id);
              return (
                <div key={idx} className="rs-row" style={{ alignItems: "flex-start" }}>
                  <button type="button" className="btn btn-surface btn-xs" onClick={() => goToTarget(`comment:${rowCid}`)}>
                    {shortCommentLabel(indexes.commentsMap, rowCid)}
                  </button>
                  <span style={{ fontSize: "13px" }}>
                    {String(row.note || indexes.commentsMap.get(rowCid)?.required_action || "")}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <details className="rm-details">
          <summary>覆盖指标与完整对应表</summary>
          <div className="rm-details-body">
            <div className="metric-grid">
              <div className="metric">
                <b>
                  {covered}/{chars.length}
                </b>
                <span>已标注字符</span>
              </div>
              <div className="metric">
                <b>{chars.length - covered}</b>
                <span>未标注字符</span>
              </div>
              <div className="metric">
                <b>{dedupPct}%</b>
                <span>去重后覆盖率</span>
              </div>
              <div className="metric">
                <b>
                  {threads.length} → {atoms.length}
                </b>
                <span>原始意见 → 修订事项</span>
              </div>
            </div>
            <DataTableSection title="原文片段与位置" data={spans} onNavigate={goToTarget} />
            <DataTableSection title="全部拆分与合并说明" data={workspace.business.atomic_comment_source_spans ?? []} onNavigate={goToTarget} />
            <DataTableSection
              title="覆盖与遗漏"
              data={rmRows(workspace, "review_comment_coverage_segments", "source_document_id", doc.source_document_id)}
              onNavigate={goToTarget}
            />
            <DataTableSection
              title="覆盖片段关联意见"
              data={(workspace.business.review_comment_coverage_segment_comment_links ?? []).filter(
                (r) => r.source_document_id === doc.source_document_id,
              )}
              onNavigate={goToTarget}
            />
            <DataTableSection title="完整对应关系" data={workspace.business.raw_thread_atomic_links ?? []} onNavigate={goToTarget} />
          </div>
        </details>
      </>
    );
  };

  const renderBoard = () => {
    const activeItem = cid ? indexes.commentsMap.get(cid) : null;
    return (
      <>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>编号</th>
                <th>修订事项摘要</th>
                <th>优先级</th>
                <th>Agent 状态</th>
                <th>证据缺口</th>
                <th>草稿处置</th>
                <th>稿件位置</th>
              </tr>
            </thead>
            <tbody>
              {atoms.map((item) => {
                const itemId = String(item.comment_id);
                const state = rmRows(workspace, "atomic_comment_state", "comment_id", itemId)[0];
                const disp = dispositions.find((r) => r.target_id === `comment:${itemId}`);
                const locs =
                  rmRows(workspace, "atomic_comment_target_locations", "comment_id", itemId)
                    .map((r) => String(r.target_location ?? ""))
                    .join("、") || "待定位";
                return (
                  <tr
                    key={itemId}
                    className={`clickable-row${itemId === cid ? " is-active-row" : ""}`}
                    onClick={() => goToTarget(`comment:${itemId}`)}
                  >
                    <td>
                      <strong>{shortCommentLabel(indexes.commentsMap, itemId)}</strong>
                    </td>
                    <td>{String(item.canonical_summary ?? "")}</td>
                    <td>{formatStateValue(state?.priority)}</td>
                    <td>
                      <span className={`badge ${isCommentBlocked(workspace, itemId) ? "badge-danger" : "badge-warm"}`}>
                        {formatStateValue(state?.status)}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${state?.evidence_gap === "yes" ? "badge-warn" : "badge-muted"}`}>
                        {state?.evidence_gap === "yes" ? "需补证据" : state?.evidence_gap === "no" ? "可核对" : "待核对"}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${disp ? "badge-agent" : "badge-muted"}`}>
                        {disp ? (RM_DISP_LABELS[disp.action] ?? disp.action) : "未处置"}
                      </span>
                    </td>
                    <td>{locs}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {cid && activeItem && (
          <>
            <div className="rm-sub-card">
              <h3>
                {shortCommentLabel(indexes.commentsMap, cid)} · {String(activeItem.canonical_summary ?? "")}
              </h3>
              {rmRows(workspace, "atomic_comment_analysis_links", "comment_id", cid).map((analysis, idx) => (
                <dl key={idx} className="kv">
                  <dt>现有主张</dt>
                  <dd>{formatStateValue(analysis.manuscript_claim_or_section)}</dd>
                  <dt>已有材料</dt>
                  <dd>{formatStateValue(analysis.existing_evidence)}</dd>
                  <dt>仍需解决</dt>
                  <dd>{formatStateValue(analysis.gap_summary)}</dd>
                </dl>
              ))}
              <KvList data={rmRows(workspace, "atomic_comment_state", "comment_id", cid)[0]} keys={["next_action"]} />
              <DataTableSection title="证据与依赖" data={rmRows(workspace, "atomic_comment_analysis_links", "comment_id", cid)} onNavigate={goToTarget} />
              <DataTableSection title="稿件位置" data={rmRows(workspace, "atomic_comment_target_locations", "comment_id", cid)} onNavigate={goToTarget} />
            </div>
            <MaterialsDisclosure workspace={workspace} cid={cid} onNavigate={goToTarget} />
          </>
        )}
      </>
    );
  };

  const renderStrategy = () => {
    if (!cid || !indexes.commentsMap.has(cid)) {
      return <div className="rm-alert-box is-warn">当前策略尚待核对。</div>;
    }
    const card = rmRows(workspace, "strategy_cards", "comment_id", cid)[0];
    const actions = rmRows(workspace, "strategy_card_actions", "comment_id", cid);
    const evidence = rmRows(workspace, "strategy_card_evidence_items", "comment_id", cid);
    const pendingConf = rmRows(workspace, "strategy_card_pending_confirmations", "comment_id", cid);
    const execItems = rmRows(workspace, "strategy_action_manuscript_execution_items", "comment_id", cid);
    const respDrafts = rmRows(workspace, "comment_response_drafts", "comment_id", cid);
    const completion = rmRows(workspace, "comment_completion_status", "comment_id", cid)[0];
    const completionKeys = [
      "manuscript_execution_items_done",
      "response_draft_done",
      "evidence_gap_closed",
      "user_strategy_confirmed",
      "one_to_one_link_checked",
      "export_ready",
    ] as const;

    return (
      <>
        <div className="rm-sub-card">
          <h3>建议立场</h3>
          <div className="field-note">{formatStateValue(card?.proposed_stance)}</div>
        </div>
        <div className="rm-sub-card">
          <h3>立场理由</h3>
          <div className="field-note">{formatStateValue(card?.stance_rationale)}</div>
        </div>

        <h4 className="rm-sub-title">计划修改动作</h4>
        {actions.map((action, idx) => {
          const locs =
            rmRows(workspace, "strategy_action_target_locations", "comment_id", cid)
              .filter((r) => r.action_order === action.action_order)
              .map((r) => String(r.target_location ?? ""))
              .join("、") || "待核对";
          return (
            <div key={idx} className="rm-sub-card">
              <strong>{String(action.manuscript_change ?? "")}</strong>
              <p>
                位置：{locs} · 回复用途：{String(action.expected_response_letter_effect ?? "")}
              </p>
            </div>
          );
        })}

        <h4 className="rm-sub-title">需要核对的材料</h4>
        {evidence.map((row, idx) => (
          <div key={idx} className="rm-sub-card">
            <div className="rs-row">
              <strong>{String(row.required_material ?? "")}</strong>
              <span className={`badge ${row.available_now === "no" ? "badge-warn" : "badge-success"}`}>
                {row.available_now === "yes" ? "可用" : row.available_now === "no" ? "缺失" : "待核对"}
              </span>
            </div>
            {Boolean(row.gap_note) && <p>{String(row.gap_note)}</p>}
          </div>
        ))}

        <details className="rm-details">
          <summary>待确认问题、候选修改与完成条件</summary>
          <div className="rm-details-body">
            {pendingConf.map((row, idx) => (
              <p key={idx} style={{ margin: 0 }}>
                {String(row.message ?? "")}
              </p>
            ))}
            {execItems.map((row, idx) => (
              <div key={idx} className="rm-sub-card">
                <h4>候选修改文字</h4>
                <div className="field-note">{formatStateValue(row.content_text)}</div>
                <KvList data={row} keys={["category", "rationale", "target_scope_note"]} />
              </div>
            ))}
            {respDrafts.map((row, idx) => (
              <div key={idx} className="rm-sub-card">
                <h4>候选回复</h4>
                <div className="field-note">{formatStateValue(row.draft_text)}</div>
                <div className="rs-muted">理由：{formatStateValue(row.rationale)}</div>
              </div>
            ))}
            <ul className="checklist">
              {completionKeys.map((field) => (
                <li key={field} className={completion?.[field] === "yes" ? "done" : ""}>
                  {RM_FIELD_LABELS[field] ?? field} · {formatStateValue(completion?.[field] ?? "待核对")}
                </li>
              ))}
            </ul>
            <DataTableSection title="措辞候选" data={rmRows(workspace, "action_copy_variants", "comment_id", cid)} onNavigate={goToTarget} />
            <DataTableSection title="所选措辞" data={rmRows(workspace, "selected_action_copy_variants", "comment_id", cid)} onNavigate={goToTarget} />
          </div>
        </details>

        <MaterialsDisclosure workspace={workspace} cid={cid} onNavigate={goToTarget} />
      </>
    );
  };

  const renderRound = () => {
    const responseRow = selectedThread ? rmRows(workspace, "response_thread_rows", "thread_id", selectedThread)[0] : undefined;
    const locations = cid ? workspace.locations.filter((r) => r.comment_id === cid) : [];
    const pairedIds = new Set<string>();
    const pairedGroups: Array<{ label: string; before: string; after: string }> = [];
    const unmatched: Array<{ label: string; text: string }> = [];

    for (const loc of locations) {
      if (pairedIds.has(loc.location_id)) continue;
      const pair = workspace.locations.find((r) => r.location_id === loc.paired_location_id);
      if (pair) {
        pairedIds.add(loc.location_id);
        pairedIds.add(pair.location_id);
        const beforeLoc = indexes.docsMap.get(loc.document_id)?.role === "before" ? loc : pair;
        const afterLoc = beforeLoc === loc ? pair : loc;
        const beforeText = (indexes.blocksMap.get(beforeLoc.block_id)?.text ?? "").slice(beforeLoc.start, beforeLoc.end);
        const afterText = (indexes.blocksMap.get(afterLoc.block_id)?.text ?? "").slice(afterLoc.start, afterLoc.end);
        pairedGroups.push({ label: loc.label, before: beforeText, after: afterText });
      } else {
        unmatched.push({ label: loc.label, text: indexes.blocksMap.get(loc.block_id)?.text ?? "" });
      }
    }

    const planIds = new Set(cid ? rmRows(workspace, "revision_plan_actions", "comment_id", cid).map((r) => String(r.plan_action_id)) : []);
    const logIds = new Set([
      ...(selectedThread ? rmRows(workspace, "revision_action_log_thread_links", "thread_id", selectedThread).map((r) => String(r.log_id)) : []),
      ...(workspace.business.revision_action_log_plan_links ?? [])
        .filter((r) => planIds.has(String(r.plan_action_id)))
        .map((r) => String(r.log_id)),
    ]);
    const relatedLogs = (workspace.business.revision_action_logs ?? []).filter((r) => logIds.has(String(r.log_id)));

    return (
      <>
        {responseRow ? (
          <div className="rm-sub-card">
            <div className="rs-row" style={{ justifyContent: "space-between" }}>
              <h3>
                回复稿 · {shortThreadLabel(indexes.threadsMap, selectedThread)}
              </h3>
              <span className="badge badge-success">{formatStateValue(responseRow.response_resolution_kind)}</span>
            </div>
            <div className="field-note">{formatStateValue(responseRow.response_explanation)}</div>
            {Boolean(responseRow.key_revision_excerpt) && (
              <div className="rm-quote-block">{String(responseRow.key_revision_excerpt)}</div>
            )}
          </div>
        ) : (
          <div className="rm-alert-box is-warn">这条原始意见尚无回复。</div>
        )}

        <h4 className="rm-sub-title">稿件改动 · {shortCommentLabel(indexes.commentsMap, cid)}</h4>
        {pairedGroups.map((group, idx) => (
          <div key={idx} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span className="rs-meta">{group.label}</span>
            <SplitDiffText before={group.before} after={group.after} />
          </div>
        ))}

        {unmatched.length > 0 && (
          <details className="rm-details">
            <summary>未配对的冻结原文与日志片段 ({unmatched.length})</summary>
            <div className="rm-details-body">
              {unmatched.map((item, idx) => (
                <div key={idx} className="rm-sub-card">
                  <span className="rs-meta">{item.label}</span>
                  <div className="field-note">{item.text}</div>
                </div>
              ))}
            </div>
          </details>
        )}

        <details className="rm-details">
          <summary>全部意见的回复覆盖 ({threads.length})</summary>
          <div className="rm-details-body">
            {threads.map((thread) => {
              const tid = String(thread.thread_id);
              const resp = rmRows(workspace, "response_thread_rows", "thread_id", tid)[0];
              return (
                <div key={tid} className="rm-sub-card">
                  <div className="rs-row" style={{ justifyContent: "space-between" }}>
                    <button type="button" className="btn btn-surface btn-xs" onClick={() => goToTarget(`thread:${tid}`)}>
                      {formatTargetLabel(`thread:${tid}`, indexes.commentsMap, indexes.threadsMap, indexes.docsMap, indexes.scopesMap)}
                    </button>
                    <span className={`badge ${resp ? "badge-success" : "badge-warn"}`}>{resp ? "已有回复" : "尚无回复"}</span>
                  </div>
                  {resp && (
                    <details className="rm-details">
                      <summary>查看原文与回复详情</summary>
                      <div className="rm-details-body">
                        <div className="rm-quote-block">{String(thread.original_text ?? "")}</div>
                        <KvList
                          data={resp}
                          keys={["response_resolution_kind", "key_revision_excerpt", "response_explanation", "latex_excerpt", "latex_response_text"]}
                        />
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
            <DataTableSection title="回复与修订对应" data={workspace.business.response_thread_resolution_links ?? []} onNavigate={goToTarget} />
          </div>
        </details>

        <details className="rm-details">
          <summary>修改日志、写作要求与交付文件</summary>
          <div className="rm-details-body">
            {relatedLogs.map((log) => {
              const lid = String(log.log_id);
              return (
                <div key={lid} className="rm-sub-card">
                  <strong>
                    {lid} · {String(log.summary ?? "")}
                  </strong>
                  <KvList data={log} keys={["status", "change_note", "response_note"]} />
                  {rmRows(workspace, "revision_action_log_entries", "log_id", lid).map((entry, idx) => (
                    <KvList
                      key={idx}
                      data={entry}
                      keys={["target_file", "target_locator", "change_summary", "rationale", "evidence_source", "expected_response_use"]}
                    />
                  ))}
                  <DataTableSection title="日志前后原文" data={rmRows(workspace, "revision_action_log_file_diffs", "log_id", lid)} onNavigate={goToTarget} />
                </div>
              );
            })}
            <DataTableSection title="写作要求" data={workspace.business.style_profile_rules ?? []} onNavigate={goToTarget} />
            {(workspace.business.export_artifacts ?? []).map((art, idx) => {
              const captured = workspace.sources.files.some((f) => f.path === art.output_path);
              return (
                <div key={idx} className="rm-sub-card">
                  <div className="rs-row" style={{ justifyContent: "space-between" }}>
                    <strong>{String(art.artifact_name ?? "")}</strong>
                    <span className={`badge ${captured ? "badge-success" : "badge-warn"}`}>
                      {captured ? "已捕获" : "待核对"}
                    </span>
                  </div>
                  <p>
                    {formatStateValue(art.artifact_status)} · {String(art.output_path ?? "")}
                  </p>
                </div>
              );
            })}
            {cid && <DataTableSection title="交付修改" data={rmRows(workspace, "export_patches", "comment_id", cid)} onNavigate={goToTarget} />}
          </div>
        </details>

        {cid && <MaterialsDisclosure workspace={workspace} cid={cid} onNavigate={goToTarget} />}
      </>
    );
  };

  const headingText =
    stage === "coverage"
      ? "审稿意见覆盖核对"
      : stage === "board"
        ? `工作板安排（${atoms.length} 项）`
        : stage === "strategy"
          ? cid && indexes.commentsMap.has(cid)
            ? `${shortCommentLabel(indexes.commentsMap, cid)} · ${String(indexes.commentsMap.get(cid)?.canonical_summary ?? "")}`
            : "当前策略尚待核对"
          : `本轮改稿与回复 · ${shortThreadLabel(indexes.threadsMap, selectedThread)}`;

  return (
    <>
      <CommentAlerts workspace={workspace} cid={cid} />

      <section className="rm-card">
        <div className="rm-card-head">
          <h2 ref={headingRef} className="rm-card-title" id="object-heading" tabIndex={-1}>
            {headingText}
          </h2>
          <span className="badge badge-muted">{RM_STAGE_NAMES[scope.kind]}</span>
        </div>

        <div id="candidate" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {stage === "coverage" && renderCoverage()}
          {stage === "board" && renderBoard()}
          {stage === "strategy" && renderStrategy()}
          {stage === "round" && renderRound()}

          {(workspace.unresolved.length > 0 || workspace.pending_feedback.length > 0) && (
            <details className="rm-details">
              <summary>全局待决与稿件结构 ({workspace.unresolved.length + workspace.pending_feedback.length})</summary>
              <div className="rm-details-body">
                {workspace.unresolved.map((note, idx) => (
                  <div key={idx} className="rm-alert-box is-warn">
                    {note}
                  </div>
                ))}
                {workspace.pending_feedback.map((row, idx) => (
                  <div key={idx} className="rm-alert-box is-warn">
                    {formatStateValue(row.status)} · {row.note}
                  </div>
                ))}
                <DataTableSection title="整体待确认事项" data={workspace.business.workflow_pending_user_confirmations ?? []} onNavigate={goToTarget} />
                <DataTableSection title="全局阻断" data={workspace.business.workflow_global_blockers ?? []} onNavigate={goToTarget} />
                <DataTableSection title="稿件结构" data={workspace.business.manuscript_sections ?? []} onNavigate={goToTarget} />
                <DataTableSection title="主要论点" data={workspace.business.manuscript_claims ?? []} onNavigate={goToTarget} />
              </div>
            </details>
          )}
        </div>
      </section>
    </>
  );
}
