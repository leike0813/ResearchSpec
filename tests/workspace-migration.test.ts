import assert from "node:assert/strict";
import { mkdir, readFile, rename, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { unzipSync } from "fflate";

import { migrationPaths, publishMigration, snapshotTree } from "../src/core/workspace/migration.js";
import { hashPath, planDirectFileEdit } from "../src/core/workspace/write-plan.js";
import { getWorkspaceTemplates } from "../src/core/workspace/layout.js";
import { GRAPH_TEXT } from "./helpers/graph-workspace.js";
import { cleanup, parseEnvelope, runCli, tempProject } from "./helpers/cli.js";
import { createLegacyWorkspace } from "./legacy-fixtures.js";

function migrate(root: string, ...args: string[]) {
  return parseEnvelope<{ migration: string; backup: string }>(
    runCli(["update", "--migrate-workspace", "--json", ...args], root));
}

for (const version of ["0.1", "1"] as const) {
  void test(`schema ${version} migration preserves the source and does not create a run`, async () => {
    const root = await tempProject();
    try {
      await createLegacyWorkspace(root, version, version === "1" ? ["codex"] : []);
      const workspace = path.join(root, "researchspec");
      await writeFile(path.join(workspace, "private-attachment"), "history");
      const original = await hashPath(workspace);
      const before = await hashPath(root);
      assert.equal(parseEnvelope(runCli(["update", "--yes", "--json"], root)).error?.code, "workspace_unsupported");
      assert.equal(migrate(root).data?.migration, "preview");
      assert.equal(migrate(root, "--yes", "--dry-run").data?.migration, "preview");
      assert.equal(migrate(root, "--tools", "none", "--yes").ok, false);
      assert.equal(await hashPath(root), before);
      const result = migrate(root, "--yes");
      assert.equal(result.data?.migration, "migrated", JSON.stringify(result.error));
      assert.equal(await hashPath(result.data.backup), original);
      assert.equal(parseEnvelope<{ runs: { total: number } }>(runCli(["status", "--json"], root)).data?.runs.total, 0);
      assert.equal(runCli(["check", "--json"], root).status, 0);
      assert.equal(runCli(["pack", "--output", "context.zip", "--json"], root).status, 0);
      const packed = unzipSync(await readFile(path.join(root, "context.zip")));
      assert.ok(!Object.keys(packed).some(name => name.includes("private-attachment") || name.includes(".researchspec-backup")));
      const after = await hashPath(root);
      assert.equal(migrate(root, "--yes").data?.migration, "current");
      assert.equal(await hashPath(root), after);
    } finally { await cleanup(root); }
  });
}

void test("failed verification restores both the complete workspace and existing host entry", async () => {
  const root = await tempProject();
  try {
    await createLegacyWorkspace(root, "1");
    const paths = migrationPaths(path.join(root, "researchspec"));
    const original = await snapshotTree(paths.workspace);
    const entry = path.join(root, "AGENTS.md");
    await writeFile(entry, "before");
    const operations = [...getWorkspaceTemplates(), { relativePath: "profiles/minimal.yaml", content: GRAPH_TEXT }]
      .map(file => planDirectFileEdit({ path: path.join(paths.stage, file.relativePath), content: file.content, boundaryRoot: root, reason: "stage" }));
    operations.push(planDirectFileEdit({ path: entry, content: "after", previousContent: "before", boundaryRoot: root, reason: "entry" }));
    let published = false;
    await assert.rejects(publishMigration(paths, original, operations, async () => {
      published = await readFile(entry, "utf8") === "after";
      throw new Error("postcondition");
    }), /postcondition/);
    assert.ok(published);
    assert.equal(await snapshotTree(paths.workspace), original);
    assert.equal(await readFile(entry, "utf8"), "before");
  } finally { await cleanup(root); }
});

void test("occupied backup and linked historical files stop conversion before writes", async () => {
  const root = await tempProject();
  try {
    await createLegacyWorkspace(root, "1");
    const paths = migrationPaths(path.join(root, "researchspec"));
    await mkdir(paths.directory);
    const before = await hashPath(root);
    assert.equal(migrate(root, "--yes").error?.code, "migration_conflict");
    assert.equal(await hashPath(root), before);
    if (process.platform !== "win32") {
      await rename(paths.directory, path.join(root, "other"));
      await symlink(path.join(root, "other"), path.join(paths.workspace, "link"));
      const linked = await hashPath(root);
      assert.equal(migrate(root, "--yes").ok, false);
      assert.equal(await hashPath(root), linked);
    }
  } finally { await cleanup(root); }
});

void test("migration refuses an unowned Navigate entry and an unavailable tool", async () => {
  const root = await tempProject();
  try {
    await createLegacyWorkspace(root, "1", ["codex"]);
    const folder = path.join(root, ".agents/skills/researchspec-navigate");
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, "SKILL.md"), "unmanaged entry");
    const before = await hashPath(root);
    assert.equal(migrate(root, "--yes").error?.code, "workspace_projection_conflict");
    assert.equal(await hashPath(root), before);
    await createLegacyWorkspace(root, "1", ["unknown-tool"]);
    const changed = await hashPath(root);
    assert.equal(migrate(root, "--yes").error?.code, "workspace_unsupported");
    assert.equal(await hashPath(root), changed);
  } finally { await cleanup(root); }
});

for (const concurrent of [false, true]) {
  void test(`recovery after moving original, concurrent edits: ${String(concurrent)}`, async () => {
    const root = await tempProject();
    try {
      await createLegacyWorkspace(root, "1");
      const paths = migrationPaths(path.join(root, "researchspec"));
      const original = await snapshotTree(paths.workspace);
      await mkdir(paths.directory);
      await rename(paths.workspace, paths.backup);
      await writeFile(paths.marker, JSON.stringify({ original, staged: "unpublished", pid: 2147483647, entries: [] }));
      if (concurrent) {
        await mkdir(paths.workspace);
        await writeFile(path.join(paths.workspace, "new"), "user");
      }
      const before = await hashPath(root);
      assert.equal(parseEnvelope(runCli(["init", "--tools", "none", "--json"], root)).error?.code, "migration_pending");
      assert.equal(migrate(root).data?.migration, "recovery_required");
      assert.equal(await hashPath(root), before);
      const result = migrate(root, "--yes");
      if (concurrent) {
        assert.equal(result.error?.code, "migration_pending");
        assert.equal(await readFile(path.join(paths.workspace, "new"), "utf8"), "user");
        assert.equal(await hashPath(root), before);
      } else {
        assert.equal(result.data?.migration, "restored", JSON.stringify(result.error));
        assert.equal(await snapshotTree(paths.workspace), original);
      }
    } finally { await cleanup(root); }
  });
}
