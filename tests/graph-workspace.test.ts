import assert from "node:assert/strict";
import { access, appendFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { stringify } from "yaml";

import { hashPath } from "../src/core/workspace/write-plan.js";
import { runCli } from "./helpers/cli.js";
import {
  inspectGraphWorkspaceFormat,
  loadGraphWorkspaceIndex,
} from "../src/core/runtime/graph-workspace-index.js";
import {
  GRAPH_TEXT,
  runValue,
  sha256,
  writeBaseWorkspace,
  writeRun,
} from "./helpers/graph-workspace.js";

void test("graph workspace format accepts schema 2 and rejects schema 1", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-graph-workspace-"));
  try {
    const workspace = await writeBaseWorkspace(root);
    assert.deepEqual(await inspectGraphWorkspaceFormat(workspace), { current: true });
    await writeFile(path.join(workspace, "config.yaml"), stringify({ schema_version: "1", agent_tools: { selected: [], delivery: "skills" }, literature_adapters: { selected: [] }, plugins: { selected: [] } }), "utf8");
    const legacy = await inspectGraphWorkspaceFormat(workspace);
    assert.equal(legacy.current, false);
    assert.match(legacy.reason, /schema 2/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("the change index reports inconsistent packages while retaining historic deferrals", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-change-"));
  try {
    const workspace = await writeBaseWorkspace(root);
    const decision = { outcome: "deferred", decided_by: "Reviewer", decided_at: "2026-12-01T00:00:00Z", reason: "Wait for evidence" };
    for (const entry of [
      { id: "history", status: "deferred", decision },
      { id: "duplicate", status: "draft", targets: ["claims.yaml", "claims.yaml"] },
      { id: "wrong", status: "applied", decision },
      { id: "extra", status: "proposed" },
    ]) {
      const dir = path.join(workspace, "changes", entry.id === "history" ? "archive" : "", entry.id);
      await mkdir(dir, { recursive: true });
      const header = { schema_version: "2", targets: ["project.md"], ...entry };
      await writeFile(path.join(dir, "change.md"), `---\n${stringify(header)}---\n# Change\n`);
      if (entry.id === "extra") await writeFile(path.join(dir, "notes.md"), "Working notes");
    }
    const index = await loadGraphWorkspaceIndex(workspace);
    assert.deepEqual(index.archivedChanges[0]?.change.decision, decision);
    assert.deepEqual(index.diagnostics.filter(d => d.code === "change_invalid").map(d => path.basename(path.dirname(d.path ?? ""))).sort(), ["duplicate", "wrong"]);
    assert.ok(index.diagnostics.some(d => d.code === "change_document_unexpected"));
  } finally { await rm(root, { recursive: true, force: true }); }
});

void test("init creates empty stable specs once and preserves later research through re-init and update", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-init-"));
  try {
    const workspace = path.join(root, "researchspec");
    const specs = path.join(workspace, "specs");
    const init = ["init", "--tools", "none", "--procedure-search", "offline", "--yes", "--json"];
    assert.equal(runCli([...init, "--dry-run"], root).status, 0);
    await assert.rejects(access(workspace), { code: "ENOENT" });
    assert.equal(runCli(init, root).status, 0);
    const index = await loadGraphWorkspaceIndex(workspace);
    assert.deepEqual(index.diagnostics, []);
    assert.equal(index.project.frontmatter.project_id, "project");
    assert.deepEqual(index.sources.sources, []);
    assert.deepEqual(index.claims.claims, []);
    assert.equal(index.manuscript.venue, null);
    assert.deepEqual(index.manuscript.delivery, { working_format: null, final_output_format: null });
    assert.deepEqual(index.manuscript.outline, []);
    await appendFile(path.join(specs, "project.md"), "Confirmed scope\n");
    await writeFile(path.join(specs, "manuscript.yaml"), stringify({ ...index.manuscript, venue: "Selected venue" }));
    const before = await hashPath(specs);
    for (const args of [init, ["update", "--force", "--json"]]) {
      assert.equal(runCli(args, root).status, 0);
      assert.equal(await hashPath(specs), before);
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});

void test("the workspace reports dangling source and section references on the owning specs", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-references-"));
  try {
    const workspace = await writeBaseWorkspace(root);
    const { manuscript } = await loadGraphWorkspaceIndex(workspace);
    await writeFile(path.join(workspace, "specs/claims.yaml"), stringify({
      schema_version: "2", claims: [{ claim_id: "c1", wording: "Limited result", strength: "tentative", supporting_source_ids: ["s1"] }],
    }));
    await writeFile(path.join(workspace, "specs/manuscript.yaml"), stringify({
      ...manuscript, outline: [{ section_id: "intro", title: "Introduction", intent: "Context", claim_ids: ["c2"] }],
    }));
    const { diagnostics } = await loadGraphWorkspaceIndex(workspace);
    for (const [code, filename] of [["claim_source_missing", "claims.yaml"], ["section_claim_missing", "manuscript.yaml"]]) {
      assert.ok(diagnostics.some(item => item.blocking && item.code === code && item.path === path.join(workspace, "specs", filename)));
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});

void test("graph workspace index loads a fresh schema 2 workspace with no runs", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-graph-workspace-"));
  try {
    const workspace = await writeBaseWorkspace(root);
    const index = await loadGraphWorkspaceIndex(workspace);
    assert.equal(index.config.schema_version, "2");
    assert.equal(index.profiles.get("minimal")?.profile_id, "minimal");
    assert.equal(index.runs.length, 0);
    assert.deepEqual(index.diagnostics, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("graph workspace index scans runs, frozen graphs, nodes and handoffs", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-graph-workspace-"));
  try {
    const workspace = await writeBaseWorkspace(root);
    await writeRun(workspace, runValue(), GRAPH_TEXT, true);
    const index = await loadGraphWorkspaceIndex(workspace);
    assert.equal(index.runs.length, 1);
    assert.equal(index.runs[0].run?.run_id, "run-1");
    assert.equal(index.runs[0].graph?.profile_id, "minimal");
    assert.equal(index.runs[0].handoff?.frontmatter.run_id, "run-1");
    assert.equal(index.runs[0].nodeEntries.length, 1);
    assert.equal(index.runs[0].nodeEntries[0].node?.node_instance_id, "rq-1");
    assert.deepEqual(index.diagnostics, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("graph workspace index reports frozen graph hash mismatch", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-graph-workspace-"));
  try {
    const workspace = await writeBaseWorkspace(root);
    await writeRun(workspace, { ...runValue(), profile_sha256: sha256("different graph") });
    const index = await loadGraphWorkspaceIndex(workspace);
    assert.ok(index.diagnostics.some((item) => item.code === "run_graph_hash_mismatch"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test("graph workspace index reports unknown and duplicate node instances", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-graph-workspace-"));
  try {
    const workspace = await writeBaseWorkspace(root);
    await writeRun(workspace, runValue(), GRAPH_TEXT, false);
    const runDir = path.join(workspace, "runs", "run-1", "nodes");
    const baseNode = {
      schema_version: "2",
      node_instance_id: "unknown-node-1",
      run_id: "run-1",
      node_id: "not-in-graph",
      state: "pending",
      updated_at: "2026-08-15T12:10:00+08:00",
      outputs: [],
      gate_attempts: [],
      decisions: [],
    };
    await writeFile(path.join(runDir, "unknown-a.yaml"), stringify({ ...baseNode, node_instance_id: "unknown-a" }), "utf8");
    await writeFile(path.join(runDir, "unknown-b.yaml"), stringify({ ...baseNode, node_instance_id: "unknown-b" }), "utf8");
    const index = await loadGraphWorkspaceIndex(workspace);
    assert.ok(index.diagnostics.some((item) => item.code === "node_graph_unknown"));
    assert.ok(index.diagnostics.some((item) => item.code === "node_id_duplicate"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
