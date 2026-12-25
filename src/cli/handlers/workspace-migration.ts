import path from "node:path";

import { installationRecords, type ManagedInstallation } from "../../adapters/installations.js";
import { getTool, resolveToolIdAlias } from "../../adapters/tools.js";
import { inspectGraphWorkspaceFormat, loadGraphWorkspaceIndex } from "../../core/runtime/graph-workspace-index.js";
import { readLegacyWorkspace } from "../../core/workspace/legacy-workspace.js";
import { migrationPaths, publishMigration, recoverMigration, snapshotTree } from "../../core/workspace/migration.js";
import { assertPathWithinRoot } from "../../core/workspace/path-boundary.js";
import { exists as present, type PlannedWrite } from "../../core/workspace/write-plan.js";
import type { Diagnostic } from "../../core/validation/types.js";
import { CliError, success, type CommandContext } from "../types.js";
import { handleGraphCheck, handleGraphStatus } from "./graph.js";

type Legacy = Awaited<ReturnType<typeof readLegacyWorkspace>>;
type Project = (workspace: string, legacy: Legacy, stage: string, installations: ManagedInstallation[]) =>
  Promise<{ operations: PlannedWrite[]; diagnostics: Diagnostic[] }>;

export async function guardPendingMigration(workspace: string) {
  const paths = migrationPaths(workspace);
  if (await present(paths.marker)) throw new CliError("migration_pending", "Workspace migration was interrupted.", 3,
    "Inspect researchspec update --migrate-workspace --dry-run before continuing.");
}

export async function handleWorkspaceMigration(context: CommandContext, project: Project) {
  const workspace = path.resolve(context.cwd, context.workspace ?? "researchspec");
  if (path.basename(workspace) !== "researchspec" || context.force) {
    throw new CliError("invalid_migration_target", "Target the project researchspec directory without --force.", 2);
  }
  const paths = migrationPaths(workspace);
  const execute = context.yes && !context.dryRun;
  const verify = async () => {
    const target = { ...context, workspace };
    const status = await handleGraphStatus(target);
    const check = await handleGraphCheck(false, target);
    if (!status.ok || !check.ok) throw new CliError("migration_invalid", "Migrated workspace failed validation.", 3, check.human?.stderr, check.diagnostics);
  };
  const preview = "researchspec update --migrate-workspace --dry-run";
  const confirm = "researchspec update --migrate-workspace --yes";
  const base = { workspace, schema_version: "2", dry_run: !execute, backup: paths.backup };
  try {
    await assertPathWithinRoot(paths.root, workspace);
    await assertPathWithinRoot(paths.root, paths.directory);
    if (await present(paths.marker)) {
      const migration = await recoverMigration(paths, execute, verify);
      const next = migration === "migrated" ? "researchspec status" : execute ? preview : confirm;
      return success("update", { ...base, migration, next }, { stdout: `${migration}: ${workspace}\nRecovery: ${paths.directory}\nNext: ${next}\n` });
    }
    if ((await inspectGraphWorkspaceFormat(workspace)).current) {
      const index = await loadGraphWorkspaceIndex(workspace);
      if (index.diagnostics.some(item => item.blocking) || await present(path.join(workspace, "subflows"))
        || await present(path.join(workspace, "runs/current/state.yaml"))) {
        throw new CliError("workspace_unsupported", "Mixed or invalid schema 2 workspace. Run researchspec check.", 1, undefined, index.diagnostics);
      }
      return success("update", { workspace, migration: "current", schema_version: "2", dry_run: true },
        { stdout: "Already schema 2. No migration needed.\n" });
    }
    if (await present(paths.directory)) throw new CliError("migration_conflict", `Backup location already occupied: ${paths.directory}`, 3);
    const original = await snapshotTree(workspace);
    const legacy = await readLegacyWorkspace(workspace);
    if (legacy.tools.some(id => !getTool(id))) throw new Error(`Cannot preserve agent tool selection: ${legacy.tools.join(", ")}`);
    legacy.tools = [...new Set(legacy.tools.map(resolveToolIdAlias))];
    const owned = installationRecords(legacy.installations).filter(item => item.target.scope === "project"
      && (item.owner === "literature-adapter" || item.source.kind === "shared-skill-target"));
    const { operations, diagnostics } = await project(workspace, legacy, paths.stage, owned);
    for (const op of operations) {
      await assertPathWithinRoot(paths.root, op.path);
      if (op.scope === "shared-global" || !["create", "refresh", "skip-unchanged"].includes(op.action)
        || !op.nextHash || op.content === undefined) {
        throw new CliError("migration_conflict", `Cannot safely project ${op.path}: ${op.reason}`, 3);
      }
    }
    const counts = {
      create: operations.filter(op => op.action === "create").length,
      refresh: operations.filter(op => op.action === "refresh").length,
      preserve: operations.filter(op => op.action === "skip-unchanged").length,
    };
    const history = legacy.version === "1" ? "subflows" : "runs/current";
    if (execute) await publishMigration(paths, original, operations, verify);
    const next = execute ? "researchspec instructions procedure:workspace-organization" : confirm;
    const data = { ...base, source_schema: legacy.version, migration: execute ? "migrated" : "preview",
      selected_tools: legacy.tools, delivery: legacy.delivery, selected_plugins: legacy.plugins,
      selected_literature_adapters: legacy.adapters, counts, history, next };
    return success("update", data, { stdout: [
      `${execute ? "Migrated" : "Preview"} ${workspace}: ${legacy.version} -> 2`,
      `Tools (${legacy.delivery}): ${legacy.tools.join(", ") || "none"}. Plugins: ${legacy.plugins.join(", ") || "none"}. Adapters: ${legacy.adapters.join(", ") || "none"}.`,
      `Complete original including ${history}, changes and attachments: ${paths.backup}`,
      `Create ${String(counts.create)}, refresh ${String(counts.refresh)}, preserve ${String(counts.preserve)}. No run or approval transferred.`,
      `Next: ${next}\n`,
    ].join("\n") }, [...diagnostics, {
      code: "migration_scope", severity: "info", blocking: false, message: "Converted specifications and project-level projections.",
      details: { specs: [...legacy.specs.keys()], project_entries: operations.filter(op => !op.path.startsWith(paths.stage + path.sep))
        .map(op => ({ path: path.relative(paths.root, op.path), action: op.action })) },
    }]);
  } catch (error) {
    if (error instanceof CliError) throw error;
    const pending = await present(paths.marker);
    throw new CliError(pending ? "migration_pending" : "workspace_unsupported", error instanceof Error ? error.message : String(error),
      pending ? 3 : 1, pending ? `Preserve ${paths.directory} and ${workspace}. Inspect pending.json and compare entries before retrying.`
        : "Check the project root, historical layout and reported conflicts before retrying.");
  }
}
