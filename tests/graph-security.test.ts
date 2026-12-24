import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readlink, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { GraphNodeInstanceSchema, RunHandoffSchema } from "../src/core/contracts/graph-workspace.js";
import { isSafeProjectRelativePath } from "../src/core/contracts/project-path.js";
import { BoundaryPathError, resolveBoundaryPath } from "../src/core/runtime/boundary-path.js";
import { loadGraphWorkspaceIndex } from "../src/core/runtime/graph-workspace-index.js";
import { hashPath, sha256 } from "../src/core/workspace/write-plan.js";
import { cleanup, parseEnvelope, runCli, tempProject } from "./helpers/cli.js";
import type { ToolInstallationManifest } from "../src/adapters/installations.js";

const INVALID_PATHS = ["", ".", "../escape.md", "a/../escape.md", "/tmp/escape.md", "C:/escape.md", "a\\escape.md", "researchspec/run.yaml"];

function initProject(root: string): void {
  const result = runCli(["init", root, "--tools", "none", "--json"]);
  assert.equal(result.status, 0, result.stderr);
}

function createChange(root: string, id: string): void {
  const result = runCli(["propose", id, "--targets", "project.md", "--json"], root);
  assert.equal(result.status, 0, result.stdout);
}

function rejectChange(root: string, id: string): void {
  createChange(root, id);
  const result = runCli(["decide", `change:${id}`, "--decision", "reject", "--actor-name", "Researcher", "--reason", "Security fixture", "--json"], root);
  assert.equal(result.status, 0, result.stdout);
}

async function assertCliFailurePreserves(args: string[], root: string, label: string): Promise<void> {
  const before = await hashPath(root);
  const result = runCli([...args, "--json"], root);
  assert.notEqual(result.status, 0, `${label}: ${result.stdout}${result.stderr}`);
  assert.equal(await hashPath(root), before, label);
}

void test("graph boundary contracts reject unsafe project paths", () => {
  for (const value of INVALID_PATHS) {
    assert.equal(isSafeProjectRelativePath(value), false, value);
    assert.equal(RunHandoffSchema.safeParse({
      schema_version: "2",
      run_id: "run-1",
      updated_at: "2026-08-24T00:00:00Z",
      inputs: [],
      outputs: [{ role: "report", type: "markdown", path: value, purpose: "report" }],
    }).success, false, value);
    assert.equal(GraphNodeInstanceSchema.safeParse({
      schema_version: "2",
      node_instance_id: "node-1",
      run_id: "run-1",
      node_id: "report",
      state: "complete",
      updated_at: "2026-08-24T00:00:00Z",
      outputs: [{ role: "report", path: value }],
      gate_attempts: [],
      decisions: [],
    }).success, false, value);
  }
});

void test("boundary resolution rejects an existing symlink component", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-boundary-"));
  const outside = await mkdtemp(path.join(tmpdir(), "researchspec-boundary-outside-"));
  try {
    await mkdir(path.join(root, "outputs"));
    await symlink(outside, path.join(root, "outputs", "linked"));
    await assert.rejects(
      resolveBoundaryPath(root, "outputs/linked/report.md"),
      (error: unknown) => error instanceof BoundaryPathError && error.code === "boundary_path_symlink",
    );
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

void test("research context stays user-owned and external links remain unavailable", async () => {
  const container = await tempProject();
  const root = path.join(container, "project");
  try {
    await mkdir(root);
    const overview = path.join(root, "RESEARCH.md");
    const history = path.join(root, "RESEARCH-HISTORY.md");
    const outside = path.join(container, "private.md");
    await writeFile(outside, "external research notes");
    await symlink(outside, overview);
    await writeFile(history, "private project history");

    for (const args of [["init", "--tools", "none"], ["update", "--force"], ["check", "all"]]) {
      const result = runCli([...args, "--json"], root);
      assert.equal(result.status, 0, result.stdout);
      assert.equal(await readlink(overview), outside);
      assert.equal(await readFile(outside, "utf8"), "external research notes");
      assert.equal(await readFile(history, "utf8"), "private project history");
      const manifest = JSON.parse(await readFile(path.join(root, "researchspec/tool-installation-manifest.json"), "utf8")) as ToolInstallationManifest;
      assert.ok(!manifest.installations.some(({ target }) => target.path === "RESEARCH.md" || target.path === "RESEARCH-HISTORY.md"));
    }
    const result = runCli(["status", "--json"], root);
    assert.equal(result.status, 0);
    assert.deepEqual(parseEnvelope<{ research_context: unknown }>(result).data?.research_context,
      { overview: "unavailable", history: "present" });
    assert.doesNotMatch(result.stdout, /external research notes|private project history|private\.md/);
    const pack = runCli(["pack", "--output", "context.zip", "--scope", "all", "--json"], root);
    assert.equal(pack.status, 0, pack.stdout);
    const entries = parseEnvelope<{ entries: Array<{ path: string }> }>(pack).data?.entries;
    assert.ok(entries?.length);
    assert.ok(!entries.some((entry) => entry.path === "RESEARCH.md" || entry.path === "RESEARCH-HISTORY.md"));
  } finally {
    await cleanup(container);
  }
});

void test("invalid installation manifests block every projection mutation without writes", async () => {
  const container = await tempProject();
  const root = path.join(container, "project");
  try {
    await mkdir(root);
    assert.equal(parseEnvelope(runCli(["init", root, "--tools", "none", "--json"])).ok, true);
    const workspace = path.join(root, "researchspec");
    const manifestPath = path.join(workspace, "tool-installation-manifest.json");
    const original = await readFile(manifestPath, "utf8");
    const manifest = JSON.parse(original) as ToolInstallationManifest;
    const victim = path.join(container, "report.md");
    await writeFile(victim, "external report");
    const malicious = structuredClone(manifest);
    malicious.installations.push({
      owner: "framework", tool_id: null,
      source: { kind: "plugin-profile", profile_id: "retired", profile_version: "1" },
      target: { scope: "project", path: "../report.md", executable: false },
      sha256: sha256("external report"),
    });
    await writeFile(manifestPath, JSON.stringify(malicious));
    const before = await hashPath(root);
    for (const args of [
      ["init", root, "--tools", "none"], ["update", "--tools", "none"],
      ["plugin", "install", "ecology", "--yes"], ["plugin", "update"],
      ["plugin", "uninstall", "ecology"],
    ]) {
      const result = runCli([...args, "--force", "--json"], root);
      assert.notEqual(result.status, 0, args.join(" "));
      assert.equal(parseEnvelope(result).error?.code, "invalid_current_contract", result.stdout);
      assert.equal(await hashPath(root), before);
      assert.equal(await readFile(victim, "utf8"), "external report");
    }
    const inspected = parseEnvelope(runCli(["check", "all", "--json"], root));
    assert.ok(inspected.diagnostics.some((item) => (item as { code: string }).code === "invalid_current_contract"));
    for (const args of [["plugin", "list", "--installed"], ["instructions", "procedure:missing-skill"]]) {
      assert.equal(parseEnvelope(runCli([...args, "--json"], root)).error?.code, "invalid_current_contract");
    }
    assert.equal(await hashPath(root), before);

    for (const invalid of ["{", JSON.stringify({ ...manifest, installations: [{ ...malicious.installations.at(-1), target: { scope: "project", path: "report.md", executable: false } }] })]) {
      await writeFile(manifestPath, invalid);
      const bytesBefore = await hashPath(root);
      assert.equal(parseEnvelope(runCli(["update", "--json"], root)).error?.code, "invalid_current_contract");
      assert.equal(await hashPath(root), bytesBefore);
    }
    await rm(manifestPath);
    await symlink(victim, manifestPath);
    assert.equal((await loadGraphWorkspaceIndex(workspace)).manifestStatus, "invalid");
    assert.equal(parseEnvelope(runCli(["update", "--json"], root)).error?.code, "invalid_current_contract");
    await rm(manifestPath);
    await mkdir(manifestPath);
    assert.equal((await loadGraphWorkspaceIndex(workspace)).manifestStatus, "invalid");
    await rm(manifestPath, { recursive: true });
    assert.equal((await loadGraphWorkspaceIndex(workspace)).manifestStatus, "missing");
    const missing = parseEnvelope(runCli(["update", "--json"], root));
    assert.equal(missing.error?.code, "workspace_projection_conflict");
    await writeFile(manifestPath, original);
    assert.equal(parseEnvelope(runCli(["update", "--json"], root)).ok, true);
    assert.equal((await loadGraphWorkspaceIndex(workspace)).manifestStatus, "valid");
  } finally { await cleanup(container); }
});

void test("CLI projection rejects a symlinked profile parent without changing its destination", async () => {
  const container = await tempProject();
  const root = path.join(container, "project");
  try {
    await mkdir(root);
    assert.equal(parseEnvelope(runCli(["init", root, "--tools", "none", "--json"])).ok, true);
    const profiles = path.join(root, "researchspec/profiles");
    const outside = path.join(container, "profiles");
    await rename(profiles, outside);
    await symlink(outside, profiles, "dir");
    const before = await hashPath(container);
    const result = runCli(["update", "--force", "--json"], root);
    assert.notEqual(result.status, 0);
    assert.equal(await hashPath(container), before);
  } finally { await cleanup(container); }
});

void test("project change CLI rejects unsafe or reserved IDs with force and dry-run without writes", async () => {
  const root = await tempProject();
  try {
    initProject(root);
    for (const id of ["../escape", "nested/change", ".hidden", "a..b", "archive", "ARCHIVE"]) {
      await assertCliFailurePreserves(["propose", id, "--targets", "project.md", "--force"], root, id);
    }
    await assertCliFailurePreserves(["propose", "archive", "--targets", "project.md", "--dry-run"], root, "reserved dry-run");
  } finally { await cleanup(root); }
});

void test("project change CLI preserves active, archived and empty target directories and honors dry-run", async () => {
  const root = await tempProject();
  try {
    initProject(root);
    const changes = path.join(root, "researchspec", "changes");
    const beforeDryRun = await hashPath(root);
    const planned = runCli(["propose", "planned", "--targets", "project.md", "--dry-run", "--json"], root);
    assert.equal(planned.status, 0, planned.stdout);
    assert.equal(await hashPath(root), beforeDryRun);
    await assert.rejects(readFile(path.join(changes, "planned", "change.md"), "utf8"), { code: "ENOENT" });

    createChange(root, "active");
    rejectChange(root, "archived");
    assert.equal(runCli(["archive", "archived", "--json"], root).status, 0);
    for (const id of ["active", "archived"]) {
      await assertCliFailurePreserves(["propose", id, "--targets", "project.md", "--force"], root, `${id} force`);
    }
    await mkdir(path.join(changes, "empty-active"));
    await mkdir(path.join(changes, "archive", "empty-archive"));
    for (const id of ["empty-active", "empty-archive"]) {
      await assertCliFailurePreserves(["propose", id, "--targets", "project.md", "--force"], root, `${id} force`);
    }
    await assertCliFailurePreserves(["propose", "empty-active", "--targets", "project.md", "--dry-run", "--force"], root, "existing dry-run");
  } finally { await cleanup(root); }
});

void test("project change CLI refuses symlinked change targets and archive root", async () => {
  const root = await tempProject();
  try {
    initProject(root);
    const changes = path.join(root, "researchspec", "changes");
    const outside = path.join(root, "outside-active");
    const victim = path.join(outside, "change.md");
    const linked = path.join(changes, "linked");
    await mkdir(outside);
    await writeFile(victim, "outside sentinel");
    await symlink(outside, linked, "dir");
    const variants: string[][] = [["--force"], ["--dry-run"]];
    for (const extra of variants) {
      await assertCliFailurePreserves(["propose", "linked", "--targets", "project.md", ...extra], root, `linked ${extra.join(" ")}`);
    }
    assert.equal(await readlink(linked), outside);
    assert.equal(await readFile(victim, "utf8"), "outside sentinel");
    await rm(linked);

    rejectChange(root, "archive-blocked");
    const outsideArchive = path.join(root, "outside-archive");
    const archiveRoot = path.join(changes, "archive");
    await mkdir(outsideArchive);
    await symlink(outsideArchive, archiveRoot, "dir");
    await assertCliFailurePreserves(["propose", "fresh", "--targets", "project.md"], root, "archive root propose");
    await assertCliFailurePreserves(["archive", "archive-blocked", "--force"], root, "archive root force");
    assert.equal(await readlink(archiveRoot), outsideArchive);
  } finally { await cleanup(root); }
});

void test("project change CLI refuses archive destination conflicts and recovers without overwriting", async () => {
  const root = await tempProject();
  try {
    initProject(root);
    const changes = path.join(root, "researchspec", "changes");
    const archiveRoot = path.join(changes, "archive");
    rejectChange(root, "recoverable");
    const source = path.join(changes, "recoverable");
    const emptyDestination = path.join(archiveRoot, "recoverable");
    await mkdir(archiveRoot, { recursive: true });
    await mkdir(emptyDestination);
    await assertCliFailurePreserves(["archive", "recoverable", "--dry-run"], root, "empty archive destination");
    await assertCliFailurePreserves(["archive", "recoverable", "--force"], root, "empty archive destination force");
    const sourceHash = await hashPath(source);
    await rm(emptyDestination, { recursive: true });
    const before = await hashPath(root);
    assert.equal(runCli(["archive", "recoverable", "--dry-run", "--json"], root).status, 0);
    assert.equal(await hashPath(root), before);
    const recovered = runCli(["archive", "recoverable", "--json"], root);
    assert.equal(recovered.status, 0, recovered.stdout);
    assert.equal(await hashPath(path.join(archiveRoot, "recoverable")), sourceHash);
    await assert.rejects(readFile(path.join(source, "change.md"), "utf8"), { code: "ENOENT" });

    rejectChange(root, "occupied");
    const occupiedSource = path.join(changes, "occupied");
    const occupiedDestination = path.join(archiveRoot, "occupied");
    await mkdir(occupiedDestination);
    await writeFile(path.join(occupiedDestination, "change.md"), "existing archive content\n");
    await assertCliFailurePreserves(["archive", "occupied"], root, "occupied archive destination");
    assert.equal(await readFile(path.join(occupiedDestination, "change.md"), "utf8"), "existing archive content\n");
    await readFile(path.join(occupiedSource, "change.md"), "utf8");
  } finally { await cleanup(root); }
});
