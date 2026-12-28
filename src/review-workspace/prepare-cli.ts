import { existsSync } from "node:fs";
import { readFile, realpath, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";

import { AnnotationSetCandidateSchema } from "../core/contracts/annotation.js";
import { resolveBoundaryPath } from "../core/runtime/boundary-path.js";
import { annotationCandidateReviewWorkspaceV2, paperHumanizerComparisonReviewWorkspaceV2, paperHumanizerReviewWorkspaceV2, PaperHumanizerPlanSchema } from "./adapters.js";
import { discoverReviewSourceFiles, prepareReviewDocument, type ReviewDocumentFormat, type ReviewSourceDocument } from "./formats.js";
import { prepareRound, roundSummary } from "./rounds.js";
import { checkPdfBudget, deliverPdf, frozenPageImages } from "./pdf-delivery.js";
import { materializeImageEvidencePack } from "./image-evidence.js";
import { reviewSessionTool, reviewTemplate } from "./instructions.js";
import { assembleReviewWorkspace, captureReviewSources, compareReviewSources, pairReviewDocuments, readFrozenSource, resolveManuscriptReference } from "./prepare.js";
import { prepareWorkbench } from "./prepare-workbench.js";
import { ReviewAlignmentSchema, ReviewDocumentFormatSchema, ReviewTextFormatSchema, ReviewItemLocationSchema, ReviewWorkspaceResultV2Schema, type ReviewBlock } from "./v2.js";

const extensions: Record<string, ReviewDocumentFormat> = {
  ".md": "markdown", ".markdown": "markdown", ".txt": "plain", ".qmd": "quarto",
  ".tex": "latex", ".html": "html", ".htm": "html", ".docx": "docx", ".pdf": "pdf",
};

const string = { type: "string" } as const;
const options = {
  "project-root": string, entry: string, title: string, format: string,
  "manuscript-spec": { type: "boolean" }, "continue-from": string,
  source: { type: "string", multiple: true }, inspect: { type: "boolean" },
  alignment: string, candidate: string, plan: string, base: string, locations: string,
  "start-series": { type: "boolean" }, "round-from": string, "round-summary": string,
  submission: { type: "string", multiple: true }, responses: string,
  "linked-pdf": string, "pdf-text": { type: "boolean" },
  "image-evidence": string,
  context: string, help: { type: "boolean" },
} as const;

const help = {
  usage: "node <prepare_tool_path> --entry FILE [--project-root ROOT] [--title TITLE] [--source FILE ...]",
  paths: "Use project-relative paths with / under ROOT (default current directory). Generic review captures referenced local images automatically. Pass included documents and Revision Master images via --source. No directory scan, download or network listener.",
  formats: ReviewDocumentFormatSchema.options, extensions,
  modes: {
    "--start-series": "Explicitly start an independent review series. Explain that subsequent editions expose prior feedback excerpts to link holders.",
    "--round-from FILE": "Continue from the current workspace.json. Repeat --submission UUID in receipt order for ALL current edition results. Optional --responses FILE contains coordinator responses. Preserve unsent drafts before publishing.",
    "--round-summary FILE": "Read a retained series workspace instead of --entry. Repeat --submission UUID in order. Returns changed feedback and an open issue index.",
    "--manuscript-spec": "Bind the current project manuscript specification explicitly. Otherwise a new independent manuscript is assigned by default.",
    "--continue-from FILE": "Reuse the manuscript of a retained project-relative workspace.json after renaming, revising, converting or starting a separate review. Excludes --manuscript-spec. Neither option applies to --inspect or --context.",
    "--format FORMAT": "Override extension detection. Use latex-project for a multi-file TeX entry.",
    "--linked-pdf FILE": "For plain LaTeX review only. Explicitly confirm this existing PDF corresponds to the entry. No compilation or file-name inference.",
    "--pdf-text": "For PDF input prefer extracted paragraphs. Bilingual alignment and inspection always use these blocks.",
    "--image-evidence FILE": "Generate Agent-friendly annotated overview, per-comment ROI crops, manifest.json and summary.md beside a validated v2 result JSON.",
    "--inspect": "Write block identities and text to a local inventory for checking locations or bilingual groups. No workspace.",
    "--alignment FILE": "JSON with source_language, translation_language, translation_path and ordered rows. Use original IDs from each document.",
    "--candidate FILE": "Existing annotation-set.v1 JSON for this text manuscript.",
    "--plan FILE [--base FILE]": "Paper-humanizer plan JSON for a text manuscript. Include a verified base of the same format for comparison.",
    "--locations FILE": "JSON array of {item_id,block_id,start,end} for --candidate or --plan. Use UTF-16 offsets.",
    "--context FILE": "Revision Master context JSON and a text manuscript. ROOT is the task with revision-master.db. Requires Python 3.",
  },
  alignment_example: { source_language: "en", translation_language: "zh-Hans", translation_path: "zh.md", rows: [{ source: ["b1"], translation: ["b1"] }] },
  text_formats: ReviewTextFormatSchema.options,
  output: "review_prepared returns workspace_path, asset_path, session_args and warnings. Generic review also returns manuscript. Retain that reference and the project-relative workspace path. --inspect returns blocks_path. On failure read review_error on stderr.",
  prerequisites: "HTML, DOCX and LaTeX use sandboxed Pandoc or Quarto. Original PDF pages use local pdfinfo, pdftotext and pdftoppm.",
  next: "Choose local|trusted LAN once for the first task grant, then run session_args with --scope local|lan [--address IPV4] [--wait]. Generic LAN only: offer --discussion on|off (default off). Explain unencrypted HTTP, access to future drafts and submissions, and that enabling discussion lets link holders ask, read answers, propose edits for separate host confirmation and spend model quota. Reuse --session ID with --resume, --publish (with --workspace and --asset), --wait-discussion (when review_ready.discussion is true) or --wait-once [--after CURSOR], or --revoke without selecting the network again.",
};

function argumentsForReview() {
  const { values, tokens } = parseArgs({ options, tokens: true });
  const seen = new Set<string>();
  for (const token of tokens) {
    if (token.kind !== "option") continue;
    if (seen.has(token.name) && !["source", "submission"].includes(token.name)) throw new Error("Repeated option: --" + token.name);
    if (token.value !== undefined && !token.value.trim()) throw new Error("Empty option: --" + token.name);
    seen.add(token.name);
  }
  if (values.help) return null;
  const summary = values["round-summary"];
  const imageEvidence = values["image-evidence"];
  const parent = values["round-from"];
  if (imageEvidence && [...seen].some(key => !["project-root", "image-evidence"].includes(key)))
    throw new Error("--image-evidence only accepts --project-root.");
  if (summary && [...seen].some(key => !["project-root", "round-summary", "submission"].includes(key)))
    throw new Error("--round-summary only accepts --project-root and --submission.");
  if ((parent && (values["start-series"] || values["continue-from"] || values["manuscript-spec"])) ||
      (!parent && (values.responses || (values.submission && !summary))) ||
      ((parent || values["start-series"]) && (values.context || values.inspect)))
    throw new Error("Conflicting review series options.");
  if (!summary && !imageEvidence && !values.entry) throw new Error(help.usage);
  const { candidate, plan, base, locations, context, inspect, alignment, format } = values;
  if ([candidate, plan, context, inspect].filter(Boolean).length > 1
    || ((context || inspect) && (values["manuscript-spec"] || values["continue-from"]))
    || (base && !plan) || (locations && !candidate && !plan)
    || (alignment && (base || inspect || context)) || (context && format)) {
    throw new Error("Conflicting preparation options. See --help for supported modes.");
  }
  return { ...values, entry: values.entry ?? "" };
}

type Options = NonNullable<ReturnType<typeof argumentsForReview>>;

function documentFormat(file: string, format?: string) {
  const inferred = format ?? extensions[path.extname(file).toLowerCase()];
  if (!inferred) throw new Error("Unknown manuscript extension. Supply --format for " + file);
  return ReviewDocumentFormatSchema.parse(inferred);
}

function diagnostics(blocks: ReviewBlock[], pdfWarning?: string) {
  const warnings = blocks.filter(b => b.kind === "raw-source" || (b.kind === "formula" && !b.mathml)
    || (b.kind === "image" && b.note !== null)
    || (b.kind === "paragraph" && !b.text && b.note));
  if (pdfWarning && blocks.length) warnings.unshift({ ...blocks[0], note: pdfWarning });
  return {
    block_count: blocks.length, warning_count: warnings.length,
    warnings: warnings.slice(0, 20).map(b => ({ block_id: b.id, path: b.source_path, kind: b.kind, reason: b.note?.slice(0, 240) })),
  };
}

async function prepare(args: Options) {
  const projectRoot = await realpath(args["project-root"] ?? ".");
  for (let dir = projectRoot; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (path.basename(dir) === "researchspec" && existsSync(path.join(dir, "config.yaml"))) {
      throw new Error("Choose the project or task root outside researchspec/.");
    }
  }
  const { absolutePath: workRoot } = await resolveBoundaryPath(projectRoot, args.context ? "reviews" : "work/reviews");
  async function localFile(file: string) {
    return (await resolveBoundaryPath(projectRoot, file.replace(/^\.\//, ""), "consume-input")).relativePath;
  }
  async function json(file: string): Promise<unknown> {
    return JSON.parse(await readFile(path.join(projectRoot, await localFile(file)), "utf8"));
  }

  if (args["image-evidence"]) {
    const resultRel = await localFile(args["image-evidence"]);
    const resultAbs = path.join(projectRoot, resultRel);
    const parsed = ReviewWorkspaceResultV2Schema.parse(JSON.parse(await readFile(resultAbs, "utf8")) as unknown);
    const resultDir = path.dirname(resultAbs);
    const outputDir = path.join(resultDir, `${path.basename(resultAbs, ".json")}.image-evidence`);
    await resolveBoundaryPath(projectRoot, path.relative(projectRoot, outputDir).split(path.sep).join("/"));
    const pdfImages = parsed.workspace.document.pdf
      ? await frozenPageImages(projectRoot, resultDir, parsed.workspace).catch(() => undefined)
      : undefined;
    const pack = await materializeImageEvidencePack({ result: parsed, outputDir, pdfImages });
    return {
      event: "review_image_evidence",
      manifest_path: pack?.manifestPath ?? null,
      summary_path: pack?.summaryPath ?? null,
      figure_count: pack?.digest.figure_count ?? 0,
      comment_count: pack?.digest.comment_count ?? 0,
      rasterizer: pack?.digest.rasterizer ?? "none",
    };
  }
  if (args["round-summary"]) return roundSummary(projectRoot, path.join(projectRoot, await localFile(args["round-summary"])), args.submission ?? []);
  const parent = args["round-from"] && await localFile(args["round-from"]);
  const entryPath = await localFile(args.entry);
  const format = documentFormat(entryPath, args.format);
  const linked = args["linked-pdf"] && await localFile(args["linked-pdf"]);
  if (linked && (!(format === "latex" || format === "latex-project") || linked === entryPath ||
      documentFormat(linked) !== "pdf" || args.alignment || args.candidate || args.plan || args.context || args.inspect))
    throw new Error("--linked-pdf requires a separate confirmed PDF and plain LaTeX review.");
  if (args["pdf-text"] && format !== "pdf") throw new Error("--pdf-text requires PDF input.");
  const title = args.title ?? path.basename(entryPath);
  const sourcePaths: string[] = linked ? [linked] : [];
  for (const file of args.source ?? []) sourcePaths.push(await localFile(file));
  if (args.context) {
    if (format === "docx" || format === "pdf") throw new Error("Revision Master needs a text manuscript. Use a text export of the original.");
    const contextPath = path.join(projectRoot, await localFile(args.context));
    const dbPath = path.join(projectRoot, await localFile("revision-master.db"));
    const result = await prepareWorkbench({ projectRoot, workRoot, entryPath, sourcePaths, title, contextPath, dbPath });
    const blocks = result.workspace.documents.flatMap(doc => doc.blocks);
    return { ...ready(result.workspacePath, result.assetPath), adapter: "review-response",
      offline_path: result.htmlPath, stage: result.workspace.context.stage,
      unresolved_count: result.workspace.unresolved.length, ...diagnostics(blocks) };
  }

  const manuscriptRef = await resolveManuscriptReference(projectRoot, {
    manuscriptSpec: args["manuscript-spec"], continueFrom: parent || args["continue-from"]?.replace(/^\.\//, ""),
  });
  const candidate = args.candidate ? AnnotationSetCandidateSchema.parse(await json(args.candidate)) : undefined;
  const plan = args.plan ? PaperHumanizerPlanSchema.parse(await json(args.plan)) : undefined;
  const itemLocations = args.locations ? z.array(ReviewItemLocationSchema).parse(await json(args.locations)) : undefined;
  const alignment = args.alignment ? ReviewAlignmentSchema.parse(await json(args.alignment)) : undefined;
  if (alignment) {
    alignment.translation_path = await localFile(alignment.translation_path);
    sourcePaths.push(alignment.translation_path);
  }
  const base = args.base ? await localFile(args.base) : undefined;
  if (base) {
    const baseFormat = documentFormat(base);
    if (baseFormat !== (format === "qmd" ? "quarto" : format === "latex-project" ? "latex" : format)) {
      throw new Error("Comparison requires a base and candidate in the same manuscript format.");
    }
    sourcePaths.push(base);
  }
  const documents: ReviewSourceDocument[] = [{ path: entryPath, format }];
  for (const file of sourcePaths) {
    const sourceFormat = extensions[path.extname(file).toLowerCase()];
    const included = sourceFormat === "latex" && (format === "latex" || format === "latex-project") && file !== base && file !== alignment?.translation_path;
    if (sourceFormat) documents.push({ path: file, format: sourceFormat, latexEntry: included ? entryPath : undefined });
  }
  sourcePaths.push(...await discoverReviewSourceFiles({ projectRoot, documents }));
  const typedFormat = (plan || candidate) ? ReviewTextFormatSchema.parse(format === "qmd" ? "quarto" : format) : undefined;
  const frozen = await captureReviewSources({ projectRoot, workRoot, entryPath, sourcePaths });
  const dir = path.join(workRoot, frozen.workspace_id);
  const render = (sourcePath: string, kind: ReviewDocumentFormat) => prepareReviewDocument({ workRoot, frozen, sourcePath, format: kind,
    reflowPdf: Boolean(alignment || args.inspect || args["pdf-text"]) });
  const original = await render(entryPath, format);
  if (original.pdfWarning) frozen.capture_limitations.push(original.pdfWarning);
  if (args.inspect) {
    const inventory = path.join(dir, "blocks.json");
    await writeFile(inventory, JSON.stringify(original.blocks.map(({ id, kind, text, flow }) => ({ id, kind, text, flow }))), { flag: "wx" });
    return { event: "review_inspected", blocks_path: inventory, ...diagnostics(original.blocks) };
  }
  const pages = linked ? await render(linked, "pdf") : original;
  if (linked && !pages.pdf) throw new Error((pages.pdfWarning ?? "Cannot render the linked PDF.") + " Review the files separately.");
  const doc = linked ? { ...original, blocks: [...original.blocks, ...pages.blocks], pdf: pages.pdf }
    : alignment ? pairReviewDocuments(original, await render(alignment.translation_path, documentFormat(alignment.translation_path)), alignment) : original;

  async function project() {
    if (!typedFormat) return assembleReviewWorkspace({ frozen, manuscriptRef, format, title, adapter: "annotation-intake", ...doc });
    const manuscript = async (file: string) => ({
      path: file, format: typedFormat,
      content: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await readFrozenSource(workRoot, frozen.workspace_id, file)),
    });
    const input = { ...doc, frozen, manuscriptRef, workspaceId: frozen.workspace_id, title, manuscript: await manuscript(entryPath), itemLocations };
    if (candidate) return annotationCandidateReviewWorkspaceV2({ ...input, candidate });
    if (!plan) throw new Error("Expected a humanization plan.");
    if (!base) return paperHumanizerReviewWorkspaceV2({ ...input, plan });
    const before = await render(base, format);
    const assets = [...new Map([...before.assets, ...doc.assets].map(asset => [asset.id, asset])).values()];
    return paperHumanizerComparisonReviewWorkspaceV2({ ...input, plan, assets, base: await manuscript(base), baseBlocks: before.blocks });
  }

  const prepared = await project();
  const workspace = parent || args["start-series"] ? await prepareRound(projectRoot, prepared, {
    parent: parent && path.join(projectRoot, parent), baseline: args["continue-from"],
    submissions: args.submission, responses: args.responses ? await json(args.responses) : undefined,
  }) : prepared;
  if ((await compareReviewSources(projectRoot, frozen)).length) throw new Error("Manuscript sources changed during preparation. Retry with current files.");
  const workspacePath = path.join(dir, "workspace.json");
  await stat(reviewTemplate);
  const output = ready(workspacePath, reviewTemplate);
  const serialized = JSON.stringify(workspace);
  if (format === "pdf" || linked || alignment?.translation_path.toLowerCase().endsWith(".pdf")) checkPdfBudget(serialized);
  if (workspace.round && Buffer.byteLength(serialized) > 56 * 1024 * 1024) throw new Error("Review edition too large. Reduce the frozen material.");
  const offline_path = workspace.document.pdf && pages.pdfImages
    ? await deliverPdf(dir, reviewTemplate, workspace, pages.pdfImages) : undefined;
  await writeFile(workspacePath, serialized + "\n", { flag: "wx" });
  const round = workspace.round;
  return { ...output, ...(round && { series_id: round.series_id, edition_id: round.edition_id, ordinal: round.ordinal,
    feedback_count: round.issues.length, missing_evidence: round.issues.filter(i => i.response?.missing).map(i => i.issue_id) }),
    offline_path, manuscript: workspace.manuscript, adapter: workspace.adapter, format: workspace.source.format, item_count: workspace.items.length, ...diagnostics(workspace.document.blocks, original.pdfWarning) };

  function ready(workspacePath: string, assetPath: string) {
    return { event: "review_prepared", workspace_path: workspacePath, asset_path: assetPath,
      session_args: ["node", reviewSessionTool, "--project-root", projectRoot, "--workspace", workspacePath, "--asset", assetPath] };
  }
}

try {
  const args = argumentsForReview();
  process.stdout.write(JSON.stringify(args ? await prepare(args) : help) + "\n");
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(JSON.stringify({ event: "review_error", code: (error as NodeJS.ErrnoException).code ?? "review_preparation_failed", error: message.slice(0, 1200) }) + "\n");
  process.exitCode = 1;
}
