import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { compareText, compareValue, isIgnored, json } from "./vendor-maintenance.mjs";

export const thresholds = { section_coverage: 0.7, rule_coverage: 0.6, output_format: true, knowledge_coverage: 1, knowledge_refs_referenced: 1 };

export function paritySummary(results) {
  return {
    total: results.length,
    operational: results.filter((r) => r.maturity === "operational").length,
    avg_section_coverage: results.reduce((s, r) => s + r.section_coverage, 0) / Math.max(1, results.length),
    avg_rule_coverage: results.reduce((s, r) => s + r.rule_coverage, 0) / Math.max(1, results.length),
    below_section_threshold: results.filter((r) => r.section_coverage < thresholds.section_coverage).map((r) => r.capability_id),
    below_rule_threshold: results.filter((r) => r.rule_coverage < thresholds.rule_coverage).map((r) => r.capability_id),
    output_missing: results.filter((r) => !r.output_format_preserved).map((r) => r.capability_id),
    knowledge_below_threshold: results.filter((r) => r.knowledge_coverage < thresholds.knowledge_coverage || r.knowledge_refs_referenced < thresholds.knowledge_refs_referenced).map((r) => r.capability_id),
    flow_retained: results.filter((r) => r.flow_sections_retained?.length > 0).map((r) => ({ capability_id: r.capability_id, headings: r.flow_sections_retained })),
  };
}

export function paritySlice(report, ids) {
  const packages = report.packages.filter((pkg) => ids.has(pkg.capability_id));
  if (packages.length !== ids.size || new Set(packages.map((pkg) => pkg.capability_id)).size !== ids.size) {
    throw new Error("Missing or duplicate capability in parity report");
  }
  const { total, operational, ...metrics } = paritySummary(packages);
  return {
    schema_version: report.schema_version,
    thresholds: report.thresholds,
    summary: { package_count: total, operational_count: operational, ...metrics },
    packages,
  };
}

export function capabilityRows(root, entries) {
  return entries.map((entry) => {
    const manifest = parseYaml(readFileSync(path.join(root, entry.source_path, "manifest.yaml"), "utf8"));
    let files = 0;
    const walk = (dir) => {
      for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareText(a.name, b.name))) {
        if (isIgnored(item.name)) continue;
        const target = path.join(dir, item.name);
        if (item.isDirectory()) walk(target);
        else files++;
      }
    };
    walk(path.join(root, entry.source_path));
    return {
      capability_id: manifest.capability_id,
      source_path: entry.source_path,
      manifest_sha256: entry.manifest_sha256,
      title: manifest.title,
      class: manifest.class,
      node_kind: manifest.node_kind,
      execution_type: manifest.execution_type,
      gate_policy: manifest.gate_policy,
      maturity: manifest.maturity ?? "skeleton",
      inputs: manifest.inputs?.length ?? 0,
      outputs: manifest.outputs?.length ?? 0,
      knowledge_refs: manifest.knowledge_refs?.length ?? 0,
      validators: manifest.validators?.length ?? 0,
      files,
    };
  });
}

export function writeAuditFile(file, content) {
  if (!existsSync(file) || readFileSync(file, "utf8") !== content) writeFileSync(file, content);
}

export function writeInventory(dir, analysis, ingestion, conversion, review) {
  const records = {
    "01-analysis.md": analysis,
    "02-ingestion.md": ingestion,
    "03-conversion.md": conversion,
    "04-review.md": review,
  };
  for (const [name, content] of Object.entries(records)) writeAuditFile(path.join(dir, name), content);
  process.stdout.write(`refreshed ${dir} records 01–04\n`);
}

export function baselineCreatedAt(dir) {
  const review = path.join(dir, "05-semantic-review.md");
  const text = existsSync(review) ? readFileSync(review, "utf8") : "";
  if (text.includes("[NOT-COMPLETED]") || !/^## 结论[ \t]*\r?\n\s*(?:declared-fit(?:-with-notes)?|not-fit)(?![\w-])/m.test(text)) {
    throw new Error(`Semantic review is not completed: ${review}`);
  }
  const manifest = path.join(dir, "manifest.json");
  return (existsSync(manifest) && json(manifest).created_at) || new Date().toISOString();
}

export function anchorProblems(manifest, state) {
  const problems = [];
  for (const section of ["upstream", "extraction", "conversion", "review", "maintenance"]) {
    for (const [key, value] of Object.entries(state[section])) {
      const issue = compareValue([section, key], manifest[section]?.[key], value);
      if (issue) problems.push(issue);
    }
  }
  const delivery = compareValue(["delivery"], manifest.delivery, state.delivery);
  if (delivery) problems.push(delivery);
  return problems;
}
