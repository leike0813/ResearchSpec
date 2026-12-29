import path from "node:path";

import type { Diagnostic } from "../core/validation/types.js";
import { planFile, sha256, type PlannedWrite } from "../core/workspace/write-plan.js";
import {
  LITERATURE_ADAPTER_SKILL_IDS,
  planLiteratureAdapterDelivery,
  reconcileLiteratureAdapterInstallations,
} from "../literature-adapters/index.js";
import type { ZoteroBundle } from "../literature-adapters/zotero-release.js";
import type { LoadedPluginRegistry } from "../plugins/registry.js";
import { planPluginProjection } from "../plugins/graph-delivery.js";
import { loadBaseGraphProfileRegistry } from "../graph-profiles/registry.js";
import type { DomainResolutionSnapshot } from "./installations.js";
import { planToolDelivery } from "./delivery.js";
import { resolveManagedTarget, validateManagedTarget } from "./managed-target.js";
import { isNativeHost, resolveDeliveryTargets, type DeliveryMode } from "./tools.js";
import { planLegacyToolReconciliation } from "./legacy-reconciliation.js";
import { planPaperHumanizerHooks } from "./prompt-guard.js";
import {
  deduplicateInstallations,
  reconcileAgentToolInstallations,
  type LiteratureAdapterResolution,
  type ManagedInstallation,
} from "./installations.js";

export interface WorkspaceDeliveryPlan {
  operations: PlannedWrite[];
  installations: ManagedInstallation[];
  literatureAdapterResolutions: LiteratureAdapterResolution[];
  diagnostics: Diagnostic[];
  pluginResolutions: DomainResolutionSnapshot[];
}

export async function planWorkspaceDelivery(input: {
  projectRoot: string;
  workspaceRoot?: string;
  delivery?: DeliveryMode;
  selectedToolIds: readonly string[];
  reconciledToolIds: readonly string[];
  selectedLiteratureAdapterIds: readonly string[];
  zoteroBundle?: ZoteroBundle;
  existingInstallations: readonly ManagedInstallation[];
  force: boolean;
  pluginRegistry?: LoadedPluginRegistry;
  selectedPluginIds?: readonly string[];
  existingPluginResolutions?: readonly DomainResolutionSnapshot[];
  preserveSkillIds?: readonly string[];
  platform?: NodeJS.Platform;
  architecture?: NodeJS.Architecture;
  operation?: "init" | "update";
  reconcileLegacy?: boolean;
  globalCleanupAuthorized?: boolean;
  paperHumanizerGuard?: "on" | "off";
}): Promise<WorkspaceDeliveryPlan> {
  for (const installation of input.existingInstallations) await validateManagedTarget(input.projectRoot, installation);
  const profileDefinitions = [...(await loadBaseGraphProfileRegistry()).profiles.values()];
  const profileOperations: PlannedWrite[] = [];
  const profileInstallations: ManagedInstallation[] = [];
  for (const definition of profileDefinitions) {
    const profileAbsolutePath = path.join(input.workspaceRoot ?? path.join(input.projectRoot, "researchspec"), `profiles/${definition.profile.profile_id}.yaml`);
    const profileTarget = path.relative(input.projectRoot, profileAbsolutePath).split(path.sep).join("/");
    const existingProfile = input.existingInstallations.find((item) => item.owner === "framework" && item.target.scope === "project" && item.target.path === profileTarget);
    const installation: ManagedInstallation = {
      owner: "framework", tool_id: null,
      source: { kind: "framework-profile", profile_id: definition.profile.profile_id, profile_version: definition.profile.profile_version },
      target: { scope: "project", path: profileTarget, executable: false }, sha256: sha256(definition.projection),
    };
    profileOperations.push(await planFile({
      boundaryRoot: resolveManagedTarget(input.projectRoot, installation).boundaryRoot,
      path: profileAbsolutePath,
      relativePath: profileTarget,
      content: definition.projection,
      scope: "project",
      ownership: "generated",
      recordedHash: existingProfile?.sha256,
      requireRecordedOwnership: existingProfile === undefined,
      force: input.force,
    }));
    profileInstallations.push(installation);
  }
  const targets = resolveDeliveryTargets(input.selectedToolIds, input.delivery ?? "both");
  const hostIds = targets.hosts.map((host) => host.id);
  const reconciledHosts = input.reconciledToolIds.filter(isNativeHost);
  const toolDelivery = await planToolDelivery({
    projectRoot: input.projectRoot,
    targets,
    existingInstallations: input.existingInstallations,
    force: input.force,
  });
  const toolReconciliation = await reconcileAgentToolInstallations({
    projectRoot: input.projectRoot,
    existingInstallations: input.existingInstallations,
    desiredInstallations: toolDelivery.installations,
    reconciledToolIds: input.reconciledToolIds,
    selectedToolIds: input.selectedToolIds,
    preserveSkillIds: [...LITERATURE_ADAPTER_SKILL_IDS, ...(input.preserveSkillIds ?? [])],
  });
  const legacyReconciliation = input.reconcileLegacy
    ? await planLegacyToolReconciliation({
        projectRoot: input.projectRoot,
        selectedToolIds: hostIds,
        desiredInstallations: toolDelivery.installations,
        existingInstallations: input.existingInstallations,
        plannedOperations: [...toolDelivery.operations, ...toolReconciliation.operations],
        operation: input.operation ?? "update",
        globalCleanupAuthorized: input.globalCleanupAuthorized ?? false,
        reconciledToolIds: reconciledHosts,
        delivery: targets.delivery,
      })
    : { operations: [] as PlannedWrite[], diagnostics: [] as Diagnostic[] };
  const literatureDelivery = await planLiteratureAdapterDelivery({
    projectRoot: input.projectRoot,
    destinations: targets.skills,
    selectedAdapterIds: input.selectedLiteratureAdapterIds,
    zoteroBundle: input.zoteroBundle,
    existingInstallations: input.existingInstallations,
    force: input.force,
    platform: input.platform,
    architecture: input.architecture,
  });
  const literatureReconciliation = await reconcileLiteratureAdapterInstallations({
    projectRoot: input.projectRoot,
    existingInstallations: [...toolReconciliation.retainedInstallations, ...toolDelivery.installations],
    desiredInstallations: literatureDelivery.installations,
  });
  const pluginDelivery = input.pluginRegistry
    ? await planPluginProjection({
        projectRoot: input.projectRoot,
        workspaceRoot: input.workspaceRoot ?? path.join(input.projectRoot, "researchspec"),
        toolIds: hostIds,
        delivery: targets.delivery,
        registry: input.pluginRegistry,
        selectedDomainIds: input.selectedPluginIds ?? [],
        existingInstallations: input.existingInstallations,
        existingResolutions: input.existingPluginResolutions ?? [],
        force: input.force,
      })
    : undefined;

  const promptGuard = await planPaperHumanizerHooks({
    projectRoot: input.projectRoot, selectedToolIds: hostIds,
    reconciledToolIds: reconciledHosts, existingInstallations: input.existingInstallations,
    enabled: input.paperHumanizerGuard !== "off",
  });
  return {
    operations: [
      ...profileOperations,
      ...promptGuard.operations,
      ...toolDelivery.operations,
      ...toolReconciliation.operations,
      ...legacyReconciliation.operations,
      ...literatureDelivery.operations,
      ...literatureReconciliation.operations,
      ...(pluginDelivery?.operations ?? []),
    ],
    installations: deduplicateInstallations([
      ...profileInstallations,
      ...promptGuard.installations,
      ...literatureReconciliation.retainedInstallations,
      ...literatureDelivery.installations,
      ...(pluginDelivery?.retainedInstallations ?? []),
      ...(pluginDelivery?.desiredInstallations ?? []),
    ]),
    literatureAdapterResolutions: literatureDelivery.resolutions,
    pluginResolutions: [...(pluginDelivery?.resolutions ?? input.existingPluginResolutions ?? [])],
    diagnostics: [
      ...toolDelivery.diagnostics,
      ...promptGuard.diagnostics,
      ...toolReconciliation.diagnostics,
      ...legacyReconciliation.diagnostics,
      ...literatureDelivery.diagnostics,
      ...literatureReconciliation.diagnostics,
      ...(pluginDelivery?.diagnostics ?? []),
    ],
  };
}
