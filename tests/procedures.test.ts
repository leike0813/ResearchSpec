import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { COMPANION_INTENTS } from "../src/adapters/companion/index.js";
import { loadBaseCapabilityRegistry } from "../src/capabilities/registry.js";
import { ARSU_SKILL_IDS } from "../src/arsu-converter/routing/contracts.js";
import { sha256 } from "../src/core/workspace/write-plan.js";
import { loadPluginExtensionRegistry } from "../src/plugins/extensions.js";
import { loadProcedureCatalog, procedureCard, readProcedureContent } from "../src/procedures/catalog.js";
import { buildProcedurePacket } from "../src/procedures/packet.js";
import { searchProcedures } from "../src/procedures/search.js";

void test("procedure catalog is derived, ranked, and progressively disclosed", async () => {
  const [catalog, core, extensions] = await Promise.all([
    loadProcedureCatalog(),
    loadBaseCapabilityRegistry(),
    loadPluginExtensionRegistry(),
  ]);
  assert.equal(catalog.size, ARSU_SKILL_IDS.length + COMPANION_INTENTS.length - 1 + core.capabilities.size + extensions.capabilities.size);
  assert.deepEqual(
    [...catalog.values()].filter((item) => item.kind === "companion").map((item) => item.id).sort(),
    ["researchspec-decide", "researchspec-propose", "researchspec-verify"],
  );
  assert.equal(catalog.has("researchspec-cli-handbook"), false);
  const deep = await searchProcedures(catalog, "deep research");
  assert.deepEqual(deep.items.slice(0, 1).map((item) => item.procedure.id), ["deep-research"]);
  const procedure = catalog.get("deep-research");
  assert.ok(procedure);
  const card = procedureCard(procedure);
  assert.equal("content" in card, false);
  assert.equal(card.selector, "procedure:deep-research");
  assert.equal(card.inputs.length, 0);
  assert.equal(card.outputs.length, 0);
});

void test("candidate cards carry declared manifest roles and routing intents", async () => {
  const catalog = await loadProcedureCatalog();
  const required = (id: string) => {
    const procedure = catalog.get(id);
    assert.ok(procedure, id);
    return procedure;
  };
  const literature = procedureCard(required("discovery-literature-search-screening"));
  assert.deepEqual(literature.inputs, ["rq_brief", "methodology_blueprint"]);
  assert.deepEqual(literature.outputs, ["annotated_bibliography"]);
  const comparison = procedureCard(required("analysis-paper-patent-comparison"));
  assert.deepEqual(comparison.inputs, ["paper_source", "patent_source"]);
  assert.deepEqual(comparison.outputs, ["comparison_report"]);
  assert.deepEqual(comparison.profiles, []);
  const filing = procedureCard(required("generation-chinese-patent-filing"));
  assert.deepEqual(filing.modes, ["standalone"]);
  assert.deepEqual(filing.profiles, []);
  assert.deepEqual(filing.domains, ["intellectual-property-materials"]);
  const routed = required("deep-research");
  assert.ok((routed.intents?.length ?? 0) > 0, "routing intents come from ARSU skills and routes");
  assert.ok((routed.intents ?? []).includes("synthesize scholarly evidence"));
  const companion = procedureCard(required("researchspec-verify"));
  assert.deepEqual(companion.inputs, []);
  assert.deepEqual(companion.outputs, []);
});

void test("workspace organization stays with the coordinator outside graph execution", async () => {
  const procedure = (await loadProcedureCatalog()).get("workspace-organization");
  assert.ok(procedure);
  assert.deepEqual(procedureCard(procedure).modes, ["standalone"]);
  const packet = await buildProcedurePacket(procedure, { mode: "standalone", workspace: "/workspace" });
  assert.deepEqual(packet.delegation, { recommended_agent: null, reason: "coordinator" });
  assert.equal(packet.authority.workflow_state, "forbidden");
  await assert.rejects(buildProcedurePacket(procedure, { mode: "graph", workspace: "/workspace" }));
});

void test("bilingual natural requests reach suitable candidates without Agent translation", async () => {
  const catalog = await loadProcedureCatalog();
  const cases = [
    ["帮我整理这个项目", ["workspace-organization"]],
    ["盘点实验目录", ["workspace-organization"]],
    ["升级研究记录", ["workspace-organization"]],
    ["migrate legacy workspace", ["workspace-organization"]],
    ["文献检索与综合", [
      "discovery-literature-search-screening",
      "deep-research",
      "analysis-evidence-synthesis",
      "discovery-literature-monitoring",
    ]],
    ["帮我写一份论文大纲 outline", [
      "design-manuscript-structure-design",
      "academic-paper",
      "generation-manuscript-drafting",
    ]],
    ["证据检查 claim verification", [
      "check-claim-faithfulness-audit",
      "analysis-evidence-synthesis",
      "check-citation-verification-summary",
      "check-temporal-integrity-verification",
    ]],
    ["审稿回复", [
      "design-review-response-intake",
      "generation-review-response-round",
      "transform-review-response-comment-atomization",
      "design-review-response-workboard-planning",
    ]],
    ["专利文献阅读", ["analysis-patent-reading", "transform-patent-research-evidence"]],
    ["根据科研成果走研究转专利流程", ["design-patent-intake"]],
    ["中国专利 CNIPA XML ZIP 提交包", ["generation-chinese-patent-filing"]],
    ["PCT 国际申请进入中国国家阶段", ["generation-chinese-patent-filing"]],
    ["帮我为这个软件准备软件著作权登记材料", ["plugin-software-copyright-materials"]],
    ["比较这篇论文和这件专利的技术异同", ["analysis-paper-patent-comparison"]],
    ["按权利要求制作 Excel 对照表", ["analysis-patent-claim-chart"]],
    ["历史档案研究", [
      "plugin-historical-research",
      "plugin-historical-source-analysis",
      "plugin-historical-source-identification",
    ]],
    ["金融财报分析", [
      "plugin-financial-statement-analysis",
      "plugin-financial-event-evidence",
      "plugin-financial-company-fundamentals",
    ]],
    ["课程与教学设计", [
      "plugin-education-agent-skills-curriculum-knowledge-architecture-designer",
      "plugin-education-agent-skills-curriculum-crosswalk",
      "plugin-education-agent-skills-competency-unpacker",
      "plugin-education-agent-skills-scope-and-sequence-designer",
    ]],
  ] as const;
  for (const [query, suitable] of cases) {
    const result = await searchProcedures(catalog, query);
    const top = result.items.slice(0, 5).map((item) => item.procedure.id);
    assert.equal(top.some((id) => suitable.includes(id as never)), true, `${query} found no suitable candidate: ${top.join(", ")}`);
  }
});

void test("real research sentences reach suitable candidates offline", async () => {
  const catalog = await loadProcedureCatalog();
  const cases = [
    ["把所有 figures 按章节集中存放", ["workspace-organization"], []],
    ["生成新的 figures", ["generation-figure-generation"], ["workspace-organization"]],
    ["为课堂展示设计评分标准", ["plugin-education-agent-skills-criterion-referenced-rubric-generator"], []],
    ["整理审稿意见", ["transform-review-response-comment-atomization", "design-review-response-intake"], ["workspace-organization"]],
    ["帮我把这一章的文献综述整理出来", ["discovery-literature-search-screening", "deep-research", "analysis-evidence-synthesis"], []],
    [
      "I need to write a patent disclosure from my research results",
      ["generation-patent-disclosure", "design-patent-intake", "check-patent-disclosure"],
      [],
    ],
    [
      "check whether the citations in my bibliography are real",
      [
        "check-reference-integrity-verification",
        "check-citation-format-compliance",
        "check-citation-existence-verification",
        "check-citation-verification-summary",
      ],
      [],
    ],
    [
      "审稿人提了意见，帮我起草逐条回复",
      [
        "transform-review-response-comment-atomization",
        "design-review-response-workboard-planning",
        "analysis-review-response-manuscript-analysis",
      ],
      ["design-writing-intake", "generation-abstract-writing"],
    ],
    [
      "screen 这批 papers for duplicate and 低质量 records",
      ["sr-screener", "discovery-literature-search-screening", "deep-research", "discovery-source-quality-grading"],
      ["plugin-tooluniverse-crispr-screen-analysis", "plugin-tooluniverse-functional-genomics-screens"],
    ],
  ] as const;
  for (const [query, suitable, unsuitable] of cases) {
    const result = await searchProcedures(catalog, query);
    assert.equal(result.retrieval.effective_mode, "offline", query);
    const top = result.items.slice(0, 5).map((item) => item.procedure.id);
    assert.equal(top.some((id) => suitable.includes(id as never)), true, `${query} found no suitable candidate: ${top.join(", ")}`);
    const leading = result.items.slice(0, 3).map((item) => item.procedure.id);
    for (const id of unsuitable) assert.equal(leading.includes(id), false, `${query} leads with ${id}`);
  }
  // Screening a set of papers is a literature-screening task even though a genomics tool
  // repeats the same word; the leading candidate must still be the screening procedure.
  const screening = await searchProcedures(catalog, "screen 这批 papers for duplicate and 低质量 records");
  assert.ok(["sr-screener", "discovery-literature-search-screening"].includes(screening.items[0]?.procedure.id ?? ""));
});

void test("standalone and graph packets share package content but not authority", async () => {
  const procedure = (await loadProcedureCatalog()).get("design-research-question-formulation");
  assert.ok(procedure);
  const standalone = await buildProcedurePacket(procedure, { mode: "standalone", workspace: "/workspace" });
  const graph = await buildProcedurePacket(procedure, {
    mode: "graph",
    workspace: "/workspace",
    authority: { workflow_state: "cli-only" },
    completion: { action: "advance_node", selector: "node:run-a/node" },
  });
  assert.equal(standalone.procedure.content_sha256, sha256(await readProcedureContent(procedure)));
  assert.equal(standalone.procedure.content_sha256, graph.procedure.content_sha256);
  assert.equal(standalone.material_bindings, undefined);
  assert.deepEqual(standalone.file_guidance.defaults, {
    data: "data/", literature: "literature/", reusable_code: "code/", experiments: "experiments/",
    manuscript: "manuscript/", work: "work/", releases: "outputs/", scratch: "work/scratch/",
  });
  assert.deepEqual(graph.file_guidance, standalone.file_guidance);
  assert.equal(standalone.package.root, graph.package.root);
  assert.deepEqual(standalone.delegation, { recommended_agent: "researchspec-executor", reason: "llm-producer" });
  assert.deepEqual(graph.delegation, standalone.delegation);
  assert.equal(standalone.authority.workflow_state, "forbidden");
  assert.equal(graph.authority.workflow_state, "cli-only");
  assert.notDeepEqual(standalone.completion, graph.completion);
});

void test("procedure packets recommend native roles only for eligible LLM work", async () => {
  const catalog = await loadProcedureCatalog();
  const cases = [
    ["check-claim-faithfulness-audit", { recommended_agent: "researchspec-reviewer", reason: "llm-independent-review" }],
    ["transform-revision-patching", { recommended_agent: null, reason: "non-llm" }],
    ["generation-humanization-reference", { recommended_agent: null, reason: "reference-only" }],
    ["deep-research", { recommended_agent: null, reason: "coordinator" }],
  ] as const;
  for (const [id, expected] of cases) {
    const procedure = catalog.get(id);
    assert.ok(procedure, id);
    const packet = await buildProcedurePacket(procedure, { mode: "standalone", workspace: "/workspace" });
    assert.deepEqual(packet.delegation, expected, id);
  }
});

void test("review handoffs resolve the shared template and any recovery page in both modes", async () => {
  const catalog = await loadProcedureCatalog();
  const generic = path.resolve("review-workspace/index.html");
  const workbench = path.resolve("review-workspace/revision-master.html");
  for (const [id, active, ...recovery] of [
    ["check-paper-humanization-review", generic],
    ["transform-paper-humanization-revision", generic],
    ["transform-review-response-comment-atomization", workbench],
    ["design-review-response-workboard-planning", workbench, generic],
    ["generation-review-response-round", workbench, generic],
  ]) {
    const procedure = catalog.get(id);
    assert.ok(procedure);
    for (const mode of ["standalone", "graph"] as const) {
      const packet = await buildProcedurePacket(procedure, { mode, workspace: "/workspace" });
      assert.equal(packet.review_workspace?.asset_path, active, id);
      for (const file of [active, ...recovery]) {
        const resource = packet.package.resources.find(item => path.resolve(packet.package.root, item.path) === file);
        assert.equal(resource?.sha256, sha256(await readFile(file, "utf8")), id);
      }
    }
  }
});

void test("manuscript procedure packets expose the shared annotation-intake review page", async () => {
  const catalog = await loadProcedureCatalog();
  const sharedAsset = path.resolve("review-workspace/index.html");
  const assertHint = (packet: Awaited<ReturnType<typeof buildProcedurePacket>>, label: string) => {
    assert.equal(packet.review_workspace?.adapter, "annotation-intake", label);
    assert.equal(packet.review_workspace?.descriptor_schema, "review-workspace.v2", label);
    assert.equal(packet.review_workspace?.result_schema, "review-workspace-result.v2", label);
    assert.equal(packet.review_workspace?.asset_path, sharedAsset, label);
    assert.deepEqual(packet.review_workspace?.prompt, { owner: "coordinator", offer: ["browser", "dialogue"], task_network_choice: ["local", "lan"] });
    assert.ok(packet.completion.coordinator_review);
  };
  for (const id of ["generation-manuscript-drafting", "transform-revision-roadmap-parsing", "transform-revision-patching"]) {
    const procedure = catalog.get(id);
    assert.ok(procedure, id);
    for (const mode of ["standalone", "graph"] as const) {
      assertHint(await buildProcedurePacket(procedure, { mode, workspace: "/workspace" }), `${id}:${mode}`);
    }
  }
  const academicPaper = catalog.get("academic-paper");
  assert.ok(academicPaper);
  assertHint(await buildProcedurePacket(academicPaper, { mode: "standalone", workspace: "/workspace" }), "academic-paper:standalone");
  assert.equal((await stat(sharedAsset)).isFile(), true);
});
