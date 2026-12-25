import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, readdir, rename, statfs, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import { REQUIRED_DIRECTORIES } from "./layout.js";
import { assertPathWithinRoot } from "./path-boundary.js";
import { executeWritePlan, exists as present, hashPath, sha256, type PlannedWrite } from "./write-plan.js";
import { loadGraphWorkspaceIndex } from "../runtime/graph-workspace-index.js";
import { SafeProjectRelativePathSchema } from "../contracts/project-path.js";
import { readLegacyWorkspace } from "./legacy-workspace.js";

export function migrationPaths(workspace: string) {
  const root = path.dirname(workspace);
  const directory = path.join(root, ".researchspec-backup");
  return { root, workspace, directory, backup: path.join(directory, "legacy"), stage: path.join(directory, "staged"),
    marker: path.join(directory, "pending.json") };
}
type Paths = ReturnType<typeof migrationPaths>;

export async function snapshotTree(target: string): Promise<string> {
  const stat = await lstat(target);
  if (stat.isFile() && stat.nlink === 1) return sha256(`${String(stat.mode)}:${await hashPath(target)}`);
  if (!stat.isDirectory()) throw new Error(`Unsafe or linked migration input: ${target}`);
  const entries: [string, string][] = [];
  for (const name of (await readdir(target)).sort()) entries.push([name, await snapshotTree(path.join(target, name))]);
  return sha256(JSON.stringify([stat.mode, entries]));
}

const Journal = z.strictObject({
  pid: z.number().int().positive(), original: z.string(), staged: z.string(),
  entries: z.array(z.strictObject({ file: SafeProjectRelativePathSchema, before: z.string().nullable(), after: z.string() })),
});
type Journal = z.infer<typeof Journal>;

async function moveExclusive(source: string, destination: string) {
  if (await present(destination)) throw new Error(`Migration target occupied: ${destination}`);
  await rename(source, destination);
}

async function checkProjection(paths: Paths, record: Journal, side: "before" | "after") {
  for (const entry of record.entries) {
    const target = path.resolve(paths.root, entry.file);
    await assertPathWithinRoot(paths.root, target);
    const current = await present(target) ? await hashPath(target) : null;
    if (current !== entry[side]) return false;
  }
  return true;
}

async function restore(paths: Paths, record: Journal) {
  if (!(await checkProjection(paths, record, "before"))) throw new Error("Project entries changed. Compare originals in entries/ with pending.json before restoring.");
  if (await present(paths.backup)) {
    if (await snapshotTree(paths.backup) !== record.original) throw new Error("Backup changed. Inspect both trees.");
    await readLegacyWorkspace(paths.backup);
    if (await present(paths.workspace)) {
      if (await snapshotTree(paths.workspace) !== record.staged) throw new Error("Published files changed. Inspect both trees.");
      await moveExclusive(paths.workspace, paths.stage);
    }
    await moveExclusive(paths.backup, paths.workspace);
  } else if (await snapshotTree(paths.workspace) !== record.original) {
    throw new Error("Original workspace changed. Inspect recovery files.");
  }
  // Preserve even a partially written stage for inspection without blocking a new attempt.
  await moveExclusive(paths.directory, path.join(paths.root, ".researchspec-interrupted-" + randomUUID()));
}

export async function recoverMigration(paths: Paths, execute: boolean, verify: () => Promise<void>) {
  await assertPathWithinRoot(paths.root, paths.marker);
  const record = Journal.parse(JSON.parse(await readFile(paths.marker, "utf8")));
  try { process.kill(record.pid, 0); throw new Error("Migration process is still active."); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error; }
  if (!execute) return "recovery_required";
  if (await present(paths.backup) && await present(paths.workspace)
    && await snapshotTree(paths.backup) === record.original && await snapshotTree(paths.workspace) === record.staged
    && await checkProjection(paths, record, "after")) {
    await verify();
    await moveExclusive(paths.marker, path.join(paths.directory, "completed.json"));
    return "migrated";
  }
  await restore(paths, record);
  return "restored";
}

export async function publishMigration(paths: Paths, original: string, operations: PlannedWrite[], verify: () => Promise<void>) {
  const staged = operations.filter(op => op.path.startsWith(paths.stage + path.sep));
  const external = operations.filter(op => !op.path.startsWith(paths.stage + path.sep));
  const space = await statfs(paths.root);
  const bytes = operations.reduce((sum, op) => sum + Buffer.byteLength(op.content ?? ""), 0);
  if (space.bavail * space.bsize < bytes) throw new Error("Insufficient space for migration staging.");
  await executeWritePlan({ operations: external, boundaryRoot: paths.root }, { dryRun: true });
  await mkdir(paths.directory, { mode: 0o700 });
  const record: Journal = { original, staged: "", pid: process.pid, entries: [] };
  try {
    await mkdir(paths.stage, { mode: 0o700 });
    await executeWritePlan({ operations: staged, boundaryRoot: paths.root,
      ensureDirectories: REQUIRED_DIRECTORIES.map(name => path.join(paths.stage, name)) });
    const index = await loadGraphWorkspaceIndex(paths.stage);
    const issues = index.diagnostics.filter(item => item.blocking);
    if (issues.length) throw new Error(issues.map(item => item.message).join("\n"));
    record.staged = await snapshotTree(paths.stage);
    const entries = path.join(paths.directory, "entries");
    await mkdir(entries, { mode: 0o700 });
    for (const op of external) {
      await assertPathWithinRoot(paths.root, op.path);
      if (op.previousHash) {
        const bytes = await readFile(op.path);
        if (sha256(bytes) !== op.previousHash) throw new Error(`Entry changed: ${op.path}`);
        await writeFile(path.join(entries, String(record.entries.length)), bytes, { flag: "wx", mode: 0o600 });
      }
      if (!op.nextHash) throw new Error(`Missing expected content for ${op.path}`);
      record.entries.push({ file: path.relative(paths.root, op.path).split(path.sep).join("/"), before: op.previousHash ?? null, after: op.nextHash });
    }
    await writeFile(paths.marker, JSON.stringify(record), { flag: "wx", mode: 0o600 });
    if (await snapshotTree(paths.workspace) !== original) throw new Error("Migration source changed. Preview again.");
    await moveExclusive(paths.workspace, paths.backup);
    if (await snapshotTree(paths.backup) !== original) throw new Error("Backup verification failed.");
    await moveExclusive(paths.stage, paths.workspace);
    await executeWritePlan({ operations: external, boundaryRoot: paths.root }, {
      validateCommittedState: async () => {
        await verify();
        if (await snapshotTree(paths.workspace) !== record.staged || !await checkProjection(paths, record, "after")) {
          throw new Error("Concurrent changes detected during migration.");
        }
        await moveExclusive(paths.marker, path.join(paths.directory, "completed.json"));
      },
    });
  } catch (error) {
    if (await present(paths.backup)) await restore(paths, record);
    else await moveExclusive(paths.directory, path.join(paths.root, ".researchspec-interrupted-" + randomUUID()));
    throw error;
  }
}
