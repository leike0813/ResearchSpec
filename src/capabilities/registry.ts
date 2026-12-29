import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { loadRegistryEntries } from "../core/registry-entries.js";
import { parseRegistryYaml } from "../core/registry-yaml.js";
import {
  CapabilityManifestSchema,
  CapabilitySkillIdSchema,
  type CapabilityManifest,
} from "../core/contracts/capability-manifest.js";
import {
  type CapabilityGraphProfile,
  validateGraphCapabilityReferences,
  type CapabilityGraphDiagnostic,
} from "../core/contracts/capability-graph.js";
import type { Diagnostic } from "../core/validation/types.js";
import { STABLE_SPEC_PATHS } from "../core/contracts/research-schema.js";
import { OPTIONAL_PATENT_CAPABILITY_IDS } from "../graph-profiles/intellectual-property.js";
import { reviewTemplateNames } from "../review-workspace/templates.js";

const NonEmptySchema = z.string().trim().min(1);
const HexSha256Schema = z.string().regex(/^[0-9a-f]{64}$/, "hash must be a lowercase SHA-256 hex string");
const RelativeSourcePathSchema = z.string().min(1).refine(isSafeRelativePath, "must be a safe relative POSIX path");

export const CAPABILITY_REGISTRY_SCHEMA_VERSION = "1" as const;
export const CAPABILITY_REGISTRY_FILENAME = "registry.json" as const;

export const CapabilityRegistryEntrySchema = z.strictObject({
  capability_id: CapabilitySkillIdSchema,
  source_path: RelativeSourcePathSchema,
  manifest_sha256: HexSha256Schema,
}).superRefine((value, context) => {
  if (value.source_path !== value.capability_id) {
    context.addIssue({
      code: "custom",
      path: ["source_path"],
      message: "Bundled capability source_path must equal the kebab-case capability_id directory name.",
    });
  }
});

export const CapabilityRegistrySchema = z.strictObject({
  schema_version: z.literal(CAPABILITY_REGISTRY_SCHEMA_VERSION),
  registry_version: NonEmptySchema,
  capabilities: z.array(CapabilityRegistryEntrySchema),
});

export type CapabilityRegistry = z.infer<typeof CapabilityRegistrySchema>;
export type CapabilityRegistryEntry = CapabilityRegistry["capabilities"][number];

export interface RegisteredCapability {
  entry: CapabilityRegistryEntry;
  manifest: CapabilityManifest;
  packageRoot: string;
  manifestPath: string;
  manifestSha256: string;
  files: readonly string[];
}

export interface LoadedCapabilityRegistry {
  root: string;
  registryPath: string;
  registry: CapabilityRegistry;
  capabilities: ReadonlyMap<string, RegisteredCapability>;
  diagnostics: readonly Diagnostic[];
}

export interface CapabilityRegistryResolutionOptions {
  /** When provided, every input/output `schema_ref` must resolve in this set. */
  knownSchemaIds?: ReadonlySet<string>;
  /** When provided, provenance extraction artifact IDs must resolve in this set. */
  extractionArtifactIds?: ReadonlySet<string>;
}

export class CapabilityRegistryError extends Error {
  constructor(readonly diagnostics: Diagnostic[]) {
    super(diagnostics.map((item) => item.message).join("; "));
    this.name = "CapabilityRegistryError";
  }
}

export const PACKAGE_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
export const CAPABILITY_ROOT = path.join(PACKAGE_ROOT, "skills/capabilities");

const TemplateHashes = z.strictObject({ "index.html": HexSha256Schema, "revision-master.html": HexSha256Schema });

async function verifyResource(file: string, expected: string, label: string, errors: Diagnostic[]) {
  let bytes: Buffer;
  try {
    bytes = await readFile(file);
  } catch {
    errors.push(fatal("capability_knowledge_missing", `Cannot read ${label}.`, file));
    return;
  }
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== expected) errors.push(fatal("capability_knowledge_hash_mismatch", `Hash mismatch for ${label}.`, file, { expected, actual }));
}

async function loadReviewTemplates(errors: Diagnostic[]) {
  const root = path.join(PACKAGE_ROOT, "review-workspace");
  const file = path.join(root, "templates.json");
  let hashes: z.infer<typeof TemplateHashes>;
  try {
    hashes = TemplateHashes.parse(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    throw new CapabilityRegistryError([fatal("review_templates_invalid", `Cannot load review template hashes: ${String(error)}`, file)]);
  }
  for (const [name, expected] of Object.entries(hashes)) {
    await verifyResource(path.join(root, name), expected, `review template ${name}`, errors);
  }
  return hashes;
}

export function capabilityResourcePath(packageRoot: string, relative: string): string {
  if (path.dirname(packageRoot) === CAPABILITY_ROOT
      && (relative === "review-workspace/index.html" || relative === "review-workspace/revision-master.html")) {
    return path.relative(packageRoot, path.join(PACKAGE_ROOT, relative)).split(path.sep).join("/");
  }
  return relative;
}

export async function loadCapabilityRegistry(
  capabilityRoot = CAPABILITY_ROOT,
  options: CapabilityRegistryResolutionOptions = {},
  excludedIds?: ReadonlySet<string>,
): Promise<LoadedCapabilityRegistry> {
  const registryPath = path.join(capabilityRoot, CAPABILITY_REGISTRY_FILENAME);
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(registryPath, "utf8")) as unknown;
  } catch (error) {
    throw new CapabilityRegistryError([fatal("capability_registry_unreadable", `Cannot read capability registry: ${error instanceof Error ? error.message : String(error)}`, registryPath)]);
  }
  return validateCapabilityRegistry(raw, capabilityRoot, registryPath, options, excludedIds);
}

export function loadBaseCapabilityRegistry(capabilityRoot = CAPABILITY_ROOT): Promise<LoadedCapabilityRegistry> {
  return loadCapabilityRegistry(capabilityRoot, {}, OPTIONAL_PATENT_CAPABILITY_IDS);
}

export async function validateCapabilityRegistry(
  raw: unknown,
  capabilityRoot: string,
  registryPath = path.join(capabilityRoot, CAPABILITY_REGISTRY_FILENAME),
  options: CapabilityRegistryResolutionOptions = {},
  excludedIds?: ReadonlySet<string>,
): Promise<LoadedCapabilityRegistry> {
  const parsed = CapabilityRegistrySchema.safeParse(raw);
  if (!parsed.success) {
    throw new CapabilityRegistryError(parsed.error.issues.map((issue) => fatal("capability_registry_invalid", `Invalid capability registry at ${issue.path.join(".") || "root"}: ${issue.message}`, registryPath, issue)));
  }

  const registry = excludedIds === undefined ? parsed.data : {
    ...parsed.data,
    capabilities: parsed.data.capabilities.filter((entry) => !excludedIds.has(entry.capability_id)),
  };
  const errors: Diagnostic[] = [];
  const warnings: Diagnostic[] = [];
  uniqueIds(registry.capabilities.map((entry) => entry.capability_id), "capability", errors, registryPath);
  const templates = path.resolve(capabilityRoot) === CAPABILITY_ROOT ? await loadReviewTemplates(errors) : undefined;

  const capabilities = await loadRegistryEntries(registry.capabilities, errors, async (entry, entryErrors, index) => {
    const packageRoot = path.join(templates ? CAPABILITY_ROOT : capabilityRoot, ...entry.source_path.split("/"));
    const manifestPath = path.join(packageRoot, "manifest.yaml");
    const basePath = ["capabilities", index];
    let manifestText: string | undefined;
    try {
      manifestText = await readFile(manifestPath, "utf8");
    } catch {
      entryErrors.push(fatal("capability_manifest_missing", `Capability ${entry.capability_id} is missing manifest.yaml.`, manifestPath));
      return;
    }
    const manifestSha256 = createHash("sha256").update(manifestText, "utf8").digest("hex");
    if (manifestSha256 !== entry.manifest_sha256) {
      entryErrors.push(fatal("capability_manifest_hash_mismatch", `Capability ${entry.capability_id} manifest hash does not match the registry.`, manifestPath, { expected: entry.manifest_sha256, actual: manifestSha256 }));
    }

    let manifestValue: unknown;
    try {
      manifestValue = await parseRegistryYaml(manifestText, manifestSha256);
    } catch (error) {
      entryErrors.push(fatal("capability_manifest_invalid", `Cannot parse manifest.yaml for ${entry.capability_id}: ${error instanceof Error ? error.message : String(error)}`, manifestPath));
      return;
    }
    const manifestResult = CapabilityManifestSchema.safeParse(manifestValue);
    if (!manifestResult.success) {
      entryErrors.push(...manifestResult.error.issues.map((issue) => fatal("capability_manifest_invalid", `Invalid manifest for ${entry.capability_id} at ${issue.path.join(".") || "root"}: ${issue.message}`, manifestPath, issue)));
      return;
    }
    const manifest = manifestResult.data;
    if (manifest.capability_id !== entry.capability_id) {
      entryErrors.push(fatal("capability_manifest_id_mismatch", `Capability ${entry.capability_id} manifest declares ${manifest.capability_id}.`, manifestPath));
    }

    const skillPath = path.join(packageRoot, "SKILL.md");
    let skillText = "";
    try {
      skillText = await readFile(skillPath, "utf8");
    } catch {
      entryErrors.push(fatal("capability_skill_missing", `Capability ${entry.capability_id} is missing SKILL.md.`, skillPath));
    }
    if (skillText && skillText.trim().length === 0) {
      entryErrors.push(fatal("capability_skill_empty", `Capability ${entry.capability_id} SKILL.md is empty.`, skillPath));
    }

    for (const knowledge of manifest.knowledge_refs) {
      await verifyResource(path.join(packageRoot, capabilityResourcePath(packageRoot, knowledge.path)), knowledge.content_hash,
        `capability ${entry.capability_id} knowledge file ${knowledge.path}`, entryErrors);
    }

    if (options.knownSchemaIds) {
      for (const [roleIndex, role] of [...manifest.inputs.map((item) => item as { role: string; schema_ref: string }), ...manifest.outputs].entries()) {
        if (!options.knownSchemaIds.has(role.schema_ref)) {
          entryErrors.push(fatal("capability_schema_ref_unknown", `Capability ${entry.capability_id} role ${role.role} references unknown schema ${role.schema_ref}.`, manifestPath, { path: [...basePath, "roles", roleIndex], role: role.role, schema_ref: role.schema_ref }));
        }
      }
    }

    if (manifest.provenance.origin === "ars-derived") {
      const artifactIds = manifest.provenance.extraction_artifact_ids ?? [];
      if (artifactIds.length === 0) {
        entryErrors.push(fatal("capability_provenance_artifacts_required", `ARS-derived capability ${entry.capability_id} must reference extraction artifacts.`, manifestPath));
      } else if (options.extractionArtifactIds) {
        for (const artifactId of artifactIds) {
          if (!options.extractionArtifactIds.has(artifactId)) {
            entryErrors.push(fatal("capability_provenance_artifact_unknown", `Capability ${entry.capability_id} references unknown extraction artifact ${artifactId}.`, manifestPath, { artifact_id: artifactId }));
          }
        }
      }
    }

    // Only the runtime view includes framework resources. The vendor manifest pins local knowledge.
    if (templates) {
      for (const name of reviewTemplateNames(entry.capability_id)) {
        manifest.knowledge_refs.push({
          knowledge_id: `review-workspace-${name}`, path: `review-workspace/${name}`,
          content_hash: templates[name], license: "MIT",
        });
      }
    }
    const files = await walkPackageFiles(packageRoot);
    return [entry.capability_id, { entry, manifest, packageRoot, manifestPath, manifestSha256, files }];
  });

  if (errors.length > 0) throw new CapabilityRegistryError(errors);
  return {
    root: capabilityRoot,
    registryPath,
    registry,
    capabilities,
    diagnostics: warnings,
  };
}

export function capabilityIds(loaded: LoadedCapabilityRegistry): Set<string> {
  return new Set(loaded.capabilities.keys());
}

export { STABLE_SPEC_PATHS };

export function validateGraphAgainstCapabilityRegistry(
  loaded: { registry: { registry_version: string }; capabilities: ReadonlyMap<string, { manifest: CapabilityManifest }> },
  profile: CapabilityGraphProfile,
): CapabilityGraphDiagnostic[] {
  const diagnostics = validateGraphCapabilityReferences(profile, new Set(loaded.capabilities.keys()));
  if (profile.capability_registry_version !== loaded.registry.registry_version) {
    diagnostics.push({
      path: "capability_registry_version",
      message: `Graph profile expects capability registry ${profile.capability_registry_version}; loaded registry is ${loaded.registry.registry_version}.`,
    });
  }
  for (const [nodeIndex, node] of profile.nodes.entries()) {
    const manifest = node.capability_id === undefined ? undefined : loaded.capabilities.get(node.capability_id)?.manifest;
    if (manifest?.coordinator_only) {
      diagnostics.push({ code: "coordinator_only", node_id: node.node_id, path: `nodes.${String(nodeIndex)}.capability_id`,
        message: `${manifest.capability_id} requires standalone coordination.` });
    }
    const issue = (code: string, role: string, message: string, bindingIndex?: number) => diagnostics.push({
      code, node_id: node.node_id, role,
      path: `nodes.${String(nodeIndex)}.input_bindings${bindingIndex === undefined ? "" : `.${String(bindingIndex)}`}`,
      message,
    });
    for (const declared of manifest?.inputs ?? []) {
      if (declared.required !== false && !node.input_bindings.some((binding) => binding.role === declared.role)) {
        issue("node_input_required", declared.role, `Node ${node.node_id} requires input ${declared.role}.`);
      }
    }
    for (const [bindingIndex, binding] of node.input_bindings.entries()) {
      const declared = manifest?.inputs.find((input) => input.role === binding.role);
      if (manifest && !declared) issue("node_input_unknown", binding.role, `Node ${node.node_id} binds undeclared input ${binding.role}.`, bindingIndex);
      if (declared) {
        const sources = Array.isArray(declared.source_policy) ? declared.source_policy : [declared.source_policy];
        if (!sources.includes(binding.source)) issue("node_input_source_invalid", binding.role, `Input ${binding.role} does not allow source ${binding.source}.`, bindingIndex);
        if (binding.source === "stable_spec" && !STABLE_SPEC_PATHS[declared.schema_ref]) issue("node_input_unresolved", binding.role, `Input ${binding.role} has no stable-spec mapping for ${declared.schema_ref}.`, bindingIndex);
      }
      if (binding.source === "parameter" && binding.value === undefined) issue("node_input_unresolved", binding.role, `Parameter input ${binding.role} has no value.`, bindingIndex);
      if (binding.source === "node_output") {
        const producer = profile.nodes.find((candidate) => candidate.node_id === binding.from_node_id);
        const sourceRole = binding.from_role ?? binding.role;
        const output = producer?.expected_outputs.find((candidate) => candidate.role === sourceRole);
        if (!output) issue("node_input_output_unknown", binding.role, `Input ${binding.role} references unavailable output ${sourceRole} on ${binding.from_node_id ?? "unknown"}.`, bindingIndex);
      }
    }
  }
  return diagnostics;
}

function uniqueIds(values: readonly string[], label: string, errors: Diagnostic[], registryPath: string): void {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) errors.push(fatal("capability_registry_id_duplicate", `Duplicate ${label} ID: ${value}`, registryPath, { capability_id: value }));
    seen.add(value);
  }
}

function isSafeRelativePath(value: string): boolean {
  if (value.includes("\\") || value.startsWith("/") || value.includes("\0")) return false;
  return value.split("/").every((segment) => Boolean(segment) && segment !== "." && segment !== "..");
}

async function walkPackageFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const target = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...await walkPackageFiles(target));
    else if (entry.isFile()) files.push(target);
  }
  return files.sort(compareText);
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function fatal(code: string, message: string, filePath: string, details?: unknown): Diagnostic {
  return { severity: "error", code, message, path: filePath, blocking: true, ...(details === undefined ? {} : { details }) };
}
