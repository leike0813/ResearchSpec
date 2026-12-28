import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { chmod, mkdir, mkdtemp, readFile, readdir, rename, rm, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { test, type TestContext } from "node:test";

import type { ProcedureSearchDocument } from "../src/procedures/search-contracts.js";
import {
  SEMANTIC_DOWNLOAD_BYTES,
  SEMANTIC_EMBEDDING_DIMENSIONS,
  SEMANTIC_MODEL_FILES,
  SEMANTIC_PREPARE_TIMEOUT_MS,
  SEMANTIC_QUERY_TIMEOUT_MS,
  SEMANTIC_RUNTIME,
  SemanticSearchError,
  defaultSemanticRuntimeEnvironment,
  inspectSemanticSearch,
  prepareSemanticSearch,
  searchSemanticDocuments,
  semanticCacheRoot,
  semanticErrorCode,
  semanticIndexMetadata,
  semanticRuntimeIdentity,
  semanticWorkerEnvironment,
} from "../src/procedures/runtime.js";
import type { SemanticModelFile, SemanticRuntimeEnvironment } from "../src/procedures/runtime.js";
import { semanticEmbeddingInput } from "../src/procedures/semantic-worker.js";
import { listenForQueries, querySession, sessionPath } from "../src/procedures/semantic-session.js";
import { acquireSemanticCacheLock } from "../src/procedures/cache.js";

const DOCUMENTS: readonly ProcedureSearchDocument[] = [
  {
    id: "literature-review",
    fields: {
      identity: ["literature-review"],
      title: ["Literature Review"],
      intents: ["survey prior work"],
      description: ["organize existing literature and synthesize claims"],
      context: ["domain: education-research"],
    },
  },
  {
    id: "patent-disclosure",
    fields: {
      identity: ["patent-disclosure"],
      title: ["Patent Disclosure"],
      intents: ["write a patent disclosure"],
      description: ["draft a patent disclosure from research results"],
      context: [],
    },
  },
  {
    id: "manuscript-revision",
    fields: {
      identity: ["manuscript-revision"],
      title: ["Manuscript Revision"],
      intents: ["revise a manuscript"],
      description: ["apply reviewer feedback to the manuscript"],
      context: [],
    },
  },
];

const MARKERS: readonly (readonly [string, number])[] = [
  ["literature", 0],
  ["patent", 1],
  ["revision", 2],
];

const STREAMED_CONTENT = Buffer.from([1, 2, 3, 4, 5]);
const STREAMED_SHA256 = createHash("sha256").update(STREAMED_CONTENT).digest("hex");
const CONFIG_MODEL_FILE = { path: "config.json", bytes: STREAMED_CONTENT.byteLength, sha256: STREAMED_SHA256 } satisfies SemanticModelFile;
const QUANTIZED_MODEL_FILE = { path: "onnx/model_quantized.onnx", bytes: STREAMED_CONTENT.byteLength, sha256: STREAMED_SHA256 } satisfies SemanticModelFile;
const RELEASE_TAG = `semantic-model-e5-small-${SEMANTIC_RUNTIME.model_revision}`;
const RELEASE_PATH = `/leike0813/ResearchSpec/releases/download/${RELEASE_TAG}/`;

interface FakeEnvironment extends SemanticRuntimeEnvironment {
  installs: number;
  downloads: number;
  inferences: number;
}

function createEnvironment(overrides: Partial<SemanticRuntimeEnvironment> = {}): FakeEnvironment {
  const environment: FakeEnvironment = {
    installs: 0,
    downloads: 0,
    inferences: 0,
    async installRuntime(runtimeDirectory) {
      environment.installs += 1;
      await mkdir(path.join(runtimeDirectory, "node_modules", "@huggingface", "transformers"), { recursive: true });
      await writeFile(path.join(runtimeDirectory, "package.json"), "{}");
    },
    async downloadModelFile(modelDirectory, file) {
      environment.downloads += 1;
      const target = path.join(modelDirectory, ...file.path.split("/"));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, "model");
      await truncate(target, file.bytes);
    },
    runInference(request) {
      environment.inferences += 1;
      return Promise.resolve({ vectors: request.texts.map((text) => markerVector(`${request.mode}: ${text}`)) });
    },
    ...overrides,
  };
  return environment;
}

/** A deterministic stand-in for the real encoder: dimensions mark which concept a text mentions. */
function markerVector(text: string): number[] {
  const vector = new Array<number>(SEMANTIC_EMBEDDING_DIMENSIONS).fill(0);
  const lowered = text.toLowerCase();
  for (const [marker, dimension] of MARKERS) {
    if (lowered.includes(marker)) vector[dimension] = 1;
  }
  const norm = Math.hypot(...vector);
  return norm === 0 ? vector : vector.map((value) => value / norm);
}

async function withCacheRoot(run: (cacheRoot: string) => Promise<void>): Promise<void> {
  // Leave room for Unix socket names under long macOS temporary paths.
  const cacheRoot = await mkdtemp(path.join(tmpdir(), "rs-"));
  try {
    await run(cacheRoot);
  } finally {
    await rm(cacheRoot, { recursive: true, force: true });
  }
}

async function listTree(root: string): Promise<string[]> {
  const found: string[] = [];
  const walk = async (directory: string): Promise<void> => {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const target = path.join(directory, entry.name);
      found.push(path.relative(root, target));
      if (entry.isDirectory()) await walk(target);
    }
  };
  await walk(root);
  return found.sort();
}

async function codeOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
    return "resolved";
  } catch (error) {
    return error instanceof SemanticSearchError ? error.code : `unexpected:${String(error)}`;
  }
}

function mockModelFetch(t: TestContext, responder: (url: URL) => Response): URL[] {
  const requests: URL[] = [];
  t.mock.method(globalThis, "fetch", (input: Parameters<typeof fetch>[0]) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href);
    requests.push(url);
    return Promise.resolve(responder(url));
  });
  return requests;
}

void test("semantic reuse requires a private endpoint and the same prepared generation", { skip: !process.getuid }, async () => {
  await withCacheRoot(async root => {
    const before = process.env.XDG_RUNTIME_DIR;
    const runtime_dir = path.join(root, "cache/runtime/id");
    const model_dir = path.join(root, "cache/model/id");
    const request = { mode: "query" as const, runtime_dir, model_dir, texts: ["first"] };
    await mkdir(runtime_dir, { recursive: true });
    await mkdir(model_dir, { recursive: true });
    try {
      process.env.XDG_RUNTIME_DIR = root;
      const endpoint = await sessionPath(request);
      assert.ok(endpoint);
      assert.equal(await sessionPath({ ...request, texts: ["different"] }), endpoint);
      await writeFile(endpoint, "unrelated");
      assert.equal(await sessionPath(request), undefined);
      await rename(model_dir, model_dir + "-old");
      await mkdir(model_dir);
      const replaced = await sessionPath(request);
      assert.ok(replaced && replaced !== endpoint);
      await chmod(root, 0o710);
      assert.equal(await sessionPath(request), undefined);
    } finally {
      if (before === undefined) delete process.env.XDG_RUNTIME_DIR;
      else process.env.XDG_RUNTIME_DIR = before;
    }
  });
});

void test("private inference isolates requests, declines contention and expires", { skip: !process.getuid, timeout: 5000 }, async () => {
  await withCacheRoot(async root => {
    const endpoint = path.join(root, "q.sock");
    const query = (text: string) => querySession(endpoint, text, 2000);
    let started!: () => void;
    let resume!: () => void;
    const ready = new Promise<void>(resolve => { started = resolve; });
    const gate = new Promise<void>(resolve => { resume = resolve; });
    const server = await listenForQueries(endpoint, async text => {
      started();
      await gate;
      return { vectors: [[text.length]] };
    }, 250);
    assert.ok(server);
    try {
      const first = query("中文");
      await ready;
      assert.equal(await query("busy"), undefined);
      resume();
      assert.deepEqual(await first, { vectors: [[2]] });
      assert.deepEqual(await query("second"), { vectors: [[6]] });
      await once(server, "close");
      assert.equal(await query("expired"), "start");
    } finally {
      resume();
      if (server.listening) server.close();
    }
  });
});

void test("the encoder process returns a whole large batch and reports tokenizer failures", async () => {
  await withCacheRoot(async root => {
    const library = path.join(root, "node_modules", "@huggingface", "transformers");
    await mkdir(library, { recursive: true });
    // Exercise the real pipe and thread with a local encoder that echoes input lengths.
    await writeFile(path.join(library, "index.js"), `
      exports.env = {};
      exports.AutoTokenizer = { from_pretrained: () => texts => {
        if (!texts.length) throw new Error("empty batch");
        return { input_ids: { type: "int64", data: BigInt64Array.from(texts, s => BigInt(s.length)), dims: [texts.length, 1] } };
      }};
      exports.Tensor = class { constructor(type, data) { this.data = data; } };
      exports.AutoModel = { from_pretrained: () => inputs => ({ last_hidden_state: inputs.input_ids.data }) };
      exports.mean_pooling = data => ({ normalize: () => ({
        tolist: () => Array.from(data, n => Array(384).fill(Number(n) / 1e19))
      }) });
    `);
    const environment = defaultSemanticRuntimeEnvironment();
    const texts = Array.from({ length: 32 }, (_, i) => "图".repeat(4000 - i));
    const request = { mode: "passage" as const, runtime_dir: root, model_dir: root, texts };
    const { vectors } = await environment.runInference(request, SEMANTIC_QUERY_TIMEOUT_MS);
    assert.deepEqual(vectors, texts.map(text =>
      Array<number>(SEMANTIC_EMBEDDING_DIMENSIONS).fill(semanticEmbeddingInput("passage", text).length / 1e19)));
    await assert.rejects(environment.runInference({ ...request, texts: [] }, SEMANTIC_QUERY_TIMEOUT_MS),
      (error: unknown) => semanticErrorCode(error) === "inference_failed");
  });
});

void test("published constants describe the locked runtime and the model download", () => {
  assert.equal(SEMANTIC_RUNTIME.package, "@huggingface/transformers");
  assert.equal(SEMANTIC_RUNTIME.version, "3.8.1");
  assert.equal(SEMANTIC_RUNTIME.model_revision, "761b726dd34fb83930e26aab4e9ac3899aa1fa78");
  assert.equal(SEMANTIC_RUNTIME.install_command, "npm ci --ignore-scripts --omit=dev --no-audit --no-fund");
  assert.equal(SEMANTIC_DOWNLOAD_BYTES, 135_392_183);
  assert.deepEqual(SEMANTIC_MODEL_FILES.map((file: SemanticModelFile) => file.path), [
    "config.json",
    "onnx/model_quantized.onnx",
    "special_tokens_map.json",
    "tokenizer.json",
    "tokenizer_config.json",
  ]);
  assert.equal(SEMANTIC_PREPARE_TIMEOUT_MS, 600_000);
  assert.equal(SEMANTIC_QUERY_TIMEOUT_MS, 10_000);
});

void test("the model encoder keeps its asymmetric prefixes", () => {
  assert.equal(semanticEmbeddingInput("query", "review"), "query: review");
  assert.equal(semanticEmbeddingInput("passage", "review"), "passage: review");
});

void test("an unprepared cache reports the first missing resource", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const status = await inspectSemanticSearch(DOCUMENTS, { cacheRoot });
    assert.deepEqual(status, { ready: false, cache_root: cacheRoot, reason: "runtime_missing" });
  });
});

void test("preparation reports an active cache writer without mutating the cache", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const release = await acquireSemanticCacheLock(cacheRoot);
    try {
      const result = await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment: createEnvironment() });
      assert.equal(result.reason, "cache_busy");
      assert.equal(result.stage, "cache");
      assert.match(result.detail ?? "", /locked/);
    } finally {
      await release();
    }
  });
});

void test("preparation publishes reusable resources and a second call reuses them", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    const prepared = await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    assert.deepEqual(prepared, { ready: true, prepared: true, cache_root: cacheRoot });
    assert.equal(environment.installs, 1);
    assert.equal(environment.downloads, SEMANTIC_MODEL_FILES.length);
    assert.ok(environment.inferences >= 2, "passages and the self-test query are both embedded");

    const metadata = await semanticIndexMetadata(DOCUMENTS);
    const current = JSON.parse(await readFile(path.join(cacheRoot, "index", "current.json"), "utf8")) as { identity: string };
    assert.equal(current.identity, metadata.identity);
    const receipt = JSON.parse(await readFile(path.join(cacheRoot, "index", metadata.identity, "receipt.json"), "utf8")) as { ready: boolean };
    assert.equal(receipt.ready, true);

    const installs = environment.installs;
    const downloads = environment.downloads;
    const reused = await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    assert.deepEqual(reused, { ready: true, prepared: false, cache_root: cacheRoot });
    assert.equal(environment.installs, installs);
    assert.equal(environment.downloads, downloads);
    assert.deepEqual(await inspectSemanticSearch(DOCUMENTS, { cacheRoot }), { ready: true, cache_root: cacheRoot });
    assert.ok((await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment, onProgress: () => undefined })).ready);
  });
});

void test("a changed catalog publishes a new index and marks the old one stale", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    const firstDocument = DOCUMENTS[0];
    const changed: ProcedureSearchDocument[] = [
      { ...firstDocument, fields: { ...firstDocument.fields, description: ["organize existing literature and compare methods"] } },
      ...DOCUMENTS.slice(1),
    ];
    const progress: { stage: string; status: string; completed?: number; total?: number }[] = [];
    const second = await prepareSemanticSearch(changed, { cacheRoot, environment, onProgress: (event) => progress.push(event) });
    assert.equal(second.prepared, true);
    assert.ok(progress.some((event) => event.stage === "runtime" && event.status === "reused"));
    assert.ok(progress.some((event) => event.stage === "model" && event.status === "reused"));
    assert.ok(progress.some((event) => event.stage === "index" && event.status === "progress" && event.completed === DOCUMENTS.length));

    const first = await semanticIndexMetadata(DOCUMENTS);
    const next = await semanticIndexMetadata(changed);
    assert.notEqual(first.identity, next.identity);
    await readFile(path.join(cacheRoot, "index", first.identity, "vectors.json"), "utf8");
    const source = DOCUMENTS[0];
    const unprepared: ProcedureSearchDocument[] = [{ id: "unprepared", fields: { ...source.fields } }];
    assert.equal(await codeOf(() => searchSemanticDocuments(unprepared, "literature", { cacheRoot, environment })), "index_stale");
  });
});

void test("the default model downloader verifies streamed Hugging Face output", async (t) => {
  const requests = mockModelFetch(t, () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(STREAMED_CONTENT.subarray(0, 2));
      controller.enqueue(STREAMED_CONTENT.subarray(2));
      controller.close();
    },
  })));
  await withCacheRoot(async (cacheRoot) => {
    const progress: number[] = [];
    await defaultSemanticRuntimeEnvironment().downloadModelFile(cacheRoot, CONFIG_MODEL_FILE, 1_000, (bytes) => progress.push(bytes));
    assert.deepEqual(requests.map((url) => url.hostname), ["huggingface.co"]);
    assert.deepEqual(progress, [2, 5]);
    assert.deepEqual(await readFile(path.join(cacheRoot, CONFIG_MODEL_FILE.path)), STREAMED_CONTENT);
  });
});

for (const [failure, upstream] of [
  ["HTTP failure", () => new Response("unavailable", { status: 503 })],
  ["same-size digest mismatch", () => new Response(new Uint8Array([9, 9, 9, 9, 9]))],
] as const) {
  void test(`model downloads switch to GitHub Release after ${failure}`, async (t) => {
    const requests = mockModelFetch(t, (url) => url.hostname === "huggingface.co" ? upstream() : new Response(STREAMED_CONTENT));
    await withCacheRoot(async (cacheRoot) => {
      const environment = defaultSemanticRuntimeEnvironment();
      await environment.downloadModelFile(cacheRoot, CONFIG_MODEL_FILE, 1_000);
      await environment.downloadModelFile(cacheRoot, QUANTIZED_MODEL_FILE, 1_000);
      assert.deepEqual(requests.map((url) => url.hostname), ["huggingface.co", "github.com", "github.com"]);
      assert.equal(requests[1]?.pathname, `${RELEASE_PATH}config.json`);
      assert.equal(requests[2]?.pathname, `${RELEASE_PATH}model_quantized.onnx`);
      assert.deepEqual(await readFile(path.join(cacheRoot, CONFIG_MODEL_FILE.path)), STREAMED_CONTENT);
      assert.deepEqual(await readFile(path.join(cacheRoot, QUANTIZED_MODEL_FILE.path)), STREAMED_CONTENT);
    });
  });
}

void test("both download sources failing publishes no model and leaves no staging", async (t) => {
  const requests = mockModelFetch(t, (url) => new Response(null, { status: url.hostname === "huggingface.co" ? 503 : 404 }));
  await withCacheRoot(async (cacheRoot) => {
    const downloader = defaultSemanticRuntimeEnvironment();
    const outcome = await prepareSemanticSearch(DOCUMENTS, {
      cacheRoot, environment: createEnvironment({ downloadModelFile: downloader.downloadModelFile.bind(downloader) }),
    });
    assert.equal(outcome.ready, false);
    assert.equal(outcome.reason, "model_download_failed");
    assert.equal(outcome.stage, "model");
    assert.deepEqual(requests.map((url) => url.hostname), ["huggingface.co", "github.com"]);
    assert.match(outcome.detail ?? "", /Hugging Face.*503/);
    assert.match(outcome.detail ?? "", /GitHub Release.*404/);
    assert.deepEqual(await listTree(path.join(cacheRoot, "model")), []);
    assert.deepEqual(await listTree(path.join(cacheRoot, "staging")), []);
  });
});

void test("preparing another catalog leaves earlier prepared catalogs addressable", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    const other: ProcedureSearchDocument[] = DOCUMENTS.map((document) => ({
      ...document,
      fields: { ...document.fields, description: [`${document.fields.description.join(" ")} qualitative coding`] },
    }));
    await prepareSemanticSearch(other, { cacheRoot, environment });

    const original = await searchSemanticDocuments(DOCUMENTS, "literature", { cacheRoot, environment });
    assert.equal(original[0]?.id, "literature-review");
    const republished = await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    assert.deepEqual(republished, { ready: true, prepared: false, cache_root: cacheRoot });
  });
});

void test("an explicit preparation repairs a receipted but unusable cache", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    const runtimeIdentity = await semanticRuntimeIdentity();
    const runtimeDirectory = path.join(cacheRoot, "runtime", runtimeIdentity);
    await rm(path.join(runtimeDirectory, "node_modules"), { recursive: true, force: true });
    assert.equal((await inspectSemanticSearch(DOCUMENTS, { cacheRoot })).reason, "runtime_missing");

    const repaired = await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    assert.equal(repaired.ready, true);
    assert.equal(environment.installs, 2);
    assert.deepEqual(await inspectSemanticSearch(DOCUMENTS, { cacheRoot }), { ready: true, cache_root: cacheRoot });
  });
});

void test("a malformed prepared index reports a stale code rather than a raw error", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    const vectors = path.join(cacheRoot, "index", (await semanticIndexMetadata(DOCUMENTS)).identity, "vectors.json");
    const corrupt = [
      "null",
      "[]",
      JSON.stringify({ version: 1, dimensions: 384, ids: ["a"], vectors: [null] }),
      JSON.stringify({ version: 1, dimensions: 384, ids: ["a"], vectors: [[1, 2]] }),
    ];
    for (const contents of corrupt) {
      await writeFile(vectors, contents);
      const code = await codeOf(() => searchSemanticDocuments(DOCUMENTS, "literature", { cacheRoot, environment }));
      assert.equal(code, "index_stale", `unexpected code for ${contents}`);
    }
  });
});

void test("queries rank the matching candidate and leave the cache untouched", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    const before = await listTree(cacheRoot);
    const installs = environment.installs;
    const downloads = environment.downloads;

    const hits = await searchSemanticDocuments(DOCUMENTS, "please organize the literature", { cacheRoot, environment });
    assert.equal(hits[0]?.id, "literature-review");
    assert.equal(hits[0]?.score, 1);
    assert.equal(hits.length, DOCUMENTS.length);
    const patent = await searchSemanticDocuments(DOCUMENTS, "write a patent disclosure", { cacheRoot, environment });
    assert.equal(patent[0]?.id, "patent-disclosure");

    assert.deepEqual(await listTree(cacheRoot), before);
    assert.equal(environment.installs, installs);
    assert.equal(environment.downloads, downloads);
  });
});

void test("a Han query can find a cross-script task despite a shared script signal", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const titles = ["起草", "润色", "Review", "Translate"];
    const documents = titles.map((title, i) => ({
      id: String(i), fields: { ...DOCUMENTS[0].fields, title: [title] },
    }));
    // The first dimension is shared background, the second identifies the task.
    const passages = [[0.8, 0, 0.6], [0.8, 0, -0.6], [0, 1], [0, -1]];
    const environment = createEnvironment({
      runInference({ mode, texts }) {
        const vectors = texts.map((text) => {
          const signal = mode === "query" ? [0.8, 0.6] : passages[titles.findIndex(title => text.includes(title))];
          return Object.assign(new Array<number>(SEMANTIC_EMBEDDING_DIMENSIONS).fill(0), signal);
        });
        return Promise.resolve({ vectors });
      },
    });
    const options = { cacheRoot, environment };
    await prepareSemanticSearch(documents, options);
    const hits = await searchSemanticDocuments([...documents].reverse(), "评审", options);
    assert.equal(hits[0].id, "2");
    const raw = await searchSemanticDocuments(documents, "review", options);
    assert.equal(raw[0].id, "0");
    assert.deepEqual(await searchSemanticDocuments(documents, "评审", { ...options, lexicalLeaders: new Set(["0"]) }), raw);

    const small = documents.slice(0, 3);
    await prepareSemanticSearch(small, options);
    assert.deepEqual(await searchSemanticDocuments(small, "评审", options), raw.slice(0, 3));
    const repeated = [...small, { ...documents[2], id: "3" }];
    await prepareSemanticSearch(repeated, options);
    assert.deepEqual((await searchSemanticDocuments(repeated, "评审", options)).slice(0, 2), raw.slice(0, 2));
  });
});

void test("queries never install, download, or embed when resources are absent", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    assert.equal(await codeOf(() => searchSemanticDocuments(DOCUMENTS, "literature", { cacheRoot, environment })), "runtime_missing");
    assert.equal(environment.installs, 0);
    assert.equal(environment.downloads, 0);
    assert.equal(environment.inferences, 0);
    assert.deepEqual(await listTree(cacheRoot), []);
  });
});

void test("a blank query is rejected before any resource lookup", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment();
    await assert.rejects(() => searchSemanticDocuments(DOCUMENTS, "   ", { cacheRoot, environment }), TypeError);
  });
});

void test("a query that cannot finish inside its budget raises a deadline code", async () => {
  await withCacheRoot(async (cacheRoot) => {
    await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment: createEnvironment() });
    const stalled = createEnvironment({
      runInference(): Promise<{ vectors: number[][] }> {
        return new Promise<{ vectors: number[][] }>(() => undefined);
      },
    });
    const code = await codeOf(() => searchSemanticDocuments(DOCUMENTS, "literature", { cacheRoot, environment: stalled, timeoutMs: 60 }));
    assert.equal(code, "deadline_exceeded");
  });
});

void test("static inspection reports prepared runtime and model without an index", async () => {
  await withCacheRoot(async (cacheRoot) => {
    let inferences = 0;
    const environment = createEnvironment({
      runInference(): Promise<{ vectors: number[][] }> {
        inferences += 1;
        return Promise.reject(new Error("inference must not run during static inspection"));
      },
    });
    const failed = await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment });
    assert.equal(failed.ready, false);
    assert.equal(failed.reason, "inference_failed");
    assert.equal(failed.stage, "index");
    assert.match(failed.detail ?? "", /inference_failed|local semantic inference/i);
    const duringPreparation = inferences;
    assert.deepEqual(await inspectSemanticSearch(undefined, { cacheRoot }), { ready: true, cache_root: cacheRoot });
    assert.equal(inferences, duringPreparation);
    assert.equal((await inspectSemanticSearch(DOCUMENTS, { cacheRoot })).reason, "index_missing");
  });
});

void test("preparation failures report a code and publish nothing", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const installFailure = await prepareSemanticSearch(DOCUMENTS, {
      cacheRoot,
      environment: createEnvironment({
        installRuntime(): Promise<void> {
          return Promise.reject(new Error("registry unreachable"));
        },
      }),
    });
    assert.equal(installFailure.ready, false);
    assert.equal(installFailure.reason, "install_failed");
    assert.deepEqual(await listTree(path.join(cacheRoot, "runtime")), []);

    const downloadFailure = await prepareSemanticSearch(DOCUMENTS, {
      cacheRoot,
      environment: createEnvironment({
        downloadModelFile(_modelDirectory, file): Promise<void> {
          return Promise.reject(new Error(`download failed for ${file.path}`));
        },
      }),
    });
    assert.equal(downloadFailure.reason, "model_download_failed");
    assert.equal(downloadFailure.stage, "model");
    assert.match(downloadFailure.detail ?? "", /download failed/);
    assert.deepEqual(await listTree(path.join(cacheRoot, "model")), []);
  });
});

void test("a preparation that runs out of time leaves no published resources", async () => {
  await withCacheRoot(async (cacheRoot) => {
    const environment = createEnvironment({
      installRuntime(): Promise<void> {
        return new Promise<void>((resolve) => setTimeout(resolve, 150));
      },
    });
    const outcome = await prepareSemanticSearch(DOCUMENTS, { cacheRoot, environment, timeoutMs: 40 });
    assert.equal(outcome.ready, false);
    assert.equal(outcome.reason, "deadline_exceeded");
    assert.equal(outcome.stage, "runtime");
    assert.deepEqual(await listTree(path.join(cacheRoot, "runtime")), []);
    assert.deepEqual(await listTree(path.join(cacheRoot, "staging")), []);
  });
});

void test("error codes degrade to a stable vocabulary for parent fallback", () => {
  assert.equal(semanticErrorCode(new SemanticSearchError("inference_failed")), "inference_failed");
  assert.equal(semanticErrorCode("index_stale"), "index_stale");
  assert.equal(semanticErrorCode(new Error("something else")), "unknown");
  assert.equal(semanticErrorCode(undefined), "unknown");
  assert.equal(semanticErrorCode("not_a_code"), "unknown");
});

void test("the cache root follows the relocation override", () => {
  const previous = process.env.RESEARCHSPEC_SEARCH_CACHE;
  try {
    process.env.RESEARCHSPEC_SEARCH_CACHE = path.join(tmpdir(), "researchspec-search-override");
    assert.equal(semanticCacheRoot(), path.join(tmpdir(), "researchspec-search-override"));
  } finally {
    if (previous === undefined) delete process.env.RESEARCHSPEC_SEARCH_CACHE;
    else process.env.RESEARCHSPEC_SEARCH_CACHE = previous;
  }
});

void test("the encoder subprocess inherits OS variables but not the wider environment", () => {
  const root = process.env.SystemRoot;
  const temp = process.env.TEMP;
  const secret = process.env.RESEARCHSPEC_TEST_SECRET;
  try {
    process.env.SystemRoot = "C:\\Windows";
    process.env.TEMP = "C:\\Temp";
    process.env.RESEARCHSPEC_TEST_SECRET = "must-not-reach-the-encoder";
    const env = semanticWorkerEnvironment();
    assert.equal(env.SystemRoot, "C:\\Windows");
    assert.equal(env.TEMP, "C:\\Temp");
    assert.equal(env.NODE_ENV, "production");
    assert.equal(env.RESEARCHSPEC_SEMANTIC_MODEL, SEMANTIC_RUNTIME.model);
    assert.equal(env.RESEARCHSPEC_TEST_SECRET, undefined);
  } finally {
    if (root === undefined) delete process.env.SystemRoot; else process.env.SystemRoot = root;
    if (temp === undefined) delete process.env.TEMP; else process.env.TEMP = temp;
    if (secret === undefined) delete process.env.RESEARCHSPEC_TEST_SECRET; else process.env.RESEARCHSPEC_TEST_SECRET = secret;
  }
});
