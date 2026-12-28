import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { format, isDeepStrictEqual, parseArgs } from "node:util";
import { parse } from "yaml";
import { z } from "zod";

import { PACKAGE_ROOT } from "../src/capabilities/registry.js";
import { StableIdSchema } from "../src/core/contracts/stable-specs.js";
import { loadGraphProfileRegistry } from "../src/graph-profiles/registry.js";
import { loadProcedureCatalog } from "../src/procedures/catalog.js";
import { searchProcedures, type SemanticSearch } from "../src/procedures/search.js";
import type { ProcedureSearchMode } from "../src/procedures/search-contracts.js";

const text = z.string().regex(/\S/);
const ids = z.array(StableIdSchema).min(1);
const dataset = z.strictObject({
  schema_version: z.literal("1"),
  cases: z.array(z.strictObject({
    id: StableIdSchema,
    given: text.optional(),
    goal: text,
    reject: text,
    prompts: z.strictObject({ zh: text, casual: text.optional(), en: text, mixed: text.optional() }),
    avoid: ids.optional(),
    any: ids.optional(),
    steps: ids.min(2).optional(),
    profile: text.optional(),
    action: z.enum(["host", "resume", "ordinary", "clarify", "adapter", "native"]).optional(),
  })).min(1),
});

type Case = z.infer<typeof dataset>["cases"][number];
type Catalog = Awaited<ReturnType<typeof loadProcedureCatalog>>;
type Partition = "development" | "holdout";

export async function loadCases(partition: Partition, catalog: Catalog): Promise<Case[]> {
  const source = await readFile(join(PACKAGE_ROOT, "playbooks/discovery", partition + ".yaml"), "utf8");
  const { cases } = dataset.parse(parse(source));
  const { profiles } = await loadGraphProfileRegistry();
  const seen = new Set<string>();
  const queries = new Set<string>();
  for (const item of cases) {
    const { id, any, steps, action, profile, avoid = [] } = item;
    if (seen.has(id) || [any, steps, action, profile].filter(Boolean).length !== 1) {
      throw new Error(id + ": expected a unique case with exactly one target");
    }
    seen.add(id);
    const targets = [...(any ?? steps ?? []), ...avoid];
    for (const target of targets) {
      if (!catalog.has(target) || targets.indexOf(target) !== targets.lastIndexOf(target)) {
        throw new Error(id + ": unknown, repeated or conflicting Procedure " + target);
      }
    }
    if (profile) {
      const [name, entry, node, ...extra] = profile.split("/");
      const route = profiles.get(name)?.profile.entries.find(e => e.entry_id === entry);
      if (!route || extra.length || (route.kind === "mid-entry" ? !route.entry_points.includes(node) : node !== undefined)) {
        throw new Error(id + ": invalid profile entry " + profile);
      }
    }
    if (!any) continue;
    for (const query of Object.values(item.prompts)) {
      if (queries.has(query)) throw new Error(id + ": duplicate scored prompt " + query);
      queries.add(query);
    }
  }
  return cases;
}

const cutoffs = [1, 3, 5, 10];

async function replay(catalog: Catalog, item: Case, variant: string, query: string, mode: ProcedureSearchMode, semanticSearch?: SemanticSearch) {
  const start = performance.now();
  const { items, retrieval } = await searchProcedures(catalog, query, { mode, semanticSearch });
  const elapsed_ms = performance.now() - start;
  const top = items.slice(0, 10).map(hit => hit.procedure.id);
  const row = {
    id: item.id, variant, ...retrieval, elapsed_ms, top,
    first_distractor: item.avoid?.includes(top[0]) ?? false,
  };
  if (item.steps) {
    const steps = item.steps.map(target => ({ target, first_page_rank: top.indexOf(target) + 1 || null }));
    return { ...row, kind: "steps" as const, steps };
  }
  const profile = item.profile?.split("/")[0];
  const rank = items.findIndex(({ procedure }) => profile
    ? procedure.profiles.includes(profile) : item.any?.includes(procedure.id)) + 1;
  return { ...row, kind: profile ? "profile" as const : "any" as const, target: item.profile ?? item.any, rank: rank || null };
}

type Row = Awaited<ReturnType<typeof replay>>;

function hit(row: Row, k = 10) {
  return row.kind !== "steps" && row.rank !== null && row.rank <= k;
}

function scores(rows: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const group = groups.get(row.id);
    if (group) group.push(row);
    else groups.set(row.id, [row]);
  }
  const top = cutoffs.map(k => {
    const hits = rows.filter(r => hit(r, k)).length;
    let sum = 0;
    for (const group of groups.values()) {
      sum += group.filter(r => hit(r, k)).length / group.length;
    }
    return [k, { hits, rate: rows.length ? hits / rows.length : null, macro: groups.size ? sum / groups.size : null }] as const;
  });
  return {
    count: rows.length, groups: groups.size, top: Object.fromEntries(top),
    empty: rows.filter(r => !r.top.length).length,
    nonempty_miss: rows.filter(r => r.top.length && !hit(r)).length,
    first_distractor: rows.filter(r => r.first_distractor).length,
  };
}

function timing(rows: Row[]) {
  const ms = rows.map(r => r.elapsed_ms).sort((a, b) => a - b);
  const mid = Math.floor(ms.length / 2);
  return {
    count: ms.length,
    median_ms: ms.length ? (ms[mid] + ms[ms.length - 1 - mid]) / 2 : null,
    p95_ms: ms[Math.ceil(ms.length * 0.95) - 1] ?? null,
  };
}

function summarize(rows: Row[]) {
  const single = rows.filter(r => r.kind === "any");
  const profiles = rows.filter(r => r.kind === "profile");
  const steps = rows.flatMap(r => r.kind === "steps" ? r.steps : []);
  const variants = new Set(single.map(r => r.variant));
  return {
    retrieval: scores(single),
    by_variant: Object.fromEntries([...variants].map(v => [v, scores(single.filter(r => r.variant === v))])),
    profile_clues: { count: profiles.length, first_page: profiles.filter(r => hit(r)).length },
    step_clues: { count: steps.length, first_page: steps.filter(s => s.first_page_rank !== null).length },
    timing: timing(rows),
  };
}

export async function evaluate(catalog: Catalog, cases: Case[], compare: boolean, semanticSearch?: SemanticSearch) {
  const offline: Row[] = [], paired: Row[] = [], hybrid: Row[] = [], fallback: Row[] = [];
  const gained: string[] = [], lost: string[] = [], mismatches: string[] = [];
  const skipped: string[] = [];
  for (const item of cases) {
    for (const [variant, query] of Object.entries(item.prompts)) {
      const key = item.id + "/" + variant;
      if (item.action) {
        skipped.push(key);
        continue;
      }
      const base = await replay(catalog, item, variant, query, "offline");
      offline.push(base);
      if (!compare) continue;
      const other = await replay(catalog, item, variant, query, "hybrid", semanticSearch);
      if (other.effective_mode !== "hybrid") {
        fallback.push(other);
        if (!isDeepStrictEqual(base.top, other.top)) mismatches.push(key);
        continue;
      }
      paired.push(base);
      hybrid.push(other);
      if (base.kind === "any" && hit(base) !== hit(other)) (hit(other) ? gained : lost).push(key);
    }
  }
  const reasons = new Map<string, number>();
  for (const row of fallback) {
    const reason = row.fallback_reason ?? "unknown";
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  return {
    host_behavior: "unobserved", skipped,
    offline: summarize(offline),
    comparison: compare ? {
      offline: summarize(paired), hybrid: summarize(hybrid), gained, lost,
      fallback: { reasons: Object.fromEntries(reasons), mismatches, timing: timing(fallback) },
    } : null,
    rows: [...offline, ...hybrid, ...fallback],
  };
}

function printSummary(label: string, summary: ReturnType<typeof summarize>) {
  const { retrieval, profile_clues, step_clues, timing } = summary;
  const hits = cutoffs.map(k => format("@%d %d/%d", k, retrieval.top[k].hits, retrieval.count));
  console.log(label, retrieval.count ? hits.join("  ") : "no scored prompts",
    "| empty", retrieval.empty, "| missed with candidates", retrieval.nonempty_miss, "| distractor first", retrieval.first_distractor);
  if (retrieval.count) {
    const variants = Object.entries(summary.by_variant).map(([v, s]) => format("%s %d/%d", v, s.top[10].hits, s.count));
    console.log("  @10 by variant:", variants.join(", "), "| group mean:", retrieval.top[10].macro?.toFixed(3));
  }
  console.log("  First-page clues: profiles %d/%d, steps %d/%d. Search ms (n=%d): median %s, p95 %s",
    profile_clues.first_page, profile_clues.count, step_clues.first_page, step_clues.count,
    timing.count, timing.median_ms?.toFixed(1) ?? "-", timing.p95_ms?.toFixed(1) ?? "-");
}

async function main() {
  const { values } = parseArgs({ options: {
    holdout: { type: "boolean" }, compare: { type: "boolean" }, json: { type: "boolean" }, case: { type: "string" },
  } });
  const partition = values.holdout ? "holdout" : "development";
  const catalog = await loadProcedureCatalog();
  const cases = (await loadCases(partition, catalog)).filter(item => values.case === undefined || values.case === item.id);
  if (!cases.length) throw new Error(`Unknown case in ${partition}: ${values.case ?? ""}`);
  const report = await evaluate(catalog, cases, values.compare ?? false);
  if (values.json) {
    console.log(JSON.stringify({ partition, ...report }));
    return;
  }
  console.log("Partition: %s | Groups: %d | Host behavior unobserved | Action prompts skipped: %d",
    partition, cases.length, report.skipped.length);
  printSummary("Offline", report.offline);
  const pair = report.comparison;
  if (pair) {
    printSummary("Paired offline", pair.offline);
    printSummary("Paired hybrid", pair.hybrid);
    console.log("Gained:", pair.gained, "Lost:", pair.lost);
    console.log("Fallback:", pair.fallback.timing.count, pair.fallback.reasons, "First-page differences:", pair.fallback.mismatches);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
