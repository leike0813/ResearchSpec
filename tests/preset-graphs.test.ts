import assert from "node:assert/strict";
import { test } from "node:test";

import { parseCapabilityGraphProfile, findUnreachableGraphNodes } from "../src/core/contracts/capability-graph.js";
import { loadCapabilityRegistry, validateGraphAgainstCapabilityRegistry } from "../src/capabilities/registry.js";
import { loadGraphProfileRegistry } from "../src/graph-profiles/registry.js";
import { buildPresetGraphProfileRegistry } from "../src/arsu-converter/workflow/generate.js";
import { AUTHORED_GRAPH_PROFILES } from "../src/arsu-converter/workflow/graph-profiles/index.js";
import { evaluateGraphFrontier } from "../src/core/runtime/graph-run.js";
import type { GraphNodeInstance, GraphRun } from "../src/core/contracts/graph-workspace.js";

void test("every preset entry and branch reaches completion with supplied materials", async (t) => {
  const registry = await loadCapabilityRegistry();
  const now = "2026-08-15T12:00:00Z";
  for (const { profile: graph } of AUTHORED_GRAPH_PROFILES) {
    const template = graph.revision_round_template;
    const branch = graph.decisions.find(d => d.owner_node_id !== template?.review_node_id);
    const roles = new Set(graph.nodes.flatMap(n => n.input_bindings.map(b => b.role)));
    const inputs = [...roles].map(role => ({ role, type: "markdown", path: role + ".md", purpose: role }));
    for (const entry of graph.entries) for (const start of entry.kind === "mid-entry" ? entry.entry_points : [entry.node_id]) {
      for (const option of branch?.options ?? [undefined]) {
        await t.test([graph.profile_id, entry.entry_id, start, option?.option_id].filter(Boolean).join("/"), () => {
          const run: GraphRun = {
            schema_version: "2", run_id: "test", profile_id: graph.profile_id, profile_version: graph.profile_version,
            profile_sha256: "a".repeat(64), entry_id: entry.entry_id, entry_node_id: start, status: "active",
            started_at: now, authorization_origin: "human",
            start_confirmation: { confirmed_by: "author", confirmed_at: now, prerequisites: [], expected_outputs: [], formal_gates: [], cost: { effort: "low", interaction: "low" } },
          };
          const nodes: GraphNodeInstance[] = [];
          // Supply completed child projections and capability outputs to isolate scheduling.
          for (let step = 0; step <= graph.nodes.length * 2; step++) {
            const f = evaluateGraphFrontier(run, graph, nodes, [], {
              registry, handoff: { schema_version: "2", run_id: run.run_id, updated_at: now, inputs, outputs: [] },
            });
            const next = [...f.eligible_nodes, ...f.pending_subgraph_starts].map(n => n.selector).concat(f.pending_gates, f.pending_decisions);
            if (f.completion_ready) {
              assert.deepEqual(next, []);
              for (const id of option?.unlocks ?? []) assert.ok(nodes.some(n => n.node_id === id), id);
              return;
            }
            assert.ok(next.length, JSON.stringify({ after: nodes.at(-1)?.node_id, blockers: f.blockers }));
            const [kind, , id, number] = next[0].split(/[:/@]/);
            const round = number ? Number(number) : undefined;
            const gate = kind === "gate" ? graph.gates.find(g => g.gate_id === id) : undefined;
            const decision = kind === "decision" ? graph.decisions.find(d => d.decision_id === id) : undefined;
            const node = graph.nodes.find(n => n.node_id === (gate ?? decision)?.owner_node_id || (kind === "node" && n.node_id === id));
            assert.ok(node);
            if (step === 0) assert.equal(node.node_id, start);
            const choice = template && node.node_id === template.review_node_id
              ? (round === 1 ? template.continue_option_id : template.exit_option_id) : option?.option_id;
            nodes.push({
              schema_version: "2", run_id: run.run_id, node_instance_id: next[0], node_id: node.node_id, round,
              state: gate || decision ? "pending" : "complete", updated_at: now,
              outputs: node.expected_outputs.map(o => ({ role: o.role, path: o.role + ".md" })),
              gate_attempts: gate ? [{ gate_id: id, verdict: "pass", confirmed_at: now, confirmed_by: "author", summary: "Reviewed" }] : [],
              decisions: decision && choice ? [{ decision_id: id, choice, decided_at: now, decided_by: "author" }] : [],
            });
          }
          assert.fail("Repeated work without reaching the exit");
        });
      }
    }
  }
});

void test("research-main preset resolves against the bundled capability registry", async () => {
  const profiles = await loadGraphProfileRegistry();
  const parsed = profiles.profiles.get("research-main")?.profile;
  assert.ok(parsed);
  const registry = await loadCapabilityRegistry();
  assert.deepEqual(validateGraphAgainstCapabilityRegistry(registry, parsed), []);
});

void test("converter-owned preset registry matches the packaged projection deterministically", async () => {
  const loaded = await loadGraphProfileRegistry();
  assert.deepEqual(loaded.registry, buildPresetGraphProfileRegistry());
  assert.deepEqual(buildPresetGraphProfileRegistry(), buildPresetGraphProfileRegistry());
  assert.equal(loaded.profiles.size, AUTHORED_GRAPH_PROFILES.length);
});

void test("research-main preset is a valid reachable capability graph", async () => {
  const registered = (await loadGraphProfileRegistry()).profiles.get("research-main");
  assert.ok(registered);
  const parsed = parseCapabilityGraphProfile(registered.profile);
  assert.equal(parsed.profile_id, "research-main");
  assert.equal(parsed.nodes.length, 7);
  assert.deepEqual(findUnreachableGraphNodes(parsed), []);
  assert.equal(registered.projection.length > 0, true);
});

void test("research-main preset gate and prerequisites bind the main chain", async () => {
  const registered = (await loadGraphProfileRegistry()).profiles.get("research-main");
  assert.ok(registered);
  const graph = parseCapabilityGraphProfile(registered.profile);
  const report = graph.nodes.find((item) => item.node_id === "report");
  assert.deepEqual(report?.prerequisites, ["synthesis"]);
  const rqGate = graph.gates.find((item) => item.gate_id === "rq-gate");
  assert.equal(rqGate?.owner_node_id, "rq-gate");
  assert.equal(graph.nodes.find((item) => item.node_id === "methodology")?.required_gate_ids[0], "rq-gate");
  assert.deepEqual(report?.input_bindings, [
    { role: "synthesis_report", source: "node_output", from_node_id: "synthesis" },
    { role: "methodology_blueprint", source: "node_output", from_node_id: "methodology" },
  ]);
});

void test("minimal, writing, reviewer, and pipeline presets retain their declared material handoffs", () => {
  const profiles = AUTHORED_GRAPH_PROFILES;
  const profile = (profileId: string) => {
    const registered = profiles.find((item) => item.profile.profile_id === profileId);
    assert.ok(registered);
    return parseCapabilityGraphProfile(registered.profile);
  };
  const minimal = profile("minimal");
  assert.deepEqual(minimal.nodes.map((node) => node.node_id), ["rq", "methodology", "literature", "grading", "synthesis", "report"]);
  assert.deepEqual(minimal.gates, []);
  assert.deepEqual(minimal.nodes.find((node) => node.node_id === "report")?.input_bindings, [
    { role: "synthesis_report", source: "node_output", from_node_id: "synthesis" },
    { role: "methodology_blueprint", source: "node_output", from_node_id: "methodology" },
  ]);

  const writing = profile("academic-paper");
  assert.equal(writing.nodes.find((node) => node.node_id === "structure")?.input_bindings.some((binding) => binding.role === "annotated_bibliography" && binding.source === "handoff"), true);
  assert.equal(writing.nodes.find((node) => node.node_id === "draft")?.input_bindings.some((binding) => binding.role === "synthesis_report" && binding.source === "handoff"), true);
  for (const nodeId of ["draft", "abstract"]) {
    assert.equal(writing.nodes.find((node) => node.node_id === nodeId)?.input_bindings.some((binding) => binding.role === "writing_configuration" && binding.source === "node_output" && binding.from_node_id === "intake"), true);
  }

  const reviewer = profile("academic-paper-reviewer");
  assert.deepEqual(reviewer.nodes.find((node) => node.node_id === "editorial")?.input_bindings, [
    { role: "manuscript_draft", source: "handoff" },
    { role: "review_panel_config", source: "node_output", from_node_id: "panel" },
  ]);
  assert.deepEqual(reviewer.nodes.find((node) => node.node_id === "editorial")?.prerequisites, ["specialist"]);

  const pipeline = profile("academic-pipeline");
  assert.deepEqual(pipeline.nodes.find((node) => node.node_id === "research")?.expected_outputs, [
    { role: "research_report", required: true },
    { role: "annotated_bibliography", required: true },
    { role: "synthesis_report", required: true },
  ]);
  assert.deepEqual(pipeline.nodes.find((node) => node.node_id === "write")?.input_bindings, [
    { role: "annotated_bibliography", source: "node_output", from_node_id: "research" },
    { role: "synthesis_report", source: "node_output", from_node_id: "research" },
  ]);
});

void test("custom graph profiles pass the same validation without engine changes", () => {
  const custom = parseCapabilityGraphProfile({
    schema_version: "2",
    profile_id: "custom-slice",
    profile_version: "0.1.0",
    capability_registry_version: "0.1.0",
    entries: [{ entry_id: "main", kind: "end-to-end", node_id: "research-question" }],
    nodes: [
      {
        node_id: "research-question",
        kind: "capability",
        capability_id: "design-research-question-formulation",
        input_bindings: [],
        expected_outputs: [{ role: "rq_brief", required: true }],
        prerequisites: [],
        required_gate_ids: [],
        required_decision_ids: [],
        multiplicity: "one",
        round_role: null,
      },
      {
        node_id: "report",
        kind: "capability",
        capability_id: "generation-report-compilation",
        input_bindings: [],
        expected_outputs: [{ role: "research_report", required: true }],
        prerequisites: ["research-question"],
        required_gate_ids: [],
        required_decision_ids: [],
        multiplicity: "one",
        round_role: null,
      },
    ],
    parallel_groups: [],
    subgraphs: [],
    gates: [],
    decisions: [],
    revision_round_template: null,
    override_policy: { failed_gate_requires_decision: true },
  });
  assert.equal(custom.profile_id, "custom-slice");
  assert.deepEqual(findUnreachableGraphNodes(custom), []);
});

void test("paper, reviewer, pipeline, humanizer, and review-response presets resolve against the bundled registry", async () => {
  const registry = await loadCapabilityRegistry();
  const profiles = await loadGraphProfileRegistry();
  for (const profileId of ["academic-paper", "academic-paper-reviewer", "academic-pipeline", "paper-humanizer", "review-response"]) {
    const registered = profiles.profiles.get(profileId);
    assert.ok(registered);
    const parsed = parseCapabilityGraphProfile(registered.profile);
    assert.deepEqual(findUnreachableGraphNodes(parsed), []);
    assert.deepEqual(validateGraphAgainstCapabilityRegistry(registry, parsed), []);
  }
});

void test("academic pipeline exposes every supported entry and the revision-to-delivery tail", async () => {
  const registered = (await loadGraphProfileRegistry()).profiles.get("academic-pipeline");
  assert.ok(registered);
  const graph = parseCapabilityGraphProfile(registered.profile);
  const midEntry = graph.entries.find((entry) => entry.entry_id === "mid-entry");
  assert.equal(midEntry?.kind, "mid-entry");
  assert.deepEqual(midEntry?.kind === "mid-entry" ? midEntry.entry_points : [], [
    "research", "write", "review", "revision", "re-review", "format", "final-integrity",
  ]);
  assert.equal(graph.nodes.find((node) => node.node_id === "format")?.delivery_requirement, "quarto_available_for_qmd");
  assert.equal(graph.revision_round_template?.review_execution_node_id, "re-review");
  const recheck = graph.nodes.find((node) => node.node_id === "citation-recheck");
  assert.deepEqual(new Set(recheck?.expected_outputs.filter((output) => output.required).map((output) => output.role)),
    new Set(["checked_manuscript", "citation_compliance_report"]));
  assert.ok(graph.nodes.find((node) => node.node_id === "write")?.expected_outputs.some(
    (output) => output.role === "initial_citation_report" && output.from_role === "citation_compliance_report" && output.required,
  ));
  assert.equal(graph.gates.some((gate) => gate.gate_id === "final-integrity-gate"), true);
});
