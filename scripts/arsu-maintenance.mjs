#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { compareText, esc, fileSha, inventory, isIgnored, json, recordSha, sha256 } from "./lib/vendor-maintenance.mjs";
import { anchorProblems, baselineCreatedAt, capabilityRows, paritySlice, writeAuditFile, writeInventory } from "./lib/capability-audit.mjs";

const ROOT = process.cwd();
const ARS_DIR = path.join(ROOT, "vendor", "ars");
const AUDIT_ROOT = path.join(ROOT, "audits", "arsu");
const EXTRACTION_INDEX = path.join(ROOT, "authoring", "ars", "extraction-index.json");
const REGISTRY = path.join(ROOT, "skills", "capabilities", "registry.json");
const PACKAGES = path.join(ROOT, "skills", "capabilities");
const GRAPH_PROFILES = path.join(ROOT, "skills", "arsu", "profiles");
const PARITY_REPORT = path.join(ROOT, "artifacts", "generated", "capability-parity-report.json");
const MAINTENANCE_SKILL = path.join(ROOT, ".agents", "skills", "arsu-maintenance", "SKILL.md");

function auditArtifactsDir(anchorId) { return path.join(AUDIT_ROOT, anchorId, "artifacts"); }
function reviewHtmlPath(anchorId) { return path.join(auditArtifactsDir(anchorId), "arsu-mode-capability-review.html"); }
function assessmentHtmlPath(anchorId) { return path.join(auditArtifactsDir(anchorId), "arsu-mode-graph-match-assessment.html"); }
function gapReviewHtmlPath(anchorId) { return path.join(auditArtifactsDir(anchorId), "arsu-mode-gap-semantic-review.html"); }

function treeSha(root, includedRoots, registryContent) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareText(a.name, b.name))) {
      if (isIgnored(entry.name) || (dir === root && !includedRoots.has(entry.name))) continue;
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(target);
      else if (entry.isFile()) files.push(target);
    }
  };
  walk(root);
  return sha256(files.map((file) => `${path.relative(root, file).split(path.sep).join("/")}\0${file === REGISTRY ? sha256(registryContent) : fileSha(file)}`).join("\n"));
}

// ARSU's fixed-package anchor includes its extracted capabilities and the owned
// companions recorded in their catalog. Independent third-party fixed vendors
// keep their own anchors even though they share the runtime registry.
function maintainedRegistry() {
  const registry = json(REGISTRY);
  const artifactIds = new Set(json(EXTRACTION_INDEX).artifacts.map((entry) => entry.artifact_id));
  const ownedIds = new Set(json(path.join(ROOT, "audits/own-vendors/catalog.json")).vendors.flatMap((vendor) => vendor.capability_ids));
  return { ...registry, capabilities: registry.capabilities.filter((entry) => {
    if (ownedIds.has(entry.capability_id)) return true;
    const manifest = parseYaml(readFileSync(path.join(PACKAGES, entry.source_path, "manifest.yaml"), "utf8"));
    return manifest.provenance.extraction_artifact_ids?.some((id) => artifactIds.has(id));
  }) };
}

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

function upstreamInventory() {
  const { total, files, byTop: byArea, byExt, treeSha } = inventory(ARS_DIR, true);
  let agentFiles = 0;
  let referenceFiles = 0;
  let templateFiles = 0;
  for (const file of files) {
    const rel = path.relative(ARS_DIR, file);
    if (rel.includes(`${path.sep}agents${path.sep}`)) agentFiles += 1;
    if (rel.includes(`${path.sep}references${path.sep}`)) referenceFiles += 1;
    if (rel.includes(`${path.sep}templates${path.sep}`)) templateFiles += 1;
  }
  return { total, byArea, byExt, agentFiles, referenceFiles, templateFiles, treeSha };
}

function modeRegistryRows() {
  const text = readFileSync(path.join(ARS_DIR, "MODE_REGISTRY.md"), "utf8");
  const rows = [];
  let skill = "";
  for (const line of text.split("\n")) {
    const heading = /^##\s+([^ (]+)\s+\(/.exec(line.trim());
    if (heading) skill = heading[1];
    const m = /^\|\s*`?([^`|]+?)`?\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|$/.exec(line.trim());
    if (!m) continue;
    if (!skill || m[1] === "Mode" || /^-+$/.test(m[1])) continue;
    rows.push({ skill, mode: m[1].trim(), spectrum: m[2].trim(), output: m[3].trim(), oversight: m[4].trim(), triggers: m[5].trim() });
  }
  return rows;
}

function graphProfileRows(owned) {
  const registry = json(path.join(GRAPH_PROFILES, "registry.json"));
  const profiles = new Map(registry.profiles.map((entry) => [entry.profile_id, parseYaml(readFileSync(path.join(GRAPH_PROFILES, entry.source_path), "utf8"))]));
  const belongsToArsu = (id, visited = new Set()) => {
    const profile = profiles.get(id);
    if (!profile || visited.has(id)) return false;
    return profile.nodes.every((node) => !node.capability_id || owned.has(node.capability_id))
      && profile.subgraphs.every((child) => belongsToArsu(child.profile_id, new Set([...visited, id])));
  };
  return registry.profiles.filter((entry) => belongsToArsu(entry.profile_id)).map((entry) => {
    const profile = profiles.get(entry.profile_id);
    return {
      profile_id: profile.profile_id,
      file: entry.source_path,
      nodes: profile.nodes.map((node) => ({
        node_id: node.node_id,
        kind: node.kind,
        capability_id: node.capability_id ?? null,
        subgraph_id: node.subgraph_id ?? null,
        prerequisites: node.prerequisites.join(", "),
        required_gate_ids: node.required_gate_ids.join(", "),
      })),
    };
  });
}

function assessmentRows(anchorId) {
  const html = readFileSync(assessmentHtmlPath(anchorId), "utf8");
  return html.split(/<section class="mode-panel"[^>]*>/).slice(1).map((panel) => {
    const route = /<div class="mode-route">([^<]+)<\/div>/.exec(panel)?.[1] ?? "?";
    const title = /<h2>([^<]+)<\/h2>/.exec(panel)?.[1] ?? "";
    const required = /<span>必读文档<\/span><b>([^<]+)<\/b><i>([^<]+) 行<\/i>/.exec(panel);
    const optional = /<span>选读文档<\/span><b>([^<]+)<\/b><i>([^<]+) 行<\/i>/.exec(panel);
    const converted = /<span>转换节点<\/span><b>([^<]+)<\/b><i>([^<]+) 行<\/i>/.exec(panel);
    const rate = /<span>锚点保留率<\/span><b>([^<]+)<\/b><i>([^<]+)<\/i>/.exec(panel);
    const anchors = [...panel.matchAll(/<tr class="anchor-(gap|missing|converted_only|flow)">[\s\S]*?<code>([^<]+)<\/code>/g)].map((m) => ({ status: m[1], anchor: m[2] }));
    const gaps = anchors.filter((a) => a.status !== "flow").map((a) => `${a.status}:${a.anchor}`);
    const flow = anchors.filter((a) => a.status === "flow").map((a) => a.anchor);
    return {
      route, title,
      required_docs: required?.[1] ?? "?",
      required_lines: required?.[2] ?? "?",
      optional_docs: optional?.[1] ?? "?",
      optional_lines: optional?.[2] ?? "?",
      converted_nodes: converted?.[1] ?? "?",
      converted_lines: converted?.[2] ?? "?",
      preservation_rate: rate?.[1] ?? "?",
      preservation_detail: rate?.[2] ?? "?",
      gaps: gaps.join(", "),
      flow_anchors: flow.join(", "),
    };
  });
}

function writeRecords(anchorId) {
  const dir = path.join(AUDIT_ROOT, anchorId);
  mkdirSync(dir, { recursive: true });
  const { state, capabilities, owned, parityPackages, extraction } = currentState(anchorId);
  const inventory = upstreamInventory();
  const modes = modeRegistryRows();
  const profiles = graphProfileRows(owned);
  const modesReview = assessmentRows(anchorId);
  const modeMd = modes.map((m) => `| ${esc(m.skill)} | \`${esc(m.mode)}\` | ${esc(m.spectrum)} | ${esc(m.output)} | ${esc(m.oversight)} | ${esc(m.triggers)} |`).join("\n");
  const capabilityMd = capabilities.map((c) => `| \`${c.capability_id}\` | ${esc(c.title)} | ${c.class} | ${c.node_kind} | ${c.execution_type} | ${c.gate_policy} | ${c.maturity} | ${c.inputs}/${c.outputs} | ${c.knowledge_refs} | ${c.validators} | ${c.files} | \`${c.manifest_sha256.slice(0, 12)}\` |`).join("\n");
  const profileMd = profiles.map((p) => {
    const nodes = p.nodes.map((n) => `| ${n.node_id} | ${n.kind} | ${n.capability_id ?? n.subgraph_id ?? "—"} | ${n.prerequisites || "—"} | ${n.required_gate_ids || "—"} |`).join("\n");
    return `### ${p.profile_id}\n\n\`${p.file}\`\n\n| node | kind | capability/subgraph | prerequisites | required gates |\n|---|---|---|---|---|\n${nodes}`;
  }).join("\n\n");
  const parityMd = parityPackages.map((p) => `| \`${p.capability_id}\` | ${p.section_coverage.toFixed(3)} | ${p.rule_coverage.toFixed(3)} | ${p.skill_lines} | ${p.knowledge_refs} | ${p.output_format_preserved ? "yes" : "no"} | ${p.flow_sections_retained.length ? p.flow_sections_retained.join("; ") : "none"} |`).join("\n");
  const reviewModeMd = modesReview.map((m) => `| \`${esc(m.route)}\` | ${esc(m.title)} | ${m.required_docs} / ${m.required_lines} | ${m.optional_docs} / ${m.optional_lines} | ${m.converted_nodes} / ${m.converted_lines} | ${m.preservation_rate} (${m.preservation_detail}) | ${m.gaps || "none"} | ${m.flow_anchors || "none"} |`).join("\n");

  const analysis = `# ARSU Anchor Analysis — ${anchorId}

- upstream: ${state.upstream.repository_url} @ ${state.upstream.version} (${state.upstream.commit})
- maintenance skill SHA-256: \`${state.maintenance.skill_sha256}\`

## Upstream Inventory

- total files: ${inventory.total}
- tree SHA-256: \`${inventory.treeSha}\`
- agents: ${inventory.agentFiles} · references: ${inventory.referenceFiles} · templates: ${inventory.templateFiles}

| top-level area | files |
|---|---|
${Object.entries(inventory.byArea).map(([area, count]) => `| ${esc(area)} | ${count} |`).join("\n")}

| extension | files |
|---|---|
${Object.entries(inventory.byExt).map(([ext, count]) => `| ${esc(ext)} | ${count} |`).join("\n")}

## Mode Registry (${modes.length} rows)

| skill | mode | spectrum | output | oversight | triggers |
|---|---|---|---|---|---|
${modeMd}

## Impact Mapping

Detailed per-mode upstream instruction lists and converted graph nodes are embedded in
\`${path.relative(ROOT, reviewHtmlPath(anchorId)).split(path.sep).join("/")}\`; the matching audit is
\`${path.relative(ROOT, assessmentHtmlPath(anchorId)).split(path.sep).join("/")}\`. This record freezes their hashes in the
manifest so any regeneration is auditable.
`;

  const ingestion = `# ARSU Anchor Ingestion — ${anchorId}

- extraction index: \`${path.relative(ROOT, EXTRACTION_INDEX).split(path.sep).join("/")}\`
- index SHA-256: \`${state.extraction.index_sha256}\`
- artifact count: ${state.extraction.artifact_count} · pass: ${state.extraction.pass} · fail: ${state.extraction.fail} · error: ${state.extraction.error}

## Artifact Inventory

| artifact_id | milestone | kind | path | sha256 |
|---|---|---|---|---|
${extraction.artifacts.map((a) => `| \`${a.artifact_id}\` | ${a.milestone} | ${a.kind} | \`${a.path}\` | \`${a.sha256}\` |`).join("\n")}
`;

  const conversion = `# ARSU Anchor Conversion — ${anchorId}

- registry SHA-256: \`${state.conversion.registry_sha256}\`
- packages tree SHA-256: \`${state.conversion.packages_tree_sha256}\`
- capability count: ${state.conversion.capability_count} · operational: ${state.conversion.operational_count}

## Capability Packages

| capability_id | title | class | node_kind | execution | gate | maturity | in/out | knowledge | validators | files | manifest sha12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
${capabilityMd}

## Graph Profiles

${profileMd}

## Verification

Actual command outcomes and repeated-generation evidence are recorded by the
maintainer in \`05-semantic-review.md\`. This inventory does not execute those checks.
`;

  const review = `# ARSU Anchor Review — ${anchorId}

## Parity Summary

| metric | value |
|---|---|
| avg section coverage | ${state.review.section_coverage} |
| avg rule coverage | ${state.review.rule_coverage} |
| below section threshold | ${state.review.below_section_threshold.length} |
| below rule threshold | ${state.review.below_rule_threshold.length} |
| output missing | ${state.review.output_missing.length} |
| flow retained | ${state.review.flow_retained.length} |

## Per-Mode Assessment

| route | mode | upstream required (docs/lines) | upstream optional (docs/lines) | converted (nodes/lines) | anchor preservation | semantic gaps | flow anchors |
|---|---|---|---|---|---|---|---|
${reviewModeMd}

## Per-Package Parity

| capability_id | section coverage | rule coverage | skill lines | knowledge refs | output format | flow headings |
|---|---|---|---|---|---|---|
${parityMd}

## Artifact Hashes

| artifact | path | sha256 |
|---|---|---|
| maintained parity subset | \`${path.relative(ROOT, PARITY_REPORT).split(path.sep).join("/")}\` | \`${state.review.parity_subset_sha256}\` |
| mode-capability review HTML | \`${path.relative(ROOT, reviewHtmlPath(anchorId)).split(path.sep).join("/")}\` | \`${state.review.review_html_sha256}\` |
| graph-match assessment HTML | \`${path.relative(ROOT, assessmentHtmlPath(anchorId)).split(path.sep).join("/")}\` | \`${state.review.assessment_html_sha256}\` |
| gap semantic review HTML | \`${path.relative(ROOT, gapReviewHtmlPath(anchorId)).split(path.sep).join("/")}\` | \`${state.review.gap_review_html_sha256}\` |

## Semantic Review

Mode coverage, flow authority and identity conclusions belong to
\`05-semantic-review.md\`; this generated table does not establish human confirmation.
`;

  const semanticReviewPath = path.join(dir, "05-semantic-review.md");
  if (!existsSync(semanticReviewPath)) {
    writeFileSync(semanticReviewPath, `# ARSU Anchor Semantic Review — ${anchorId}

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

function currentState(anchorId) {
  const reviewHtml = reviewHtmlPath(anchorId);
  const assessmentHtml = assessmentHtmlPath(anchorId);
  const gapReviewHtml = gapReviewHtmlPath(anchorId);
  const extraction = json(EXTRACTION_INDEX);
  const registry = maintainedRegistry();
  const registryContent = `${JSON.stringify(registry, null, 2)}\n`;
  const owned = new Set(registry.capabilities.map((entry) => entry.capability_id));
  const capabilities = capabilityRows(PACKAGES, registry.capabilities);
  const slice = paritySlice(json(PARITY_REPORT), owned);
  const parity = slice.summary;
  const state = {
    upstream: {
      submodule_path: "vendor/ars",
      repository_url: "https://github.com/Imbad0202/academic-research-skills",
      version: git(ARS_DIR, ["describe", "--tags", "--always"]),
      commit: git(ARS_DIR, ["rev-parse", "HEAD"]),
    },
    extraction: {
      index_sha256: fileSha(EXTRACTION_INDEX),
      artifact_count: extraction.artifact_count,
      pass: extraction.verification_summary?.pass ?? 0,
      fail: extraction.verification_summary?.fail ?? 0,
      error: extraction.verification_summary?.error ?? 0,
    },
    conversion: {
      registry_sha256: sha256(registryContent),
      capability_count: registry.capabilities.length,
      operational_count: capabilities.filter((entry) => entry.maturity === "operational").length,
      packages_tree_sha256: treeSha(PACKAGES, new Set(["registry.json", ...registry.capabilities.map((entry) => entry.source_path)]), registryContent),
    },
    review: {
      parity_subset_sha256: sha256(JSON.stringify(slice)),
      section_coverage: parity.avg_section_coverage,
      rule_coverage: parity.avg_rule_coverage,
      below_section_threshold: parity.below_section_threshold,
      below_rule_threshold: parity.below_rule_threshold,
      output_missing: parity.output_missing,
      flow_retained: parity.flow_retained,
      review_html_sha256: existsSync(reviewHtml) ? fileSha(reviewHtml) : null,
      assessment_html_sha256: existsSync(assessmentHtml) ? fileSha(assessmentHtml) : null,
      gap_review_html_sha256: existsSync(gapReviewHtml) ? fileSha(gapReviewHtml) : null,
    },
    maintenance: {
      skill_sha256: existsSync(MAINTENANCE_SKILL) ? fileSha(MAINTENANCE_SKILL) : null,
      record_sha256: recordSha(path.join(AUDIT_ROOT, anchorId)),
    },
  };
  return { state, capabilities, owned, parityPackages: slice.packages, extraction };
}

function baseline(anchorId) {
  const dir = path.join(AUDIT_ROOT, anchorId);
  const createdAt = baselineCreatedAt(dir);
  const state = writeRecords(anchorId);
  state.maintenance.record_sha256 = recordSha(dir);
  state.schema_version = "1";
  state.anchor_id = anchorId;
  state.created_at = createdAt;
  writeAuditFile(path.join(dir, "manifest.json"), `${JSON.stringify(state, null, 2)}\n`);
  process.stdout.write(`wrote ${path.join(dir, "manifest.json")}\n`);
}

function check(anchorId) {
  const manifestPath = path.join(AUDIT_ROOT, anchorId, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`Missing anchor manifest: ${manifestPath}`);
  const { state } = currentState(anchorId);
  const problems = anchorProblems(json(manifestPath), state);
  if (problems.length) {
    process.stdout.write(`FAIL ${anchorId}\n${problems.map((item) => `- ${item}`).join("\n")}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`OK ${anchorId}\n`);
  }
}

function artifacts(anchorId) {
  const dir = auditArtifactsDir(anchorId);
  mkdirSync(dir, { recursive: true });
  const options = { stdio: "inherit", env: { ...process.env, ARSU_ANCHOR: anchorId } };
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "audit-capability-parity.mjs"), "--json", PARITY_REPORT], options);
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "generate-arsu-capability-review-html.mjs"), reviewHtmlPath(anchorId)], options);
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "generate-arsu-graph-match-assessment-html.mjs"), assessmentHtmlPath(anchorId)], options);
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "generate-arsu-gap-semantic-review-html.mjs"), gapReviewHtmlPath(anchorId)], options);
  process.stdout.write(`wrote ${dir}\n`);
}

function diff(oldAnchor, newAnchor) {
  const oldManifest = json(path.join(AUDIT_ROOT, oldAnchor, "manifest.json"));
  const newManifest = json(path.join(AUDIT_ROOT, newAnchor, "manifest.json"));
  for (const key of ["upstream.version", "upstream.commit", "extraction.artifact_count", "conversion.capability_count", "review.section_coverage", "review.rule_coverage"]) {
    const oldValue = key.split(".").reduce((value, part) => value?.[part], oldManifest);
    const newValue = key.split(".").reduce((value, part) => value?.[part], newManifest);
    process.stdout.write(`${key}: ${oldValue} -> ${newValue}\n`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const command = args[0];
  const anchor = command === "diff" ? args[1] : (args[1] ?? process.env.ARSU_ANCHOR ?? "v3.24.6-b6452dd");
  if (command === "baseline" && anchor) baseline(anchor);
  else if (command === "records" && anchor) writeRecords(anchor);
  else if (command === "artifacts" && anchor) artifacts(anchor);
  else if (command === "check" && anchor) check(anchor);
  else if (command === "diff" && args[2]) diff(anchor, args[2]);
  else {
    process.stderr.write("usage: node scripts/arsu-maintenance.mjs <baseline|records|artifacts|check|diff> <anchor> [other-anchor]\n");
    process.exitCode = 1;
  }
}
