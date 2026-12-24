import type { CompanionWorkflowSource } from "../types.js";

export const decideWorkflow = {
  id: "decide",
  name: "ResearchSpec Decide",
  description: "Record one explicit human decision in the project change or graph node instance that owns it.",
  instructions: `## Mission

Help a human review one exact choice, then record the confirmed result in its sole owner through \`researchspec decide\`. A decision never edits another authority or completes an execution node.

## Supported decisions

- Project change: accept, reject, defer, or supersede in the owning \`change.md\`. An accepted decision can later be marked applied after the main Agent verifies actual implementation through the separate \`--mark-applied\` action.
- Formal Gate: append a pass, pass-with-conditions, or fail attempt in the owning Gate node instance.
- Graph Decision: record one declared option in the owning Decision node instance.
- Explicit override of the current failed Gate, with approver and reason, in that Gate record.

## Inputs

- One exact \`change:<id>\`, \`gate:<run>/<gate>[@round]\`, or \`decision:<run>/<decision>[@round]\` selector.
- The human actor, confirmed choice, and reason.
- For a Gate, the Verify recommendation, its limitations, and any handoff evidence role.

## Workflow

1. Read \`instructions <selector> --json\` and \`show <selector> --json\`. Resolve exactly one owner and expose any blocker or prior attempt.
2. Present the meaningful options and consequences. Keep the recommendation separate from the human's decision. Check existing commitments and the exact scope already decided so the same choice is not asked again; raise only genuinely new consequences or unresolved choices.
3. Obtain an explicit decision, actor name, and reason when no applicable decision is already recorded. Do not infer consent from keywords, \`--yes\`, chat vagueness, a prior root-run confirmation, review feedback, or a Verify recommendation. Do not invent a name, reason, or time.
4. Record only the selected action:

\`\`\`bash
researchspec decide change:<id> --decision <accept|reject|defer|supersede> --actor-name "<human>" --reason "<reason>" --json
researchspec decide change:<id> --mark-applied --json
researchspec decide gate:<run>/<gate>[@round] --verdict <pass|pass_with_conditions|fail> --actor-name "<human>" --reason "<summary>" --json
researchspec decide decision:<run>/<decision>[@round] --choice "<choice>" --actor-name "<human>" --reason "<reason>" --json
researchspec decide gate:<run>/<gate>[@round] --override --actor-name "<human>" --reason "<reason>" --json
\`\`\`

5. Re-read the targeted selector or run the narrow check. Report the owning file that changed.
6. Stop after recording the scoped decision. For an accepted project change, hand off explicit edits, checking and application confirmation to the main Agent. If an execution node is now eligible, explain that \`advance node:<run>/<node>[@round]\` is a separate validated action.

## Decision rules

- Accepting a project change records agreement only. After explicit edits and verification, the coordinator records application with \`decide change:<id> --mark-applied\`; \`applied\` is distinct from \`accepted\`, preserves the original actor, reason, and time, and is never inferred from checks or file presence. Archived changes expose no mutation.
- Deferred changes stay visible and wait for a later explicit decision. Rejected and superseded changes keep their grounds and do not edit stable specs. Verify, review receipts, browser annotations, workers, and automatic checks cannot authorize these outcomes.
- A Gate reverification appends an attempt and preserves prior attempts.
- An override is allowed only for the current failed Gate and requires an explicit reason.
- A graph Decision applies only to its owning run and node. It cannot expand the frozen graph's authorization.
- Gate verdicts and Decision choices satisfy graph controls but never write execution-node completion.

## Output

Return the selector, owner, options reviewed, human actor, confirmed choice and reason, recorded result, unchanged authorities, and the next separate action if any.

## Guardrails

- Never hand-edit run or node instance state.
- Do not apply stable-spec edits, mark an accepted change applied on human consent alone, patch a manuscript, create boundary files, start a child, or advance a node.
- Do not archive a change yourself here; the main Agent handles eligible closure and recovery through the owning CLI.
- Do not duplicate the decision in a ledger, receipt, global state, or another node.

## Completion

Finish when the exact human decision is durably recorded in its sole owner or a current blocker is clearly reported.`,
} satisfies CompanionWorkflowSource;
