import path from "node:path";

import type { Diagnostic } from "../core/validation/types.js";
import { planFile, type PlannedWrite, sha256 } from "../core/workspace/write-plan.js";
import { COMPANION_INTENTS, renderCompanionSkillFiles } from "./companion/index.js";
import { COMMAND_WRAPPER_CONTENTS, renderCommand } from "./command-renderer.js";
import { renderAgentProfileFiles } from "./agent-profiles.js";
import { getTool, resolveToolIdAlias, skillWriter, TOOLS, toolSkillsRoot, type DeliveryMode } from "./tools.js";
import type { LoadedPluginRegistry } from "../plugins/registry.js";
import { installationKey, type ManagedInstallation, type ManagedInstallationSource } from "./installations.js";
import { resolveManagedTarget, validateManagedTarget } from "./managed-target.js";
import { planProjectEntryDelivery } from "./project-entry.js";

export interface DeliveryPlan {
  operations: PlannedWrite[];
  installations: ManagedInstallation[];
  diagnostics: Diagnostic[];
  skillToolIds: string[];
  commandToolIds: string[];
}

const SHARED_TARGET_MARKER = ".researchspec-target";

export async function planToolDelivery(input: {
  projectRoot: string;
  toolIds: readonly string[];
  delivery?: DeliveryMode;
  existingInstallations: readonly ManagedInstallation[];
  force: boolean;
  pluginRegistry?: LoadedPluginRegistry;
  selectedPluginIds?: readonly string[];
}): Promise<DeliveryPlan> {
  for (const installation of input.existingInstallations) await validateManagedTarget(input.projectRoot, installation);
  const operations: PlannedWrite[] = [];
  const installations: ManagedInstallation[] = [];
  const diagnostics: Diagnostic[] = [];
  const recorded = new Map(input.existingInstallations.map((item) => [installationKey(item), item]));
  const selected = [...new Set(input.toolIds.map(resolveToolIdAlias))];
  const delivery = input.delivery ?? "both";
  const skillToolIds = selectSkillWriters(selected, delivery);
  const commandToolIds = selected.filter((id) => Boolean(getTool(id)?.command));
  const navigate = COMPANION_INTENTS.find((intent) => intent.id === "navigate");
  if (!navigate) throw new Error("Navigate Companion is unavailable.");

  const files = skillToolIds.length ? renderCompanionSkillFiles(navigate) : [];
  for (const writer of skillToolIds) {
    try {
      const tool = getTool(writer)!;
      const { root } = toolSkillsRoot(tool, input.projectRoot);
      if (writer === "agents") {
        const marker = path.join(root, SHARED_TARGET_MARKER);
        await addPlanned(marker, relativeProject(marker), "agents\n", { kind: "shared-skill-target", target_id: writer }, writer);
      }
      for (const file of files) {
        const target = path.join(root, navigate.skillId, file.path);
        await addPlanned(target, relativeProject(target), file.content, { kind: "companion-skill", skill_id: navigate.skillId }, writer);
      }
    } catch (error) {
      reportFailure(writer, error);
    }
  }

  for (const toolId of selected) {
    const tool = getTool(toolId);
    if (!tool) continue;
    if (delivery !== "skills" && !tool.command) {
      diagnostics.push({ severity: "info", code: "commands_not_supported", message: `${tool.name} supports skills only.`, blocking: false, details: { tool_id: tool.id, delivery } });
    }
    try {
      if (delivery !== "skills") {
        const command = tool.command;
        if (command) {
          for (const content of COMMAND_WRAPPER_CONTENTS) {
            const target = command.path(content.id, input.projectRoot);
            const commandPath = relativeProject(target);
            await addPlanned(target, commandPath, renderCommand(tool, content), { kind: "command", command_id: content.id }, tool.id);
            if (delivery === "commands" && tool.entry.mechanism === "discovery") {
              diagnostics.push({
                severity: "warning", blocking: false, code: "navigate_command_only", path: commandPath,
                message: `${tool.name} project rules are unverified. Invoke this Navigate command explicitly or run "researchspec update --delivery both" to add Skill discovery for all selected tools.`,
                details: { tool_id: tool.id, delivery },
              });
            }
          }
        }
      }

      for (const profile of renderAgentProfileFiles(tool.id, input.projectRoot)) {
        await addPlanned(
          profile.target,
          profile.path,
          profile.content,
          { kind: "custom-agent", role_id: profile.roleId, component: profile.component },
          tool.id,
        );
      }
    } catch (error) {
      reportFailure(tool.id, error);
    }
  }

  function reportFailure(tool_id: string, error: unknown): void {
    diagnostics.push({ severity: "error", code: "tool_delivery_failed", message: error instanceof Error ? error.message : String(error), blocking: true, details: { tool_id } });
  }

  const entries = await planProjectEntryDelivery({
    projectRoot: input.projectRoot,
    toolIds: selected,
    installedEntries: installations,
    existingInstallations: input.existingInstallations,
  });
  operations.push(...entries.operations);
  installations.push(...entries.installations);
  diagnostics.push(...entries.diagnostics);

  return { operations, installations, diagnostics, skillToolIds, commandToolIds };

  async function addPlanned(target: string, manifestPath: string, content: string | Uint8Array, source: ManagedInstallationSource, toolId: string): Promise<void> {
    const scope = "project" as const;
    const prior = recorded.get(`${scope}:${manifestPath}`);
    const installation: ManagedInstallation = { owner: "agent-tool", tool_id: toolId, source, target: { scope, path: manifestPath, executable: false }, sha256: sha256(content) };
    const operation = await planFile({
      boundaryRoot: resolveManagedTarget(input.projectRoot, installation).boundaryRoot,
      path: target,
      relativePath: manifestPath,
      content,
      scope,
      ownership: "generated",
      recordedHash: prior?.sha256,
      requireRecordedOwnership: prior === undefined,
      force: input.force,
    });
    operations.push(operation);
    if (operation.action === "conflict" || (operation.action === "skip-drift" && (source.kind === "companion-skill" || source.kind === "shared-skill-target"))) {
      diagnostics.push({ severity: "error", code: "tool_delivery_conflict", path: target, message: `${manifestPath}: ${operation.reason}`, blocking: true });
    }
    const hash = operation.action === "skip-drift" && prior?.sha256 ? prior.sha256 : sha256(content);
    if (operation.action !== "conflict") installations.push({ ...installation, sha256: hash });
  }

  function relativeProject(target: string): string { return targetPath(path.relative(input.projectRoot, target)); }
}

export function selectSkillWriters(toolIds: readonly string[], delivery: DeliveryMode): string[] {
  const selected = new Set(toolIds.map(resolveToolIdAlias));
  const writers = new Set<string>();
  for (const tool of TOOLS) {
    if (!selected.has(tool.id) || (delivery === "commands" && tool.command)) continue;
    writers.add("agents");
    writers.add(skillWriter(tool));
  }
  return [...writers];
}

function targetPath(value: string): string { return value.split(path.sep).join("/"); }
