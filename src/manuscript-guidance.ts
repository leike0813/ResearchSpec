export const REVIEW_OFFER = "Coordinator checkpoint: at the first substantive revision judgment, and before handing off a draft, proposed edits or a revised manuscript for review, proactively recommend browser annotation and offer dialogue. Do this even without a request for the tool or any Agent suggestions. Ask how the user wants to review and wait before preparing the browser workspace. Reuse an applicable task choice of review method. Minor wording corrections may stay in dialogue. Workers return to the coordinator for this choice.";

export const REVIEW_SCOPE = "Before every start or restart of either review service, ask the user to choose this computer only (recommended) or trusted LAN, then wait. A browser preference never selects network access. Explain that LAN uses unencrypted HTTP and anyone with the private link and network access can read the frozen material and submit feedback. Pass the current answer as --scope local or --scope lan. If several private interfaces exist, ask which address to use and pass --address IPv4. Share the complete URL only with the reviewer and close the service when finished.";

/** Shared preparation for Navigate and the ARSU manuscript entry surfaces. */
export const MANUSCRIPT_PREPARATION_GUIDANCE = `## Prepare Manuscript Work

Before new manuscript prose or substantive revision, the coordinating Agent completes this preparation, including when a Procedure or graph selector was named directly:

1. Inspect the current manuscript, supplied sources, relevant confirmed specs and matching task note. Separate established requirements from provisional ideas. Discovery, read-only inspection and exploratory outlines can proceed during preparation.
2. Reuse answered questions. Discuss unresolved goals, audience, research question, central argument, scope and intended changes with the user. Resolve working source format (Markdown, QMD, LaTeX or LaTeX project), final deliverables (such as Word or PDF), venue/template or general requirements, and citation style. Ask focused questions for choices the materials cannot settle; offer defaults as recommendations, using them only when accepted or the choice is explicitly delegated. A file extension identifies current source, not permission to change delivery.
3. Map proposed claims to actual evidence, including counterevidence and limitations. Investigate material gaps with eligible Procedures or native research within the authorized source policy. Adequate supplied evidence needs no redundant external search. Report unavailable sources or tools and the affected claims; agree on a narrower claim, omission or provisional scope rather than filling gaps from memory.
4. Present the intended argument or revision direction, evidence basis, remaining limits and delivery requirements; resolve material disagreements before dependent prose. Current user instructions or an unchanged prior agreement can establish this alignment. A provisional outline or configuration with unresolved choices is preparation, not permission to draft.
5. Keep user discussion in the parent. Before dispatch, carry necessary confirmed context through existing material bindings or resolved inputs; if the packet cannot carry it, work inline. Workers return unresolved choices to the coordinator. Retain confirmed requirements, review preference and evidence limits in the ordinary task note for sustained work; stable commitments still use the project change lifecycle.

For a small wording correction that leaves meaning, claims, structure and delivery unchanged, inspect the affected text and preserve established requirements without a full interview or fresh literature search.

${REVIEW_OFFER}

${REVIEW_SCOPE}

Review feedback remains advisory and follows the owning task's source checks and authorization boundaries.`;
