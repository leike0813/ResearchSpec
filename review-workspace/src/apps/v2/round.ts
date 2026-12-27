import { issueState } from "../../../../src/review-workspace/round-contract";
import type {
  Assessment,
  IssueState,
  ReviewRound,
  RoundIssue,
} from "../../../../src/review-workspace/round-contract";

export const ROUND_ALL_STATES: readonly IssueState[] = ["pending", "awaiting", "resolved", "rework", "withdrawn"];

export const ROUND_STATE_LABEL: Record<IssueState, string> = {
  pending: "待处理",
  awaiting: "待确认",
  resolved: "已解决",
  rework: "需再改",
  withdrawn: "已撤回",
};

export const ROUND_STATE_BADGE: Record<IssueState, string> = {
  pending: "badge-muted",
  awaiting: "badge-warn",
  resolved: "badge-success",
  rework: "badge-danger",
  withdrawn: "badge-muted",
};

export const RESPONSE_ACTION_LABEL = { accepted: "采纳", partial: "部分采纳", declined: "未采纳" } as const;
export const RESPONSE_CHANGE_LABEL = { modify: "修改", insert: "插入", delete: "删除", none: "无改动" } as const;
export const ASSESSMENT_LABEL: Record<Assessment["decision"], string> = { resolve: "已解决", return: "需再改" };

export function canAssessIssue(issue: RoundIssue): boolean {
  return issue.state === "awaiting" && Boolean(issue.response);
}

export function canResolveIssue(issue: RoundIssue): boolean {
  return canAssessIssue(issue) && !issue.response?.missing?.trim();
}

export function assessmentForRound(
  round: ReviewRound,
  issue: RoundIssue,
  assessment?: Assessment,
): Assessment | undefined {
  if (!assessment || !canAssessIssue(issue)) return undefined;
  if (
    assessment.issue_id !== issue.issue_id ||
    assessment.response_id !== issue.response!.response_id ||
    assessment.edition_id !== round.edition_id
  ) {
    return undefined;
  }
  return assessment;
}

export function stateForIssue(
  round: ReviewRound,
  issue: RoundIssue,
  assessment?: Assessment,
): IssueState {
  return issueState(issue, assessmentForRound(round, issue, assessment));
}

export function sameAssessment(a?: Assessment, b?: Assessment): boolean {
  if (!a || !b) return a === b;
  return a.decision === b.decision && a.reason === b.reason && a.response_id === b.response_id && a.edition_id === b.edition_id;
}

export function describeAssessment(assessment?: Assessment | null): string {
  if (!assessment) return "未核对（待确认）";
  const label = ASSESSMENT_LABEL[assessment.decision];
  const reason = assessment.reason.trim();
  return reason ? label + "（" + reason + "）" : label;
}

export type RoundStateCounts = Record<IssueState, number> & { total: number };

export function countRoundStates(
  round: ReviewRound,
  assessments: Record<string, Assessment>,
): RoundStateCounts {
  const counts: RoundStateCounts = { pending: 0, awaiting: 0, resolved: 0, rework: 0, withdrawn: 0, total: 0 };
  for (const issue of round.issues) {
    counts[stateForIssue(round, issue, assessments[issue.issue_id])] += 1;
    counts.total += 1;
  }
  return counts;
}

export interface AssessmentCorrection {
  issue: RoundIssue;
  previous: Assessment;
  current: Assessment | null;
}

export function assessmentCorrections(
  round: ReviewRound,
  assessments: Record<string, Assessment>,
  lastSubmitted: Record<string, Assessment>,
): AssessmentCorrection[] {
  const list: AssessmentCorrection[] = [];
  for (const issue of round.issues) {
    const previous = lastSubmitted[issue.issue_id];
    if (!previous || !issue.response || issue.state !== "awaiting") continue;
    if (previous.response_id !== issue.response.response_id || previous.edition_id !== round.edition_id) continue;
    const current = assessmentForRound(round, issue, assessments[issue.issue_id]) ?? null;
    if (!current || !sameAssessment(previous, current)) list.push({ issue, previous, current });
  }
  return list;
}

export function collectAssessments(
  round: ReviewRound,
  assessments: Record<string, Assessment>,
): Assessment[] {
  return round.issues.flatMap((issue) => {
    const assessment = assessmentForRound(round, issue, assessments[issue.issue_id]);
    return assessment ? [{ ...assessment }] : [];
  });
}

export function validStoredAssessment(
  value: unknown,
  round: ReviewRound,
  issues: Map<string, RoundIssue>,
): Assessment | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.issue_id !== "string" ||
    typeof raw.response_id !== "string" ||
    typeof raw.edition_id !== "string" ||
    typeof raw.reason !== "string" ||
    (raw.decision !== "resolve" && raw.decision !== "return")
  ) {
    return null;
  }
  const issue = issues.get(raw.issue_id);
  if (!issue) return null;
  const assessment: Assessment = {
    issue_id: raw.issue_id,
    response_id: raw.response_id,
    edition_id: raw.edition_id,
    decision: raw.decision,
    reason: raw.reason,
  };
  if (!assessmentForRound(round, issue, assessment)) return null;
  if (assessment.decision === "resolve" && !canResolveIssue(issue)) return null;
  return assessment;
}
