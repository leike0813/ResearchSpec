import assert from "node:assert/strict";
import { test } from "node:test";

import { evaluate, loadCases } from "../harness/discovery-evaluation.js";
import { loadProcedureCatalog, type ProcedureDefinition } from "../src/procedures/catalog.js";
import { SemanticSearchError } from "../src/procedures/runtime.js";

void test("discovery partitions reference current targets and keep prompts and case IDs separate", async () => {
  const catalog = await loadProcedureCatalog();
  const development = await loadCases("development", catalog);
  const holdout = await loadCases("holdout", catalog);
  const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]/gu, "");
  const prompts = new Set(development.flatMap(c => Object.values(c.prompts).map(normalize)));
  for (const item of holdout) {
    assert(!development.some(other => other.id === item.id), item.id);
    for (const prompt of Object.values(item.prompts)) assert(!prompts.has(normalize(prompt)), item.id);
  }
  await assert.rejects(loadCases("development", new Map()), /Procedure/);
});

const catalog = new Map<string, ProcedureDefinition>();
for (const id of ["amber", "violet"]) {
  catalog.set(id, {
    id, selector: `procedure:${id}`, kind: "arsu", title: id, description: id,
    modes: ["standalone"], domains: [], profiles: [id], packageRoot: "/fixture",
  });
}
const example = { goal: "find amber", reject: "wrong selection", prompts: { zh: "amber", en: "violet" } };

void test("group weighting, empty results and route clues use separate denominators", async () => {
  const result = await evaluate(catalog, [
    { ...example, id: "single", any: ["amber"], avoid: ["violet"] },
    { ...example, id: "other", any: ["amber"], prompts: { zh: "zzqxa", en: "zzqxb", mixed: "zzqxc" } },
    { ...example, id: "profile", profile: "amber/main" },
    { ...example, id: "multi", steps: ["amber", "violet"] },
    { ...example, id: "stop", action: "host" },
  ], false);
  const { retrieval, profile_clues, step_clues, by_variant } = result.offline;
  assert.deepEqual(retrieval.top[1], { hits: 1, rate: 0.2, macro: 0.25 });
  assert.equal(retrieval.empty, 3);
  assert.equal(retrieval.nonempty_miss, 1);
  assert.equal(retrieval.first_distractor, 1);
  assert.equal(by_variant.zh.top[10].rate, 0.5);
  assert.deepEqual(profile_clues, { count: 2, first_page: 1 });
  assert.deepEqual(step_clues, { count: 4, first_page: 2 });
  assert.equal(result.skipped.length, 2);
  assert.equal(result.rows.length, 9);
  assert.equal(result.comparison, null);
});

void test("hybrid gains exclude degraded queries and a fully degraded comparison has no rate", async () => {
  const cases = [{ ...example, id: "pair", any: ["amber"], prompts: { zh: "amber", en: "zzqx" } }];
  const result = await evaluate(catalog, cases, true, (_docs, query) => {
    if (query === "amber") return Promise.reject(new SemanticSearchError("index_stale"));
    return Promise.resolve([{ id: "amber", score: 1 }]);
  });
  const pair = result.comparison;
  assert(pair);
  assert.equal(result.offline.retrieval.count, 2);
  assert.equal(pair.offline.retrieval.count, 1);
  assert.equal(pair.offline.retrieval.top[10].hits, 0);
  assert.equal(pair.hybrid.retrieval.top[10].hits, 1);
  assert.deepEqual(pair.gained, ["pair/en"]);
  assert.deepEqual(pair.lost, []);
  assert.deepEqual(pair.fallback.reasons, { index_stale: 1 });
  assert.deepEqual(pair.fallback.mismatches, []);
  const failed = await evaluate(catalog, cases, true, () => { throw new Error("offline"); });
  assert.equal(failed.comparison?.hybrid.retrieval.top[1].rate, null);
  assert.equal(failed.comparison?.fallback.timing.count, 2);
});
