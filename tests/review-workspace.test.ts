import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { generateAnnotationReviewCopy, removeUntouchedAnnotationSlots } from "../src/annotation-intake.js";
import {
  ReviewWorkspaceV2Schema,
  createReviewWorkspaceResultV2,
  reviewWorkspaceInstruction,
  validateReviewResultAgainstWorkspace,
} from "../src/review-workspace.js";
import { REVIEW_PREVIEW_CASES, renderReviewWorkspacePreview, reviewWorkspacePreviewSamples } from "../harness/review-workspace-preview.js";

const MANUSCRIPT = "<!--block:intro-->\n# Introduction\n原始段落。\n";

void test("review-copy JSON round trips exact bytes", () => {
  const copy = generateAnnotationReviewCopy({ baseText: MANUSCRIPT });
  const roundTrip = JSON.parse(JSON.stringify(copy)) as typeof copy;
  assert.equal(removeUntouchedAnnotationSlots(roundTrip), MANUSCRIPT);
});

void test("static workspace stays self-contained and keeps user content out of HTML parsing", async () => {
  // Source-level zero-tolerance check for unsafe DOM/eval APIs across all review-workspace TypeScript/TSX modules.
  const srcRoot = path.resolve("review-workspace", "src");
  const collect = async (dir: string): Promise<string[]> => {
    const { readdir } = await import("node:fs/promises");
    const entries = await readdir(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...(await collect(full)));
      else if (entry.isFile() && /\.(?:ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  const sourceFiles = await collect(srcRoot);
  assert.ok(sourceFiles.length > 0, "review-workspace TypeScript sources exist");
  const forbiddenSource = /\b(?:dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write|document\.writeln|eval\s*\(|new\s+Function)\b/;
  for (const file of sourceFiles) {
    const content = (await readFile(file, "utf8")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(content, forbiddenSource, path.relative(srcRoot, file));
  }

  for (const [file, contractPatterns] of [
    ["review-workspace/index.html", [/review-workspace\.v2/, /review-workspace-result\.v2/]],
    ["review-workspace/revision-master.html", [/revision-master-review-workspace\.v1/, /revision-master-review-result\.v1/]],
  ] as const) {
    const html = await readFile(path.resolve(file), "utf8");
    assert.match(html, /connect-src 'none'/, file);
    for (const pattern of contractPatterns) assert.match(html, pattern, file);
    for (const theme of ["clear", "ink", "moss", "abyss", "graphite"]) {
      assert.ok(html.includes(`:root[data-theme="${theme}"]`), `${file} missing theme ${theme}`);
    }
    assert.doesNotMatch(html, /<script\s+src=|<link\s+[^>]*href=/i, file);
    assert.doesNotMatch(html, /\b(?:document\.write|eval\s*\()\b/, file);
  }
});

void test("illustrated article preview carries a readable chart, three-row table, display math and a figure note", () => {
  const sample = ReviewWorkspaceV2Schema.parse(reviewWorkspacePreviewSamples()["article-rendered"]);
  const tableCells = sample.document.blocks.filter((block) => block.kind === "table-cell").map((block) => block.text);
  assert.ok(tableCells.length >= 20);
  for (const district of ["东城区", "西城区", "南城区"]) assert.ok(tableCells.includes(district));
  assert.ok(sample.document.blocks.some((block) => block.kind === "formula" && block.text.includes("β_3 S_i")));

  const image = sample.document.blocks.find((block) => block.kind === "image");
  assert.ok(image);
  assert.match(image.text, /虚构样稿/);
  const asset = sample.assets.find((entry) => entry.id === image.resource_id);
  assert.ok(asset);
  const png = Buffer.from(asset.base64, "base64");
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.ok(png.readUInt32BE(16) >= 800);
  assert.ok(png.readUInt32BE(20) >= 360);
  const figureItem = sample.items.find((item) => sample.document.item_locations?.some((location) => location.item_id === item.item_id && location.block_id === image.id));
  assert.ok(figureItem);
  assert.match(figureItem.source_text, /虚构样稿/);
});

void test("bilingual preview keeps paired sides independently annotated and rejects broken pairings", () => {
  const workspace = ReviewWorkspaceV2Schema.parse(reviewWorkspacePreviewSamples()["bilingual"]);
  const bilingual = workspace.document.bilingual;
  assert.ok(bilingual);
  assert.equal(workspace.items.length, 0);
  assert.equal(bilingual.source_language, "en");
  assert.equal(bilingual.translation_language, "zh-Hans");
  assert.equal(bilingual.translation_path, "paper.zh.md");
  assert.ok(bilingual.rows.length >= 4);
  const pairedIds = bilingual.rows.flatMap((row) => [...row.source, ...row.translation]);
  assert.equal(new Set(pairedIds).size, workspace.document.blocks.length);
  assert.ok(workspace.document.blocks.filter((block) => block.kind === "paragraph").length >= 4);
  const formulas = workspace.document.blocks.filter((block) => block.kind === "formula");
  assert.equal(formulas.length, 2);
  assert.ok(formulas.every((block) => block.display && block.text.includes("\\beta_0")));

  const source = workspace.document.blocks.find((block) => block.id === bilingual.rows[1]?.source[0]);
  const translation = workspace.document.blocks.find((block) => block.id === bilingual.rows[1]?.translation[0]);
  assert.ok(source);
  assert.ok(translation);
  assert.equal(translation.id, "translation-" + source.id);
  assert.equal(source.source_path, workspace.source.entry_path);
  assert.equal(translation.source_path, bilingual.translation_path);
  const result = createReviewWorkspaceResultV2({
    workspace, revision: 1, exportedAt: "2026-09-29T10:00:00Z", comments: [
      { comment_id: "U-EN", origin: "user", body: "Clarify the association.", anchor: { kind: "whole", snapshot_id: workspace.snapshot_id, block_id: source.id, exact_quote: source.text, prefix: "", suffix: "", resource_id: source.resource_id } },
      { comment_id: "U-ZH", origin: "user", body: "说明这是关联。", anchor: { kind: "whole", snapshot_id: workspace.snapshot_id, block_id: translation.id, exact_quote: translation.text, prefix: "", suffix: "", resource_id: translation.resource_id } },
    ],
  });
  const validated = validateReviewResultAgainstWorkspace(result, workspace);
  assert.equal(validated.comments.length, 2);
  assert.deepEqual(validated.workspace.document.bilingual, bilingual);

  const omitted = structuredClone(workspace);
  assert.ok(omitted.document.bilingual);
  omitted.document.bilingual.rows.pop();
  assert.throws(() => validateReviewResultAgainstWorkspace({ ...result, workspace: omitted }, workspace));

  const duplicated = structuredClone(workspace);
  assert.ok(duplicated.document.bilingual);
  duplicated.document.bilingual.rows.push(structuredClone(duplicated.document.bilingual.rows[0]));
  assert.throws(() => validateReviewResultAgainstWorkspace({ ...result, workspace: duplicated }, workspace));

  const wrongSide = structuredClone(workspace);
  assert.ok(wrongSide.document.bilingual);
  const first = wrongSide.document.bilingual.rows[0];
  assert.ok(first);
  wrongSide.document.bilingual.rows[0] = { source: first.translation, translation: first.source };
  assert.throws(() => validateReviewResultAgainstWorkspace({ ...result, workspace: wrongSide }, workspace));
});

void test("preview samples use the real v2 adapters and embed manuscript content safely", async () => {
  const sourceHtml = await readFile(path.resolve("review-workspace/index.html"), "utf8");
  assert.doesNotMatch(sourceHtml, /开发样例/);
  const samples = reviewWorkspacePreviewSamples();
  assert.deepEqual(Object.keys(samples), REVIEW_PREVIEW_CASES.map((item) => item.id));
  for (const { id } of REVIEW_PREVIEW_CASES) {
    const sample = ReviewWorkspaceV2Schema.parse(samples[id]);
    if (id === "empty") assert.equal(sample.items.length, 0);
    else if (id === "bilingual") {
      assert.equal(sample.adapter, "annotation-intake");
      assert.equal(sample.items.length, 0);
      assert.ok(sample.document.bilingual);
      assert.ok(sample.document.blocks.length >= 8);
    } else {
      assert.equal(sample.adapter, id.startsWith("article-") ? "annotation-intake" : "paper-humanizer");
      assert.ok(sample.items.length >= 4);
      assert.ok(sample.document.blocks.length >= 8);
      assert.ok(sample.document.item_locations?.length);
    }
    if (id.startsWith("humanizer-candidate-")) assert.ok(sample.document.comparison?.rows.length);
    if (id.endsWith("fallback")) assert.ok(sample.document.blocks.every((block) => block.kind === "raw-source"));
    const firstBlock = sample.document.blocks.find((block) => block.text.length > 0);
    assert.ok(firstBlock);
    const commentBlocks = sample.document.comparison
      ? [sample.document.comparison.rows[0].before_block_id, sample.document.comparison.rows[0].after_block_id]
      : [firstBlock.id];
    const comments = commentBlocks.map((blockId, index) => {
      const block = sample.document.blocks.find((entry) => entry.id === blockId);
      assert.ok(block);
      return { comment_id: `U-${String(index + 1)}`, origin: "user" as const, body: "Review this block", anchor: { kind: "whole" as const, snapshot_id: sample.snapshot_id, block_id: block.id, exact_quote: block.text, prefix: "", suffix: "", resource_id: block.resource_id } };
    });
    const result = createReviewWorkspaceResultV2({ workspace: sample, revision: 1, exportedAt: "2026-09-29T10:00:00Z", comments });
    assert.equal(validateReviewResultAgainstWorkspace(result, sample).comments.length, commentBlocks.length);
    const preview = renderReviewWorkspacePreview(sourceHtml, sample);
    const embedded = /atob\('([^']+)'\)/.exec(preview)?.[1];
    assert.ok(embedded);
    assert.deepEqual(JSON.parse(Buffer.from(embedded, "base64").toString("utf8")), sample);
    assert.equal(preview.includes("window.__previewUnsafe"), false);
    assert.equal(preview.slice(0, sourceHtml.indexOf("</body>")), sourceHtml.slice(0, sourceHtml.indexOf("</body>")));
    assert.match(preview, /<\/body>\s*<\/html>\s*$/);
  }
  for (const capability of ["check-paper-humanization-review", "transform-paper-humanization-revision", "design-review-response-workboard-planning", "generation-review-response-round"]) {
    assert.equal(await readFile(path.resolve("skills/capabilities", capability, "review-workspace/index.html"), "utf8"), sourceHtml);
  }
  assert.doesNotMatch(renderReviewWorkspacePreview(sourceHtml, samples["article-rendered"]), /<script>window\.__previewUnsafe/);
});

void test("new instruction hints expose humanizer and revision-master browser review", async () => {
  const humanizer = reviewWorkspaceInstruction({ profileId: "paper-humanizer", selector: "node:run/review", capabilityId: "check-paper-humanization-review", packageRoot: path.resolve("skills/capabilities/check-paper-humanization-review") });
  assert.equal(humanizer?.adapter, "paper-humanizer");
  assert.equal(humanizer?.surface, "local-session");
  assert.ok(humanizer?.session_tool_path?.endsWith(path.join("review-workspace", "session-cli.js")));
  assert.equal(humanizer?.asset_path, path.resolve("review-workspace/index.html"));
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-workbench-"));
  try {
    await mkdir(path.join(root, "review-workspace"), { recursive: true });
    await mkdir(path.join(root, "workbench"), { recursive: true });
    await writeFile(path.join(root, "review-workspace", "revision-master.html"), "<html></html>");
    await writeFile(path.join(root, "workbench", "review_workbench.py"), "# tool");
    await writeFile(path.join(root, "workbench", "README.md"), "# guide");
    const coverage = reviewWorkspaceInstruction({ profileId: "review-response", selector: "node:run/comment-atomization", capabilityId: "transform-review-response-comment-atomization", packageRoot: root });
    assert.equal(coverage?.adapter, "review-response");
    assert.equal(coverage?.descriptor_schema, "revision-master-review-workspace.v1");
    assert.equal(coverage?.result_schema, "revision-master-review-result.v1");
    assert.deepEqual((coverage as { review_stages?: unknown } | undefined)?.review_stages, ["coverage"]);
    assert.equal(coverage?.asset_path, path.join(root, "review-workspace", "revision-master.html"));
    assert.equal((coverage as { tool_path?: unknown } | undefined)?.tool_path, path.join(root, "workbench", "review_workbench.py"));
    assert.equal((coverage as { guide_path?: unknown } | undefined)?.guide_path, path.join(root, "workbench", "README.md"));
    const missing = reviewWorkspaceInstruction({ profileId: "review-response", selector: "node:run/round", capabilityId: "generation-review-response-round", packageRoot: "/tmp/package" });
    assert.equal(missing?.asset_path, null);
    assert.equal((missing as { tool_path?: unknown } | undefined)?.tool_path, null);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  const context = reviewWorkspaceInstruction({ profileId: "review-response", selector: "gate:run/review-response-strategy" });
  assert.equal(context?.adapter, "review-response");
  assert.equal((context as { review_stages?: unknown } | undefined)?.review_stages, null);
  assert.equal(context?.asset_path, null);
  assert.equal(reviewWorkspaceInstruction({ profileId: "minimal", selector: "profile:minimal" }), undefined);
});

void test("manuscript procedure hints reuse the shared annotation-intake page", async () => {
  const sharedAsset = path.resolve("review-workspace/index.html");
  const sharedHtml = await readFile(sharedAsset, "utf8");
  const capabilities = [
    "academic-paper",
    "generation-manuscript-drafting",
    "transform-revision-roadmap-parsing",
    "transform-revision-patching",
  ];
  for (const capabilityId of capabilities) {
    const hint = reviewWorkspaceInstruction({
      profileId: "minimal",
      selector: `procedure:${capabilityId}`,
      capabilityId,
      packageRoot: "/tmp/package",
    });
    assert.equal(hint?.adapter, "annotation-intake", capabilityId);
    assert.equal(hint?.descriptor_schema, "review-workspace.v2", capabilityId);
    assert.equal(hint?.result_schema, "review-workspace-result.v2", capabilityId);
    assert.equal(hint?.asset_path, sharedAsset, capabilityId);
    assert.equal(await readFile(hint?.asset_path ?? "", "utf8"), sharedHtml, capabilityId);
  }
  assert.equal(
    reviewWorkspaceInstruction({ profileId: "paper-humanizer", selector: "node:run/draft", capabilityId: "generation-manuscript-drafting", packageRoot: "/tmp/package" })?.adapter,
    "paper-humanizer",
  );
});
