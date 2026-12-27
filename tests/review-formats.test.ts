import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  captureReviewSources,
  discoverReviewSourceFiles,
  pairReviewDocuments,
  prepareReviewDocument,
  resolveManuscriptReference,
  reviewPreparationTool,
  reviewWorkspaceInstruction,
  ReviewWorkspaceV2Schema,
} from "../src/review-workspace.js";
import { ReviewAssetSchema, ReviewBlockSchema } from "../src/review-workspace/v2.js";
import { writeBaseWorkspace } from "./helpers/graph-workspace.js";

const hasPandoc = commandAvailable("pandoc");
const hasQuartoPandoc = commandAvailable("quarto");
const hasPdftotext = commandAvailable("pdftotext");
const hasPdftoppm = commandAvailable("pdftoppm");
const fixtureImage = path.resolve("harness/fixtures/green-space.png");

function commandAvailable(command: string): boolean {
  const version = command === "pdftotext" || command === "pdftoppm" ? "-v" : "--version";
  const result = spawnSync(command, [version], { stdio: "ignore" });
  return !result.error && result.status === 0;
}

async function writeFixtureImage(target: string): Promise<void> {
  await writeFile(target, await readFile(fixtureImage));
}

function reviewPdf(withBlankPage: boolean): Buffer {
  const stream = "BT /F1 12 Tf 72 700 Td (First paragraph) Tj 0 -80 Td (Second paragraph) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    withBlankPage ? "<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>" : "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${String(stream.length)} >>\nstream\n${stream}\nendstream`,
    ...(withBlankPage ? ["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>"] : []),
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += String(index + 1) + " 0 obj\n" + object + "\nendobj\n";
  });
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += "xref\n0 " + String(objects.length + 1) + "\n0000000000 65535 f \n";
  for (const offset of offsets) pdf += String(offset).padStart(10, "0") + " 00000 n \n";
  pdf += "trailer\n<< /Size " + String(objects.length + 1) + " /Root 1 0 R >>\n";
  pdf += "startxref\n" + String(xrefOffset) + "\n%%EOF\n";
  return Buffer.from(pdf, "ascii");
}

async function temporaryProject(): Promise<{ root: string; workRoot: string }> {
  const root = await mkdtemp(path.join(os.tmpdir(), "researchspec-review-formats-"));
  return { root, workRoot: path.join(root, "work", "review-workspaces") };
}

function validateBlocksAndAssets(blocks: Array<unknown>, assets: Array<unknown>): void {
  for (const block of blocks) ReviewBlockSchema.parse(block);
  for (const asset of assets) ReviewAssetSchema.parse(asset);
}

void test("installed preparation arguments deliver a retained bilingual review without a listener or local imports", async t => {
  const { root } = await temporaryProject();
  t.after(() => rm(root, { recursive: true, force: true }));
  const hint = reviewWorkspaceInstruction({ profileId: "", capabilityId: "academic-paper", selector: "procedure:academic-paper" });
  assert.ok(hint?.prepare_tool_path && hint.prepare_args);
  const entry = "first draft.md";
  await writeFile(path.join(root, entry), "One paragraph.\n\n![Figure](fig.png)\n\n![Remote](https://example.com/remote.png)");
  await writeFile(path.join(root, "zh.md"), "一段正文。\n\n![图](fig-zh.png)\n\n![远程](https://example.com/remote.png)");
  await writeFixtureImage(path.join(root, "fig.png"));
  await writeFixtureImage(path.join(root, "fig-zh.png"));
  const args = hint.prepare_args.slice(1).map(value => value === "ROOT" ? root : value === "MANUSCRIPT" ? entry : value);
  function run(...flags: string[]) {
    const result = spawnSync(process.execPath, [...args, ...flags], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout) as { workspace_path: string; blocks_path: string; session_args: string[]; warning_count: number; manuscript?: unknown };
  }
  const degraded = run();
  assert.equal(degraded.warning_count, 1);
  const inventory = run("--inspect");
  assert.equal(inventory.manuscript, undefined);
  const blocks = JSON.parse(await readFile(inventory.blocks_path, "utf8")) as { id: string }[];
  await writeFile(path.join(root, "pairs.json"), JSON.stringify({
    source_language: "en", translation_language: "zh-Hans", translation_path: "zh.md",
    rows: [{ source: blocks.map(b => b.id), translation: ["b1", "b2", "b3"] }],
  }));
  const ready = run("--alignment", "pairs.json", "--continue-from", path.relative(root, degraded.workspace_path).split(path.sep).join("/"));
  assert.notEqual(ready.workspace_path, degraded.workspace_path);
  const workspace = ReviewWorkspaceV2Schema.parse(JSON.parse(await readFile(ready.workspace_path, "utf8")));
  assert.ok(degraded.manuscript);
  assert.deepEqual(ready.manuscript, degraded.manuscript);
  assert.deepEqual(workspace.manuscript, ready.manuscript);
  assert.equal(ready.warning_count, 2);
  assert.equal(workspace.document.bilingual?.translation_language, "zh-Hans");
  assert.equal(workspace.assets.length, 2);
  assert.ok(workspace.source.files.some((file) => file.path === "fig.png"));
  assert.ok(workspace.source.files.some((file) => file.path === "fig-zh.png"));
  assert.deepEqual(workspace.items, []);
  assert.ok(ready.session_args.includes(ready.workspace_path));
  assert.ok(hint.session_tool_path && ready.session_args.includes(hint.session_tool_path));
  assert.ok(!ready.session_args.includes("--scope"));
  assert.ok(!(await readdir(path.dirname(ready.workspace_path))).includes("review-session.json"));
});

void test("preparation inherits only an explicit project-local manuscript across formats", async t => {
  const { root } = await temporaryProject();
  t.after(() => rm(root, { recursive: true, force: true }));
  const managed = await writeBaseWorkspace(root);
  const spec = path.join(managed, "specs", "manuscript.yaml");
  const original = await readFile(spec, "utf8");
  const run = (entry: string, ...flags: string[]) =>
    spawnSync(process.execPath, [reviewPreparationTool, "--entry", entry, ...flags], { cwd: root, encoding: "utf8" });
  async function prepare(entry: string, ...flags: string[]) {
    const result = run(entry, ...flags);
    assert.equal(result.status, 0, result.stderr);
    const ready = JSON.parse(result.stdout);
    const file = path.relative(root, ready.workspace_path).split(path.sep).join("/");
    const workspace = ReviewWorkspaceV2Schema.parse(JSON.parse(await readFile(ready.workspace_path, "utf8")));
    assert.deepEqual(ready.manuscript, workspace.manuscript);
    assert.equal(workspace.source.entry_path, entry);
    return { file, workspace };
  }
  await writeFile(path.join(root, "draft.md"), "One paragraph.");
  const first = await prepare("draft.md");
  const independent = await prepare("draft.md");
  assert.equal(first.workspace.manuscript?.origin, "standalone");
  assert.notDeepEqual(independent.workspace.manuscript, first.workspace.manuscript);
  assert.equal(independent.workspace.snapshot_id, first.workspace.snapshot_id);
  const bound = await prepare("draft.md", "--manuscript-spec");
  assert.deepEqual(bound.workspace.manuscript, { origin: "spec", manuscript_id: "manuscript" });
  const baseline = await readFile(path.join(root, first.file), "utf8");
  const { manuscript, ...legacy } = first.workspace;
  await writeFile(path.join(root, "workspace.json"), JSON.stringify(legacy));
  await assert.rejects(resolveManuscriptReference(root, { continueFrom: "workspace.json" }), /no manuscript identity/);
  await writeFile(path.join(root, "workspace.json"), JSON.stringify({ ...legacy, manuscript: { ...manuscript, origin: "unknown" } }));
  await assert.rejects(resolveManuscriptReference(root, { continueFrom: "workspace.json" }));
  await assert.rejects(resolveManuscriptReference(path.dirname(root), { continueFrom: path.basename(root) + "/" + first.file }));
  const files: [string, string | Buffer, string][] = [["renamed.md", "A revision.", "markdown"]];
  if (hasPandoc || hasQuartoPandoc) files.push(["main.tex", "\\documentclass{article}\\begin{document}Revision.\\end{document}", "latex"]);
  if (hasPdftotext) files.push(["delivery.pdf", reviewPdf(false), "pdf"]);
  let prior = first;
  for (const [name, content, format] of files) {
    await writeFile(path.join(root, name), content);
    const next = await prepare(name, "--continue-from", prior.file);
    assert.deepEqual(next.workspace.manuscript, first.workspace.manuscript);
    assert.equal(next.workspace.source.format, format);
    assert.notEqual(next.workspace.workspace_id, prior.workspace.workspace_id);
    prior = next;
  }
  const secondReview = await prepare("draft.md", "--continue-from", first.file);
  assert.deepEqual(secondReview.workspace.manuscript, first.workspace.manuscript);
  assert.notEqual(secondReview.workspace.workspace_id, first.workspace.workspace_id);
  assert.equal(secondReview.workspace.snapshot_id, first.workspace.snapshot_id);
  const before = await readdir(path.join(root, "work/reviews"));
  for (const flags of [["--manuscript-spec", "--continue-from", first.file], ["--continue-from", first.file, "--continue-from", bound.file],
    ["--inspect", "--manuscript-spec"], ["--context", "x.json", "--continue-from", first.file]]) {
    assert.equal(run("draft.md", ...flags).status, 1);
  }
  assert.deepEqual(await readdir(path.join(root, "work/reviews")), before);
  assert.equal(await readFile(path.join(root, first.file), "utf8"), baseline);
  assert.equal(await readFile(path.join(root, "draft.md"), "utf8"), "One paragraph.");
  assert.equal(await readFile(spec, "utf8"), original);
});

void test("identical spec IDs in separate projects cannot resolve each other's paths or invalid predecessors", async t => {
  const { root } = await temporaryProject();
  t.after(() => rm(root, { recursive: true, force: true }));
  const a = path.join(root, "a"), b = path.join(root, "b");
  await writeBaseWorkspace(a);
  await writeBaseWorkspace(b);
  for (const project of [a, b]) {
    assert.deepEqual(await resolveManuscriptReference(project, { manuscriptSpec: true }), { origin: "spec", manuscript_id: "manuscript" });
  }
  await symlink(a, path.join(b, "link"), "junction");
  for (const continueFrom of ["../a/workspace.json", path.join(a, "workspace.json"), "link/workspace.json", "missing/workspace.json"]) {
    await assert.rejects(resolveManuscriptReference(b, { continueFrom }));
  }
  const legacy = { schema_version: "2", workspace_id: "old", snapshot_id: "old", title: "Old" };
  for (const data of ["{", JSON.stringify(legacy)]) {
    await writeFile(path.join(b, "workspace.json"), data);
    await assert.rejects(resolveManuscriptReference(b, { continueFrom: "workspace.json" }));
  }
  await writeFile(path.join(b, "researchspec/specs/manuscript.yaml"), "manuscript_id: invalid..id");
  await assert.rejects(resolveManuscriptReference(b, { manuscriptSpec: true }));
});

void test("review dependency discovery uses explicit documents, sandboxed HTML, and project-local paths", async (context) => {
  if (!hasPandoc && !hasQuartoPandoc) {
    context.skip("pandoc is unavailable");
    return;
  }
  const { root } = await temporaryProject();
  try {
    await mkdir(path.join(root, "paper", "assets"), { recursive: true });
    await mkdir(path.join(root, "paper", "extras"), { recursive: true });
    await mkdir(path.join(root, "paper", "html"), { recursive: true });
    await mkdir(path.join(root, "paper", "sections"), { recursive: true });
    await mkdir(path.join(root, "researchspec"), { recursive: true });
    for (const image of ["md", "qmd", "html", "html-data", "latex", "body", "translation", "base", "extra", "unused", "root-only"]) {
      await writeFixtureImage(path.join(root, image === "root-only" ? image + ".png" : path.join("paper", "assets", image + ".png")));
    }
    await writeFixtureImage(path.join(root, "researchspec", "private.png"));
    await writeFile(path.join(root, "paper", "entry.md"), [
      "![Markdown](assets/md.png)",
      "![Root fallback](root-only.png)",
      "![Symlink](linked.png)",
      "![Managed](../researchspec/private.png)",
      "![Remote](https://example.com/remote.png)",
    ].join("\n\n"));
    await writeFile(path.join(root, "paper", "extras", "slides.qmd"), "![QMD](../assets/qmd.png)\n");
    await writeFile(path.join(root, "paper", "extras", "extra.md"), "![Extra](../assets/extra.png)\n");
    await writeFile(path.join(root, "paper", "base.md"), "![Base](assets/base.png)\n");
    await writeFile(path.join(root, "paper", "zh.md"), "![Translation](assets/translation.png)\n");
    await writeFile(path.join(root, "paper", "html", "review.html"), [
      "<h1>HTML</h1>",
      "<p><img src=\"../assets/html.png\" alt=\"visible\"></p>",
      "<p data-src=\"../assets/html-data.png\">Not an image.</p>",
      "<script>const hidden = '<img src=\"../assets/html-data.png\">';</script>",
    ].join("\n"));
    await writeFile(path.join(root, "paper", "main.tex"), [
      "\\documentclass{article}",
      "\\begin{document}",
      "\\includegraphics[width=2cm]{assets/latex}",
      "\\input{sections/body}",
      "\\end{document}",
    ].join("\n"));
    await writeFile(path.join(root, "paper", "sections", "body.tex"), "\\includegraphics{assets/body.png}\n");
    await symlink(path.join(root, "paper", "assets", "md.png"), path.join(root, "paper", "linked.png"));
    const documents = [
      { path: "paper/entry.md", format: "markdown" as const },
      { path: "paper/extras/slides.qmd", format: "quarto" as const },
      { path: "paper/extras/extra.md", format: "markdown" as const },
      { path: "paper/base.md", format: "markdown" as const },
      { path: "paper/zh.md", format: "markdown" as const },
      { path: "paper/html/review.html", format: "html" as const },
      { path: "paper/main.tex", format: "latex-project" as const },
      { path: "paper/sections/body.tex", format: "latex" as const, latexEntry: "paper/main.tex" },
    ];
    const discovered = await discoverReviewSourceFiles({ projectRoot: root, documents });
    assert.deepEqual(discovered, [
      "paper/assets/base.png",
      "paper/assets/body.png",
      "paper/assets/extra.png",
      "paper/assets/html.png",
      "paper/assets/latex.png",
      "paper/assets/md.png",
      "paper/assets/qmd.png",
      "paper/assets/translation.png",
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("preparation rejects conflicting requests, private inputs and redirected output before publishing", async t => {
  const { root } = await temporaryProject();
  t.after(() => rm(root, { recursive: true, force: true }));
  const hint = reviewWorkspaceInstruction({ profileId: "", capabilityId: "academic-paper", selector: "procedure:academic-paper" });
  const tool = hint?.prepare_tool_path;
  assert.ok(tool);
  const privateDir = path.join(root, "researchspec");
  await mkdir(privateDir);
  await writeFile(path.join(privateDir, "config.yaml"), "schema: '2'");
  await writeFile(path.join(privateDir, "state.md"), "private");
  await writeFile(path.join(root, "paper.md"), "manuscript");
  for (const flags of [["--scope", "local"], ["--base", "paper.md"], ["--source", "researchspec/state.md"], ["--source", "../paper.md"]]) {
    const result: SpawnSyncReturns<string> = spawnSync(process.execPath, [tool, "--entry", "paper.md", ...flags], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.equal((JSON.parse(result.stderr) as { event: string }).event, "review_error");
  }
  const managed = spawnSync(process.execPath, [tool, "--entry", "state.md"], { cwd: privateDir });
  assert.equal(managed.status, 1);
  await symlink(privateDir, path.join(root, "work"), "junction");
  const redirected = spawnSync(process.execPath, [tool, "--entry", "paper.md"], { cwd: root });
  assert.equal(redirected.status, 1);
  assert.deepEqual((await readdir(privateDir)).sort(), ["config.yaml", "state.md"]);
});

void test("Markdown, QMD, and plain text use frozen inputs and paired IDs distinguish two documents", async () => {
  const { root, workRoot } = await temporaryProject();
  try {
    await mkdir(path.join(root, "source"), { recursive: true });
    await mkdir(path.join(root, "translation"), { recursive: true });
    await mkdir(path.join(root, "assets"), { recursive: true });
    await writeFixtureImage(path.join(root, "assets", "figure.png"));
    await writeFixtureImage(path.join(root, "assets", "unused.png"));
    await writeFixtureImage(path.join(root, "root-only.png"));
    const manuscript = "# Source\n\nText with $x^2$ and ![figure](../assets/figure.png)\n";
    await writeFile(path.join(root, "source", "paper.md"), manuscript);
    await writeFile(path.join(root, "translation", "paper.md"), manuscript);
    const fence = String.fromCharCode(96).repeat(3);
    await writeFile(path.join(root, "paper.qmd"), [
      "# QMD preview",
      "",
      fence + "{python}",
      "#| echo: false",
      "print('not executed')",
      fence,
      "",
      "Visible paragraph.",
    ].join("\n"));
    await writeFile(path.join(root, "plain.txt"), "# Literal heading\n\nKeeps *markdown* markers.\n");
    await writeFile(path.join(root, "source", "root-fallback.md"), "![Root only](root-only.png)\n");
    const frozen = await captureReviewSources({
      projectRoot: root,
      workRoot,
      entryPath: "source/paper.md",
      sourcePaths: ["translation/paper.md", "assets/figure.png", "assets/unused.png", "root-only.png", "source/root-fallback.md", "paper.qmd", "plain.txt"],
    });

    const source = await prepareReviewDocument({ workRoot, frozen, format: "markdown" });
    const translation = await prepareReviewDocument({ workRoot, frozen, sourcePath: "translation/paper.md", format: "markdown" });
    validateBlocksAndAssets(source.blocks, source.assets);
    validateBlocksAndAssets(translation.blocks, translation.assets);
    assert.equal(source.assets.length, 1);
    assert.equal(translation.assets.length, 1);
    assert.equal(source.assets.some((asset) => asset.source_path === "assets/unused.png"), false);
    const rows = source.blocks.map((block) => {
      const counterpart = translation.blocks.find((candidate) => candidate.text === block.text && candidate.kind === block.kind);
      assert.ok(counterpart);
      return { source: [block.id], translation: [counterpart.id] };
    });
    const paired = pairReviewDocuments(source, translation, {
      source_language: "en",
      translation_language: "zh-Hans",
      translation_path: "translation/paper.md",
      rows,
    });
    assert.ok(source.assets[0]);
    assert.equal(new Set(paired.assets.map((asset) => asset.id)).size, 2);
    const translatedImage = paired.blocks.find((block) => block.source_path === "translation/paper.md" && block.kind === "image");
    assert.ok(translatedImage?.resource_id);
    assert.ok(paired.assets.some((asset) => asset.id === translatedImage.resource_id));

    const qmd = await prepareReviewDocument({ workRoot, frozen, sourcePath: "paper.qmd", format: "qmd" });
    const quarto = await prepareReviewDocument({ workRoot, frozen, sourcePath: "paper.qmd", format: "quarto" });
    assert.deepEqual(qmd.blocks, quarto.blocks);
    assert.ok(qmd.blocks.some((block) => block.kind === "code" && block.text.includes("print('not executed')")));

    const plain = await prepareReviewDocument({ workRoot, frozen, sourcePath: "plain.txt", format: "plain" });
    assert.ok(plain.blocks.some((block) => block.text.includes("# Literal heading")));
    assert.ok(plain.blocks.some((block) => block.text.includes("*markdown*")));
    const rootFallback = await prepareReviewDocument({ workRoot, frozen, sourcePath: "source/root-fallback.md", format: "markdown" });
    assert.equal(rootFallback.assets.length, 0);
    assert.ok(rootFallback.blocks.some((block) => block.kind === "raw-source" && block.note?.includes("未捕获")));
    await assert.rejects(
      prepareReviewDocument({ workRoot, frozen, sourcePath: "../outside.md", format: "markdown" }),
      /Invalid frozen review source path/,
    );
    await assert.rejects(
      prepareReviewDocument({ workRoot, frozen, sourcePath: "not-frozen.md", format: "markdown" }),
      /not in the frozen source set/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("HTML removes script content and filters unreferenced frozen images from assets", async (context) => {
  if (!hasPandoc && !hasQuartoPandoc) {
    context.skip("pandoc is unavailable");
    return;
  }
  const { root, workRoot } = await temporaryProject();
  try {
    await mkdir(path.join(root, "paper"), { recursive: true });
    await mkdir(path.join(root, "unused"), { recursive: true });
    await writeFixtureImage(path.join(root, "paper", "figure.png"));
    await writeFixtureImage(path.join(root, "unused", "unused.png"));
    await writeFixtureImage(path.join(root, "root-only.png"));
    await writeFile(path.join(root, "paper", "review.html"), [
      "<h1>Results</h1>",
      "<p>Visible <script>alert('secret')</script> text.</p>",
      "<p><img src=\"figure.png\" alt=\"Figure\"></p>",
      "<p><img src=\"root-only.png\" alt=\"Wrong base\"></p>",
    ].join(""));
    const frozen = await captureReviewSources({
      projectRoot: root,
      workRoot,
      entryPath: "paper/review.html",
      sourcePaths: ["paper/figure.png", "root-only.png", "unused/unused.png"],
    });
    const prepared = await prepareReviewDocument({ workRoot, frozen, format: "html" });
    validateBlocksAndAssets(prepared.blocks, prepared.assets);
    assert.equal(prepared.assets.length, 1);
    assert.equal(prepared.blocks.some((block) => block.text.includes("secret")), false);
    const image = prepared.blocks.find((block) => block.kind === "image");
    assert.ok(image?.resource_id);
    assert.equal(prepared.assets[0]?.id, image.resource_id);
    assert.ok(prepared.blocks.some((block) => block.kind === "raw-source" && block.note?.includes("未捕获")));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("DOCX keeps tables, math, and only images referenced by the rendered document", async (context) => {
  if (!hasPandoc && !hasQuartoPandoc) {
    context.skip("pandoc is unavailable");
    return;
  }
  const { root, workRoot } = await temporaryProject();
  try {
    await writeFixtureImage(path.join(root, "figure.png"));
    const markdown = path.join(root, "paper.md");
    const docx = path.join(root, "paper.docx");
    await writeFile(markdown, "# Results\n\n| A | B |\n|---|---|\n| one | two |\n\n$x^2$\n\n![Figure](figure.png)\n");
    const generated = hasQuartoPandoc
      ? spawnSync("quarto", ["pandoc", markdown, "--resource-path=" + root, "--output", docx], { encoding: "utf8" })
      : spawnSync("pandoc", [markdown, "--resource-path=" + root, "--output", docx], { encoding: "utf8" });
    assert.ifError(generated.error);
    assert.equal(generated.status, 0, generated.stderr);
    const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper.docx", sourcePaths: [] });
    const prepared = await prepareReviewDocument({ workRoot, frozen, format: "docx" });
    validateBlocksAndAssets(prepared.blocks, prepared.assets);
    assert.ok(prepared.blocks.some((block) => block.kind === "heading" && block.text === "Results"));
    assert.ok(prepared.blocks.some((block) => block.kind === "table-cell" && block.text === "one"));
    assert.ok(prepared.blocks.some((block) => block.kind === "formula"));
    const image = prepared.blocks.find((block) => block.kind === "image");
    assert.ok(image?.resource_id);
    assert.ok(prepared.assets.some((asset) => asset.id === image.resource_id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("PDF keeps page labels, splits text by blank lines, and embeds blank pages only by rendering", async (context) => {
  if (!hasPdftotext) {
    context.skip("pdftotext is unavailable");
    return;
  }
  const { root, workRoot } = await temporaryProject();
  try {
    await writeFile(path.join(root, "review.pdf"), reviewPdf(hasPdftoppm));
    const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "review.pdf", sourcePaths: [] });
    const prepared = await prepareReviewDocument({ workRoot, frozen, format: "pdf" });
    validateBlocksAndAssets(prepared.blocks, prepared.assets);
    const paragraphs = prepared.blocks.filter((block) => block.kind === "paragraph");
    assert.equal(paragraphs.length, 2);
    assert.ok(paragraphs[0].text.includes("First paragraph"));
    if (!hasPdftoppm) return;
    const image = prepared.blocks.find((block) => block.kind === "image");
    assert.ok(image?.resource_id);
    const asset = prepared.assets.find((item) => item.id === image.resource_id);
    assert.ok(asset);
    assert.equal(Buffer.from(asset.base64, "base64").subarray(1, 4).toString("ascii"), "PNG");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("LaTeX expands only active frozen includes and keeps non-frozen source visible as fallback", async (context) => {
  if (!hasPandoc && !hasQuartoPandoc) {
    context.skip("pandoc is unavailable");
    return;
  }
  const { root, workRoot } = await temporaryProject();
  try {
    await mkdir(path.join(root, "paper", "sections"), { recursive: true });
    await writeFixtureImage(path.join(root, "paper", "plot.png"));
    await writeFile(path.join(root, "paper", "main.tex"), [
      "\\documentclass{article}",
      "\\begin{document}",
      "\\section{Methods}",
      "\\includegraphics[width=2cm]{plot}",
      "\\input{sections/body}",
      "% \\input{../commented-out}",
      "\\input{../outside}",
      "\\end{document}",
    ].join("\n"));
    await writeFile(path.join(root, "paper", "sections", "body.tex"), "Visible included text.\n");
    await writeFile(path.join(root, "outside.tex"), "SECRET OUTSIDE TEXT\n");
    await writeFile(path.join(root, "commented-out.tex"), "SECRET COMMENTED TEXT\n");
    const discovered = await discoverReviewSourceFiles({
      projectRoot: root, documents: [{ path: "paper/main.tex", format: "latex-project" }],
    });
    const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper/main.tex", sourcePaths: ["paper/sections/body.tex", ...discovered] });
    const prepared = await prepareReviewDocument({ workRoot, frozen, format: "latex-project" });
    validateBlocksAndAssets(prepared.blocks, prepared.assets);
    assert.ok(prepared.blocks.some((block) => block.kind === "heading" && block.text === "Methods"));
    assert.ok(prepared.blocks.some((block) => block.text.includes("Visible included text")));
    assert.equal(prepared.blocks.some((block) => block.text.includes("SECRET OUTSIDE TEXT")), false);
    assert.equal(prepared.blocks.some((block) => block.text.includes("SECRET COMMENTED TEXT")), false);
    assert.ok(prepared.blocks.some((block) => block.kind === "raw-source" && block.text.includes("../outside")));
    const image = prepared.blocks.find((block) => block.kind === "image");
    assert.ok(image?.resource_id);
    assert.ok(prepared.assets.some((asset) => asset.id === image.resource_id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("LaTeX falls back to frozen source when Pandoc is unavailable", async () => {
  const { root, workRoot } = await temporaryProject();
  const previousPath = process.env.PATH;
  try {
    await writeFile(path.join(root, "paper.tex"), "\\section{Visible source}\nText remains reviewable.\n");
    const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper.tex", sourcePaths: [] });
    process.env.PATH = "";
    const prepared = await prepareReviewDocument({ workRoot, frozen, format: "latex" });
    validateBlocksAndAssets(prepared.blocks, prepared.assets);
    assert.ok(prepared.blocks.some((block) => block.kind === "raw-source" && block.text.includes("Visible source")));
    assert.ok(prepared.blocks.some((block) => block.note?.includes("Pandoc")));
  } finally {
    process.env.PATH = previousPath;
    await rm(root, { recursive: true, force: true });
  }
});
