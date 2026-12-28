export type IssueState = "pending" | "awaiting" | "resolved" | "rework" | "withdrawn";
export interface Evidence { block_id: string; quote: string }
export interface RoundResponse {
  response_id: string; issue_id: string; revision: number; baseline_id: string; target_id: string;
  action: "accepted" | "partial" | "declined"; change: "modify" | "insert" | "delete" | "none";
  explanation: string; before?: Evidence; after?: Evidence; missing?: string;
}
export interface RoundIssue {
  issue_id: string; revision: number; state: IssueState; body: string; section: string;
  origin: { workspace_id: string; submission_id: string; comment_id: string; block_id: string; quote: string; side: string };
  response?: RoundResponse; reason?: string;
}
export interface ReviewRound {
  series_id: string; edition_id: string; ordinal: number; parent_edition_id: string | null;
  workspace_id: string; snapshot_id: string; submissions: string[]; issues: RoundIssue[];
}
export interface Assessment {
  issue_id: string; response_id: string; edition_id: string; decision: "resolve" | "return"; reason: string;
}

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const UUID_RE = /^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
const ISSUE_STATES = new Set<IssueState>(["pending", "awaiting", "resolved", "rework", "withdrawn"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function hasExactKeys(value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): boolean {
  return required.every((key) => Object.hasOwn(value, key)) && Object.keys(value).every((key) => required.includes(key) || optional.includes(key));
}
function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}
function isId(value: unknown): value is string {
  return typeof value === "string" && ID_RE.test(value);
}
function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}
function evidenceValid(value: unknown): value is Evidence {
  return isRecord(value) && hasExactKeys(value, ["block_id", "quote"]) && isId(value.block_id) && isNonEmptyString(value.quote);
}

function responseErrors(response: unknown, issue: Record<string, unknown>, issueId: string, path: string): string[] {
  const errors: string[] = [];
  const keys = ["response_id", "issue_id", "revision", "baseline_id", "target_id", "action", "change", "explanation"];
  if (!isRecord(response) || !hasExactKeys(response, keys, ["before", "after", "missing"])) return [`${path} 结构无效。`];
  if (!isUuid(response.response_id)) errors.push(`${path}.response_id 必须是 UUID。`);
  if (response.issue_id !== issueId) errors.push(`${path}.issue_id 必须与所属意见一致。`);
  if (response.revision !== issue.revision) errors.push(`${path}.revision 必须与意见修订一致。`);
  if (!isUuid(response.baseline_id)) errors.push(`${path}.baseline_id 必须是 UUID。`);
  if (!isUuid(response.target_id)) errors.push(`${path}.target_id 必须是 UUID。`);
  if (response.action !== "accepted" && response.action !== "partial" && response.action !== "declined") errors.push(`${path}.action 无效。`);
  if (response.change !== "modify" && response.change !== "insert" && response.change !== "delete" && response.change !== "none") errors.push(`${path}.change 无效。`);
  if (!isNonEmptyString(response.explanation)) errors.push(`${path}.explanation 必须是非空字符串。`);
  if (isUuid(response.baseline_id) && isUuid(response.target_id) && response.baseline_id === response.target_id) errors.push(`${path} baseline_id 不能等于 target_id。`);
  if (response.before !== undefined && !evidenceValid(response.before)) errors.push(`${path}.before 位置无效。`);
  if (response.after !== undefined && !evidenceValid(response.after)) errors.push(`${path}.after 位置无效。`);
  if (response.missing !== undefined && !isNonEmptyString(response.missing)) errors.push(`${path}.missing 必须是非空字符串。`);
  if (response.action === "declined") {
    if (response.before || response.after || response.missing) errors.push(`${path} 未采纳时只需说明原因。`);
    if (response.change !== "none") errors.push(`${path} 未采纳时必须 change=none。`);
  } else if (response.action === "accepted" || response.action === "partial") {
    if (response.change === "none") {
      errors.push(`${path} 采纳或部分采纳时必须声明改动类型。`);
    } else if (response.change === "modify" || response.change === "insert" || response.change === "delete") {
      const needsBefore = response.change === "modify" || response.change === "delete";
      const needsAfter = response.change === "modify" || response.change === "insert";
      if ((!needsBefore && response.before) || (!needsAfter && response.after)) errors.push(`${path} 位置与操作不符。`);
      const lacksPosition = (needsBefore && response.before === undefined) || (needsAfter && response.after === undefined);
      if (lacksPosition && !isNonEmptyString(response.missing)) errors.push(`${path} 缺少对应位置且未标明 missing。`);
    }
  }
  return errors;
}

export function verifiedEvidence(blocks: ReadonlyMap<string, string>, evidence?: Evidence) {
  if (!evidence?.quote.trim()) return false;
  const text = blocks.get(evidence.block_id);
  return text !== undefined && text.includes(evidence.quote) && text.indexOf(evidence.quote) === text.lastIndexOf(evidence.quote);
}

export interface ReviewRoundContext {
  blocks?: unknown;
  hasManuscript?: boolean;
  workspaceId?: string;
  snapshotId?: string;
}

export function reviewRoundErrors(value: unknown, context: ReviewRoundContext = {}): string[] {
  const errors: string[] = [];
  const keys = ["series_id", "edition_id", "ordinal", "parent_edition_id", "workspace_id", "snapshot_id", "submissions", "issues"];
  if (!isRecord(value) || !hasExactKeys(value, keys)) return ["round 结构无效。"];
  if (!isUuid(value.series_id)) errors.push("round.series_id 必须是 UUID。");
  if (!isUuid(value.edition_id)) errors.push("round.edition_id 必须是 UUID。");
  if (!isPositiveInteger(value.ordinal) || value.ordinal > 64) errors.push("round.ordinal 应为 1 至 64 的整数。");
  if (!isId(value.workspace_id)) errors.push("round.workspace_id 无效。");
  if (!isId(value.snapshot_id)) errors.push("round.snapshot_id 无效。");
  if (context.hasManuscript === false) errors.push("包含 round 的工作区必须包含 manuscript。");
  if (context.workspaceId !== undefined && value.workspace_id !== context.workspaceId) errors.push("round.workspace_id 必须与外层工作区一致。");
  if (context.snapshotId !== undefined && value.snapshot_id !== context.snapshotId) errors.push("round.snapshot_id 必须与外层工作区一致。");
  const ordinal = isPositiveInteger(value.ordinal) ? value.ordinal : null;
  if (value.parent_edition_id === null) {
    if (ordinal !== null && ordinal !== 1) errors.push("ordinal 大于 1 时 parent_edition_id 不能为空。");
  } else if (isUuid(value.parent_edition_id)) {
    if (ordinal === 1) errors.push("ordinal 为 1 时 parent_edition_id 必须为 null。");
    if (value.parent_edition_id === value.edition_id) errors.push("parent_edition_id 不能等于 edition_id。");
  } else {
    errors.push("round.parent_edition_id 必须为 null 或 UUID。");
  }
  if (!Array.isArray(value.submissions)) {
    errors.push("round.submissions 必须是数组。");
  } else {
    const seen = new Set<string>();
    value.submissions.forEach((id, index) => {
      if (!isUuid(id)) errors.push(`round.submissions[${String(index)}] 必须是 UUID。`);
      else if (seen.has(id)) errors.push("round.submissions 存在重复 UUID。");
      else seen.add(id);
    });
    if (ordinal === 1 && value.submissions.length > 0) errors.push("ordinal 为 1 时不能包含历史提交。");
  }
  if (!Array.isArray(value.issues)) {
    errors.push("round.issues 必须是数组。");
  } else {
    if (ordinal === 1 && value.issues.length > 0) errors.push("ordinal 为 1 时不能包含历史意见。");
    const blocks = new Map<string, string>();
    if (Array.isArray(context.blocks)) for (const block of context.blocks) {
      if (isRecord(block) && typeof block.id === "string" && typeof block.text === "string") blocks.set(block.id, block.text);
    }
    const issueIds = new Set<string>();
    const responseIds = new Set<string>();
    value.issues.forEach((issue, index) => {
      const path = `round.issues[${String(index)}]`;
      if (!isRecord(issue) || !hasExactKeys(issue, ["issue_id", "revision", "state", "body", "section", "origin"], ["response", "reason"])) {
        errors.push(`${path} 结构无效。`);
        return;
      }
      if (!isUuid(issue.issue_id)) errors.push(`${path}.issue_id 必须是 UUID。`);
      else if (issueIds.has(issue.issue_id)) errors.push(`${path}.issue_id 重复。`);
      else issueIds.add(issue.issue_id);
      if (!isPositiveInteger(issue.revision)) errors.push(`${path}.revision 必须是不小于 1 的整数。`);
      if (typeof issue.state !== "string" || !ISSUE_STATES.has(issue.state as IssueState)) errors.push(`${path}.state 无效。`);
      if (!isNonEmptyString(issue.body)) errors.push(`${path}.body 必须是非空字符串。`);
      if (typeof issue.section !== "string") errors.push(`${path}.section 必须是字符串。`);
      if (issue.reason !== undefined && typeof issue.reason !== "string") errors.push(`${path}.reason 必须是字符串。`);
      if (!isRecord(issue.origin) || !hasExactKeys(issue.origin, ["workspace_id", "submission_id", "comment_id", "block_id", "quote", "side"])) {
        errors.push(`${path}.origin 结构无效。`);
      } else {
        if (!isId(issue.origin.workspace_id)) errors.push(`${path}.origin.workspace_id 无效。`);
        if (!isUuid(issue.origin.submission_id)) errors.push(`${path}.origin.submission_id 必须是 UUID。`);
        if (!isId(issue.origin.comment_id)) errors.push(`${path}.origin.comment_id 无效。`);
        if (!isId(issue.origin.block_id)) errors.push(`${path}.origin.block_id 无效。`);
        if (typeof issue.origin.quote !== "string") errors.push(`${path}.origin.quote 必须是字符串。`);
        if (!isNonEmptyString(issue.origin.side)) errors.push(`${path}.origin.side 必须是非空字符串。`);
      }
      const canHaveResponse = issue.state === "awaiting" || issue.state === "resolved" || issue.state === "rework";
      if (issue.response !== undefined && !canHaveResponse) errors.push(`${path}.response 仅在 awaiting、resolved、rework 状态允许。`);
      if (issue.response === undefined && canHaveResponse) errors.push(`${path} 在 ${typeof issue.state === "string" ? issue.state : "当前"} 状态必须包含 response。`);
      if (issue.response !== undefined) {
        errors.push(...responseErrors(issue.response, issue, typeof issue.issue_id === "string" ? issue.issue_id : "", `${path}.response`));
        if (isRecord(issue.response) && isUuid(issue.response.response_id)) {
          const answer = issue.response;
          if (answer.target_id === value.edition_id) {
            if (answer.baseline_id !== value.parent_edition_id) errors.push(`${path} 答复基线与父版不符。`);
            if (evidenceValid(answer.after) && !verifiedEvidence(blocks, answer.after)) errors.push(`${path} 新稿引文无法唯一定位。`);
          }
          if (!answer.missing && evidenceValid(answer.before) && evidenceValid(answer.after) && answer.before.quote === answer.after.quote)
            errors.push(`${path} 引文未变，需标明缺证。`);
          if (responseIds.has(issue.response.response_id)) errors.push(`${path}.response.response_id 重复。`);
          else responseIds.add(issue.response.response_id);
        }
      }
      if (issue.state === "resolved" && isRecord(issue.response) && issue.response.missing !== undefined) errors.push(`${path} 已解决的意见不能保留 missing。`);
      if (issue.state === "rework" && !isNonEmptyString(issue.reason)) errors.push(`${path} 需再改的意见必须包含退回原因。`);
    });
  }
  return errors;
}

export function assessmentErrors(value: unknown, options: { round: ReviewRound | undefined; present: boolean; draft?: boolean }): string[] {
  const round = options.round;
  if (!round) return options.present ? ["未包含 round 的结果不能包含 assessments。"] : [];
  if (!options.present) return ["包含 round 的结果必须包含 assessments 数组。"];
  if (!Array.isArray(value)) return ["assessments 必须是数组。"];
  const errors: string[] = [];
  const issues = new Map<string, RoundIssue>();
  if (Array.isArray(round.issues)) {
    for (const issue of round.issues) {
      if (issue && typeof issue === "object" && typeof issue.issue_id === "string") issues.set(issue.issue_id, issue);
    }
  }
  const seen = new Set<string>();
  value.forEach((assessment, index) => {
    const path = `assessments[${String(index)}]`;
    if (!isRecord(assessment) || !hasExactKeys(assessment, ["issue_id", "response_id", "edition_id", "decision", "reason"])) {
      errors.push(`${path} 结构无效。`);
      return;
    }
    if (!isUuid(assessment.issue_id)) errors.push(`${path}.issue_id 必须是 UUID。`);
    if (!isUuid(assessment.response_id)) errors.push(`${path}.response_id 必须是 UUID。`);
    if (!isUuid(assessment.edition_id)) errors.push(`${path}.edition_id 必须是 UUID。`);
    if (assessment.decision !== "resolve" && assessment.decision !== "return") errors.push(`${path}.decision 无效。`);
    if (typeof assessment.reason !== "string") errors.push(`${path}.reason 必须是字符串。`);
    else if (!options.draft && assessment.decision === "return" && !isNonEmptyString(assessment.reason)) errors.push(`${path} 退回必须说明原因。`);
    if (typeof assessment.issue_id === "string") {
      if (seen.has(assessment.issue_id)) errors.push(`${path}.issue_id 重复核对。`);
      else seen.add(assessment.issue_id);
    }
    if (assessment.edition_id !== round.edition_id) errors.push(`${path}.edition_id 必须等于当前轮次版本。`);
    const issue = typeof assessment.issue_id === "string" ? issues.get(assessment.issue_id) : undefined;
    if (!issue) {
      errors.push(`${path}.issue_id 不在当前轮次中。`);
      return;
    }
    if (issue.state !== "awaiting") errors.push(`${path} 仅能核对 awaiting 状态的意见。`);
    const response = issue.response;
    if (!response) {
      errors.push(`${path} 对应的意见缺少答复。`);
      return;
    }
    if (assessment.response_id !== response.response_id) errors.push(`${path}.response_id 与意见当前答复不一致。`);
    if (assessment.decision === "resolve" && response.missing !== undefined) errors.push(`${path} 答复缺证时不能确认解决。`);
  });
  return errors;
}

export function issueState(issue: RoundIssue, assessment?: Assessment): IssueState {
  return assessment ? assessment.decision === "resolve" ? "resolved" : "rework" : issue.state;
}
