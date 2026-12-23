import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { reviewBlocksFromPandocAst } from "./render.js";

const execFileAsync = promisify(execFile);

/** Untrusted documents may refer to other files. Only the supplied copy is readable. */
export async function readReviewPandocAst(format: "html" | "latex" | "docx", file: string): Promise<unknown> {
  const args = ["--sandbox", "-f", format, "-t", "json", path.resolve(file)];
  const options = { maxBuffer: 64 * 1024 * 1024, timeout: 30_000 };
  const { stdout } = await execFileAsync("pandoc", args, options).catch(async (error: unknown) => {
    const code = (error as { code?: string | number }).code;
    // Older Pandoc versions reject --sandbox. Never retry without the sandbox.
    if (code !== "ENOENT" && code !== 6) throw error;
    try {
      return await execFileAsync("quarto", ["pandoc", ...args], options);
    } catch (cause) {
      throw new Error("Review extraction requires Pandoc with --sandbox support (standalone or bundled with Quarto).", { cause });
    }
  });
  return JSON.parse(stdout) as unknown;
}

/** Normalize HTML already rendered on the user's host; this never runs project hooks. */
export async function reviewBlocksFromHostHtml(input: {
  htmlPath: string;
  sourcePath: string;
  imageIds?: Readonly<Record<string, string>>;
  fallbacks?: Array<{ text: string; source_path: string; note: string }>;
}) {
  return reviewBlocksFromPandocAst(await readReviewPandocAst("html", input.htmlPath), input.sourcePath, input.imageIds, input.fallbacks);
}

/** Convert LaTeX through the host Pandoc parser when no richer HTML render is available. */
export async function reviewBlocksFromHostLatex(input: {
  texPath: string;
  sourcePath: string;
  imageIds?: Readonly<Record<string, string>>;
  fallbacks?: Array<{ text: string; source_path: string; note: string }>;
}) {
  const bytes = await readFile(input.texPath);
  let source: string;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    throw new Error("Host LaTeX source is not valid UTF-8.");
  }
  const ast = await readReviewPandocAst("latex", input.texPath);
  const knownCommands = new Set(["documentclass", "usepackage", "begin", "end", "section", "subsection", "subsubsection", "paragraph", "textbf", "textit", "emph", "footnote", "cite", "citep", "citet", "ref", "label", "includegraphics", "input", "include", "caption", "item", "frac", "sqrt", "alpha", "beta", "gamma", "delta", "theta", "sum", "int", "left", "right", "mathrm", "mathbf", "text", "%"]);
  const knownEnvironments = new Set(["document", "abstract", "equation", "align", "itemize", "enumerate", "table", "tabular", "figure", "quote", "verbatim", "center"]);
  const fallbacks = [...(input.fallbacks ?? [])];
  const lines = source.split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? "";
    if ([...line.matchAll(/\\([A-Za-z@]+)\b/g)].some((match) => !knownCommands.has(match[1] ?? "")) || [...line.matchAll(/\\begin\{([^}]+)\}/g)].some((match) => !knownEnvironments.has(match[1] ?? ""))) {
      fallbacks.push({ text: line, source_path: input.sourcePath, note: "Uncertain LaTeX conversion near line " + String(index + 1) });
    }
  }
  return reviewBlocksFromPandocAst(ast, input.sourcePath, input.imageIds, fallbacks, "latex");
}
