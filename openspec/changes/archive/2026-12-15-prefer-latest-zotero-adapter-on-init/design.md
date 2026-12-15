# Resolve Zotero before workspace delivery

## Context

The Zotero Agents release page distributes an XPI. Its stable Host Bridge receipt identifies the verified Library Agent commit. The bundle manifest can still say planned after publication. Current delivery reads only package files and re-init shares projection with update.

## Goals / Non-Goals

Allow compatible stable updates ahead of manual review while retaining deterministic, audited offline packaging. Keep user credentials, Zotero connectivity, plugin installation and execution outside bootstrap.

## Decisions

- Only explicit init selection resolves the upstream stable receipt. Compare the receipt with the packaged release first to avoid a redundant archive download. Resolve a different commit through the official Git tree and codeload archive. Bound all downloads and ZIP expansion, verify blob identities, source license, release metadata, runtime hashes and allowed Skill layout before planning writes.
- Use the catalog for authority, membership and platforms. Share the converter's transformations and attribution with online delivery. Keep runner and schema bytes opaque.
- Retain the verified projection inputs for a different online release under project-local managed ownership. Bind the retained bytes and source identity to the installation manifest. Reuse them offline or stop on damaged retained data, preserving the user's files.
- Keep download failures separate from local conflicts. Commit files and resolution together. A drifted release cannot be partially upgraded.

## Risks / Trade-offs

Trust extends to upstream maintainers and GitHub. Integrity checks cannot substitute for human review of Skill instructions. A failed explicit init lookup selects the packaged release, potentially older than a previous download. Ordinary offline update preserves the selected online release.
