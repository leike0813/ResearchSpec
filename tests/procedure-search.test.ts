import assert from "node:assert/strict";
import { test } from "node:test";

import { ACTION_PHRASES, CONCEPT_GROUPS } from "../src/procedures/lexicon.js";
import type { ProcedureDefinition } from "../src/procedures/catalog.js";
import { buildSearchDocuments, ProcedureQueryError, searchProcedures } from "../src/procedures/search.js";
import type { SemanticHit } from "../src/procedures/search-contracts.js";

function fixture(): ReadonlyMap<string, ProcedureDefinition> {
  const procedure = (
    id: string,
    title: string,
    description: string,
    extra: Partial<ProcedureDefinition> = {},
  ): ProcedureDefinition => ({
    id,
    selector: `procedure:${id}`,
    kind: "arsu",
    title,
    description,
    modes: ["standalone"],
    domains: [],
    profiles: [],
    packageRoot: "/fixture",
    ...extra,
  });
  return new Map([
    ["review", procedure("review", "Peer Review", "Run a full peer review of an academic manuscript.", {
      intents: ["peer-review an academic manuscript"],
      profiles: ["paper-review"],
    })],
    ["response", procedure("response", "Review Response", "Prepare a response letter to reviewers after a revision round.")],
    ["patent", procedure("patent", "Patent Reading", "Read patent documents and extract technical evidence for a claim chart.")],
    ["beta", procedure("beta", "Alpha Notes", "beta beta beta gamma")],
    ["alpha", procedure("alpha", "Unrelated Tool", "A tool for formatting tables and figures.")],
    ["workspace", procedure("workspace", "Workspace Organization", "Workspace inventory")],
  ]);
}

void test("an original Chinese request ranks the matching candidate with evidence", async () => {
  const result = await searchProcedures(fixture(), "审稿回复");
  assert.equal(result.items[0]?.procedure.id, "response");
  assert.ok((result.items[0]?.match.fields.length ?? 0) > 0);
  assert.ok((result.items[0]?.match.terms.length ?? 0) > 0);
  assert.equal(typeof result.items[0]?.match.lexical_score, "number");
  assert.deepEqual(result.retrieval, {
    requested_mode: "offline",
    effective_mode: "offline",
    catalog_id: result.retrieval.catalog_id,
    query: "审稿回复",
  });
});

void test("an exact identity query outranks stronger lexical overlap", async () => {
  const result = await searchProcedures(fixture(), "beta");
  assert.equal(result.items[0]?.procedure.id, "beta");
  const selector = await searchProcedures(fixture(), "procedure:alpha");
  assert.equal(selector.items[0]?.procedure.id, "alpha");
});

void test("mixed organization cues require complete words and more than a file location", async () => {
  const catalog = fixture();
  for (const query of ["集中 figuresBackup 里的数据", "实验目录中写一个脚本", "How do I use spreadsheet files in R?"]) {
    const result = await searchProcedures(catalog, query);
    assert.equal(result.items.some((item) => item.procedure.id === "workspace"), false, query);
  }
});

void test("complete actions distinguish relocating from generating and writing from designing", async () => {
  const catalog = new Map(fixture());
  const template = catalog.get("workspace");
  assert.ok(template);
  for (const [id, title] of [["images", "Figure Generation"], ["design", "Methodology Design"], ["prose", "Manuscript Drafting"]]) {
    catalog.set(id, { ...template, id, selector: `procedure:${id}`, title, description: title });
  }
  for (const [query, expected, topic] of [
    ["Move the figures without breaking manuscript links", "workspace", "images"],
    ["Write the Methods section from my lab notes", "prose", "design"],
    ["Generate a new figure", "images", "images"],
    ["Collect data and generate figures", "images", "images"],
    ["Create figures showing the data we collect", "images", "images"],
    ["Design a research methodology", "design", "design"],
  ]) {
    const semanticSearch = () => Promise.resolve([{ id: topic, score: 0.9 }]);
    for (const mode of ["offline", "hybrid"] as const) {
      const { items, retrieval } = await searchProcedures(catalog, query, { mode, semanticSearch });
      assert.equal(retrieval.effective_mode, mode);
      assert.equal(items[0]?.procedure.id, expected, query);
      if (mode === "hybrid") assert.ok(items.slice(0, 10).some(item => item.procedure.id === topic));
    }
  }
});

void test("Chinese actions span word segments but do not join separate sentences", async () => {
  const catalog = new Map(fixture());
  const template = catalog.get("review");
  assert.ok(template);
  catalog.set("split", { ...template, id: "split", selector: "procedure:split", title: "Comment Atomization",
    description: "Separate requests", intents: [] });
  catalog.set("notes", { ...template, id: "notes", selector: "procedure:notes", title: "Comment Tracking",
    description: "Track requests", intents: [] });
  const semanticSearch = () => Promise.resolve([{ id: "review", score: 0.9 }]);
  for (const mode of ["offline", "hybrid"] as const) {
    const options = { mode, semanticSearch };
    const together = await searchProcedures(catalog, "请把审稿人的要求拆开列给我", options);
    assert.equal(together.items[0]?.procedure.id, "split");
    assert.ok(!together.items.some(item => item.procedure.id === "notes"));
    for (const query of ["先问审稿人。把附件拆开", "拆开文件发给审稿人"]) {
      const result = await searchProcedures(catalog, query, options);
      assert.ok(!result.items.some(item => item.procedure.id === "split"), query);
    }
  }
});

void test("browsing without a query keeps stable catalog order", async () => {
  const catalog = fixture();
  let invocations = 0;
  const result = await searchProcedures(catalog, undefined, {
    mode: "hybrid",
    semanticSearch: () => {
      invocations += 1;
      return Promise.resolve([]);
    },
  });
  assert.deepEqual(result.items.map((item) => item.procedure.id), [...catalog.keys()]);
  assert.equal(result.retrieval.query, undefined);
  assert.equal(result.retrieval.requested_mode, "hybrid");
  assert.equal(result.retrieval.effective_mode, "offline", "browsing runs no retrieval backend");
  assert.equal(invocations, 0);
  assert.deepEqual(result.items[0]?.match, { fields: [], terms: [] });
});

void test("a query without meaningful content is a diagnostic instead of the whole catalog", async () => {
  for (const query of ["", "   ", "!!! ??? ---", "如何做"]) {
    await assert.rejects(
      () => searchProcedures(fixture(), query),
      (error: unknown) => error instanceof ProcedureQueryError && error.code === "procedure_query_empty",
      query,
    );
  }
});

void test("a meaningful query without metadata match returns no candidate", async () => {
  const result = await searchProcedures(fixture(), "zzqx qqqw");
  assert.deepEqual(result.items, []);
  assert.equal(result.retrieval.effective_mode, "offline");
});

void test("hybrid retrieval fuses lexical and semantic candidates", async () => {
  const semanticSearch = (): Promise<SemanticHit[]> => Promise.resolve([{ id: "alpha", score: 0.82 }]);
  const result = await searchProcedures(fixture(), "审稿回复", { mode: "hybrid", semanticSearch });
  assert.equal(result.retrieval.effective_mode, "hybrid");
  assert.equal(result.retrieval.fallback_reason, undefined);
  const fused = result.items.find((item) => item.procedure.id === "alpha");
  assert.equal(fused?.match.semantic_similarity, 0.82);
  assert.equal(result.items.find((item) => item.procedure.id === "response")?.match.lexical_score !== undefined, true);
  assert.equal(result.items.every((item) => item.match.lexical_score !== undefined || item.match.semantic_similarity !== undefined), true);
});

void test("hybrid discovery keeps branch leaders visible when weaker matches overlap", async () => {
  const catalog = new Map(fixture());
  const review = catalog.get("review");
  assert.ok(review);
  const overlap = Array.from({ length: 12 }, (_, i) => `shared-${String(i)}`);
  for (const id of overlap) {
    catalog.set(id, { ...review, id, selector: `procedure:${id}`, description: "Read alpha. 碑文" });
  }
  const hits = ["patent", ...overlap.reverse()].map((id, i) => ({ id, score: 1 - i / 20 }));
  const options = { mode: "hybrid" as const, semanticSearch: () => Promise.resolve(hits) };
  const { items } = await searchProcedures(catalog, "Find alpha notes", options);
  const page = items.slice(0, 10).map(item => item.procedure.id);
  for (const id of ["alpha", "beta", "patent"]) assert.ok(page.includes(id), id);
  assert.ok(overlap.includes(page[0]));
  assert.ok(!page.slice(0, 5).includes("beta"));
  assert.equal(items.length, overlap.length + 3);
  assert.deepEqual(new Set(items.map(item => item.procedure.id)), new Set(["alpha", "beta", "patent", ...overlap]));

  // The same title backed by a declared intent can displace a weak overlap.
  const beta = catalog.get("beta");
  assert.ok(beta);
  const withIntent = new Map(catalog).set("beta", { ...beta, intents: ["find notes"] });
  const promoted = await searchProcedures(withIntent, "Find alpha notes", options);
  const prefix = promoted.items.slice(0, 5).map(item => item.procedure.id);
  assert.equal(prefix[0], page[0]);
  assert.ok(prefix.includes("beta"));
  assert.ok(!prefix.includes("alpha"));
  assert.ok(promoted.items.find(item => item.procedure.id === "beta")?.match.fields.includes("intents"));

  const strong = await searchProcedures(catalog, "Alpha notes for tables", options);
  assert.deepEqual(strong.items.slice(0, 2).map(item => item.procedure.id), ["beta", "alpha"]);

  catalog.set("epigraphy", { ...review, id: "epigraphy", selector: "procedure:epigraphy", title: "碑文拓片校勘" });
  const query = "校勘这些碑文拓片";
  const offline = await searchProcedures(catalog, query);
  const hybrid = await searchProcedures(catalog, query, options);
  assert.equal(hybrid.items[0].procedure.id, "epigraphy");
  assert.deepEqual(hybrid.items[0].match, offline.items[0].match);
  const expected = offline.items.slice(0, 9).map(item => item.procedure.id);
  assert.deepEqual(new Set(hybrid.items.slice(0, 10).map(item => item.procedure.id)), new Set([...expected, "patent"]));
});

void test("a failing semantic runtime returns offline candidates with a reason", async () => {
  const semanticSearch = (): Promise<SemanticHit[]> => {
    throw new Error("runtime unavailable");
  };
  const result = await searchProcedures(fixture(), "审稿回复", { mode: "hybrid", semanticSearch });
  assert.equal(result.retrieval.requested_mode, "hybrid");
  assert.equal(result.retrieval.effective_mode, "offline");
  assert.equal(result.retrieval.fallback_reason, "semantic_runtime_failed");
  assert.equal(result.items[0]?.procedure.id, "response");
  assert.equal(result.items.every((item) => item.match.semantic_similarity === undefined), true);
});

void test("an unanswered semantic runtime is abandoned inside its budget", async () => {
  const started = Date.now();
  const semanticSearch = () => new Promise<SemanticHit[]>(() => undefined);
  const result = await searchProcedures(fixture(), "审稿回复", { mode: "hybrid", semanticSearch, timeoutMs: 20 });
  assert.equal(result.retrieval.effective_mode, "offline");
  assert.equal(result.retrieval.fallback_reason, "semantic_timeout");
  assert.equal(result.items[0]?.procedure.id, "response");
  assert.ok(Date.now() - started < 5_000);
});

void test("search documents expose declared metadata only", () => {
  const documents = buildSearchDocuments(fixture());
  const review = documents.find((document) => document.id === "review");
  assert.deepEqual(review?.fields.identity, ["review", "procedure:review"]);
  assert.deepEqual(review?.fields.title, ["Peer Review"]);
  assert.deepEqual(review?.fields.intents, ["peer-review an academic manuscript"]);
  assert.deepEqual(review?.fields.context, ["paper-review"]);
  assert.equal(documents.every((document) => !JSON.stringify(document.fields).includes("packageRoot")), true);
});

void test("concept vocabulary names each concept once and routes each surface once", () => {
  const seen = new Set<string>();
  const routed = new Set<string>();
  for (const group of CONCEPT_GROUPS) {
    const key = group[0];
    assert.ok(key !== undefined);
    assert.equal(seen.has(key), false, `duplicate concept key: ${key}`);
    seen.add(key);
    for (const term of group) {
      const surface = term.trim().toLowerCase();
      assert.equal(surface.length > 0, true, "concept surfaces are non-empty");
      routed.add(surface);
    }
  }
  assert.equal(routed.size > CONCEPT_GROUPS.length, true);
  for (const key of Object.keys(ACTION_PHRASES)) assert.ok(seen.has(key), key);
});
