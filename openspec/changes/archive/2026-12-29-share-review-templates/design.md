# Design

## Context

The npm package already ships one copy of each review page. The authoring
pipeline also wrote seven copies into five capability trees and pinned their
digests in vendor manifests. Those trees feed both vendor and ARSU audits.
See [the proposal](proposal.md) for the effect on small browser changes.

## Goals / Non-Goals

Keep template changes independent of vendor authoring while preserving
the resources exposed to standalone and graph callers. Keep the existing
review protocols, consent rules, task data, package-local tools and vendor
audit checks. External capability roots continue to resolve their own files.

## Decisions

### Build and verify the two pages together

`scripts/build-review-workspace.mjs` records the SHA-256 of each assembled
HTML file in `review-workspace/templates.json`, keyed by filename. A targeted
build updates only the selected entry. The CI check rebuilds both pages in
memory and compares the results with the committed HTML and digests.
Computing an expected digest from the installed file itself would accept
an accidentally modified page.

### Keep vendor manifests scoped to the files they own

The two authoring sources omit the HTML assets. Filtering them out of the
audit hash alone would leave copies in the tree and digest dependencies in
the manifests. Package-local knowledge, scripts and workbench files remain
subject to the existing manifest and audit checks.

For the bundled capability root, `src/capabilities/registry.ts` validates the
digest file and checks each template once per registry load. It adds the
verified references to the runtime view using the stage mapping in
`src/review-workspace/templates.ts`. The existing resource resolver supplies
the paths in Procedure packets, graph instructions and review hints.

| Handoff | Active template | Additional recovery template |
| --- | --- | --- |
| Paper-Humanizer review and revision | `index.html` | None |
| Revision Master coverage | `revision-master.html` | None |
| Revision Master board, strategy and round | `revision-master.html` | `index.html` |

The coordinator uses `review_workspace.asset_path` for the active session.
The embedded offline copy and the recovery page have separate purposes.

### Limit the PR optimization to independent inputs

Both workflows compare the merged PR tree with its first parent. They exclude
`review-workspace/` from their respective input sets. Each workflow still
checks other changed paths against its own rules. The required jobs remain
visible, and CI keeps the template build check, browser tests and installed
package smoke test. Push and manual verification retain the full checks.

## Risks / Trade-offs

- **Stale or missing assets.** CI catches stale builds. A missing or malformed
  digest file, missing page or digest mismatch blocks bundled registry loading.
  The release verifier checks the installed paths and bytes.
- **Future coupling.** If a converter or the website starts consuming the
  frontend tree, update that workflow's path selection with the new dependency.
  An unavailable comparison already falls back to running the checks.

## Migration Plan

1. Compare the seven copies with the two root templates. Remove the matching
   copies and regenerate the five packages, registry and parity report.
2. Review the changed handoffs and refresh the three active audit records.
   Preserve the upstream snapshots, earlier review findings and graph profiles.
3. Verify a frontend-only rebuild, both activation modes and an installed
   tarball. Ship the digest file and registry reader together.

For rollback, restore the prior authoring sources, package trees, registry,
audit records, build scripts and workflows from the same revision. Existing
user workspaces and saved review submissions need no changes.
