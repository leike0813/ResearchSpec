import type { CompanionWorkflowSource } from "../types.js";

export const proposeWorkflow = {
  id: "propose",
  name: "ResearchSpec Propose",
  description: "Create or refine a reviewable project change for a material update to stable research specifications.",
  instructions: `## Mission

Turn one material research change into an adaptable, directly editable project change package. A proposal explains and validates intended meaning; it does not apply edits to stable specs or replace an explicit human decision.

## Use this Skill when

- Research questions, scope, target output, source policy, claim strength, contribution, manuscript structure, or accepted limitations may change materially.
- A verification finding or high-impact annotation requires human review before current research meaning is edited. Link the annotation to this owning change; wording, formatting, explanation, or evidence-organization feedback needs no proposal, and review results remain advisory.
- The user wants a reviewable record with optional design, tasks, or record-level source/claim delta material.

First confirmed facts and ordinary maintenance that preserve accepted meaning may be recorded directly by the main Agent and validated without a proposal or repeated confirmation. An empty field does not erase a commitment recorded elsewhere. Manuscript revision operations belong to the responsible ARSU Skill.

## Inputs

- A safe new change ID.
- The affected stable specs: \`project.md\`, \`sources.yaml\`, \`claims.yaml\`, and/or \`manuscript.yaml\`.
- The existing commitment, intended difference, grounds and scope of user authorization, affected materials and references, and any unresolved choices or new consequences needing human review.
- Whether the package benefits from optional \`design.md\`, \`tasks.md\`, or \`delta.yaml\`.

## Workflow

1. Read the affected stable specs and relevant evidence. State the current meaning before drafting a proposed meaning. Check existing commitments even where a destination field is empty; do not infer that a value is an approved commitment merely because it is filled. Keep exploration in working files and do not infer authorization from keywords or checks.
2. Confirm that the change materially alters existing meaning or otherwise needs review. Reuse a clear explicit decision within its scope without asking again; if new consequences arise, ask only about those. If the edit is first confirmed entry or meaning-preserving maintenance, explain the direct-maintenance route instead.
3. Choose the smallest useful document package. Create the skeleton with:

\`\`\`bash
researchspec propose <change-id> --targets <comma-separated-specs> [--with design,tasks,delta] --json
\`\`\`

4. Edit \`change.md\` directly so it clearly records the existing commitment, intended difference, grounds, authorized scope, affected materials, evidence, and application status. Identify affected controls, claims, experiments, manuscripts, deliveries and pending work. Do not invent reasons, names, dates or approval.
5. Use \`design.md\` only for substantial alternatives or cross-file consequences; use \`tasks.md\` only when staged work improves reviewability.
6. Use \`delta.yaml\` only for source/claim record add, update, or remove validation. It is never an executable patch and never edits stable specs.
7. Run \`researchspec check changes --json\` and inspect \`show change:<id>\`. Correct structural or reference errors without fabricating research content. Use \`delta.yaml\` only to validate expected record-level changes; never execute it or let it edit stable specs.
8. Leave the change proposed. Route a human decision to Decide.

## Output

Return the change selector, target specs, created documents, concise current/proposed meaning, evidence and impact, unresolved choices, validation result, and the statement that stable specs remain unchanged.

## Guardrails

- Direct editing by the main Agent of change documents remains valid; do not make the CLI their only authoring path. This is user-owned Markdown, not a patch runtime.
- Do not accept, reject, defer, supersede, archive, or apply the change.
- Leave browser review and review results as read-only advisory input; an annotation does not approve a proposal or edit stable specs.
- Do not place run/node status, Gate attempts, transition history, boundary deliverable bytes, or workflow-state mutations in a project change.

## Completion

Finish when the proposal is understandable and structurally valid, its targets are explicit, and the next human decision is clear.`,
} satisfies CompanionWorkflowSource;
