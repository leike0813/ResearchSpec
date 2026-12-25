import { RM_STAGE_NAMES, RM_STATE_NAMES } from "../../core/revision-master-contract";
import type { RMBusinessRow, RMDocument, RMScope } from "../../core/types";

export const RM_FIELD_LABELS: Readonly<Record<string, string>> = {
  comment_id: "意见",
  thread_id: "原始条目",
  reviewer_id: "审稿人",
  canonical_summary: "意见摘要",
  required_action: "所需行动",
  original_text: "原文",
  normalized_summary: "整理摘要",
  source_type: "来源类型",
  source_document_id: "原始文档",
  source_kind: "文档类型",
  source_label: "来源",
  source_path: "源文件",
  span_role: "来源作用",
  start_offset: "原文起点",
  end_offset: "原文终点",
  span_text: "原文片段",
  excerpt_text: "引文",
  note: "说明",
  coverage_status: "覆盖状态",
  segment_text: "覆盖片段",
  status: "状态",
  priority: "优先级",
  evidence_gap: "证据缺口",
  user_confirmation_needed: "需要用户确认",
  next_action: "下一步",
  target_location: "稿件位置",
  location_role: "位置作用",
  manuscript_claim_or_section: "论点或章节",
  existing_evidence: "现有证据",
  gap_summary: "缺口",
  dependency_comment_id: "依赖意见",
  proposed_stance: "拟定立场",
  stance_rationale: "立场理由",
  manuscript_change: "稿件修改",
  expected_response_letter_effect: "回复预期",
  required_material: "所需材料",
  available_now: "当前可用",
  gap_note: "缺口说明",
  message: "待核对事项",
  category: "类别",
  content_text: "候选措辞",
  rationale: "理由",
  target_scope_note: "适用范围",
  draft_text: "回复草案",
  request_summary: "补材建议",
  request_recommendation: "接收建议",
  round_id: "轮次",
  file_path: "材料文件",
  concern_summary: "材料事项",
  decision: "接收判断",
  decision_rationale: "判断理由",
  planned_usage_note: "使用计划",
  manuscript_execution_items_done: "稿件草案完成",
  response_draft_done: "回复完成",
  evidence_gap_closed: "证据缺口关闭",
  user_strategy_confirmed: "内部策略确认",
  one_to_one_link_checked: "对应已核对",
  export_ready: "导出就绪",
  plan_action_id: "计划行动",
  execution_category: "行动类别",
  title: "行动",
  objective: "目标",
  suggested_change: "修改建议",
  evidence_requirement: "证据要求",
  depends_on_plan_action_id: "依赖行动",
  log_id: "修改日志",
  operator_role: "执行者",
  summary: "摘要",
  change_note: "修改说明",
  response_note: "回复说明",
  created_at: "记录时间",
  target_file: "目标文件",
  target_locator: "位置",
  change_type: "修改类型",
  change_summary: "修改摘要",
  evidence_source: "证据来源",
  expected_response_use: "回复用途",
  relative_path: "文件",
  change_kind: "文件变化",
  diff_excerpt: "变化摘要",
  before_excerpt: "修改前",
  after_excerpt: "修改后",
  snapshot_sha256: "冻结文件标识",
  last_audited_sha256: "已核对文件标识",
  current_sha256: "当前文件标识",
  last_log_id: "最近日志",
  variant_label: "措辞版本",
  variant_text: "候选措辞",
  response_resolution_kind: "回复方式",
  original_comment: "原始意见",
  modification_scope: "修改范围",
  key_revision_excerpt: "修改引文",
  response_explanation: "回复解释",
  latex_excerpt: "LaTeX 引文",
  latex_response_text: "LaTeX 回复",
  artifact_name: "交付件",
  artifact_status: "记录状态",
  output_path: "交付路径",
  profile_target: "风格对象",
  profile_summary: "风格摘要",
  anti_ai_focus: "措辞关注点",
  rule_type: "规则类别",
  rule_text: "规则",
  main_entry: "稿件入口",
  project_shape: "稿件结构",
  high_risk_areas: "高风险范围",
  section_title: "章节",
  purpose_in_manuscript: "章节用途",
  key_files_or_locations: "文件位置",
  core_claim: "主要论点",
  main_evidence: "主要证据",
  supporting_section_ids: "支持章节",
  risk_level: "风险",
  link_note: "关联说明",
  response_role: "回复作用",
  patch_set_id: "交付修改组",
  artifact_kind: "交付类型",
  source_root: "原稿目录",
  output_root: "交付目录",
  operation: "操作",
  anchor_text: "定位引文",
  marked_text: "标记稿",
  clean_text: "净稿",
  notes: "说明",
};

export function formatStateValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "暂无记录";
  const str = String(value);
  return RM_STATE_NAMES[str] ?? str;
}

export function shortCommentLabel(commentsMap: ReadonlyMap<string, RMBusinessRow>, cid: string | null | undefined): string {
  if (!cid) return "未知";
  const row = commentsMap.get(cid);
  return row ? `A-${String(row.comment_order ?? "").padStart(2, "0")}` : cid;
}

export function shortThreadLabel(threadsMap: ReadonlyMap<string, RMBusinessRow>, tid: string | null | undefined): string {
  if (!tid) return "未知";
  const row = threadsMap.get(tid);
  if (!row) return tid;
  const reviewer = String(row.reviewer_id ?? "");
  const n = reviewer.match(/(?:reviewer|R|审稿人)[_ -]?(\d+)/i)?.[1];
  const prefix = n ? `R${n}` : /editor|编辑/i.test(reviewer) ? "ED" : reviewer;
  return `${prefix}-${String(row.thread_order ?? "").padStart(2, "0")}`;
}

export function formatTargetLabel(
  target: string,
  commentsMap: ReadonlyMap<string, RMBusinessRow>,
  threadsMap: ReadonlyMap<string, RMBusinessRow>,
  docsMap: ReadonlyMap<string, RMDocument>,
  scopesMap: ReadonlyMap<string, RMScope>,
): string {
  if (target.startsWith("comment:")) {
    const cid = target.slice(8);
    return `${shortCommentLabel(commentsMap, cid)} · ${String(commentsMap.get(cid)?.canonical_summary ?? "意见")}`;
  }
  if (target.startsWith("thread:")) {
    const tid = target.slice(7);
    return `${shortThreadLabel(threadsMap, tid)} · ${String(threadsMap.get(tid)?.normalized_summary ?? "原始意见")}`;
  }
  if (target.startsWith("relation:")) {
    const parts = target.split(":");
    return `关联 ${shortThreadLabel(threadsMap, parts[1])} → ${shortCommentLabel(commentsMap, parts.slice(2).join(":"))}`;
  }
  if (target.startsWith("document:")) {
    return docsMap.get(target.slice(9))?.title ?? target;
  }
  const kind = scopesMap.get(target.slice(6))?.kind;
  return `${kind ? RM_STAGE_NAMES[kind] : "本次"}整体范围`;
}

export function computeSectionRanges(doc: RMDocument): Array<{ start: number; end: number; title: string }> {
  const starts = [
    0,
    ...doc.blocks.map((block, index) => (block.kind === "heading" && index > 0 ? index : -1)).filter((index) => index >= 0),
  ];
  const result: Array<{ start: number; end: number; title: string }> = [];
  for (let i = 0; i < starts.length; i += 1) {
    const start = starts[i]!;
    const end = starts[i + 1] ?? doc.blocks.length;
    for (let offset = start; offset < end; offset += 80) {
      const head = doc.blocks[start];
      result.push({
        start: offset,
        end: Math.min(offset + 80, end),
        title: `${head?.kind === "heading" ? head.text : "文档开头"}${offset > start ? " · 续页" : ""}`,
      });
    }
  }
  return result.length > 0 ? result : [{ start: 0, end: doc.blocks.length, title: "文档开头" }];
}
