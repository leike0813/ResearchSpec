import { readSync, writeFileSync, writeSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

export const SEMANTIC_WORKER_RESULT_PREFIX = "@researchspec-semantic-result ";
export const SEMANTIC_WORKER_ERROR_PREFIX = "@researchspec-semantic-error ";

export type SemanticWorkerMode = "passage" | "query";

export interface SemanticWorkerRequest {
  mode: SemanticWorkerMode;
  runtime_dir: string;
  model_dir: string;
  texts: readonly string[];
}

export interface SemanticWorkerResult {
  vectors: number[][];
}

interface TokenTensor {
  type: string;
  data: BigInt64Array;
  dims: number[];
}

type ModelInputs = Record<string, TokenTensor>;

interface Tokenizer {
  model_max_length: number;
  (texts: string[], options: { padding: true; truncation: true }): ModelInputs;
}

type Encoder = (inputs: ModelInputs) => Promise<{ last_hidden_state: unknown }>;

interface TokenizerData {
  model: { type: string; unk_id: number; vocab: [string, number][] };
  added_tokens: { id: number; content: string }[];
}

interface TransformersLibrary {
  env: Record<string, unknown>;
  AutoTokenizer: { from_pretrained(id: string): Promise<Tokenizer> };
  XLMRobertaTokenizer?: {
    from_pretrained(id: string): Promise<Tokenizer>;
    new (data: TokenizerData, config: unknown): {
      normalizer(text: string): string;
      pre_tokenizer(text: string): string[];
    };
  };
  AutoModel: {
    from_pretrained(id: string, options: {
      dtype: "q8"; device: "cpu"; session_options?: { intraOpNumThreads: number };
    }): Promise<Encoder>;
  };
  Tensor: new (type: string, data: BigInt64Array, dims: number[]) => TokenTensor;
  mean_pooling(hidden: unknown, mask: TokenTensor): { normalize(p: number, dim: number): { tolist(): number[][] } };
}

/**
 * The pinned multilingual encoder is asymmetric: a document embedded without the
 * passage prefix is measurably closer to unrelated queries, so both sides keep it.
 */
export function semanticEmbeddingInput(mode: SemanticWorkerMode, text: string): string {
  return `${mode}: ${text}`;
}

async function loadLibrary(request: SemanticWorkerRequest): Promise<TransformersLibrary> {
  const require = createRequire(path.join(request.runtime_dir, "package.json"));
  const namespace: unknown = await import(pathToFileURL(require.resolve("@huggingface/transformers")).href);
  const library = resolveLibrary(namespace);
  library.env.allowRemoteModels = false;
  library.env.allowLocalModels = true;
  library.env.useFSCache = false;
  library.env.localModelPath = request.model_dir;
  return library;
}

function queryTokenizer(Base: NonNullable<TransformersLibrary["XLMRobertaTokenizer"]>, text: string) {
  return class extends Base {
    constructor(data: TokenizerData, config: unknown) {
      const { model, added_tokens } = data;
      // Added tokens split the input before normalization. Keep the full trie in that case.
      if (model.type === "Unigram" && !added_tokens.some(token => text.includes(token.content))) {
        const vocab = model.vocab.slice(0, model.unk_id + 1);
        const preview = new Base({ ...data, model: { ...model, vocab } }, config);
        const chars = new Set(preview.pre_tokenizer(preview.normalizer(text)).join(""));
        const special = new Set(added_tokens.map(token => token.id));
        // Empty strings add no searchable prefix but preserve every ID and the global minimum score.
        for (const [id, entry] of model.vocab.entries()) {
          if (special.has(id)) continue;
          for (const char of entry[0]) {
            if (!chars.has(char)) {
              entry[0] = "";
              break;
            }
          }
        }
      }
      super(data, config);
    }
  };
}

async function loadTokenizer(loader: TransformersLibrary["AutoTokenizer"], modelId: string): Promise<Tokenizer> {
  const tokenizer = await loader.from_pretrained(modelId);
  tokenizer.model_max_length = Number(process.env.RESEARCHSPEC_SEMANTIC_MAX_TOKENS ?? "512");
  return tokenizer;
}

async function tokenize(request: SemanticWorkerRequest, modelId: string): Promise<ModelInputs> {
  const library = await loadLibrary(request);
  const texts = request.texts.map(text => semanticEmbeddingInput(request.mode, text));
  const Loader = request.mode === "query" && texts.length === 1 && library.XLMRobertaTokenizer
    ? queryTokenizer(library.XLMRobertaTokenizer, texts[0])
    : library.AutoTokenizer;
  const tokenizer = await loadTokenizer(Loader, modelId);
  const inputs = tokenizer(texts, { padding: true, truncation: true });
  // Only the typed data and shape can cross the thread boundary, not native tensors.
  return Object.fromEntries(Object.entries(inputs).map(([key, { type, data, dims }]) => [key, { type, data, dims }]));
}

async function loadEncoder(request: SemanticWorkerRequest, modelId: string) {
  const library = await loadLibrary(request);
  const model = await library.AutoModel.from_pretrained(modelId, {
    dtype: "q8",
    device: "cpu",
    // A single query needs little compute. Index batches benefit from the full CPU pool.
    ...(request.mode === "query" ? { session_options: { intraOpNumThreads: 1 } } : {}),
  });
  return { library, model };
}

type LoadedEncoder = Awaited<ReturnType<typeof loadEncoder>>;

async function encode({ library, model }: LoadedEncoder, inputs: ModelInputs): Promise<SemanticWorkerResult> {
  const output = await model(inputs);
  return { vectors: library.mean_pooling(output.last_hidden_state, inputs.attention_mask).normalize(2, -1).tolist() };
}

async function embed(request: SemanticWorkerRequest, modelId: string) {
  const worker = new Worker(new URL(import.meta.url), { workerData: request });
  const tokens = new Promise<ModelInputs>((resolve, reject) => {
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.once("exit", () => reject(new Error("Tokenizer exited without a result.")));
  });
  try {
    const [inputs, encoder] = await Promise.all([tokens, loadEncoder(request, modelId)]);
    for (const [key, { type, data, dims }] of Object.entries(inputs)) {
      inputs[key] = new encoder.library.Tensor(type, data, dims);
    }
    return { encoder, result: await encode(encoder, inputs) };
  } finally {
    await worker.terminate();
  }
}

// The first request's pruned vocabulary is not valid for any other input.
async function retainEncoder(endpoint: string, encoder: LoadedEncoder, modelId: string): Promise<void> {
  const { listenForQueries } = await import("./semantic-session.js");
  let tokenizer: Promise<Tokenizer>;
  const server = await listenForQueries(endpoint, async text => {
    const full = await tokenizer;
    return encode(encoder, full([semanticEmbeddingInput("query", text)], { padding: true, truncation: true }));
  });
  if (server) {
    tokenizer = loadTokenizer(encoder.library.AutoTokenizer, modelId);
    void tokenizer.catch(() => server.close());
    server.once("close", () => process.exit(0));
  }
}

function resolveLibrary(namespace: unknown): TransformersLibrary {
  if (isLibrary(namespace)) return namespace;
  if (typeof namespace === "object" && namespace !== null) {
    const fallback = (namespace as { default?: unknown }).default;
    if (isLibrary(fallback)) return fallback;
  }
  throw new Error("The installed Transformers runtime does not expose the expected encoder.");
}

function isLibrary(value: unknown): value is TransformersLibrary {
  return typeof value === "object" && value !== null && "env" in value && "AutoModel" in value
    && "AutoTokenizer" in value && "Tensor" in value && "mean_pooling" in value;
}

// Sandboxes may reject socket-backed stdio streams. The inherited descriptors
// can be nonblocking, so retry only the unfinished bytes under the parent's deadline.
async function pipeIO(operation: () => number): Promise<number> {
  for (;;) {
    try {
      return operation();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EAGAIN") throw error;
      await delay(1);
    }
  }
}

async function main(modelId: string): Promise<void> {
  const chunks: Buffer[] = [];
  for (;;) {
    const chunk = Buffer.allocUnsafe(64 * 1024);
    const size = await pipeIO(() => readSync(0, chunk));
    if (!size) break;
    chunks.push(chunk.subarray(0, size));
  }
  const request = JSON.parse(Buffer.concat(chunks).toString("utf8")) as SemanticWorkerRequest;
  const { encoder, result } = await embed(request, modelId);
  const endpoint = process.argv[2];
  if (endpoint && request.mode === "query") await retainEncoder(endpoint, encoder, modelId);
  const bytes = Buffer.from(`${SEMANTIC_WORKER_RESULT_PREFIX}${JSON.stringify(result)}\n`);
  let offset = 0;
  while (offset < bytes.length) offset += await pipeIO(() => writeSync(1, bytes, offset));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const modelId = process.env.RESEARCHSPEC_SEMANTIC_MODEL ?? "Xenova/multilingual-e5-small";
  if (isMainThread) {
    main(modelId).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      writeFileSync(2, `${SEMANTIC_WORKER_ERROR_PREFIX}${message}\n`);
      process.exitCode = 1;
    });
  } else {
    parentPort?.postMessage(await tokenize(workerData as SemanticWorkerRequest, modelId));
  }
}
