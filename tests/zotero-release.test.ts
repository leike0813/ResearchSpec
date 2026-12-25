import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { handleGraphInit, handleGraphUpdate } from "../src/cli/handlers/graph-bootstrap.js";
import type { CommandContext } from "../src/cli/types.js";
import { sha256 } from "../src/core/workspace/write-plan.js";
import { ZOTERO_CACHE_PATH } from "../src/literature-adapters/assets.js";
import { LITERATURE_ADAPTER_CATALOG } from "../src/literature-adapters/catalog.js";
import { resolveLiteratureAdapterPlatform } from "../src/literature-adapters/platform.js";
import { fetchZoteroBundle } from "../src/literature-adapters/zotero-release.js";
import { cleanup, tempProject } from "./helpers/cli.js";

const [snapshot] = LITERATURE_ADAPTER_CATALOG;
const { runtime } = resolveLiteratureAdapterPlatform(snapshot);
assert.ok(runtime);
const binary = `bin/${runtime.platform}/${runtime.binary}`;
const raw = `https://raw.githubusercontent.com/${snapshot.source.bundle_repository}`;
const upstream = "vendor/zotero-library-agent-bundle";
const encode = (value: unknown) => Buffer.from(JSON.stringify(value));

async function releaseFixture() {
  type Surface = { contentDigest: string; version: string; immutableTag: string };
  const manifest = JSON.parse(await readFile(path.join(upstream, "manifest.json"), "utf8")) as {
    releaseSetId: string; sourceCommit: string; surface: Surface;
    releaseSet: {
      protocol: string; releaseSetId: string; payloadDigest: string;
      surfaces: Record<string, Surface>;
      cli: { identity: unknown; binaries: Array<{ platform: string; binary: string; bytes: number; sha256: string }> };
    };
  };
  const { releaseSet: set } = manifest;
  const receipt = {
    schema: "host-bridge.release-receipt.v2", channel: "stable", status: "complete",
    releaseSetId: manifest.releaseSetId, sourceCommit: manifest.sourceCommit, payloadDigest: set.payloadDigest,
    surfaces: { libraryAgent: { status: "verified", contentDigest: manifest.surface.contentDigest, commit: snapshot.source.bundle_commit } },
  };
  const packaged = structuredClone(receipt);
  const revision = "a".repeat(40);
  receipt.surfaces.libraryAgent.commit = revision;
  receipt.payloadDigest = set.payloadDigest = "sha256:" + "b".repeat(64);
  receipt.releaseSetId = manifest.releaseSetId = set.releaseSetId = "hbrs-" + "b".repeat(24);
  for (const surface of [manifest.surface, ...Object.values(set.surfaces)]) {
    surface.immutableTag = "host-bridge/" + receipt.releaseSetId;
  }
  manifest.surface.version = set.surfaces.libraryAgent.version = "0.5.4";
  const files: Record<string, Buffer> = {};
  for (const binary of set.cli.binaries) {
    const bytes = Buffer.from(binary.platform);
    binary.bytes = bytes.length;
    binary.sha256 = sha256(bytes);
    files[`bin/${binary.platform}/${binary.binary}`] = bytes;
  }
  files["cli-release.json"] = encode(set.cli);
  files["manifest.json"] = encode(manifest);
  for (const { skill_id } of snapshot.skills) {
    for (const relative of ["SKILL.md", "assets/runner.json", "assets/output.schema.json"]) {
      const file = `skills/${skill_id}/${relative}`;
      files[file] = await readFile(path.join(upstream, file));
    }
  }
  const assets = "skills/zotero-bridge-cli/assets/";
  files[assets + "profile.template.json"] = await readFile(path.join(upstream, assets, "profile.template.json"));
  files[assets + "agent-surface.json"] = encode(set.cli.identity);
  files["skills/zotero-library-agent/agents/openai.yaml"] = Buffer.from("excluded");
  const license = await readFile(snapshot.license.source_path);
  const response = (input: string) => {
    if (input.endsWith("receipt.json")) return Response.json(receipt);
    if (input.endsWith("/LICENSE")) return new Response(license);
    if (input.endsWith(`/git/commits/${revision}`)) return Response.json({ sha: revision, tree: { sha: "c".repeat(40) } });
    if (input.endsWith(`/git/trees/${"c".repeat(40)}?recursive=1`)) return Response.json({
      sha: "c".repeat(40), truncated: false,
      tree: Object.entries(files).map(([name, bytes]) => ({
        type: "blob", mode: "100644", path: name, size: bytes.length,
        sha: createHash("sha1").update(`blob ${String(bytes.length)}\0`).update(bytes).digest("hex"),
      })),
    });
    const prefix = `${raw}/${revision}/`;
    assert.ok(input.startsWith(prefix));
    const file = input.slice(prefix.length);
    if (file.startsWith("bin/")) assert.equal(file, binary);
    assert.ok(files[file]);
    return new Response(Buffer.from(files[file]));
  };
  return { responses: (input: string) => Promise.resolve(response(input)), receipt, packaged, files, manifest };
}

function context(cwd: string): CommandContext {
  return { command: "init", cwd, json: true, interactive: false, dryRun: false, yes: true, quiet: true, force: false };
}

void test("explicit init resolves one release and update reuses it offline, including deferred Skills", async t => {
  const root = await tempProject();
  t.after(() => cleanup(root));
  const fixture = await releaseFixture();
  const network = t.mock.method(globalThis, "fetch", fixture.responses);
  const init = await handleGraphInit(root, { tools: "none", literatureAdapters: "all" }, context(root));
  assert.equal((init.data as { zotero_adapter: { source: string } }).zotero_adapter.source, "github");
  const update = (literatureAdapters?: string) => handleGraphUpdate({ tools: "codex", literatureAdapters }, { ...context(root), command: "update" });
  network.mock.resetCalls();
  const updated = await update();
  const { zotero_adapter: report } = updated.data as { zotero_adapter: { source: string; bundle_version: string; release_set_id: string } };
  assert.equal(report.source, "retained");
  assert.equal(report.release_set_id, fixture.receipt.releaseSetId);
  assert.equal(report.bundle_version, "0.5.4");
  const skill = path.join(root, ".agents/skills/zotero-library-agent");
  const derivation = JSON.parse(await readFile(path.join(skill, "DERIVATION.json"), "utf8")) as { upstream: { bundle_tree: string } };
  assert.equal(derivation.upstream.bundle_tree, "c".repeat(40));
  assert.deepEqual(await readFile(path.join(skill, "assets/runner.json")), fixture.files["skills/zotero-library-agent/assets/runner.json"]);
  await assert.rejects(readFile(path.join(skill, "agents/openai.yaml")), { code: "ENOENT" });
  const cache = path.join(root, ZOTERO_CACHE_PATH);
  const file = path.join(skill, "SKILL.md");
  const original = await readFile(file);
  await writeFile(file, "local edit");
  network.mock.mockImplementation(() => Promise.resolve(new Response(null, { status: 503 })));
  const fallback = await handleGraphInit(root, { tools: "codex", literatureAdapters: "all" }, context(root));
  assert.ok(fallback.diagnostics.some(item => item.code === "literature_adapter_file_drift"));
  assert.equal((fallback.data as { zotero_adapter: { source: string } }).zotero_adapter.source, "retained");
  assert.equal(await readFile(file, "utf8"), "local edit");
  await writeFile(file, original);
  assert.equal(network.mock.callCount(), 1);
  network.mock.resetCalls();
  const bytes = await readFile(cache);
  await writeFile(cache, "corrupt");
  await assert.rejects(update(), { code: "literature_adapter_cache_invalid" });
  await writeFile(cache, bytes);
  await update("none");
  await assert.rejects(readFile(cache), { code: "ENOENT" });
  assert.equal(network.mock.callCount(), 0);
});

void test("dry-run and omission stay offline, matching receipt reuses snapshot and timeout falls back", async t => {
  const root = await tempProject();
  t.after(() => cleanup(root));
  const { packaged } = await releaseFixture();
  const network = t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("receipt.json")) return Response.json(packaged);
    assert.equal(url, `${raw}/${snapshot.source.bundle_commit}/${binary}`);
    return new Response(await readFile(runtime.source_path));
  });
  const opts = { tools: "none", literatureAdapters: "zotero-library" };
  await handleGraphInit(root, opts, { ...context(root), dryRun: true });
  await handleGraphInit(root, { tools: "none" }, context(root));
  assert.equal(network.mock.callCount(), 0);
  const current = await handleGraphInit(root, opts, context(root));
  assert.equal((current.data as { zotero_adapter: { source: string } }).zotero_adapter.source, "packaged-current");
  await handleGraphInit(root, {}, context(root));
  assert.equal(network.mock.callCount(), 2);
  network.mock.mockImplementation(() => Promise.reject(new DOMException("timeout", "TimeoutError")));
  const fallback = await handleGraphInit(root, opts, context(root));
  assert.equal(fallback.ok, true);
  assert.equal((fallback.data as { zotero_adapter: { fallback_reason: string } }).zotero_adapter.fallback_reason, "timeout");
});

void test("explicit update adds only the pinned host runtime and fails atomically on corrupt bytes", async t => {
  const root = await tempProject();
  t.after(() => cleanup(root));
  await handleGraphInit(root, { tools: "none" }, context(root));
  const config = path.join(root, "researchspec/config.yaml");
  const before = await readFile(config);
  const bytes = await readFile(runtime.source_path);
  const network = t.mock.method(globalThis, "fetch", (url: string, options: RequestInit) => {
    assert.equal(url, `${raw}/${snapshot.source.bundle_commit}/${binary}`);
    const range = new Headers(options.headers).get("Range")?.match(/^bytes=(\d+)-(\d+)$/);
    assert.ok(range);
    const start = Number(range[1]);
    const end = Number(range[2]);
    return Promise.resolve(new Response(bytes.subarray(start, end + 1), {
      status: 206, headers: { "Content-Range": `bytes ${range[1]}-${range[2]}/${String(bytes.length)}` },
    }));
  });
  const update = () => handleGraphUpdate({ literatureAdapters: "all" }, { ...context(root), command: "update" });
  bytes[0] ^= 1;
  await assert.rejects(update(), { code: "literature_adapter_runtime_unavailable" });
  assert.deepEqual(await readFile(config), before);
  const target = path.join(root, ".zotero-bridge/bin", runtime.binary);
  await assert.rejects(readFile(target), { code: "ENOENT" });
  bytes[0] ^= 1;
  await update();
  network.mock.resetCalls();
  await update();
  assert.deepEqual(await readFile(target), bytes);
  assert.equal(network.mock.callCount(), 0);
});

void test("rejects unsafe paths, corrupted binaries and incompatible releases before delivery", async t => {
  const { files, manifest, responses } = await releaseFixture();
  const network = t.mock.method(globalThis, "fetch", responses);
  const fetchBundle = () => fetchZoteroBundle(snapshot, () => {});
  files["../escape"] = Buffer.from("unsafe");
  await assert.rejects(fetchBundle());
  delete files["../escape"];
  const clean = files[binary];
  files[binary] = Buffer.from("tampered");
  await assert.rejects(fetchBundle());
  files[binary] = clean;
  const skill = "skills/zotero-library-curation/SKILL.md";
  const original = files[skill];
  files[skill] = files["skills/zotero-library-agent/SKILL.md"];
  await assert.rejects(fetchBundle());
  files[skill] = original;
  network.mock.mockImplementation((input: string) => input.endsWith(skill)
    ? Promise.resolve(new Response(Buffer.alloc(original.length))) : responses(input));
  await assert.rejects(fetchBundle());
  network.mock.mockImplementation(responses);
  manifest.releaseSet.protocol = "host-bridge.v3";
  files["manifest.json"] = encode(manifest);
  await assert.rejects(fetchBundle());
});
