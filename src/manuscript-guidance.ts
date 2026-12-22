export const REVIEW_OFFER = "Coordinator checkpoint: at the first substantive revision judgment, and before handing off a draft, proposed edits or a revised manuscript for review, proactively recommend browser annotation and offer dialogue. Do this even without a request for the tool or any Agent suggestions. Ask how the user wants to review and wait before preparing the browser workspace. Reuse an applicable task choice of review method. Minor wording corrections may stay in dialogue. Workers return to the coordinator for this choice.";

export const REVIEW_SCOPE = "Choose one network grant when the task first creates either review session. Ask the user then to choose this computer only (recommended) or trusted LAN, and wait. A browser preference never selects network access. Local binds 127.0.0.1. LAN binds one chosen private IPv4 address. Use --address IPv4 when several interfaces exist. Explain that HTTP is unencrypted, and the address, link, and task grant persist across pauses, resumes, refreshes, and later publications until revoked. Anyone on the network with the link can read later snapshots and submit feedback. Reuse the grant with --resume and publish later frozen snapshots through their new session_args with --session ID --publish. On completion, or before any network or address change, run --session ID --revoke and discard the link. A network change requires a fresh choice and a new task grant. Share the complete URL only with the reviewer.";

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
