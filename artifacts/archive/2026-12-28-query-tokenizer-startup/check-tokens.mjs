// Run from the repository root after compiling the harness, with a prepared local cache.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dist = path.resolve(process.argv[2] ?? ".harness-dist", "src/procedures");
const runtime = await import(pathToFileURL(path.join(dist, "runtime.js")));
const cache = runtime.semanticCacheRoot();
const runtime_dir = path.join(cache, "runtime", await runtime.semanticRuntimeIdentity());
const model_dir = path.join(cache, "model", runtime.semanticModelIdentity());
const { AutoTokenizer, env } = createRequire(path.join(runtime_dir, "package.json"))(runtime.SEMANTIC_RUNTIME.package);
Object.assign(env, { allowRemoteModels: false, useFSCache: false, localModelPath: model_dir });
const reference = await AutoTokenizer.from_pretrained(runtime.SEMANTIC_RUNTIME.model);
reference.model_max_length = runtime.SEMANTIC_MAX_TOKENS;
const report = JSON.parse(await readFile(new URL("baseline.json", import.meta.url), "utf8"));
const queries = report.rows.filter(row => row.requested_mode === "hybrid").map(row => row.query);
const extra = [
  "ＡＢ１２ ～ ~ ㍿ ﬁ ① Ⅺ", "cafe\u0301 A\u0001\u030a", "𠀀 👩‍🔬 🇨🇳 \u{10ffff}",
  "空\u00a0白 ░ ▁ \u200f \uFFFD \ufeff\n\t\r", "한글 日本語 العربية हिन्दी ไทย",
  "a<mask>b", "<s>开头</s> <unk> <pad>", "＜ｍａｓｋ＞", "a\ud800b\udfff",
  "材料 evidence 😀 ".repeat(300).slice(0, 4000),
];
// Expose the compiled function in memory without repeatedly unloading native bindings.
const source = await readFile(path.join(dist, "semantic-worker.js"), "utf8");
const moduleBytes = Buffer.from(source + "\nexport { tokenize };");
const { tokenize } = await import("data:text/javascript;base64," + moduleBytes.toString("base64"));
for (const text of [...queries, ...extra]) {
  const actual = await tokenize({ mode: "query", runtime_dir, model_dir, texts: [text] }, runtime.SEMANTIC_RUNTIME.model);
  const expected = reference(["query: " + text], { padding: true, truncation: true });
  for (const key of ["input_ids", "attention_mask"]) {
    assert.deepEqual(actual[key].dims, expected[key].dims);
    assert.deepEqual(actual[key].data, expected[key].data);
  }
}
console.log("Matched full tokenizer for %d development and %d boundary inputs", queries.length, extra.length);
