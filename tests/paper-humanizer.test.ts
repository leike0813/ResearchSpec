import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { PaperHumanizerPlanSchema } from "../src/review-workspace/adapters.js";
import { uvPythonArgs } from "./helpers/python.js";

import { authorCapabilityPackage } from "../src/arsu-converter/authoring/author.js";
import { PAPER_HUMANIZER_AUTHORING_OPTIONS, PAPER_HUMANIZER_AUTHORING_SOURCES } from "../src/arsu-converter/authoring/paper-humanizer-sources.js";
import { parseCapabilityGraphProfile, findUnreachableGraphNodes } from "../src/core/contracts/capability-graph.js";
import { loadCapabilityRegistry, validateGraphAgainstCapabilityRegistry } from "../src/capabilities/registry.js";
import { PAPER_HUMANIZER_REFERENCE_MODE_SKILL_PATH } from "../src/core-skills/paper-humanizer/reference-mode.js";
import { PAPER_HUMANIZER_GRAPH_PROFILE, PAPER_HUMANIZER_GRAPH_PROFILE_TEXT } from "../src/arsu-converter/workflow/graph-profiles/paper-humanizer.js";

const root = process.cwd();

function sha256(text: string | Buffer): string {
  return createHash("sha256").update(text).digest("hex");
}

void test("paper-humanizer extraction index verifies against the pinned vendor", async () => {
  const index = JSON.parse(await readFile(path.join(root, "authoring/paper-humanizer/extraction-index.json"), "utf8")) as {
    artifact_count: number;
    artifacts: Array<{ artifact_id: string; path: string; sha256: string; sources: string[] }>;
  };
  assert.equal(index.artifact_count, index.artifacts.length);
  assert.ok(index.artifact_count > 0);
  for (const artifact of index.artifacts) {
    assert.equal(artifact.sources.length, 1);
    const source = artifact.sources[0] ?? "";
    const rangeMatch = /（L(\d+)-(\d+)）$/.exec(source);
    const sourcePath = source.replace("（全文）", "").replace(/（L\d+-\d+）$/, "").replace("vendor/paper-humanizer/", "vendor/paper-humanizer/upstream/");
    const upstreamText = await readFile(path.join(root, sourcePath), "utf8");
    const upstream = rangeMatch
      ? upstreamText.split("\n").slice(Number(rangeMatch[1]) - 1, Number(rangeMatch[2])).join("\n") + "\n"
      : upstreamText;
    const extractionText = await readFile(path.join(root, artifact.path), "utf8");
    const headerEnd = extractionText.indexOf("-->");
    assert.notEqual(headerEnd, -1, artifact.artifact_id);
    assert.equal(extractionText.slice(headerEnd + 3).replace(/^\r?\n+/, ""), rangeMatch ? upstream.slice(0, -1) : upstream, artifact.artifact_id);
    assert.equal(sha256(upstream), artifact.sha256, artifact.artifact_id);
  }
});

void test("paper-humanizer capability packages are authored and registered", async () => {
  const registry = await loadCapabilityRegistry();
  for (const capabilityId of [
    "generation-humanization-reference",
    "check-paper-humanization-review",
    "transform-paper-humanization-revision",
    "check-paper-humanization-verification",
  ]) {
    const registered = registry.capabilities.get(capabilityId);
    assert.ok(registered, capabilityId);
    assert.equal(registered.manifest.provenance.origin, "vendor-derived");
    assert.ok(registered.manifest.provenance.extraction_artifact_ids?.some((id) => id.startsWith("PH-")));
    assert.match(await readFile(path.join(registered.packageRoot, "SKILL.md"), "utf8"), /## Completion/);
    assert.equal((await readdir(path.join(registered.packageRoot, "knowledge"))).length > 0, true);
    if (["check-paper-humanization-review", "transform-paper-humanization-revision"].includes(capabilityId)) {
      assert.match(await readFile(path.join(registered.packageRoot, "review-workspace/index.html"), "utf8"), /review-workspace-result\.v2/);
    }
  }
});

void test("paper-humanizer graph profile resolves against the bundled registry", async () => {
  const graph = parseCapabilityGraphProfile(PAPER_HUMANIZER_GRAPH_PROFILE);
  assert.equal(graph.profile_id, "paper-humanizer");
  assert.deepEqual(findUnreachableGraphNodes(graph), []);
  const registry = await loadCapabilityRegistry();
  assert.deepEqual(validateGraphAgainstCapabilityRegistry(registry, graph), []);
  assert.equal(PAPER_HUMANIZER_GRAPH_PROFILE_TEXT.includes("paper-humanizer-plan"), true);
  assert.deepEqual(graph.gates.map((gate) => gate.gate_id), ["paper-humanizer-plan", "paper-humanizer-exit"]);
  assert.deepEqual(graph.revision_round_template, {
    revision_node_id: "revision",
    review_execution_node_id: "verification",
    review_node_id: "acceptance",
    continue_option_id: "revise",
    exit_option_id: "accept",
  });
});

void test("paper-humanizer authoring is deterministic and idempotent", async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "researchspec-paper-authoring-"));
  try {
    for (const source of PAPER_HUMANIZER_AUTHORING_SOURCES) {
      await authorCapabilityPackage(temp, source, PAPER_HUMANIZER_AUTHORING_OPTIONS);
    }
    const before = new Map<string, string>();
    for (const source of PAPER_HUMANIZER_AUTHORING_SOURCES) {
      before.set(source.capability_id, await readFile(path.join(temp, source.capability_id, "SKILL.md"), "utf8"));
    }
    for (const source of PAPER_HUMANIZER_AUTHORING_SOURCES) {
      await authorCapabilityPackage(temp, source, PAPER_HUMANIZER_AUTHORING_OPTIONS);
      assert.equal(await readFile(path.join(temp, source.capability_id, "SKILL.md"), "utf8"), before.get(source.capability_id));
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

void test("package scripts expose the capability authoring entrypoint", async () => {
  const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8")) as { scripts: Record<string, string> };
  assert.match(pkg.scripts["paper-humanizer:author"] ?? "", /paper-humanizer-cli\.js/);
  assert.equal("paper-humanizer:convert" in pkg.scripts, false);
});

void test("ARSU prose work references the capability-graph Reference-mode entrypoint", async () => {
  assert.equal(PAPER_HUMANIZER_REFERENCE_MODE_SKILL_PATH, "generation-humanization-reference/SKILL.md");
  const skill = await readFile(path.join(root, "skills/arsu/academic-paper/SKILL.md"), "utf8");
  assert.match(skill, /generation-humanization-reference\/SKILL\.md/);
});

void test("paragraph-plan preparation replays approved structure without owning wording or workflow state", async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "researchspec-paper-plan-"));
  try {
    const revision = PAPER_HUMANIZER_AUTHORING_SOURCES.find((source) => source.capability_id === "transform-paper-humanization-revision");
    assert.ok(revision);
    await authorCapabilityPackage(temp, revision, PAPER_HUMANIZER_AUTHORING_OPTIONS);
    const packageRoot = path.join(temp, revision.capability_id);
    const documentScript = path.join(packageRoot, "scripts/document_pipeline.py");
    const prepareScript = path.join(packageRoot, "scripts/prepare_humanization_plan.py");
    const source = path.join(temp, "manuscript.md");
    const base = path.join(temp, "base.yaml");
    const working = path.join(temp, "working.yaml");
    const planPath = path.join(temp, "plan.json");
    await writeFile(source, "# Results\n\nAlpha records 12 cases [1].\n\nA generic recap separates the finding.\n\nBeta preserves the original term.\n\n# Discussion\n\nGamma appears here.\n");
    const runPython = (args: string[]) => spawnSync("uv", uvPythonArgs(args), {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", PYTHONNOUSERSITE: "1" },
    });
    const extract = runPython([documentScript, "extract", "--input", source, "--format", "markdown", "--output", base]);
    assert.equal(extract.status, 0, extract.stderr);
    const document = JSON.parse(await readFile(base, "utf8")) as {
      source: { sha256: string };
      segments: Array<{ id: string; kind: string; text: string }>;
    };
    const prose = document.segments.filter((segment) => segment.kind === "prose");
    const alpha = prose.find((segment) => segment.text.includes("Alpha records"));
    const recap = prose.find((segment) => segment.text.includes("A generic recap"));
    const beta = prose.find((segment) => segment.text.includes("Beta preserves"));
    const gamma = prose.find((segment) => segment.text.includes("Gamma appears"));
    assert.ok(alpha && recap && beta && gamma);
    const structuralItem = {
      item_id: "RP-001",
      finding_ids: ["PH-001"],
      locators: ["P3"],
      operation: "Move the final result paragraph ahead of the recap.",
      expected_effect: "Keep the results together before the recap.",
      preservation_constraints: ["the original claim"],
      risk: "low",
      recommendation: "include",
      disposition: "include",
      paragraph_edit: { move: beta.id, before: recap.id },
    };
    await writeFile(planPath, JSON.stringify(PaperHumanizerPlanSchema.parse({ summary: "Structural replay", user_constraints: [], items: [structuralItem] })));
    const prepared = runPython([prepareScript, "--input", base, "--plan", planPath, "--output", working]);
    assert.equal(prepared.status, 0, prepared.stderr);
    const workingDocument = JSON.parse(await readFile(working, "utf8")) as {
      source: { sha256: string };
      segments: Array<{ id: string; kind: string; text: string }>;
    };
    assert.equal(workingDocument.source.sha256, document.source.sha256);
    const replay = workingDocument.segments.map((part) => part.text).join("");
    assert.ok(replay.indexOf("Beta preserves") < replay.indexOf("A generic recap"));
    const candidateChecked = runPython([prepareScript, "--input", base, "--plan", planPath, "--candidate", working, "--output", path.join(temp, "expected.yaml")]);
    assert.equal(candidateChecked.status, 0, candidateChecked.stderr);

    const tampered = path.join(temp, "tampered.yaml");
    const proseSegment = workingDocument.segments.find((part) => part.text.includes("Alpha records"));
    assert.ok(proseSegment);
    proseSegment.text = "Alpha records 13 cases [1].";
    await writeFile(tampered, JSON.stringify(workingDocument));
    const analyzed = runPython([documentScript, "analyze", "--input", tampered, "--output", path.join(temp, "tampered-analyzed.yaml")]);
    assert.equal(analyzed.status, 0, analyzed.stderr);
    const rejected = runPython([prepareScript, "--input", base, "--plan", planPath, "--candidate", path.join(temp, "tampered-analyzed.yaml"), "--output", path.join(temp, "tampered-expected.yaml")]);
    assert.equal(rejected.status, 2, rejected.stderr);
    assert.equal((JSON.parse(rejected.stdout) as { error: { code: string } }).error.code, "invalid_candidate_content");

    const mixedPlan = path.join(temp, "mixed-plan.json");
    await writeFile(mixedPlan, JSON.stringify({ items: [structuralItem, { ...structuralItem, item_id: "RP-002", operation: "Reword the recap", paragraph_edit: undefined }] }));
    proseSegment.text = "Alpha records 12 cases.\n\nExtra paragraph.";
    await writeFile(tampered, JSON.stringify(workingDocument));
    const extra = path.join(temp, "extra.yaml");
    assert.equal(runPython([documentScript, "analyze", "--input", tampered, "--output", extra]).status, 0);
    const refused = runPython([prepareScript, "--input", base, "--plan", mixedPlan, "--candidate", extra, "--output", path.join(temp, "unexpected.yaml")]);
    assert.equal(refused.status, 2, refused.stderr);

    const pendingPlan = path.join(temp, "pending-plan.json");
    const pendingOutput = path.join(temp, "pending-working.yaml");
    await writeFile(pendingPlan, JSON.stringify({ items: [{ ...structuralItem, disposition: "pending" }] }));
    const pending = runPython([prepareScript, "--input", base, "--plan", pendingPlan, "--output", pendingOutput]);
    assert.equal(pending.status, 2, pending.stderr);
    assert.equal((JSON.parse(pending.stdout) as { error: { code: string } }).error.code, "pending_plan_items");
    assert.equal(existsSync(pendingOutput), false);

    const overwriteInput = runPython([prepareScript, "--input", base, "--plan", planPath, "--output", base]);
    assert.equal(overwriteInput.status, 2, overwriteInput.stderr);
    assert.equal((JSON.parse(overwriteInput.stdout) as { error: { code: string } }).error.code, "invalid_arguments");

    const overwritePlan = runPython([prepareScript, "--input", base, "--plan", planPath, "--output", planPath]);
    assert.equal(overwritePlan.status, 2, overwritePlan.stderr);
    assert.equal((JSON.parse(overwritePlan.stdout) as { error: { code: string } }).error.code, "invalid_arguments");

    const crossSectionPlan = path.join(temp, "cross-section-plan.json");
    await writeFile(crossSectionPlan, JSON.stringify({ items: [{ ...structuralItem, paragraph_edit: { move: gamma.id, after: alpha.id } }] }));
    const crossSection = runPython([prepareScript, "--input", base, "--plan", crossSectionPlan, "--output", path.join(temp, "cross-section.yaml")]);
    assert.equal(crossSection.status, 2, crossSection.stderr);
    assert.equal((JSON.parse(crossSection.stdout) as { error: { code: string } }).error.code, "invalid_structure");
    await writeFile(crossSectionPlan, JSON.stringify({ items: [{ ...structuralItem, paragraph_edit: { move: gamma.id, after: alpha.id, cross_section: true } }] }));
    const approvedCrossSection = runPython([prepareScript, "--input", base, "--plan", crossSectionPlan, "--output", path.join(temp, "approved-cross-section.yaml")]);
    assert.equal(approvedCrossSection.status, 0, approvedCrossSection.stderr);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
