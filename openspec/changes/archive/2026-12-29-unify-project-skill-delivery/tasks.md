# Tasks

## 1. Selection and native integration

- [x] 1.1 In src/adapters/tools.ts classify shared readers and required compatibility roots from reviewed host evidence. Preserve supported IDs, aliases and legacy destinations. Remove shared-directory-only Codex detection.
- [x] 1.2 Update graph-bootstrap.ts and tests/graph-cli-main.test.ts for fresh TTY and machine defaults with and without detected hosts. Cover explicit all, none, invalid IDs, cancellation, re-init and update with existing selections.

## 2. One destination plan

- [x] 2.1 Replace the Codex/agents special case in src/adapters/delivery.ts with ordered unique Skill destinations. Keep native commands, project entries, agent profiles and guard configuration tied to selected hosts.
- [x] 2.2 Share destinations through workspace-delivery.ts and src/literature-adapters/delivery.ts. Check plugin reporting and status/check/doctor for accidental synthetic host selections. Verify shared-only, compatibility-only and mixed selections across skills, commands and both with and without Zotero.
- [x] 2.3 Exercise the registered target matrix in the projection harness. Check shared contents, compatibility copies, licenses, executable modes, hidden Procedures and isolation of unselected native integrations.

## 3. Existing installations

- [x] 3.1 Update managed-target.ts, legacy reconciliation and manifest planning for validated v1 ownership transfer, marker replacement, partial refresh and last-consumer removal. Preserve current Codex and Kimi migration safeguards.
- [x] 3.2 Extend managed installation and transaction tests for dry-run parity, reversed selection order, repeat refresh, unrelated files, drift, unowned collisions, symlink rejection and failed-write rollback.

## 4. User contract and verification

- [x] 4.1 Align docs/user/usage-model.md, AGENTS.md, README, CLI help and generated references with universal defaults, native opt-in, shared visibility and migration guidance for automation. Document MiniMax Code as a configurable shared reader.
- [x] 4.2 Run affected CLI, adapter, literature, profile, guard and ownership suites, type checks, generated documentation checks, projection matrix and strict OpenSpec validation. Report filesystem coverage separately from any real host observations.
