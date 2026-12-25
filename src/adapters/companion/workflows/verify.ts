import type { CompanionWorkflowSource } from "../types.js";

export const verifyWorkflow = {
  id: "verify",
  name: "ResearchSpec Verify",
  description: "Run deterministic checks and prepare evidence-linked semantic findings or a formal Gate recommendation without recording the human verdict.",
  instructions: `## Mission

Assess whether a defined scope is structurally valid and semantically ready. Verify produces findings and, when relevant, a Gate recommendation. It never creates the formal human confirmation.

## Use this Skill when

- The user asks whether stable specs, a run handoff, a graph node, or a project change is coherent and ready.
- The user asks whether an approved project change was actually applied, or whether its targets, references, and pending consequences still match the approved scope.
- A formal Gate needs an evidence-linked recommendation before the user decides.
- Deterministic checks pass but source support, claim limits, manuscript constraints, or boundary outputs may still conflict.

Peer review, copy-editing, literature synthesis, and manuscript revision belong to the relevant ARSU Skill.

## Inputs

- The verification scope and readiness criterion.
- Relevant stable IDs, run/node/Gate selector, handoff roles, and destination or next action.
- Available boundary evidence at the explicit project-relative paths recorded in the handoff.

## Workflow

1. Run the narrowest deterministic check first:

\`\`\`bash
researchspec check <specs|profiles|runs|changes|handoffs|tools|plugins|literature-adapters> --json
researchspec instructions gate:<run>/<gate>[@round] --json
researchspec show gate:<run>/<gate>[@round] --json
\`\`\`

2. If blocking diagnostics exist, stop semantic scoring and report the owning file and structured diagnostic.
3. Read only the stable specs, bounded run/node status, handoff roles, and external evidence needed for the stated criterion. Check an external path only when the current review consumes that role. For a project change, compare the approved scope with actual target files and all affected references, and report unfinished consequences separately.
4. Separate observation, interpretation, concern, blocker, and unknown. Cite stable IDs and project-relative paths.
5. For a project change, report whether each approved target is implemented and consistent, what remains pending, and whether the evidence supports marking it applied. Passing checks, previewing a delta, or having a valid change file never proves the approved meaning is implemented. Verify only recommends; it does not mark the change applied, archive it, or authorize edits.
6. For a formal Gate, assess the declared criterion and prepare one recommendation: pass, pass with conditions, or fail. Include evidence, limitations, unresolved conditions, and the consequence of satisfying the Gate.
7. Present the recommendation to the human. If the human confirms a verdict, route the exact selector, verdict, actor, summary, and evidence role to Decide.
8. After Decide records the attempt or another authorized CLI mutation completes, a targeted show/check may confirm visibility. Verify still does not run Advance, archive, or mark changes applied.

## Readiness dimensions

| Dimension | Review question |
| --- | --- |
| Research intent | Are scope, questions, target output, and constraints consistent? |
| Sources and claims | Are support, strength, limits, and wording traceable through stable IDs? |
| Manuscript contract | Does the structure permit the intended argument without hidden commitments? |
| Handoff | Are required roles explicit, safe, and suitable for the intended consumer? |
| Workflow | Are the frozen graph's node, Gate, Decision, child-run, and transition prerequisites satisfied? |

## Output

Return the scope, deterministic result, evidence-linked findings, blockers and unknowns, overall readiness, unfinished consequences or pending work, and any Gate recommendation. State explicitly that no formal Gate attempt or project-change application was recorded unless a separate authorized CLI action completed. Review findings and browser annotations remain advisory and carry no execution or approval authority.

## Guardrails

- File existence or schema validity alone does not prove academic readiness.
- Do not modify stable specs, handoffs, external deliverables, project changes, run files, or node instances while verifying. Do not mark a change applied or archive it.
- Do not strengthen claims, invent missing evidence, confirm a Gate, approve an override, or advance a node.

## Completion

Finish when every in-scope criterion has a traceable finding and the next owner is clear.`,
} satisfies CompanionWorkflowSource;
