import { useMemo } from "react";
import { computeWordDiffSegments } from "../core/diff";

interface SplitDiffTextProps {
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export function SplitDiffText({
  before,
  after,
  beforeLabel = "修改前",
  afterLabel = "修改后",
}: SplitDiffTextProps) {
  const diff = useMemo(() => computeWordDiffSegments(before, after), [before, after]);

  return (
    <div className="comparison-grid">
      <div className="diff-pane">
        <div className="diff-pane-head">{beforeLabel}</div>
        <div className="diff-pane-body">
          {diff.before.map((seg, idx) =>
            seg.kind === "removed" ? (
              <span key={idx} className="changed-before">
                {seg.text}
              </span>
            ) : (
              <span key={idx}>{seg.text}</span>
            ),
          )}
        </div>
      </div>
      <div className="diff-pane">
        <div className="diff-pane-head">{afterLabel}</div>
        <div className="diff-pane-body">
          {diff.after.map((seg, idx) =>
            seg.kind === "added" ? (
              <span key={idx} className="changed-after">
                {seg.text}
              </span>
            ) : (
              <span key={idx}>{seg.text}</span>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
