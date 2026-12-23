# Design

## Context

The generic reader is a self-contained HTML file. The session injects frozen data before the reader script runs, while the offline reader accepts a local file. The browser can paint the initial markup before either path initializes. Paper Humanizer and review-response also distribute copies of the reader.

## Goals / Non-Goals

Keep the first paint independent of import controls and use one validated path for generic review data. Preserve frozen-source checks, evidence, workflow boundaries and matching v2 drafts. Session authorization, result storage, Revision Master semantics and migration of user files are outside this change.

## Decisions

1. **Render a loading status in the initial markup.** Hiding the welcome card from JavaScript would still allow it to appear before initialization. The template places a status before the toolbar. CSS delays the paper animation by 160 ms and disables motion under reduced-motion preferences. Loading completion hides the status immediately, including on invalid input. No minimum animation duration delays reading. Offline users select a file from the toolbar.
2. **Project directly from frozen inputs.** Keeping the old descriptor as an intermediate object would retain a second manuscript representation and its validation rules. The adapters map evidence to shared review items, check source identity and hashes, and pass the items to `assembleReviewWorkspace`. Candidate comparisons check both sources. The v2 validator owns workspace and result binding. The preparation CLI shares the text format schema with the reader contract.
3. **Retire assets at their sources.** Removing only the root HTML would break builds and leave packaged copies behind. Update the generator asset lists, package allowlist and build checks together. Remove orphaned copies and regenerate manifests, instructions and registry entries. Select protocols by their complete identities so the independent Revision Master v1 contracts remain available.

## Risks / Trade-offs

- Users with generic v1 drafts lose the in-product recovery route → leave browser storage and files intact and prepare a fresh v2 review from the source manuscript.
- Failed imports could obscure the current document → validate before replacing reader state and clear loading feedback on exit.
- Stale packaged pages could retain recovery links → inspect the actual npm dry-run file list in addition to validating generated manifests.

## Migration Plan

Ship the reader, adapters, instructions and regenerated assets together. Consumers of the removed generic APIs must supply frozen sources and use the v2 projection and result APIs. Existing v2 reviews reopen with their original identities. If deployment must be reversed, redeploy the previous complete package without rewriting user data.
