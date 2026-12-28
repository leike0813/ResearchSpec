import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  ReviewBlockSchema,
  ReviewAnchorSchema,
  ReviewImageAnchorSchema,
  ReviewImageMarkSchema,
  ReviewTextOrWholeAnchorSchema,
  ReviewWorkspaceResultV2Schema,
  ReviewWorkspaceV2Schema,
  assembleReviewWorkspace,
  annotationCandidateReviewWorkspaceV2,
  captureReviewSources,
  compareReviewSources,
  createReviewWorkspaceResultV2,
  describeSpatialRegion,
  extractOverlappingPdfText,
  inspectReviewHandoff,
  materializeImageEvidencePack,
  parseImageDimensions,
  paperHumanizerReviewWorkspaceV2,
  paperHumanizerComparisonReviewWorkspaceV2,
  pdfContractErrors,
  pdfSpanError,
  prepareRenderedImages,
  reviewBlocksFromMarkdown,
  reviewBlocksFromPandocAst,
  reviewBlocksFromHostLatex,
  reviewBlocksFromHostHtml,
  reviewResponseReviewWorkspaceV2,
  validateFlowTextAnchorSpan,
  validateReviewTextAnchorSpan,
  validateReviewResultAgainstWorkspace,
  RevisionMasterFeedbackSchema,
} from "../src/review-workspace.js";
import { discussionContext } from "../src/review-workspace/discussion-target.js";
import { buildTextAnchorSpan, checkTextAnchorSpan, type SpanBlock } from "../src/review-workspace/flow-span.js";
import type { PdfDocument } from "../src/review-workspace/pdf-contract.js";

void test("frozen source capture compares included files and images without changing originals", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "researchspec-review-"));
  const workRoot = path.join(root, "work", "review-workspaces");
  await mkdir(path.join(root, "paper", "figures"), { recursive: true });
  await writeFile(path.join(root, "paper", "main.tex"), "\\input{section}\n");
  await writeFile(path.join(root, "paper", "section.tex"), "Original text\n");
  await writeFile(path.join(root, "paper", "figures", "plot.png"), Buffer.from([137, 80, 78, 71]));
  const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper/main.tex", sourcePaths: ["paper/section.tex", "paper/figures/plot.png"] });
  assert.equal(frozen.files.length, 3);
  assert.deepEqual(await compareReviewSources(root, frozen), []);
  assert.equal(await readFile(path.join(root, "paper", "section.tex"), "utf8"), "Original text\n");
  await writeFile(path.join(root, "paper", "section.tex"), "Changed text\n");
  assert.deepEqual(await compareReviewSources(root, frozen), [{ path: "paper/section.tex", status: "changed" }]);
  await writeFile(path.join(root, "paper", "figures", "plot.png"), Buffer.from([1, 2, 3]));
  assert.equal((await compareReviewSources(root, frozen)).find((item) => item.path.endsWith("plot.png"))?.status, "changed");
  await unlink(path.join(root, "paper", "main.tex"));
  assert.equal((await compareReviewSources(root, frozen)).find((item) => item.path.endsWith("main.tex"))?.status, "missing");
});

void test("v2 result is a complete frozen snapshot with zero Agent items and checked anchors", () => {
  const content = "# Intro\n\nUnicode 雪 and $x^2$.\n";
  const blocks = reviewBlocksFromMarkdown(content, "paper.md");
  const workspace = assembleReviewWorkspace({
    frozen: { workspace_id: "round-one", entry_path: "paper.md", files: [{ path: "paper.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown", adapter: "annotation-intake", title: "Review", blocks,
  });
  assert.equal(workspace.items.length, 0);
  const paragraph = blocks.find((item) => item.text.includes("Unicode"));
  assert.ok(paragraph);
  const start = paragraph.text.indexOf("雪");
  const result = createReviewWorkspaceResultV2({
    workspace, revision: 1, exportedAt: "2026-09-29T10:00:00+08:00",
    comments: [{ comment_id: "C1", origin: "user", body: "Check this", anchor: { kind: "text", snapshot_id: workspace.snapshot_id, block_id: paragraph.id, start, end: start + 1, exact_quote: "雪", prefix: "Unicode ", suffix: " and" } }],
  });
  assert.deepEqual(result.decisions, []);
  assert.equal(validateReviewResultAgainstWorkspace(result, workspace).comments[0]?.body, "Check this");
  assert.equal(ReviewWorkspaceResultV2Schema.safeParse({ ...result, snapshot_id: "other" }).success, false);
  assert.equal(ReviewWorkspaceResultV2Schema.safeParse({ ...result, comments: [{ ...result.comments[0], anchor: { ...result.comments[0]?.anchor, exact_quote: "wrong" } }] }).success, false);
  assert.equal(ReviewWorkspaceResultV2Schema.safeParse({ ...result, schema_version: "1" }).success, false);
  assert.equal(ReviewWorkspaceV2Schema.safeParse({ ...workspace, document: { blocks: [blocks[0], blocks[0]] } }).success, false);
  assert.equal(ReviewWorkspaceV2Schema.safeParse({ ...workspace, assets: [{ id: "missing", mime: "image/png", base64: "aGVsbG8=", source_path: "paper.md" }], document: { blocks: [{ ...blocks[0], kind: "image", resource_id: "other" }] } }).success, false);
});

void test("v2 image anchors carry normalized point, rectangle, arrow, and freehand marks while Revision Master keeps text and whole anchors", () => {
  const text = "Figure note\n\n![Plot](plot.png)\n";
  const blocks = reviewBlocksFromMarkdown(text, "paper.md", { "plot.png": "plot" });
  const image = blocks.find((block) => block.kind === "image" && block.resource_id === "plot");
  assert.ok(image);
  assert.ok(image.resource_id);
  const workspace = assembleReviewWorkspace({
    frozen: { workspace_id: "image-marks", entry_path: "paper.md", files: [{ path: "paper.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown", adapter: "annotation-intake", title: "Image review", blocks,
    assets: [{ id: "plot", mime: "image/png", base64: "aGVsbG8=", source_path: "paper.md" }],
  });
  const context = { kind: "image" as const, snapshot_id: workspace.snapshot_id, block_id: image.id, exact_quote: image.text, prefix: "", suffix: "", resource_id: image.resource_id };
  const marks = [
    { kind: "point" as const, x: 0.25, y: 0.5 },
    { kind: "rectangle" as const, x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
    { kind: "arrow" as const, from: { x: 0.1, y: 0.1 }, to: { x: 0.9, y: 0.8 } },
    { kind: "freehand" as const, points: [{ x: 0.1, y: 0.2 }, { x: 0.2, y: 0.3 }, { x: 0.35, y: 0.25 }] },
  ];
  const comments = marks.map((mark, index) => ({ comment_id: `U${String(index + 1)}`, origin: "user" as const, body: `Mark ${String(index + 1)}`, anchor: ReviewImageAnchorSchema.parse({ ...context, mark }) }));
  const result = createReviewWorkspaceResultV2({ workspace, revision: 1, exportedAt: "2026-09-29T10:00:00+08:00", comments });
  const validated = validateReviewResultAgainstWorkspace(result, workspace);
  assert.deepEqual(validated.comments.map((comment) => comment.anchor.kind === "image" ? comment.anchor.mark.kind : "not-image"), ["point", "rectangle", "arrow", "freehand"]);
  const first = validated.comments[0];
  assert.ok(first?.anchor.kind === "image");
  assert.equal(ReviewAnchorSchema.safeParse(comments[0]?.anchor).success, true);
  assert.equal(ReviewTextOrWholeAnchorSchema.safeParse(comments[0]?.anchor).success, false);
  assert.equal(RevisionMasterFeedbackSchema.safeParse({
    dispositions: [], annotations: [{ feedback_id: "F1", scope_id: "round", target_id: "comment:A", note: "Image", anchor: comments[0]?.anchor }],
    confirmations: [], seen: [], focus_requests: [], overall_note: [],
  }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "freehand", points: [{ x: 0.2, y: 0.2 }, { x: 0.2, y: 0.2 }] }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "freehand", points: [{ x: 0.2, y: 0.2 }] }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "rectangle", x: 0.8, y: 0.1, width: 0.3, height: 0.2 }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "arrow", from: { x: 0.2, y: 0.2 }, to: { x: 0.2, y: 0.2 } }).success, false);
  assert.equal(ReviewWorkspaceResultV2Schema.safeParse({ ...result, comments: [{ ...first, anchor: { ...first.anchor, block_id: blocks[0]?.id } }] }).success, false);
});

void test("manuscript references are strict, independent of content and optional for retained v2", () => {
  const input = {
    frozen: { workspace_id: "first", entry_path: "a.md", files: [{ path: "a.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown" as const, adapter: "annotation-intake" as const, title: "Same title", blocks: reviewBlocksFromMarkdown("Text", "a.md"),
  };
  const first = assembleReviewWorkspace(input);
  const other = assembleReviewWorkspace({ ...input, frozen: { ...input.frozen, workspace_id: "second" } });
  assert.equal(first.manuscript?.origin, "standalone");
  assert.notDeepEqual(first.manuscript, other.manuscript);
  assert.equal(first.snapshot_id, other.snapshot_id);
  const { manuscript, ...legacy } = first;
  const result = (workspace: typeof first) => createReviewWorkspaceResultV2({ workspace, revision: 1, exportedAt: new Date().toISOString() });
  assert.deepEqual(validateReviewResultAgainstWorkspace(result(legacy), legacy).workspace, legacy);
  assert.throws(() => validateReviewResultAgainstWorkspace(result(other), first));
  assert.throws(() => validateReviewResultAgainstWorkspace(result(legacy), first));
  const spec = { origin: "spec", manuscript_id: "Thesis_1." + "x".repeat(130) };
  assert.deepEqual(ReviewWorkspaceV2Schema.parse({ ...first, manuscript: spec }).manuscript, spec);
  for (const bad of [null, {}, { ...spec, origin: "file" }, { ...spec, project: "external" },
    { ...spec, manuscript_id: "a..b" }, { ...spec, manuscript_id: "a:b" }, { ...manuscript, manuscript_id: "ms-invalid" }]) {
    assert.equal(ReviewWorkspaceV2Schema.safeParse({ ...first, manuscript: bad }).success, false);
  }
});

void test("all three v2 projections retain original Agent evidence against one frozen source", () => {
  const manuscript = "# Intro\n\nUnicode 雪\n";
  const digest = createHash("sha256").update(manuscript).digest("hex");
  const shared = {
    workspaceId: "projection", title: "Review", manuscript: { path: "paper.md", content: manuscript },
    manuscriptRef: { origin: "spec" as const, manuscript_id: "thesis" },
    frozen: { workspace_id: "projection", entry_path: "paper.md", files: [{ path: "paper.md", sha256: digest }], capture_limitations: [] },
    blocks: reviewBlocksFromMarkdown(manuscript, "paper.md"),
  };
  const candidate = {
    schema_version: "1" as const, annotation_set_id: "annotations", intake_session_id: "annotations",
    manuscript: { path: "paper.md", sha256: digest },
    raw_sources: [{ source_id: "feedback", path: "feedback.md", sha256: digest, format: "markdown_feedback" as const, media_type: "text/markdown" }],
    annotations: [{ annotation_id: "A1", raw_body: "保留雪\n原文", source_pointer: "/1", source_ref: { kind: "review_delta" as const, source_id: "feedback", delta_id: "D1" }, target: { kind: "document" as const }, agent_interpretation: "Keep Unicode", expected_action: "Review", semantic_impact: { level: "ordinary" as const }, clarification: null }],
  };
  const annotation = annotationCandidateReviewWorkspaceV2({ ...shared, candidate });
  assert.equal(annotation.items[0]?.source_text, "保留雪\n原文");
  const humanizer = paperHumanizerReviewWorkspaceV2({ ...shared, plan: { summary: "Review", user_constraints: [], items: [{ item_id: "H1", finding_ids: [], locators: ["Intro"], operation: "Clarify", expected_effect: "Clarity", preservation_constraints: [], risk: "low", recommendation: "include", disposition: "pending" }] } });
  assert.equal(humanizer.items[0]?.recommendation.action, "Clarify");
  assert.equal(ReviewWorkspaceV2Schema.safeParse({ ...humanizer, items: [...humanizer.items, ...humanizer.items] }).success, false);
  const response = reviewResponseReviewWorkspaceV2({ ...shared, workboard: { items: [{ comment_id: "R1", title: "Check", source_text: "Comment", source_pointer: "/1", target_locations: ["Intro"], status: "open", priority: "high", evidence_gap: "", user_confirmation_needed: false, next_action: "Check" }] } });
  assert.equal(response.items[0]?.source_text, "Comment");
  for (const workspace of [annotation, humanizer, response]) assert.deepEqual(workspace.manuscript, shared.manuscriptRef);
  assert.throws(() => annotationCandidateReviewWorkspaceV2({ ...shared, manuscript: { ...shared.manuscript, content: manuscript + "changed" }, candidate }), /hash/);
});

void test("item placement and humanizer comparison bind both frozen sources without changing plan targets", () => {
  const baseText = "# Results\n\nThe effect was large and certain.\n";
  const candidateText = "# Results\n\nThe observed effect was modest and uncertain.\n";
  const baseBlocks = reviewBlocksFromMarkdown(baseText, "before.md");
  const blocks = reviewBlocksFromMarkdown(candidateText, "after.md");
  const itemLocations = [{ item_id: "H1", block_id: blocks[1].id, start: 0, end: 19 }];
  const input = {
    workspaceId: "comparison", title: "Candidate review", manuscript: { path: "after.md", content: candidateText },
    manuscriptRef: { origin: "spec" as const, manuscript_id: "thesis" },
    base: { path: "before.md", content: baseText }, baseBlocks, blocks, itemLocations,
    frozen: { workspace_id: "comparison", entry_path: "after.md", files: [
      { path: "after.md", sha256: createHash("sha256").update(candidateText).digest("hex") },
      { path: "before.md", sha256: createHash("sha256").update(baseText).digest("hex") },
    ], capture_limitations: [] },
    plan: { summary: "Preserve uncertainty", user_constraints: ["Keep the evidence limit"], items: [
      { item_id: "H1", finding_ids: ["F1"], locators: ["Results paragraph"], operation: "Calibrate claim", paragraph_edit: { split: "seg-000001", offset: 12 }, expected_effect: "Clearer limits", preservation_constraints: ["No causal claim"], risk: "medium", recommendation: "include" as const, disposition: "pending" as const },
    ] },
  };
  const workspace = paperHumanizerComparisonReviewWorkspaceV2(input);
  assert.deepEqual(workspace.manuscript, input.manuscriptRef);
  assert.equal(workspace.items[0]?.target.kind, "locator");
  assert.equal(workspace.items[0]?.source_pointer, "Results paragraph");
  assert.deepEqual(workspace.items[0]?.metadata.paragraph_edit, input.plan.items[0].paragraph_edit);
  assert.equal(workspace.document.item_locations?.[0]?.block_id, `after-${blocks[1].id}`);
  assert.equal(workspace.document.comparison?.rows.length, blocks.length);
  const comparison = workspace.document.comparison;
  assert.ok(comparison);
  const beforeId = comparison.rows[1].before_block_id;
  const afterId = comparison.rows[1].after_block_id;
  const result = createReviewWorkspaceResultV2({ workspace, revision: 1, exportedAt: "2026-09-29T10:00:00Z", comments: [
    { comment_id: "U1", origin: "user", body: "Original overstates certainty", anchor: { kind: "text", snapshot_id: workspace.snapshot_id, block_id: beforeId, start: 0, end: 3, exact_quote: "The", prefix: "", suffix: " effect" } },
    { comment_id: "U2", origin: "user", body: "Check the new wording", anchor: { kind: "text", snapshot_id: workspace.snapshot_id, block_id: afterId, start: 0, end: 3, exact_quote: "The", prefix: "", suffix: " observed" } },
  ] });
  assert.equal(validateReviewResultAgainstWorkspace(result, workspace).comments.length, 2);
  const bad = (change: (copy: typeof workspace) => void) => { const copy = structuredClone(workspace); change(copy); return ReviewWorkspaceV2Schema.safeParse(copy).success; };
  assert.equal(bad((copy) => { const list = copy.document.item_locations; assert.ok(list); list[0].end = 999; }), false);
  assert.equal(bad((copy) => { const list = copy.document.item_locations; assert.ok(list); list.push(list[0]); }), false);
  assert.equal(bad((copy) => { copy.source.files.pop(); }), false);
  assert.equal(bad((copy) => { const table = copy.document.comparison; assert.ok(table); table.rows.pop(); }), false);
  assert.equal(bad((copy) => { const table = copy.document.comparison; assert.ok(table); table.rows[0].after_block_id = table.rows[1].after_block_id; }), false);
  assert.throws(() => paperHumanizerComparisonReviewWorkspaceV2({ ...input, base: { ...input.base, content: baseText + "changed" } }), /hash/);
});

void test("Markdown and host AST preserve annotatable table, math, image, and fallback blocks", () => {
  const markdown = reviewBlocksFromMarkdown("# Title\n\n| A | B |\n|---|---|\n| one | two |\n\n$x^2$ ![chart](plot.png)\n\n[^note]: Footnote text", "paper.md", { "plot.png": "plot-1" });
  assert.ok(markdown.some((item) => item.kind === "table-cell" && item.text === "one"));
  assert.ok(markdown.some((item) => item.kind === "formula" && item.text === "x^2"));
  assert.ok(markdown.some((item) => item.kind === "image" && item.resource_id === "plot-1"));
  assert.ok(markdown.some((item) => item.kind === "footnote"));
  const host = reviewBlocksFromPandocAst({ blocks: [{ t: "Header", c: [1, ["methods", [], []], [{ t: "Str", c: "Methods" }]] }, { t: "Para", c: [{ t: "Str", c: "Observed" }] }] }, "main.tex", {}, [{ text: "\\custom{data}", source_path: "main.tex", note: "Unknown macro" }]);
  assert.ok(host.some((item) => item.kind === "heading" && item.text === "Methods"));
  assert.ok(host.some((item) => item.kind === "raw-source" && item.text === "\\custom{data}"));
});

void test("Markdown layout groups preserve mixed flows, table cells, encoded images, and literal code fences", () => {
  const source = [
    "# Layout",
    "",
    "| Kind | Value |",
    "|---|---|",
    "| $x$ tail | note |",
    "",
    "Text $y$ and [@ref].",
    "",
    "![chart](figures/plot%20one.png)",
    "",
    "$$",
    "z^2",
    "$$",
    "",
    "```text",
    "$$ code $not-math$",
    "[^fake]: literal",
    "```",
    "",
  ].join("\n");
  const imageIds = { "figures/plot one.png": "plot-1", "paper/figures/plot one.png": "plot-1" };
  const blocks = reviewBlocksFromMarkdown(source, "paper/main.md", imageIds);
  const tableFormula = blocks.find((item) => item.kind === "formula" && item.text === "x");
  const tableText = blocks.find((item) => item.kind === "table-cell" && item.text === " tail");
  const header = blocks.find((item) => item.kind === "table-cell" && item.text === "Kind");
  assert.ok(tableFormula?.table && tableText?.table && header?.table);
  assert.deepEqual(tableFormula.table, tableText.table);
  assert.deepEqual(tableFormula.table, { id: 0, row: 1, column: 0, header: false });
  assert.deepEqual(header.table, { id: 0, row: 0, column: 0, header: true });
  assert.equal(tableFormula.flow, tableText.flow);
  assert.notEqual(tableFormula.id, tableText.id);
  const inline = blocks.find((item) => item.kind === "formula" && item.text === "y");
  const display = blocks.find((item) => item.kind === "formula" && item.text === "z^2");
  assert.ok(inline?.mathml?.startsWith("<math"));
  assert.equal(inline?.display, false);
  assert.equal(display?.display, true);
  assert.ok(display?.mathml?.startsWith("<math"));
  assert.equal(display?.mathml?.includes("<span"), false);
  assert.ok(blocks.some((item) => item.kind === "image" && item.resource_id === "plot-1"));
  assert.ok(blocks.some((item) => item.kind === "code" && item.text.includes("$$ code $not-math$") && item.text.includes("[^fake]: literal")));
  assert.equal(blocks.some((item) => item.text === "not-math" || item.text.startsWith("fake:")), false);
  const mixed = blocks.filter((item) => item.source_path === "paper/main.md" && item.flow !== undefined && item.table === undefined && item.kind !== "raw-source");
  assert.ok(mixed.length >= 2);
  assert.ok(mixed.every((item) => item.flow === mixed[0]?.flow));
  const delimiters = reviewBlocksFromMarkdown("Prices $5 and $7. \\(x+1\\)\n\\[y^2\\]\nAfter.", "paper.md");
  assert.deepEqual(delimiters.filter((item) => item.kind === "formula").map((item) => item.text), ["x+1", "y^2"]);
  assert.ok(delimiters.at(-1)?.text.includes("After."));
  const failedMath = reviewBlocksFromMarkdown("$\\notACommand$", "paper.md")[0];
  assert.equal(failedMath?.kind, "formula");
  assert.equal(failedMath?.text, "\\notACommand");
  assert.equal(failedMath?.mathml, undefined);
  assert.match(failedMath?.note ?? "", /未能安全转换/);
  const missingImage = reviewBlocksFromMarkdown("![missing](figures/missing.png)", "paper.md")[0];
  assert.equal(missingImage?.kind, "raw-source");
  assert.match(missingImage?.note ?? "", /未捕获/);
  const ambiguousImage = reviewBlocksFromMarkdown("![plot](figures/plot%20one.png)", "paper.md", {
    "figures/plot one.png": "plot-1",
    "./figures/plot%20one.png": "plot-2",
  })[0];
  assert.equal(ambiguousImage?.kind, "raw-source");
  assert.match(ambiguousImage?.note ?? "", /多个资源/);
});

void test("Pandoc retains explicit bibliography destinations and leaves grouped citations unresolved", () => {
  const cite = (...ids: string[]) => ({ t: "Cite", c: [ids.map(citationId => ({ citationId })), [{ t: "Str", c: "[1]" }]] });
  const blocks = reviewBlocksFromPandocAst({ blocks: [
    { t: "Para", c: [cite("a"), cite("a", "b")] },
    { t: "Div", c: [["ref-a", [], []], [{ t: "Para", c: [{ t: "Str", c: "Example" }] }]] },
  ] }, "paper.qmd");
  assert.deepEqual(blocks.map(b => [b.kind, b.resource_id]), [["citation", "a"], ["citation", null], ["bibliography", "a"]]);
});

void test("Pandoc table cells retain row and column identity without joining multiple blocks", () => {
  const attr = ["", [], []];
  const plain = (content: string) => ({ t: "Plain", c: [{ t: "Str", c: content }] });
  const cell = (blocks: unknown[]) => [attr, { t: "AlignDefault" }, 1, 1, blocks];
  const row = (cells: unknown[]) => [attr, cells];
  const table = { t: "Table", c: [
    attr, [null, []], [],
    [attr, [row([cell([plain("Kind")]), cell([plain("Value")])])]],
    [[attr, 0, [], [row([cell([{ t: "Plain", c: [{ t: "Math", c: [{ t: "InlineMath" }, "x^2"] }, { t: "Space" }, { t: "Str", c: "tail" }] }]), cell([plain("note")])])], []]],
    [attr, []],
  ] };
  const blocks = reviewBlocksFromPandocAst({ blocks: [table] }, "paper.qmd");
  const formula = blocks.find((item) => item.kind === "formula" && item.text === "x^2");
  const tail = blocks.find((item) => item.kind === "table-cell" && item.text === " tail");
  const header = blocks.find((item) => item.kind === "table-cell" && item.text === "Kind");
  assert.ok(formula?.table && tail?.table && header?.table);
  assert.deepEqual(formula.table, tail.table);
  assert.deepEqual(formula.table, { id: 0, row: 1, column: 0, header: false });
  assert.deepEqual(header.table, { id: 0, row: 0, column: 0, header: true });
  assert.equal(formula.flow, tail.flow);
  assert.equal(formula.display, false);
  assert.ok(formula.mathml?.startsWith("<math"));
});

void test("table metadata survives comparison pairing while original anchors remain valid", () => {
  const baseText = "| Result |\n|---|\n| $x$ before |\n";
  const candidateText = "| Result |\n|---|\n| $y$ after |\n";
  const baseBlocks = reviewBlocksFromMarkdown(baseText, "before.md");
  const blocks = reviewBlocksFromMarkdown(candidateText, "after.md");
  const input = {
    workspaceId: "table-comparison", title: "Compare", manuscript: { path: "after.md", content: candidateText },
    base: { path: "before.md", content: baseText }, baseBlocks, blocks,
    frozen: { workspace_id: "table-comparison", entry_path: "after.md", files: [
      { path: "after.md", sha256: createHash("sha256").update(candidateText).digest("hex") },
      { path: "before.md", sha256: createHash("sha256").update(baseText).digest("hex") },
    ], capture_limitations: [] },
    plan: { summary: "Compare", user_constraints: [], items: [
      { item_id: "H1", finding_ids: [], locators: ["Result"], operation: "Check", expected_effect: "Compare", preservation_constraints: [], risk: "low", recommendation: "include" as const, disposition: "pending" as const },
    ] },
  };
  const workspace = paperHumanizerComparisonReviewWorkspaceV2(input);
  const comparison = workspace.document.comparison;
  assert.ok(comparison);
  const base = workspace.document.blocks.find((block) => block.id === comparison.rows[2]?.before_block_id);
  const candidate = workspace.document.blocks.find((block) => block.id === comparison.rows[2]?.after_block_id);
  assert.ok(base?.table && candidate?.table);
  assert.deepEqual(base.table, candidate.table);
  assert.equal(base.flow, candidate.flow);
  assert.ok(candidate);
  const result = createReviewWorkspaceResultV2({ workspace, revision: 1, exportedAt: "2026-09-29T10:00:00Z", comments: [
    { comment_id: "C1", origin: "user", body: "Check wording", anchor: { kind: "text", snapshot_id: workspace.snapshot_id, block_id: candidate.id, start: 1, end: 6, exact_quote: "after", prefix: "", suffix: "" } },
  ] });
  assert.equal(validateReviewResultAgainstWorkspace(result, workspace).comments[0]?.body, "Check wording");
});

void test("layout fields are bounded and old snapshots without them remain readable", () => {
  const source = "Text $x$ tail.\n\n| A |\n|---|\n| one |\n";
  const blocks = reviewBlocksFromMarkdown(source, "paper.md");
  const workspace = assembleReviewWorkspace({
    frozen: { workspace_id: "legacy-layout", entry_path: "paper.md", files: [{ path: "paper.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown", adapter: "annotation-intake", title: "Review", blocks,
  });
  const legacy = structuredClone(workspace);
  for (const block of legacy.document.blocks) {
    delete block.flow;
    delete block.table;
    delete block.display;
    delete block.mathml;
  }
  assert.equal(ReviewWorkspaceV2Schema.safeParse(legacy).success, true);
  const paragraph = blocks.find((item) => item.kind === "table-cell" && item.text === "one");
  assert.ok(paragraph);
  assert.equal(ReviewBlockSchema.safeParse({ ...paragraph, flow: -1 }).success, false);
  assert.equal(ReviewBlockSchema.safeParse({ ...paragraph, table: { id: 0, row: -1, column: 0, header: false } }).success, false);
  assert.equal(ReviewBlockSchema.safeParse({ ...paragraph, display: true }).success, false);
  assert.equal(ReviewBlockSchema.safeParse({ ...paragraph, mathml: "<math></math>" }).success, false);
  assert.equal(ReviewBlockSchema.safeParse({ ...paragraph, mathml: "<math><script>alert(1)</script></math>" }).success, false);
  assert.equal(ReviewBlockSchema.safeParse({ ...paragraph, mathml: '<span class="katex"><math></math></span>' }).success, false);
});

void test("host LaTeX conversion keeps unknown commands visible as original source", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "researchspec-host-latex-"));
  const texPath = path.join(root, "paper.tex");
  await writeFile(texPath, "\\section{Methods}\nBefore \\custom{important words} after.\n");
  const blocks = await reviewBlocksFromHostLatex({ texPath, sourcePath: "paper.tex" });
  assert.ok(blocks.some((item) => item.kind === "heading" && item.text === "Methods"));
  assert.ok(blocks.some((item) => item.kind === "raw-source" && item.text.includes("important words")));
});

void test("host HTML becomes safe text blocks and embeds only local rendered images", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "researchspec-host-html-"));
  await writeFile(path.join(root, "plot.png"), Buffer.from([137, 80, 78, 71]));
  await writeFile(path.join(root, "review.html"), "<h1>Results</h1><p>Visible <script>alert(1)</script> text and <span class=\"math inline\">\\(x^2\\)</span>.</p><p><img src=\"plot.png\" alt=\"Plot\"></p>");
  const { assets, imageIds } = await prepareRenderedImages(root, ["plot.png"]);
  const blocks = await reviewBlocksFromHostHtml({ htmlPath: path.join(root, "review.html"), sourcePath: "paper.qmd", imageIds });
  assert.equal(assets.length, 1);
  assert.ok(blocks.some((item) => item.kind === "heading" && item.text === "Results"));
  assert.ok(blocks.some((item) => item.kind === "image" && item.resource_id === imageIds["plot.png"]));
  assert.ok(blocks.some((item) => item.kind === "formula" && item.text === "x^2"));
  assert.equal(blocks.some((item) => item.text.includes("alert(1)")), false);
});

void test("handoff asks before changed source and marks ambiguous unchanged quotes", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "researchspec-handoff-"));
  const workRoot = path.join(root, "work", "review-workspaces");
  const text = "Repeated phrase. Repeated phrase.\n";
  await writeFile(path.join(root, "paper.md"), text);
  const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper.md", sourcePaths: [], workspaceId: "handoff-one" });
  const workspace = assembleReviewWorkspace({ frozen, format: "markdown", adapter: "annotation-intake", title: "Review", blocks: reviewBlocksFromMarkdown(text, "paper.md") });
  const paragraph = workspace.document.blocks[0];
  assert.ok(paragraph);
  const result = createReviewWorkspaceResultV2({ workspace, revision: 1, exportedAt: "2026-09-29T10:00:00+08:00", comments: [{ comment_id: "C1", origin: "user", body: "Clarify", anchor: { kind: "text", snapshot_id: workspace.snapshot_id, block_id: paragraph.id, start: 0, end: 15, exact_quote: "Repeated phrase", prefix: "", suffix: "." } }] });
  const ambiguous = await inspectReviewHandoff({ result, retainedWorkspace: workspace, frozen, projectRoot: root, workRoot });
  assert.equal(ambiguous.status, "needs-location");
  assert.deepEqual(ambiguous.ambiguous_comment_ids, ["C1"]);
  await writeFile(path.join(root, "paper.md"), "Changed manuscript.\n");
  const changed = await inspectReviewHandoff({ result, retainedWorkspace: workspace, frozen, projectRoot: root, workRoot });
  assert.equal(changed.status, "source-changed");
  assert.deepEqual(changed.manuscript, workspace.manuscript);
  assert.deepEqual(changed.affected_comment_ids, ["C1"]);
  assert.equal(changed.changed_files[0]?.frozen_text, text);
});

void test("unchanged unique quote is ready and a new round gets separate identity", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "researchspec-next-round-"));
  const workRoot = path.join(root, "work", "review-workspaces");
  const source = "**Unique** sentence in the manuscript.\n";
  await writeFile(path.join(root, "paper.md"), source);
  const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper.md", sourcePaths: [] });
  const workspace = assembleReviewWorkspace({ frozen, format: "markdown", adapter: "annotation-intake", title: "First", blocks: reviewBlocksFromMarkdown(source, "paper.md") });
  const anchor = { kind: "text" as const, snapshot_id: workspace.snapshot_id, block_id: workspace.document.blocks[0]?.id ?? "", start: 0, end: 15, exact_quote: "Unique sentence", prefix: "", suffix: " in" };
  const result = createReviewWorkspaceResultV2({ workspace, revision: 1, exportedAt: "2026-09-29T10:00:00Z", comments: [{ comment_id: "C1", origin: "user", body: "Revise", anchor }] });
  assert.equal((await inspectReviewHandoff({ result, retainedWorkspace: workspace, frozen, projectRoot: root, workRoot })).status, "ready");
  const next = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper.md", sourcePaths: [] });
  assert.notEqual(next.workspace_id, frozen.workspace_id);
});

void test("same-flow text anchors span inline formulas while rejecting forged or split-formula anchors", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "researchspec-inline-math-"));
  const workRoot = path.join(root, "work", "review-workspaces");
  const source = "模型写作 $Y = \\beta_0 + \\beta_1 G$，其中 $G$ 是绿地覆盖率。\n\n另一独立段落。\n";
  await writeFile(path.join(root, "paper.md"), source);
  const frozen = await captureReviewSources({ projectRoot: root, workRoot, entryPath: "paper.md", sourcePaths: [] });
  const workspace = assembleReviewWorkspace({
    frozen,
    format: "markdown",
    adapter: "annotation-intake",
    title: "Inline math",
    blocks: reviewBlocksFromMarkdown(source, "paper.md"),
  });
  const [b0, b1, b2, , , other] = workspace.document.blocks;
  assert.ok(b0 && b1 && b2 && other);
  assert.equal(b1.kind, "formula");
  assert.equal(b0.flow, b1.flow);
  assert.equal(b1.flow, b2.flow);
  assert.notEqual(b0.flow, other.flow);

  const quote = b0.text.slice(2) + b1.text + b2.text.slice(0, 3);
  const valid = createReviewWorkspaceResultV2({
    workspace,
    revision: 1,
    exportedAt: "2026-09-29T10:00:00Z",
    comments: [
      {
        comment_id: "U-001",
        origin: "user",
        body: "请明确变量单位。",
        anchor: {
          kind: "text",
          snapshot_id: workspace.snapshot_id,
          block_id: b0.id,
          end_block_id: b2.id,
          start: 2,
          end: 3,
          exact_quote: quote,
          prefix: b0.text.slice(0, 2),
          suffix: b2.text.slice(3),
        },
      },
    ],
  });
  const validated = validateReviewResultAgainstWorkspace(valid, workspace);
  assert.equal(validated.comments.length, 1);
  const sameFlowAnchor = validated.comments[0]?.anchor;
  assert.ok(sameFlowAnchor?.kind === "text");
  assert.equal(validateFlowTextAnchorSpan(workspace.document.blocks, sameFlowAnchor), null);

  // Reject a forged quote crossing another paragraph
  assert.throws(() =>
    createReviewWorkspaceResultV2({
      workspace,
      revision: 1,
      exportedAt: "2026-09-29T10:00:00Z",
      comments: [
        {
          comment_id: "U-002",
          origin: "user",
          body: "跨段非法",
          anchor: {
            kind: "text",
            snapshot_id: workspace.snapshot_id,
            block_id: b0.id,
            end_block_id: other.id,
            start: 0,
            end: 2,
            exact_quote: "invalid",
            prefix: "",
            suffix: "",
          },
        },
      ],
    }),
  );

  // Reject partial slice inside an inline formula endpoint
  assert.throws(() =>
    createReviewWorkspaceResultV2({
      workspace,
      revision: 1,
      exportedAt: "2026-09-29T10:00:00Z",
      comments: [
        {
          comment_id: "U-003",
          origin: "user",
          body: "公式截断非法",
          anchor: {
            kind: "text",
            snapshot_id: workspace.snapshot_id,
            block_id: b0.id,
            end_block_id: b1.id,
            start: 0,
            end: 1,
            exact_quote: b0.text + b1.text.slice(0, 1),
            prefix: "",
            suffix: "",
          },
        },
      ],
    }),
  );
});

function resultTextAnchor(span: NonNullable<ReturnType<typeof buildTextAnchorSpan>>, snapshotId: string) {
  return {
    kind: "text" as const,
    snapshot_id: snapshotId,
    block_id: span.block_id,
    ...(span.end_block_id !== undefined ? { end_block_id: span.end_block_id } : {}),
    start: span.start,
    end: span.end,
    exact_quote: span.exact_quote,
    prefix: span.prefix,
    suffix: span.suffix,
  };
}

function spanBlock(id: string, kind: string, text: string, extra: Partial<SpanBlock> = {}): SpanBlock {
  return { id, kind, text, source_path: "paper.md", ...extra };
}

void test("adjacent prose paragraphs share one verified UTF-16 span contract", () => {
  const source = "甲乙😀\n\n丙丁\n\n戊己\n";
  const blocks = reviewBlocksFromMarkdown(source, "paper.md");
  const workspace = assembleReviewWorkspace({
    frozen: { workspace_id: "adjacent-prose", entry_path: "paper.md", files: [{ path: "paper.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown",
    adapter: "annotation-intake",
    title: "Adjacent prose",
    blocks,
  });
  const [b0, b1, b2] = workspace.document.blocks;
  assert.ok(b0 && b1 && b2);
  assert.deepEqual(workspace.document.blocks.map((block) => block.text), ["甲乙😀", "丙丁", "戊己"]);
  const options = { allowAdjacentParagraphs: true, document: workspace.document };
  const span = buildTextAnchorSpan(workspace.document.blocks, b0.id, 1, b2.id, 1, options);
  assert.ok(span);
  assert.equal(span.mode, "paragraphs");
  assert.equal(span.exact_quote, "乙😀\n\n丙丁\n\n戊");
  assert.equal(span.prefix, "甲");
  assert.equal(span.suffix, "己");
  assert.equal(span.paragraph, "甲乙😀\n\n丙丁\n\n戊己");
  assert.deepEqual(span.slices, [
    { blockId: b0.id, start: 1, end: 4 },
    { blockId: b1.id, start: 0, end: 2 },
    { blockId: b2.id, start: 0, end: 1 },
  ]);
  assert.equal(buildTextAnchorSpan(workspace.document.blocks, b0.id, 1, b2.id, 1), null);
  assert.equal(buildTextAnchorSpan(workspace.document.blocks, b0.id, 3, b2.id, 1, options), null);
  assert.equal(buildTextAnchorSpan(workspace.document.blocks, b2.id, 1, b0.id, 1, options)?.exact_quote, span.exact_quote);

  const trailing = buildTextAnchorSpan(workspace.document.blocks, b0.id, b0.text.length, b1.id, 1, options);
  assert.equal(trailing?.block_id, b1.id);
  assert.equal(trailing?.end_block_id, undefined);
  assert.equal(trailing?.exact_quote, "丙");
  const leading = buildTextAnchorSpan(workspace.document.blocks, b0.id, 1, b1.id, 0, options);
  assert.equal(leading?.block_id, b0.id);
  assert.equal(leading?.end_block_id, undefined);
  assert.equal(leading?.exact_quote, "乙😀");
  assert.equal(buildTextAnchorSpan(workspace.document.blocks, b0.id, b0.text.length, b1.id, 0, options), null);

  const anchor = resultTextAnchor(span, workspace.snapshot_id);
  const result = createReviewWorkspaceResultV2({
    workspace,
    revision: 1,
    exportedAt: "2026-12-27T10:00:00Z",
    comments: [{ comment_id: "U1", origin: "user", body: "跨段反馈", anchor }],
  });
  assert.equal(validateReviewResultAgainstWorkspace(result, workspace).comments[0]?.anchor.exact_quote, span.exact_quote);
  assert.equal(validateReviewTextAnchorSpan(workspace.document.blocks, anchor, workspace.document), null);
  assert.notEqual(validateFlowTextAnchorSpan(workspace.document.blocks, anchor), null);
  assert.notEqual(validateReviewTextAnchorSpan(workspace.document.blocks, { ...anchor, exact_quote: "乙😀\n\n戊" }, workspace.document), null);
  assert.equal(ReviewWorkspaceResultV2Schema.safeParse({ ...result, comments: [{ ...result.comments[0], anchor: { ...anchor, start: 3 } }] }).success, false);
  assert.deepEqual(discussionContext(workspace.document, anchor), { paragraph: "甲乙😀\n\n丙丁\n\n戊己", side: undefined, label: "正文" });
  assert.equal(discussionContext(workspace.document, { kind: "whole", block_id: b1.id }).paragraph, "丙丁");
});

void test("cross-paragraph spans join inline atoms without separators and reject unsupported boundaries", () => {
  const blocks = reviewBlocksFromMarkdown("甲乙 $x^2$ 丙丁\n\n戊己 $y$ 庚辛\n\n# 标题\n\n壬癸\n", "paper.md");
  const [p0, f0, p0Tail, p1, f1, p1Tail, heading, afterHeading] = blocks;
  assert.ok(p0 && f0 && p0Tail && p1 && f1 && p1Tail && heading && afterHeading);
  assert.equal(p0.flow, f0.flow);
  assert.equal(p0Tail.flow, p0.flow);
  assert.equal(p1.flow, f1.flow);
  assert.notEqual(p0.flow, p1.flow);
  const options = { allowAdjacentParagraphs: true };
  const items = ["甲乙", "丙丁"].map(c => [{ t: "Plain", c: [{ t: "Str", c }] }]);
  for (const list of [
    reviewBlocksFromMarkdown("- 甲乙\n- 丙丁", "paper.md"),
    reviewBlocksFromPandocAst({ blocks: [{ t: "BulletList", c: items }] }, "paper.md"),
  ]) {
    assert.equal(buildTextAnchorSpan(list, list[0].id, 1, list[1].id, 1, options), null);
    assert.equal(buildTextAnchorSpan(list, list[0].id, 1, list[0].id, 2, options)?.exact_quote, "乙");
  }
  const span = buildTextAnchorSpan(blocks, f0.id, 1, p1Tail.id, 1, options);
  assert.ok(span);
  assert.equal(span.start, 0);
  const expected = `${f0.text}${p0Tail.text}\n\n${p1.text}${f1.text}${p1Tail.text.slice(0, 1)}`;
  assert.equal(span.exact_quote, expected);
  assert.equal(span.prefix, "");
  assert.equal(span.suffix, p1Tail.text.slice(1));
  const anchor = resultTextAnchor(span, "snapshot");
  assert.equal(checkTextAnchorSpan(blocks, anchor, options).ok, true);
  assert.equal(checkTextAnchorSpan(blocks, { ...anchor, start: 1 }, options).ok, false);
  assert.equal(checkTextAnchorSpan(blocks, { ...anchor, exact_quote: expected.replace(f1.text, "") }, options).ok, false);
  assert.equal(buildTextAnchorSpan(blocks, p0Tail.id, 0, afterHeading.id, 1, options), null);
  assert.equal(
    checkTextAnchorSpan(blocks, {
      block_id: p0Tail.id,
      end_block_id: afterHeading.id,
      start: 0,
      end: 1,
      exact_quote: `${p0Tail.text}\n\n${afterHeading.text.slice(0, 1)}`,
      prefix: "",
      suffix: afterHeading.text.slice(1),
    }, options).ok,
    false,
  );

  const withCitation = [
    spanBlock("a1", "paragraph", "甲乙 ", { flow: 0 }),
    spanBlock("cite", "citation", "[@ref]", { flow: 0 }),
    spanBlock("a2", "paragraph", "丙丁", { flow: 0 }),
    spanBlock("b", "paragraph", "戊己"),
  ];
  assert.equal(buildTextAnchorSpan(withCitation, "a1", 1, "b", 1, options)?.exact_quote, "乙 [@ref]丙丁\n\n戊");

  const disallowed: SpanBlock[] = [
    spanBlock("mid", "heading", "标题"),
    spanBlock("mid", "table-cell", "单元格", { table: { id: 0, row: 0, column: 0, header: false } }),
    spanBlock("mid", "image", "图片"),
    spanBlock("mid", "formula", "x", { display: true }),
    spanBlock("mid", "footnote", "1: 注"),
    spanBlock("mid", "bibliography", "文献"),
    spanBlock("mid", "code", "code"),
    spanBlock("mid", "raw-source", "\\raw"),
    spanBlock("mid", "citation", "[@ref]"),
  ];
  const forged = {
    block_id: "a",
    end_block_id: "b",
    start: 1,
    end: 1,
    exact_quote: "乙\n\n丙",
    prefix: "甲",
    suffix: "丁",
  };
  const prose = [spanBlock("a", "paragraph", "甲乙"), spanBlock("b", "paragraph", "丙丁")];
  assert.equal(checkTextAnchorSpan(prose, forged, options).ok, true);
  for (const middle of disallowed) {
    const list = [spanBlock("a", "paragraph", "甲乙"), middle, spanBlock("b", "paragraph", "丙丁")];
    assert.equal(buildTextAnchorSpan(list, "a", 1, "b", 1, options), null, middle.kind);
    assert.equal(checkTextAnchorSpan(list, forged, options).ok, false, middle.kind);
  }

  const crossSource = [spanBlock("a", "paragraph", "甲乙", { source_path: "one.md" }), spanBlock("b", "paragraph", "丙丁", { source_path: "two.md" })];
  assert.equal(buildTextAnchorSpan(crossSource, "a", 1, "b", 1, options), null);
  assert.equal(checkTextAnchorSpan(crossSource, forged, options).ok, false);
  const noSource = [spanBlock("a", "paragraph", "甲乙", { source_path: null }), spanBlock("b", "paragraph", "丙丁", { source_path: null })];
  assert.equal(buildTextAnchorSpan(noSource, "a", 1, "b", 1, options), null);

  const left0 = spanBlock("l0", "paragraph", "甲乙");
  const left1 = spanBlock("l1", "paragraph", "戊己");
  const right0 = spanBlock("r0", "paragraph", "丙丁");
  const right1 = spanBlock("r1", "paragraph", "庚辛");
  const comparison = {
    blocks: [left0, left1, right0, right1],
    comparison: { rows: [{ before_block_id: "l0", after_block_id: "r0" }, { before_block_id: "l1", after_block_id: "r1" }] },
  };
  assert.equal(buildTextAnchorSpan(comparison.blocks, "l0", 1, "r0", 1, { ...options, document: comparison }), null);
  assert.equal(checkTextAnchorSpan(comparison.blocks, { ...forged, block_id: "l0", end_block_id: "r0", exact_quote: "乙\n\n戊己\n\n丙" }, { ...options, document: comparison }).ok, false);
  const leftSpan = buildTextAnchorSpan(comparison.blocks, "l0", 1, "l1", 1, { ...options, document: comparison });
  assert.ok(leftSpan);
  assert.equal(discussionContext(comparison, resultTextAnchor(leftSpan, "snapshot")).side, "左稿");

  const bilingual = {
    blocks: [spanBlock("s0", "paragraph", "甲乙"), spanBlock("s1", "paragraph", "戊己"), spanBlock("t0", "paragraph", "丙丁"), spanBlock("t1", "paragraph", "庚辛")],
    bilingual: { rows: [{ source: ["s0"], translation: ["t0"] }, { source: ["s1"], translation: ["t1"] }] },
  };
  assert.equal(buildTextAnchorSpan(bilingual.blocks, "s0", 1, "t0", 1, { ...options, document: bilingual }), null);
  assert.equal(checkTextAnchorSpan(bilingual.blocks, { ...forged, block_id: "s0", end_block_id: "t0", exact_quote: "乙\n\n戊己\n\n丙" }, { ...options, document: bilingual }).ok, false);
  assert.equal(discussionContext(bilingual, { kind: "whole", block_id: "t0" }).side, "译文");
});

function validPdfFixture() {
  const pdfSha = "1".repeat(64);
  const texSha = "2".repeat(64);
  const block = (id: string, kind: "paragraph" | "image", text: string, sourcePath: string, resourceId: string | null = null) => ({
    id, kind, text, runs: [], level: null, source_path: sourcePath, resource_id: resourceId, note: null,
  });
  const pdfPath = "paper.pdf";
  const blocks = [
    block("b1", "paragraph", "LaTeX 源稿", "paper.tex"),
    block("pdf-p1-1", "paragraph", "甲乙 丙", pdfPath),
    block("pdf-p1-2", "paragraph", "丁😀", pdfPath),
    block("pdf-p3-1", "paragraph", "戊", pdfPath),
    block("pdf-p1-img", "image", "第 1 页", pdfPath, "pdf-p1-img"),
    block("pdf-p2-img", "image", "第 2 页无可选文字。", pdfPath, "pdf-p2-img"),
    block("pdf-p3-img", "image", "第 3 页", pdfPath, "pdf-p3-img"),
  ];
  const rect = { x: 0.1, y: 0.2, width: 0.3, height: 0.05 };
  const pdf: PdfDocument = {
    source_path: pdfPath,
    sha256: pdfSha,
    pages: [
      {
        number: 1, width: 595.28, height: 841.89, crop: [0, 0, 595.28, 841.89], rotation: 0,
        image_id: "pdf-p1-img", text_ids: ["pdf-p1-1", "pdf-p1-2"],
        words: [
          { block_id: "pdf-p1-1", start: 0, end: 2, ...rect },
          { block_id: "pdf-p1-1", start: 3, end: 4, ...rect },
          { block_id: "pdf-p1-2", start: 0, end: 3, ...rect },
        ],
        ambiguous: false, image_sha256: "a".repeat(64),
      },
      {
        number: 2, width: 841.89, height: 595.28, crop: [0, 0, 595.28, 841.89], rotation: 90,
        image_id: "pdf-p2-img", text_ids: [], words: [], ambiguous: true, image_sha256: "b".repeat(64),
      },
      {
        number: 3, width: 300, height: 400, crop: [10, 20, 310, 420], rotation: 180,
        image_id: "pdf-p3-img", text_ids: ["pdf-p3-1"],
        words: [{ block_id: "pdf-p3-1", start: 0, end: 1, ...rect }],
        ambiguous: false, image_sha256: "c".repeat(64),
      },
    ],
  };
  const workspace = assembleReviewWorkspace({
    frozen: {
      workspace_id: "pdf-review", entry_path: "paper.tex",
      files: [{ path: "paper.pdf", sha256: pdfSha }, { path: "paper.tex", sha256: texSha }],
      capture_limitations: [],
    },
    format: "latex", adapter: "annotation-intake", title: "PDF 审阅", blocks, pdf,
  });
  return { workspace, pdf, blocks };
}

void test("Frozen PDF page evidence is strict on both ends and virtual page images need no assets", () => {
  const { workspace, pdf, blocks } = validPdfFixture();
  const parsed = ReviewWorkspaceV2Schema.parse(workspace);
  assert.equal(parsed.document.pdf?.pages.length, 3);
  assert.deepEqual(pdfContractErrors(pdf, { blocks, files: workspace.source.files, assetIds: [] }), []);
  const result = createReviewWorkspaceResultV2({
    workspace, revision: 1, exportedAt: "2026-12-27T10:00:00Z",
    comments: [
      { comment_id: "U1", origin: "user", body: "核对原文", anchor: {
        kind: "text", snapshot_id: workspace.snapshot_id, block_id: "pdf-p1-1", start: 0, end: 2,
        exact_quote: "甲乙", prefix: "", suffix: " 丙",
      } },
      { comment_id: "U2", origin: "user", body: "查看页面图", anchor: {
        kind: "image", snapshot_id: workspace.snapshot_id, block_id: "pdf-p1-img", exact_quote: "第 1 页",
        prefix: "", suffix: "", resource_id: "pdf-p1-img", mark: { kind: "point", x: 0.2, y: 0.3 },
      } },
    ],
  });
  assert.equal(validateReviewResultAgainstWorkspace(result, workspace).comments.length, 2);
  const altered = structuredClone(result);
  assert.ok(altered.workspace.document.pdf);
  altered.workspace.document.pdf.pages[0].words[0].x += 0.1;
  assert.throws(() => validateReviewResultAgainstWorkspace(altered, workspace));
  const legacy = assembleReviewWorkspace({
    frozen: { workspace_id: "legacy-pdf", entry_path: "old.pdf", files: [{ path: "old.pdf", sha256: "3".repeat(64) }], capture_limitations: [] },
    format: "pdf", adapter: "annotation-intake", title: "Old PDF",
    blocks: [
      { id: "b1", kind: "paragraph", text: "旧文本", runs: [], level: null, source_path: "old.pdf", resource_id: null, note: null },
      { id: "b2", kind: "image", text: "第 1 页", runs: [], level: null, source_path: "old.pdf", resource_id: "page-1", note: null },
    ],
    assets: [{ id: "page-1", mime: "image/png", base64: "aGVsbG8=", source_path: "old.pdf" }],
  });
  assert.equal(ReviewWorkspaceV2Schema.safeParse(legacy).success, true);
  assert.equal(legacy.document.pdf, undefined);
});

type PdfFixtureWorkspace = ReturnType<typeof validPdfFixture>["workspace"];

function fixturePdf(candidate: PdfFixtureWorkspace): PdfDocument {
  const pdf = candidate.document.pdf;
  assert.ok(pdf);
  return pdf;
}

function fixtureBlock(candidate: PdfFixtureWorkspace, id: string) {
  const block = candidate.document.blocks.find((entry) => entry.id === id);
  assert.ok(block);
  return block;
}

void test("PDF page contract rejects malformed geometry, ownership, ordering, words, scans and virtual images", () => {
  const cases: Array<[string, (candidate: PdfFixtureWorkspace) => void]> = [
    ["missing source file", (c) => { c.source.files = c.source.files.filter((file) => file.path !== "paper.pdf"); }],
    ["source digest mismatch", (c) => { fixturePdf(c).sha256 = "4".repeat(64); }],
    ["empty pages", (c) => { fixturePdf(c).pages = []; }],
    ["page number zero", (c) => { fixturePdf(c).pages[0].number = 0; }],
    ["duplicate page number", (c) => { fixturePdf(c).pages[2].number = 1; }],
    ["unordered page numbers", (c) => {
      const pages = fixturePdf(c).pages;
      const first = pages[0];
      pages[0] = pages[1];
      pages[1] = first;
    }],
    ["non-positive page size", (c) => { fixturePdf(c).pages[0].width = 0; }],
    ["non-finite page size", (c) => { fixturePdf(c).pages[0].height = Number.POSITIVE_INFINITY; }],
    ["zero-area crop", (c) => { fixturePdf(c).pages[0].crop = [10, 0, 10, 100]; }],
    ["non-finite crop", (c) => { fixturePdf(c).pages[0].crop = [0, 0, Number.NaN, 100]; }],
    ["bad rotation", (c) => { (fixturePdf(c).pages[0] as unknown as { rotation: number }).rotation = 45; }],
    ["non-boolean ambiguous", (c) => { (fixturePdf(c).pages[0] as unknown as { ambiguous: unknown }).ambiguous = "no"; }],
    ["bad image digest", (c) => { fixturePdf(c).pages[0].image_sha256 = "A".repeat(64); }],
    ["unknown pdf field", (c) => { (fixturePdf(c) as unknown as Record<string, unknown>).extra = true; }],
    ["unknown page field", (c) => { (fixturePdf(c).pages[0] as unknown as Record<string, unknown>).extra = true; }],
    ["unknown word field", (c) => { (fixturePdf(c).pages[0].words[0] as unknown as Record<string, unknown>).extra = true; }],
    ["text block must be paragraph", (c) => { fixtureBlock(c, "pdf-p1-1").kind = "raw-source"; }],
    ["text block wrong source", (c) => { fixtureBlock(c, "pdf-p1-1").source_path = "paper.tex"; }],
    ["image block must be image", (c) => { fixtureBlock(c, "pdf-p1-img").kind = "paragraph"; }],
    ["image resource must equal image_id", (c) => { fixtureBlock(c, "pdf-p1-img").resource_id = "other"; }],
    ["image block wrong source", (c) => { fixtureBlock(c, "pdf-p1-img").source_path = "paper.tex"; }],
    ["virtual image cannot be an asset", (c) => { c.assets.push({ id: "pdf-p1-img", mime: "image/png", base64: "aGVsbG8=", source_path: "paper.pdf" }); }],
    ["undeclared image block needs asset", (c) => { c.document.blocks.push({ id: "pdf-orphan", kind: "image", text: "x", runs: [], level: null, source_path: "paper.pdf", resource_id: "orphan-asset", note: null }); }],
    ["orphan PDF paragraph", (c) => { c.document.blocks.push({ id: "pdf-extra", kind: "paragraph", text: "x", runs: [], level: null, source_path: "paper.pdf", resource_id: null, note: null }); }],
    ["image block before text blocks", (c) => {
      const [image] = c.document.blocks.splice(4, 1);
      assert.ok(image);
      c.document.blocks.splice(1, 0, image);
    }],
    ["LaTeX block interleaved in PDF blocks", (c) => {
      const [latex] = c.document.blocks.splice(0, 1);
      assert.ok(latex);
      c.document.blocks.splice(4, 0, latex);
    }],
    ["LaTeX block after PDF blocks", (c) => {
      const [latex] = c.document.blocks.splice(0, 1);
      assert.ok(latex);
      c.document.blocks.push(latex);
    }],
    ["PDF paragraph block order differs from page order", (c) => {
      const first = c.document.blocks[1];
      c.document.blocks[1] = c.document.blocks[2];
      c.document.blocks[2] = first;
    }],
    ["duplicate block ownership", (c) => { fixturePdf(c).pages[0].text_ids.push("pdf-p3-1"); }],
    ["image id collides with text id", (c) => { fixturePdf(c).pages[1].image_id = "pdf-p1-1"; }],
    ["words out of block order", (c) => {
      const words = fixturePdf(c).pages[0].words;
      fixturePdf(c).pages[0].words = [words[2], words[0], words[1]];
    }],
    ["overlapping words", (c) => { fixturePdf(c).pages[0].words[1].start = 1; }],
    ["unsorted words within block", (c) => {
      const words = fixturePdf(c).pages[0].words;
      const first = words[0];
      words[0] = words[1];
      words[1] = first;
    }],
    ["uncovered non-whitespace character", (c) => { fixturePdf(c).pages[0].words[0].end = 1; }],
    ["word past block end", (c) => { fixturePdf(c).pages[0].words[1].end = 5; }],
    ["word splits surrogate pair", (c) => { fixturePdf(c).pages[0].words[2].end = 2; }],
    ["word refers to another page block", (c) => { fixturePdf(c).pages[0].words[0].block_id = "pdf-p3-1"; }],
    ["word outside normalized rectangle", (c) => { fixturePdf(c).pages[0].words[0].x = 0.9; }],
    ["scanned page with words", (c) => {
      fixturePdf(c).pages[1].words = [{ block_id: "pdf-p2-img", start: 0, end: 1, x: 0.1, y: 0.1, width: 0.1, height: 0.1 }];
    }],
  ];

  for (const [label, mutate] of cases) {
    const base = validPdfFixture();
    const candidate = structuredClone(base.workspace);
    mutate(candidate);
    assert.equal(ReviewWorkspaceV2Schema.safeParse(candidate).success, false, label);
    const issues = pdfContractErrors(candidate.document.pdf, {
      blocks: candidate.document.blocks,
      files: candidate.source.files,
      assetIds: candidate.assets.map((asset) => asset.id),
    });
    assert.ok(issues.length > 0, label + " shared validator");
  }
});

void test("PDF discussion follows a verified cross-page quote and rejects uncertain boundaries", () => {
  const { workspace, pdf } = validPdfFixture();
  const doc = workspace.document;
  const span = () => buildTextAnchorSpan(doc.blocks, "pdf-p1-2", 1, "pdf-p3-1", 1,
    { document: doc, allowAdjacentParagraphs: true });
  assert.equal(span(), null); // scan between the two text pages
  assert.ok(pdfSpanError(doc, { block_id: "b1", end_block_id: "pdf-p1-1" }));
  assert.ok(pdfSpanError(doc, { block_id: "pdf-p1-1", end_block_id: "pdf-p1-img" }));
  const [first, , last] = pdf.pages;
  doc.pdf = { ...pdf, pages: [first, { ...last, number: 2 }] };
  doc.blocks = doc.blocks.filter(b => b.id !== "pdf-p2-img");
  const selected = span();
  assert.ok(selected);
  const context = discussionContext(doc, resultTextAnchor(selected, workspace.snapshot_id));
  assert.ok("page" in context);
  assert.equal(context.page, 1);
  assert.equal(context.end_page, 2);
  assert.ok(context.paragraph.includes(selected.exact_quote));
  first.ambiguous = true;
  assert.equal(span(), null);
  assert.ok(pdfSpanError(doc, { block_id: "pdf-p1-1", end_block_id: "pdf-p1-2" }));
});

void test("extended image mark primitives, composite groups, spatial summaries, and visual evidence packs", async () => {
  const pngBytes = await readFile(path.resolve("harness/fixtures", "green-space.png"));
  const dims = parseImageDimensions(pngBytes, "image/png");
  assert.ok(dims && dims.width > 0 && dims.height > 0);
  const text = "# Results\n\nBefore figure context.\n\n![Plot caption](plot.png)\n\nAfter figure context.\n";
  const blocks = reviewBlocksFromMarkdown(text, "paper.md", { "plot.png": "plot" });
  const image = blocks.find((block) => block.kind === "image" && block.resource_id === "plot");
  assert.ok(image?.resource_id);
  const workspace = assembleReviewWorkspace({
    frozen: { workspace_id: "img-studio", entry_path: "paper.md", files: [{ path: "paper.md", sha256: "a".repeat(64) }], capture_limitations: [] },
    format: "markdown",
    adapter: "annotation-intake",
    title: "Image studio review",
    blocks,
    assets: [{ id: "plot", mime: "image/png", base64: pngBytes.toString("base64"), source_path: "paper.md" }],
  });
  const baseAnchor = {
    kind: "image" as const,
    snapshot_id: workspace.snapshot_id,
    block_id: image.id,
    exact_quote: image.text,
    prefix: "",
    suffix: "",
    resource_id: image.resource_id,
  };
  const validMarks = [
    { kind: "ellipse" as const, cx: 0.72, cy: 0.25, rx: 0.12, ry: 0.1, intent: "issue" as const, label: "图例区", style: { color: "red" as const, stroke_width: "thick" as const, line_style: "dashed" as const } },
    { kind: "polygon" as const, points: [{ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.12 }, { x: 0.25, y: 0.35 }], style: { color: "purple" as const } },
    { kind: "line" as const, from: { x: 0.1, y: 0.5 }, to: { x: 0.9, y: 0.5 }, style: { color: "blue" as const, line_style: "dashed" as const } },
    { kind: "arrow" as const, from: { x: 0.15, y: 0.2 }, to: { x: 0.75, y: 0.75 }, double_headed: true, intent: "revise" as const },
    { kind: "highlighter" as const, points: [{ x: 0.2, y: 0.8 }, { x: 0.5, y: 0.8 }, { x: 0.8, y: 0.8 }], width: 0.03, style: { color: "amber" as const, opacity: 0.36 } },
    { kind: "callout" as const, target: { x: 0.4, y: 0.4 }, box: { x: 0.6, y: 0.25 }, text: "缺少误差棒", intent: "question" as const },
    {
      kind: "group" as const,
      intent: "revise" as const,
      label: "配色不一致",
      marks: [
        { kind: "rectangle" as const, x: 0.08, y: 0.12, width: 0.28, height: 0.32, style: { color: "red" as const } },
        { kind: "arrow" as const, from: { x: 0.36, y: 0.28 }, to: { x: 0.68, y: 0.28 }, style: { color: "amber" as const } },
      ],
    },
  ];
  const comments = validMarks.map((mark, index) => ({
    comment_id: `IMG-${String(index + 1)}`,
    origin: "user" as const,
    body: `Review note ${String(index + 1)}`,
    anchor: ReviewImageAnchorSchema.parse({ ...baseAnchor, mark }),
  }));
  const result = createReviewWorkspaceResultV2({ workspace, revision: 1, exportedAt: "2026-12-28T16:00:00+08:00", comments });
  const validated = validateReviewResultAgainstWorkspace(result, workspace);
  assert.equal(validated.comments.length, validMarks.length);

  // Reject invalid shapes and nested groups.
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "ellipse", cx: 0.95, cy: 0.5, rx: 0.1, ry: 0.1 }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "polygon", points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }] }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "callout", target: { x: 0.2, y: 0.2 }, box: { x: 0.3, y: 0.3 }, text: "   " }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({ kind: "group", marks: [{ kind: "point", x: 0.5, y: 0.5 }] }).success, false);
  assert.equal(ReviewImageMarkSchema.safeParse({
    kind: "group",
    marks: [
      { kind: "point", x: 0.2, y: 0.2 },
      { kind: "group", marks: [{ kind: "point", x: 0.3, y: 0.3 }, { kind: "point", x: 0.4, y: 0.4 }] },
    ],
  }).success, false);
  assert.equal(ReviewTextOrWholeAnchorSchema.safeParse(comments[comments.length - 1]?.anchor).success, false);

  // Spatial summary + PDF overlapping text extraction + discussion context enrichment.
  const groupSummary = describeSpatialRegion(validMarks[6], dims);
  assert.equal(groupSummary.sub_mark_count, 2);
  assert.ok(groupSummary.bounds_px && groupSummary.bounds_px.width > 0);
  const ctx = discussionContext(workspace.document, comments[6].anchor);
  assert.ok("image_mark_summary" in ctx && typeof ctx.image_mark_summary === "string" && ctx.image_mark_summary.includes("复合标记"));
  const pdfFixture = validPdfFixture();
  const pdfOverlap = extractOverlappingPdfText(
    { kind: "rectangle", x: 0.05, y: 0.05, width: 0.5, height: 0.2 },
    pdfFixture.pdf.pages[0],
    new Map(pdfFixture.workspace.document.blocks.map((b) => [b.id, b])),
  );
  assert.ok(pdfOverlap && pdfOverlap.includes("甲乙"));

  // Host visual evidence pack (SVG-only fallback path verified deterministically).
  const outDir = await mkdtemp(path.join(os.tmpdir(), "rs-img-evidence-"));
  const pack = await materializeImageEvidencePack({ result: validated, outputDir: outDir, rasterize: false });
  assert.ok(pack);
  assert.equal(pack.digest.schema_version, "image-annotation-digest.v1");
  assert.equal(pack.digest.rasterizer, "none");
  assert.equal(pack.digest.figure_count, 1);
  assert.equal(pack.digest.comment_count, validMarks.length);
  const fig = pack.digest.figures[0];
  assert.ok(fig);
  assert.deepEqual(fig.image_size, dims);
  assert.ok(fig.visual_files.overview_svg);
  assert.equal(fig.visual_files.overview_png, null);
  const overviewSvg = await readFile(path.join(outDir, fig.visual_files.overview_svg), "utf8");
  assert.match(overviewSvg, /<svg /);
  assert.match(overviewSvg, /#7a/);
  const summaryMd = await readFile(pack.summaryPath, "utf8");
  assert.match(summaryMd, /Image Annotation Evidence Summary/);
  assert.match(summaryMd, /配色不一致/);
});
