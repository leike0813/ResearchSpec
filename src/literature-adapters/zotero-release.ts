import { createHash } from "node:crypto";
import { lstat, readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { unzipSync, zipSync } from "fflate";
import { z } from "zod";

import type { LiteratureAdapterResolution, ManagedInstallation } from "../adapters/installations.js";
import { validateManagedTarget } from "../adapters/managed-target.js";
import { isSafeRelativePath } from "../core/contracts/project-path.js";
import { sha256 } from "../core/workspace/write-plan.js";
import { LITERATURE_ADAPTER_PACKAGE_ROOT, type LiteratureAdapterSkillAsset } from "./assets.js";
import { LiteratureAdapterDefinitionSchema, type LiteratureAdapterDefinition } from "./contracts.js";
import { adaptIncludedFile, isZoteroSkillResource, renderDerivation, renderNotice } from "./zotero-adaptation.js";
import { normalizeLiteratureAdapterPlatform, resolveLiteratureAdapterPlatform } from "./platform.js";

const MiB = 1024 * 1024;
const commit = z.string().regex(/^[a-f0-9]{40}$/);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const receiptSchema = z.object({
  schema: z.literal("host-bridge.release-receipt.v2"),
  channel: z.literal("stable"), status: z.literal("complete"),
  releaseSetId: z.string().regex(/^hbrs-[a-f0-9]{24}$/),
  sourceCommit: commit, payloadDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
  surfaces: z.object({ libraryAgent: z.object({ status: z.literal("verified"), commit, contentDigest: digest }) }),
});
const treeSchema = z.object({
  sha: commit, truncated: z.literal(false),
  tree: z.array(z.object({
    path: z.string(), mode: z.enum(["040000", "100644", "100755"]),
    type: z.enum(["tree", "blob"]), sha: commit, size: z.number().int().nonnegative().optional(),
  })).max(2048),
});
const cliSchema = z.object({
  schema: z.literal("zotero-bridge-cli-release.v1"),
  version: z.string(), binariesVersion: z.string(),
  buildFingerprint: digest, binariesBuildFingerprint: digest, binaryAggregateSha256: digest,
  binaries: z.array(z.object({ platform: z.string(), binary: z.string(), sha256: digest, bytes: z.number().int().positive() })).length(7),
});

export interface ZoteroBundle {
  adapter: LiteratureAdapterDefinition;
  skills?: LiteratureAdapterSkillAsset[];
  profile?: Uint8Array;
  runtime?: Uint8Array;
  archive?: Uint8Array;
}

const MAX_ARCHIVE_BYTES = 64 * MiB;
const DOWNLOAD_TIMEOUT_MS = 300_000;
type Files = Record<string, Uint8Array>;
type Receipt = z.infer<typeof receiptSchema>;

function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error("Invalid Zotero release");
}

function json(bytes: Uint8Array): unknown {
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
}

function unpack(archive: Uint8Array): Files {
  const seen = new Set<string>();
  let total = 0;
  const entries = unzipSync(archive, {
    filter({ name, originalSize, size, compression }) {
      const key = name.toLowerCase();
      requireValid(isSafeRelativePath(name.replace(/\/$/, ""))
        && /^[a-zA-Z0-9._/-]+$/.test(name) && !seen.has(key) && seen.size < 2048);
      seen.add(key);
      total += originalSize;
      requireValid(total <= 160 * MiB && originalSize <= 32 * MiB && (compression !== 0 || size === originalSize));
      return !name.endsWith("/");
    },
  });
  return entries;
}

function bundleUrl(snapshot: LiteratureAdapterDefinition, revision: string) {
  return `https://raw.githubusercontent.com/${snapshot.source.bundle_repository}/${revision}`;
}

async function fetchReleaseFiles(snapshot: LiteratureAdapterDefinition, revision: string, tree: z.infer<typeof treeSchema>, signal: AbortSignal): Promise<Files> {
  const { runtime } = resolveLiteratureAdapterPlatform(snapshot);
  requireValid(runtime);
  const seen = new Set<string>();
  let total = 0;
  const blobs = tree.tree.filter(entry => {
    const name = entry.path;
    requireValid(isSafeRelativePath(name) && /^[a-zA-Z0-9._/-]+$/.test(name) && !seen.has(name.toLowerCase()));
    seen.add(name.toLowerCase());
    if (entry.type === "tree") return false;
    requireValid(entry.mode !== "040000" && entry.size !== undefined && entry.size <= 32 * MiB);
    total += entry.size;
    requireValid(total <= 160 * MiB);
    if (!name.startsWith("skills/")) {
      return name === "manifest.json" || name === "cli-release.json" || name === `bin/${runtime.platform}/${runtime.binary}`;
    }
    const [, skillId, ...parts] = name.split("/");
    requireValid(snapshot.skills.some(skill => skill.skill_id === skillId));
    return isZoteroSkillResource(parts.join("/"));
  });
  const files: Files = {};
  for (let i = 0; i < blobs.length; i += 8) {
    const batch = await Promise.all(blobs.slice(i, i + 8).map(async entry => {
      const url = `${bundleUrl(snapshot, revision)}/${entry.path}`;
      const get = entry.path.startsWith("bin/") ? downloadBridge : download;
      const bytes = await get(url, entry.size ?? 0, signal);
      const hash = createHash("sha1").update(`blob ${String(bytes.length)}\0`).update(bytes).digest("hex");
      requireValid(bytes.length === entry.size && hash === entry.sha);
      return [entry.path, bytes] as const;
    }));
    for (const [name, bytes] of batch) files[name] = bytes;
  }
  return files;
}

async function downloadBridge(url: string, size: number, signal: AbortSignal): Promise<Buffer> {
  if (size <= MiB) return download(url, size, signal);
  const first = await download(url, size, signal, 0);
  if (first.length === size) return first;
  const chunks = [first];
  for (let start = MiB; start < size; start += 4 * MiB) {
    const batch = [];
    for (let offset = start; offset < size && batch.length < 4; offset += MiB) {
      batch.push(download(url, size, signal, offset));
    }
    chunks.push(...await Promise.all(batch));
  }
  return Buffer.concat(chunks);
}

async function download(url: string, limit: number, signal: AbortSignal, offset?: number): Promise<Buffer> {
  const end = Math.min((offset ?? 0) + MiB, limit) - 1;
  const range = offset === undefined ? "" : `${String(offset)}-${String(end)}`;
  const response = await fetch(url, {
    signal, redirect: "error", credentials: "omit", headers: range ? { Range: `bytes=${range}` } : undefined,
  });
  if (offset !== undefined) {
    // A server may ignore the initial range and send the complete binary.
    if (response.status === 206 && response.headers.get("content-range") === `bytes ${range}/${String(limit)}`) {
      limit = end - offset + 1;
    } else if (response.ok && (offset !== 0 || response.status !== 200)) {
      await response.body?.cancel();
      throw new Error("Invalid Zotero bridge range");
    }
  }
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw new Error(response.ok ? "oversized_response" : `http_${String(response.status)}`);
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    requireValid(size <= limit);
    chunks.push(chunk);
  }
  if (offset !== undefined) requireValid(size === limit);
  return Buffer.concat(chunks, size);
}

export async function resolveCatalogRuntime(
  snapshot: LiteratureAdapterDefinition, root: string, installations: ManagedInstallation[], online: boolean,
): Promise<Uint8Array | undefined> {
  const { runtime } = resolveLiteratureAdapterPlatform(snapshot);
  requireValid(runtime);
  const record = installations.find(({ source, sha256 }) => source.kind === "literature-adapter"
    && source.adapter_id === snapshot.adapter_id && source.component === "runtime"
    && source.platform === runtime.platform && sha256 === runtime.sha256);
  if (record) {
    const target = await validateManagedTarget(root, record);
    const info = await lstat(target.path).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return undefined;
    });
    if (info?.isFile() && info.size === runtime.bytes) {
      const bytes = await readFile(target.path);
      if (sha256(bytes) === runtime.sha256) return bytes;
    }
  }
  if (!online) return;
  const url = `${bundleUrl(snapshot, snapshot.source.bundle_commit)}/bin/${runtime.platform}/${runtime.binary}`;
  const bytes = await downloadBridge(url, runtime.bytes, AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS));
  requireValid(bytes.length === runtime.bytes && sha256(bytes) === runtime.sha256);
  return bytes;
}

export async function fetchZoteroBundle(snapshot: LiteratureAdapterDefinition, progress: (stage: string) => void): Promise<ZoteroBundle | undefined> {
  const { source } = snapshot;
  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  const upstream = `https://raw.githubusercontent.com/${source.source_repository}`;
  progress("Checking the latest stable Zotero Agents release on GitHub");
  const receiptUrl = `${upstream}/main/releases/host-bridge/stable/latest-complete-release-receipt.json`;
  const receipt = receiptSchema.parse(json(await download(receiptUrl, 64 * 1024, AbortSignal.timeout(8_000))));
  const surface = receipt.surfaces.libraryAgent;
  requireValid(receipt.releaseSetId === `hbrs-${receipt.payloadDigest.slice(7, 31)}`);
  if (receipt.releaseSetId === snapshot.identity.release_set_id) {
    requireValid(surface.commit === source.bundle_commit && receipt.sourceCommit === source.source_commit
      && surface.contentDigest === snapshot.identity.content_digests.library_agent);
    return;
  }
  progress(`Verifying Zotero Agents ${receipt.releaseSetId}`);
  const license = await download(`${upstream}/${receipt.sourceCommit}/LICENSE`, MiB, signal);
  requireValid(sha256(license) === sha256(await readFile(path.join(LITERATURE_ADAPTER_PACKAGE_ROOT, snapshot.license.source_path))));
  const git = `https://api.github.com/repos/${source.bundle_repository}/git`;
  const revision = z.object({ sha: z.literal(surface.commit), tree: z.object({ sha: commit }) })
    .parse(json(await download(`${git}/commits/${surface.commit}`, MiB, signal)));
  const tree = treeSchema.parse(json(await download(`${git}/trees/${revision.tree.sha}?recursive=1`, 2 * MiB, signal)));
  requireValid(tree.sha === revision.tree.sha);
  progress("Downloading Zotero Skills and the current platform bridge");
  const files = await fetchReleaseFiles(snapshot, surface.commit, tree, signal);
  return prepareBundle(snapshot, receipt, tree.sha, files, license);
}

export async function restoreZoteroBundle(
  snapshot: LiteratureAdapterDefinition, root: string, previous: LiteratureAdapterResolution, installations: ManagedInstallation[],
): Promise<ZoteroBundle> {
  const record = installations.find(({ source }) => source.kind === "literature-adapter" && source.component === "bundle-cache"
    && source.adapter_id === snapshot.adapter_id && source.release_set_id === previous.release_set_id);
  requireValid(record);
  const target = await validateManagedTarget(root, record);
  const info = await lstat(target.path);
  requireValid(info.isFile() && info.size <= MAX_ARCHIVE_BYTES);
  const archive = await readFile(target.path);
  requireValid(sha256(archive) === record.sha256);
  const files = unpack(archive);
  const metadata = z.object({ receipt: receiptSchema, tree: commit }).parse(json(files["release.json"]));
  requireValid(metadata.receipt.releaseSetId === previous.release_set_id && metadata.receipt.surfaces.libraryAgent.commit === previous.bundle_commit);
  const license = await readFile(path.join(LITERATURE_ADAPTER_PACKAGE_ROOT, snapshot.license.source_path));
  return prepareBundle(snapshot, metadata.receipt, metadata.tree, files, license, archive);
}

function prepareBundle(snapshot: LiteratureAdapterDefinition, receipt: Receipt, tree: string, files: Files, license: Uint8Array, archive?: Uint8Array): ZoteroBundle {
  const { releaseSetId, sourceCommit, surfaces: { libraryAgent } } = receipt;
  const tag = `host-bridge/${releaseSetId}`;
  const identity = z.object({
    schema: z.literal("host-bridge.surface-identity.v6"), protocol: z.literal(snapshot.identity.protocol),
    cliSchema: z.literal(snapshot.identity.cli_schema), version: z.string(), buildFingerprint: digest, commandCatalogChecksum: digest,
  });
  const surface = z.object({
    repository: z.literal(snapshot.source.bundle_repository), immutableTag: z.literal(tag),
    version: z.string().regex(/^\d+\.\d+\.\d+$/), contentDigest: z.literal(libraryAgent.contentDigest), cliIdentity: identity,
  });
  const manifest = z.object({
    schema: z.literal("host-bridge.surface-release.v2"), releaseSetId: z.literal(releaseSetId),
    sourceCommit: z.literal(sourceCommit), cliIdentity: identity,
    surface: surface.extend({ name: z.literal("libraryAgent") }),
    releaseSet: z.object({
      schema: z.literal("host-bridge.release-set.v4"), channel: z.literal("stable"),
      releaseSetId: z.literal(releaseSetId), payloadDigest: z.literal(receipt.payloadDigest),
      source: z.object({ repository: z.literal(snapshot.source.source_repository), commit: z.literal(sourceCommit) }),
      protocol: z.literal(snapshot.identity.protocol), cliSchema: z.literal(snapshot.identity.cli_schema),
      cli: cliSchema.extend({ identity, commandCatalogChecksum: digest }),
      surfaces: z.object({ libraryAgent: surface, cliBundle: z.object({ contentDigest: digest }), librarianProfile: z.object({ contentDigest: digest }) }),
    }),
  }).parse(json(files["manifest.json"]));
  const { cli, surfaces } = manifest.releaseSet;
  const { version, cliIdentity } = manifest.surface;
  requireValid(isDeepStrictEqual(surface.parse(manifest.surface), surfaces.libraryAgent)
    && isDeepStrictEqual(cli.identity, cliIdentity) && isDeepStrictEqual(manifest.cliIdentity, cliIdentity)
    && cli.version === cliIdentity.version && cli.version === cli.binariesVersion
    && cli.buildFingerprint === cliIdentity.buildFingerprint && cli.buildFingerprint === cli.binariesBuildFingerprint
    && cli.commandCatalogChecksum === cliIdentity.commandCatalogChecksum
    && isDeepStrictEqual(cliSchema.parse(cli), cliSchema.parse(json(files["cli-release.json"]))));
  const platform = normalizeLiteratureAdapterPlatform();
  const retained: Files = {
    "manifest.json": files["manifest.json"], "cli-release.json": files["cli-release.json"],
    "release.json": Buffer.from(JSON.stringify({ receipt, tree })),
  };
  let runtime: Uint8Array | undefined;
  const runtimes = snapshot.runtimes.map(target => {
    const binary = cli.binaries.find(item => item.platform === target.platform);
    requireValid(binary && binary.binary === target.binary);
    const name = `bin/${target.platform}/${target.binary}`;
    if (target.platform === platform) {
      const bytes = files[name];
      requireValid(bytes?.length === binary.bytes && sha256(bytes) === binary.sha256);
      runtime = bytes;
      retained[name] = bytes;
    }
    return { ...target, ...binary };
  });
  const adapter = LiteratureAdapterDefinitionSchema.parse({
    ...snapshot, runtimes,
    skills: snapshot.skills.map(skill => ({ ...skill, version })),
    versions: { bundle: version, cli: cli.version },
    source: { ...snapshot.source, bundle_tag: tag, bundle_commit: libraryAgent.commit, bundle_tree: tree, source_commit: sourceCommit },
    identity: {
      ...snapshot.identity, release_set_id: releaseSetId, build_fingerprint: cli.buildFingerprint,
      command_catalog_checksum: cli.commandCatalogChecksum, binary_aggregate_sha256: cli.binaryAggregateSha256,
      content_digests: { cli_bundle: surfaces.cliBundle.contentDigest, library_agent: libraryAgent.contentDigest, librarian_profile: surfaces.librarianProfile.contentDigest },
    },
  });
  const profile = files["skills/zotero-bridge-cli/assets/profile.template.json"];
  z.strictObject({
    schema: z.literal("zotero-bridge.profile.v1"), protocol: z.literal(adapter.identity.protocol),
    endpoint: z.literal("http://127.0.0.1:26570/bridge/v2"), connectionMode: z.literal("local"),
    auth: z.strictObject({ type: z.literal("bearer"), tokenEnv: z.literal("ZOTERO_BRIDGE_TOKEN") }), source: z.literal("published-bundle-template"),
  }).parse(json(profile));
  const descriptor = json(files["skills/zotero-bridge-cli/assets/agent-surface.json"]);
  z.object({ cliSchema: z.literal(cliIdentity.cliSchema), commandCatalogChecksum: z.literal(cli.commandCatalogChecksum) }).parse(descriptor);
  const provenance = {
    source: {
      repository: `https://github.com/${adapter.source.bundle_repository}`, immutable_tag: tag,
      revision: libraryAgent.commit, tree, source_repository: `https://github.com/${adapter.source.source_repository}`,
      source_commit: sourceCommit, release_set_id: releaseSetId,
    },
    license: { expression: snapshot.license.expression, source_path: "LICENSE", source_sha256: sha256(license) },
  };
  const skills: LiteratureAdapterSkillAsset[] = [];
  for (const [name, bytes] of Object.entries(files)) {
    if (!name.startsWith("skills/")) continue;
    const [, skillId, ...parts] = name.split("/");
    requireValid(adapter.skills.some(skill => skill.skill_id === skillId));
    const relativePath = parts.join("/");
    if (!isZoteroSkillResource(relativePath)) continue;
    retained[name] = bytes;
    skills.push({ skillId, relativePath, sourcePath: name, content: Buffer.from(adaptIncludedFile(name, bytes)), executable: false });
  }
  for (const { skill_id: skillId } of adapter.skills) {
    for (const required of ["SKILL.md", "assets/runner.json", "assets/output.schema.json"]) {
      requireValid(retained[`skills/${skillId}/${required}`]?.length);
    }
    const attribution = { LICENSE: license, "NOTICE.md": Buffer.from(renderNotice(provenance)), "DERIVATION.json": Buffer.from(renderDerivation(provenance, skillId)) };
    for (const [relativePath, content] of Object.entries(attribution)) {
      skills.push({ skillId, relativePath, sourcePath: relativePath, content, executable: false });
    }
  }
  const cache = archive ?? zipSync(retained, { level: 1, mtime: new Date(2000, 0, 1) });
  requireValid(cache.length <= MAX_ARCHIVE_BYTES);
  return { adapter, profile, skills, runtime, archive: cache };
}
