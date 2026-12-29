#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { compareText, esc, fileSha, hashFileList, isIgnored, json, recordSha, sha256 } from "./lib/vendor-maintenance.mjs";
import { anchorProblems, baselineCreatedAt, capabilityRows, paritySlice, writeAuditFile, writeInventory } from "./lib/capability-audit.mjs";

const ROOT = process.cwd();
const AUDIT_ROOT = path.join(ROOT, "audits", "own-vendors");
const CATALOG_PATH = path.join(AUDIT_ROOT, "catalog.json");
const MAINTENANCE_SKILL = path.join(ROOT, ".agents", "skills", "own-vendor-maintenance", "SKILL.md");
const REGISTRY_PATH = path.join(ROOT, "skills", "capabilities", "registry.json");
const PACKAGES = path.join(ROOT, "skills", "capabilities");
const PARITY_REPORT_RELATIVE = "artifacts/generated/capability-parity-report.json";
const PARITY_REPORT_PATH = path.join(ROOT, PARITY_REPORT_RELATIVE);
const catalog = json(CATALOG_PATH);
const vendors = new Map(catalog.vendors.map((vendor) => [vendor.vendor_id, vendor]));
if (vendors.size !== catalog.vendors.length) throw new Error("Duplicate vendor id in own-vendor catalog");

function deliveryState(vendor) {
  if (vendor.delivery_assets === undefined) return null;
  if (!Array.isArray(vendor.delivery_assets) || vendor.delivery_assets.some((asset) => typeof asset !== "string")) {
    throw new Error(`delivery_assets must be a string array for ${vendor.vendor_id}`);
  }
  const seen = new Set();
  const assets = vendor.delivery_assets.map((assetPath) => {
    const parts = assetPath.split("/");
    if (assetPath.length === 0 || assetPath.includes("\0") || assetPath.includes("\\") || path.isAbsolute(assetPath) || path.win32.isAbsolute(assetPath)
      || parts.some((part) => part === "" || part === "." || part === "..")) {
      throw new Error(`Unsafe delivery asset path: ${assetPath}`);
    }
    if (seen.has(assetPath)) throw new Error(`Duplicate delivery asset path: ${assetPath}`);
    seen.add(assetPath);
    let file = ROOT;
    let stats;
    for (const part of parts) {
      file = path.join(file, part);
      try { stats = lstatSync(file); } catch { throw new Error(`Missing delivery asset: ${assetPath}`); }
      if (stats.isSymbolicLink()) throw new Error(`Delivery asset path contains a symlink: ${assetPath}`);
    }
    if (!stats.isFile()) throw new Error(`Delivery asset is not a regular file: ${assetPath}`);
    return { path: assetPath, sha256: fileSha(file) };
  });
  return { assets: assets.sort((a, b) => compareText(a.path, b.path)) };
}

function requireVendor(vendorId) {
  const vendor = vendors.get(vendorId);
  if (!vendor) throw new Error(`Unknown own vendor: ${vendorId}`);
  return vendor;
}

function anchorDir(vendor, anchorId) {
  return path.join(AUDIT_ROOT, vendor.vendor_id, anchorId);
}

function artifactDir(vendor, anchorId) {
  return path.join(anchorDir(vendor, anchorId), "artifacts");
}

function upstreamInventory(vendor) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareText(a.name, b.name))) {
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(target);
      else if (entry.isFile()) files.push(target);
    }
  };
  walk(path.join(ROOT, vendor.upstream_root));
  const byExt = new Map();
  const byTop = new Map();
  for (const file of files) {
    const rel = path.relative(path.join(ROOT, vendor.upstream_root), file);
    const ext = path.extname(file) || "(none)";
    byExt.set(ext, (byExt.get(ext) ?? 0) + 1);
    const top = rel.split(path.sep)[0] ?? ".";
    byTop.set(top, (byTop.get(top) ?? 0) + 1);
  }
  return {
    total: files.length,
    treeSha: hashFileList(files, path.join(ROOT, vendor.upstream_root)),
    byExt: Object.fromEntries([...byExt].sort()),
    byTop: Object.fromEntries([...byTop].sort()),
  };
}

function registrySubset(vendor) {
  const registry = json(REGISTRY_PATH);
  const ids = new Set(vendor.capability_ids);
  const entries = registry.capabilities.filter((entry) => ids.has(entry.capability_id));
  if (entries.length !== ids.size || new Set(entries.map((entry) => entry.capability_id)).size !== ids.size) {
    const found = new Set(entries.map((entry) => entry.capability_id));
    throw new Error(`Missing or duplicate vendor capabilities: ${[...ids].filter((id) => !found.has(id)).join(", ")}`);
  }
  return entries;
}

function packageTreeSha(vendor) {
  const roots = vendor.capability_ids.map((id) => path.join(PACKAGES, id)).sort();
  const files = [];
  for (const root of roots) {
    if (!existsSync(root)) throw new Error(`Missing capability package: ${root}`);
    const walk = (dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareText(a.name, b.name))) {
        if (isIgnored(entry.name)) continue;
        const target = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(target);
        else files.push(target);
      }
    };
    walk(root);
  }
  return hashFileList(files, PACKAGES);
}

function vendorParity(vendor) {
  return paritySlice(json(PARITY_REPORT_PATH), new Set(vendor.capability_ids));
}

function parityBytes(parity) {
  return `${JSON.stringify(parity, null, 2)}\n`;
}

function writeParity(dir, parity) {
  mkdirSync(dir, { recursive: true });
  writeAuditFile(path.join(dir, "parity-packages.json"), parityBytes(parity));
}

function currentState(vendor, anchorId, createdAt) {
  const source = json(path.join(ROOT, vendor.source_meta));
  const extraction = json(path.join(ROOT, vendor.extraction_index));
  const entries = registrySubset(vendor);
  const capabilities = capabilityRows(PACKAGES, entries);
  const inventory = upstreamInventory(vendor);
  const parity = vendorParity(vendor);
  const delivery = deliveryState(vendor);
  const parityArtifact = path.join(artifactDir(vendor, anchorId), "parity-packages.json");
  const state = {
    schema_version: "1",
    vendor_id: vendor.vendor_id,
    anchor_id: anchorId,
    created_at: createdAt,
    upstream: {
      source_meta: vendor.source_meta,
      upstream_root: vendor.upstream_root,
      release_label: vendor.release_label,
      commit: source.commit,
      tree_sha256: inventory.treeSha,
    },
    extraction: {
      index_path: vendor.extraction_index,
      index_sha256: fileSha(path.join(ROOT, vendor.extraction_index)),
      artifact_count: extraction.artifact_count,
      pass: extraction.verification_summary?.pass ?? 0,
      fail: extraction.verification_summary?.fail ?? 0,
      error: extraction.verification_summary?.error ?? 0,
    },
    conversion: {
      capability_count: capabilities.length,
      operational_count: capabilities.filter((item) => item.maturity === "operational").length,
      capability_ids: capabilities.map((item) => item.capability_id).sort(),
      registry_subset_sha256: sha256(JSON.stringify(entries.sort((a, b) => compareText(a.capability_id, b.capability_id)), null, 2)),
      packages_tree_sha256: packageTreeSha(vendor),
    },
    ...(delivery ? { delivery } : {}),
    review: {
      parity_report_path: PARITY_REPORT_RELATIVE,
      parity_artifact_path: path.relative(ROOT, parityArtifact).split(path.sep).join("/"),
      parity_artifact_sha256: sha256(parityBytes(parity)),
      ...parity.summary,
    },
    maintenance: {
      skill_sha256: existsSync(MAINTENANCE_SKILL) ? fileSha(MAINTENANCE_SKILL) : null,
      catalog_subset_sha256: sha256(JSON.stringify({ ...catalog, vendors: [vendor] })),
      record_sha256: recordSha(anchorDir(vendor, anchorId)),
    },
  };
  return { state, inventory, capabilities, extraction, parity, parityArtifact };
}

function writeRecords(vendor, anchorId, createdAt) {
  const dir = anchorDir(vendor, anchorId);
  const { state, inventory, capabilities, extraction, parity } = currentState(vendor, anchorId, createdAt);
  writeParity(artifactDir(vendor, anchorId), parity);
  const deliverySection = state.delivery
    ? `\n## Delivery Assets\n\n| path | sha256 |\n|---|---|\n${state.delivery.assets.map((asset) => `| \`${esc(asset.path)}\` | \`${asset.sha256}\` |`).join("\n")}\n`
    : "";

  const analysis = `# Own Vendor Anchor Analysis — ${vendor.vendor_id} @ ${anchorId}

- upstream: ${esc(vendor.release_label)} @ ${state.upstream.commit}
- maintenance skill SHA-256: \`${state.maintenance.skill_sha256}\`

## Upstream Inventory

- total files: ${inventory.total}
- tree SHA-256: \`${inventory.treeSha}\`

| top-level area | files |
|---|---|
${Object.entries(inventory.byTop).map(([area, count]) => `| ${esc(area)} | ${count} |`).join("\n")}

| extension | files |
|---|---|
${Object.entries(inventory.byExt).map(([ext, count]) => `| ${esc(ext)} | ${count} |`).join("\n")}

## Conversion Mapping

| capability_id | class | node_kind | execution | gate | maturity |
|---|---|---|---|---|---|
${capabilities.map((c) => `| \`${c.capability_id}\` | ${c.class} | ${c.node_kind} | ${c.execution_type} | ${c.gate_policy} | ${c.maturity} |`).join("\n")}
`;

  const ingestion = `# Own Vendor Anchor Ingestion — ${vendor.vendor_id} @ ${anchorId}

- extraction index: \`${esc(vendor.extraction_index)}\`
- index SHA-256: \`${state.extraction.index_sha256}\`
- artifact count: ${state.extraction.artifact_count} · pass: ${state.extraction.pass} · fail: ${state.extraction.fail} · error: ${state.extraction.error}

## Artifact Inventory

| artifact_id | milestone | kind | path | sha256 |
|---|---|---|---|---|
${extraction.artifacts.map((a) => `| \`${a.artifact_id}\` | ${esc(a.milestone)} | ${esc(a.kind)} | \`${esc(a.path)}\` | \`${a.sha256}\` |`).join("\n")}
`;

  const conversion = `# Own Vendor Anchor Conversion — ${vendor.vendor_id} @ ${anchorId}

- registry subset SHA-256: \`${state.conversion.registry_subset_sha256}\`
- packages tree SHA-256: \`${state.conversion.packages_tree_sha256}\`
- capability count: ${state.conversion.capability_count} · operational: ${state.conversion.operational_count}

## Capability Packages

| capability_id | title | class | node_kind | execution | gate | maturity | in/out | knowledge | validators | files | manifest sha12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
${capabilities.map((c) => `| \`${c.capability_id}\` | ${esc(c.title)} | ${c.class} | ${c.node_kind} | ${c.execution_type} | ${c.gate_policy} | ${c.maturity} | ${c.inputs}/${c.outputs} | ${c.knowledge_refs} | ${c.validators} | ${c.files} | \`${c.manifest_sha256.slice(0, 12)}\` |`).join("\n")}
${deliverySection}
## Verification

Record actual command outcomes in \`05-semantic-review.md\`.
`;

  const review = `# Own Vendor Anchor Review — ${vendor.vendor_id} @ ${anchorId}

## Parity Summary

| metric | value |
|---|---|
| package count | ${state.review.package_count} |
| operational | ${state.review.operational_count} |
| avg section coverage | ${state.review.avg_section_coverage} |
| avg rule coverage | ${state.review.avg_rule_coverage} |
| below section threshold | ${state.review.below_section_threshold.length} |
| below rule threshold | ${state.review.below_rule_threshold.length} |
| output missing | ${state.review.output_missing.length} |
| knowledge below threshold | ${state.review.knowledge_below_threshold.length} |
| flow retained | ${state.review.flow_retained.length} |

## Per-Package Parity

| capability_id | section coverage | rule coverage | skill lines | knowledge refs | output format | flow headings |
|---|---|---|---|---|---|---|
${parity.packages.map((p) => `| \`${p.capability_id}\` | ${p.section_coverage.toFixed(3)} | ${p.rule_coverage.toFixed(3)} | ${p.skill_lines} | ${p.knowledge_refs} | ${p.output_format_preserved ? "yes" : "no"} | ${(p.flow_sections_retained ?? []).join("; ") || "none"} |`).join("\n")}

## Artifact Hashes

| artifact | path | sha256 |
|---|---|---|
| parity package slice | \`${esc(state.review.parity_artifact_path)}\` | \`${state.review.parity_artifact_sha256}\` |
${deliverySection}
## Semantic Review

See \`05-semantic-review.md\` for the assessment and its limitations.
`;

  const semanticReviewPath = path.join(dir, "05-semantic-review.md");
  if (!existsSync(semanticReviewPath)) {
    writeFileSync(semanticReviewPath, `# Own Vendor Anchor Semantic Review — ${vendor.vendor_id} @ ${anchorId}

[NOT-COMPLETED] 本文件必须由执行维护的 Agent 完成语义审阅后填写，不能只依赖脚本生成。

## 审阅范围

<列出本锚点新增或变更的 extraction artifact / capability / graph profile>

## 逐项语义判定

<每个变更项：上游语义义务 -> 转换后承载位置 -> 判定 preserved / adapted / removed / gap，并给出来源文件与原文片段>

## 流程权威检查

- [ ] 生成的 capability SKILL 中无 next-node / next-phase / agent-team orchestration 指令。
- [ ] 流程锚点已由 graph profile / Gate / Decision 承接。

## 风险与遗留

<列出未解决项或需要人类确认的语义偏差>

## 结论

<declared-fit / declared-fit-with-notes / not-fit> 及理由。
`, "utf8");
  }
  writeInventory(dir, analysis, ingestion, conversion, review);
  return state;
}

function baseline(vendor, anchorId) {
  const dir = anchorDir(vendor, anchorId);
  const state = writeRecords(vendor, anchorId, baselineCreatedAt(dir));
  state.maintenance.record_sha256 = recordSha(dir);
  writeAuditFile(path.join(dir, "manifest.json"), `${JSON.stringify(state, null, 2)}\n`);
  process.stdout.write(`wrote ${path.join(dir, "manifest.json")}\n`);
}

function check(vendor, anchorId) {
  const vendorId = vendor.vendor_id;
  const manifestPath = path.join(anchorDir(vendor, anchorId), "manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`Missing anchor manifest: ${manifestPath}`);
  const { state, parityArtifact } = currentState(vendor, anchorId);
  const problems = anchorProblems(json(manifestPath), state);
  if (!existsSync(parityArtifact) || fileSha(parityArtifact) !== state.review.parity_artifact_sha256) {
    problems.push(`Missing or stale parity artifact: ${parityArtifact}`);
  }
  if (problems.length > 0) {
    process.stderr.write(`FAIL ${vendorId}@${anchorId}\n${problems.map((problem) => `- ${problem}`).join("\n")}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`OK ${vendorId}@${anchorId}\n`);
  }
}

function artifacts(vendorId) {
  const selected = vendorId ? [requireVendor(vendorId)] : [...vendors.values()];
  for (const vendor of selected) {
    execFileSync("pnpm", [vendor.author_script], { cwd: ROOT, stdio: "inherit" });
  }
  execFileSync("pnpm", ["capability:parity"], { cwd: ROOT, stdio: "inherit" });
  for (const vendor of selected) {
    writeParity(artifactDir(vendor, vendor.anchor_id), vendorParity(vendor));
  }
}

function diff(vendorId, oldAnchor, newAnchor) {
  const vendor = requireVendor(vendorId);
  const oldManifest = json(path.join(anchorDir(vendor, oldAnchor), "manifest.json"));
  const newManifest = json(path.join(anchorDir(vendor, newAnchor), "manifest.json"));
  for (const key of ["upstream.commit", "extraction.artifact_count", "conversion.capability_count", "review.avg_section_coverage", "review.avg_rule_coverage"]) {
    const oldValue = key.split(".").reduce((value, part) => value?.[part], oldManifest);
    const newValue = key.split(".").reduce((value, part) => value?.[part], newManifest);
    process.stdout.write(`${key}: ${JSON.stringify(oldValue)} -> ${JSON.stringify(newValue)}\n`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const vendorId = args[1];
  const anchor = args[2];
  const other = args[3];
  if (command === "artifacts") { artifacts(vendorId); return; }
  if (command === "diff") {
    if (!vendorId || !anchor || !other) throw new Error("usage: own-vendor-maintenance.mjs diff <vendor> <old-anchor> <new-anchor>");
    diff(vendorId, anchor, other);
    return;
  }
  if (!["records", "baseline", "check"].includes(command)) {
    throw new Error("usage: node scripts/own-vendor-maintenance.mjs <records|baseline|check|artifacts|diff> [vendor] [anchor] [other-anchor]");
  }
  const run = { records: writeRecords, baseline, check }[command];
  for (const vendor of vendorId ? [requireVendor(vendorId)] : vendors.values()) {
    run(vendor, anchor ?? vendor.anchor_id);
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
