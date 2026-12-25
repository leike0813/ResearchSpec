## Context

The generic reader has verified frozen anchors and an existing session grant. See proposal.md and prd.md. The high-fidelity mock supplies interaction references only.

## Goals / Non-Goals

Reuse the existing grant, user comment history and responsive reader. Keep LAN, offline and Revision Master free of live chat, with no new model client or independent manuscript mutation.

## Decisions

- Keep bounded conversation state in memory per local publication. Validate the same anchor rules as normal annotations. Use separate coordinator credentials and browser publication tokens. Reject stale actions, deduplicate retries and retire the old exchange on publication, stop or revoke.
- Let one coordinator wait return a question, completion or a durable receipt. Keep result cursors independent. Prefer a native background task and only end the host turn if completion can wake it. Hold silent waits without model polling.
- Keep the panel mounted across tab changes. Keep discussion input and each turn's anchor independent of the annotations draft. Only explicit conversion runs the existing comment mutation.
- Keep status requests small and preserve input across transient failures. Page contact renews the discussion only. Fifteen minutes without contact retires the exchange.

## Risks / Trade-offs

Host suspension can break delivery. Expose reconnection or recovery and keep annotations available. Restarting loses ephemeral messages. A frozen publication and coordinator authorization prevent reuse of obsolete browser input.
