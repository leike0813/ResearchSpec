import assert from "node:assert/strict";
import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { parse, stringify } from "yaml";

import { loadPluginExtensionRegistry } from "../src/plugins/extensions.js";
import { planWorkspacePluginTransaction } from "../src/plugins/graph-delivery.js";
import { loadPluginRegistry } from "../src/plugins/registry.js";
import { loadGraphWorkspaceIndex } from "../src/core/runtime/graph-workspace-index.js";
import { executeWritePlan, hashPath } from "../src/core/workspace/write-plan.js";
import { cleanup, parseEnvelope, runCli, tempProject } from "./helpers/cli.js";

function init(root: string): void {
  const result = runCli(["init", root, "--tools", "none", "--json"]);
  assert.equal(result.status, 0, result.stderr);
}

void test("status discovers optional root context from a subdirectory without exposing prose or changing state", async () => {
  const root = await tempProject();
  try {
    init(root);
    const nested = path.join(root, "analysis");
    await mkdir(nested);
    await writeFile(path.join(nested, "RESEARCH.md"), "unrelated nested note");
    const status = () => {
      const result = runCli(["status", "--json"], nested);
      assert.equal(result.status, 0, result.stderr);
      assert.ok(!result.stdout.includes("private research"));
      return parseEnvelope<{ research_context: unknown }>(result);
    };
    const empty = status();
    assert.deepEqual(empty.data?.research_context, { overview: "missing", history: "missing" });
    await writeFile(path.join(root, "RESEARCH.md"), "private research");
    await mkdir(path.join(root, "RESEARCH-HISTORY.md"));
    const before = await hashPath(root);
    const current = status();
    assert.deepEqual(current.data?.research_context, { overview: "present", history: "unavailable" });
    assert.deepEqual(current.diagnostics, empty.diagnostics);
    assert.equal(await hashPath(root), before);
  } finally {
    await cleanup(root);
  }
});

void test("graph list and show inspect profiles and changes", async () => {
  const root = await tempProject();
  try {
    init(root);
    const listed = parseEnvelope<{ items: Array<{ selector: string }> }>(runCli(["list", "profiles", "--json"], root));
    assert.equal(listed.ok, true);
    assert.ok(listed.data?.items.some((item) => item.selector === "profile:minimal"));

    const shown = parseEnvelope<{ kind: string; profile: { profile_id: string } }>(runCli(["show", "profile:minimal", "--json"], root));
    assert.equal(shown.ok, true);
    assert.equal(shown.data?.kind, "profile");
    assert.equal(shown.data?.profile.profile_id, "minimal");
  } finally {
    await cleanup(root);
  }
});

void test("research discovery lists purpose cards and returns only the requested empty template", async () => {
  const root = await tempProject();
  try {
    init(root);
    const specs = path.join(root, "researchspec", "specs");
    const paths = { project: "project.md", sources: "sources.yaml", claims: "claims.yaml", manuscript: "manuscript.yaml" };
    await appendFile(path.join(specs, paths.project), "Private project note\n");
    const before = await hashPath(root);
    type Card = { id: string; path: string; selector: string; description: string; when_to_use: string };
    const schema = parseEnvelope<{ name: string; version: number; specs: Card[] }>(
      runCli(["show", "schema:academic-research", "--json"], root),
    ).data;
    assert.equal(schema?.name, "academic-research");
    assert.equal(schema.version, 1);
    assert.equal(schema.specs.length, 4);
    assert.deepEqual(Object.fromEntries(schema.specs.map(card => [card.id, card.path])), paths);
    for (const card of schema.specs) {
      assert.ok(card.description && card.when_to_use);
      assert.equal(card.selector, `spec:${card.id}`);
      assert.ok(!("template" in card) && !("instruction" in card));
      const result = runCli(["instructions", card.selector, "--json"], specs);
      assert.equal(result.status, 0, result.stdout);
      assert.ok(!result.stdout.includes("Private project note"));
      const detail = parseEnvelope<{ schema: { name: string }; id: string; project_path: string; instruction: string; template: string }>(result).data;
      assert.equal(detail?.id, card.id);
      assert.equal(detail.schema.name, schema.name);
      assert.equal(detail.project_path, `researchspec/specs/${card.path}`);
      assert.ok(detail.instruction && detail.template);
      assert.ok(!("packet" in detail) && !("specs" in detail));
      if (card.id !== "project") assert.deepEqual(parse(detail.template), parse(await readFile(path.join(specs, card.path), "utf8")));
    }
    for (const args of [
      ["show", "schema:unknown"], ["show", "schema:../custom"], ["show", "spec:claims"],
      ["instructions", "spec:unknown"], ["instructions", "spec:../project.md"], ["instructions", "schema:academic-research"],
    ]) {
      const result = runCli([...args, "--json"], root);
      assert.equal(result.status, 2, result.stdout);
      assert.equal(parseEnvelope(result).error?.code, "selector_invalid");
    }
    const invalid = runCli(["instructions", "spec:claims", "--input", "missing.yaml", "--json"], root);
    assert.equal(parseEnvelope(invalid).error?.code, "procedure_material_option_invalid");
    assert.equal(await hashPath(root), before);
  } finally { await cleanup(root); }
});

void test("procedure discovery is global and activation is workspace-bound", async () => {
  const root = await tempProject();
  try {
    const listed = parseEnvelope<{ items: Array<{ procedure_id: string; description: string }>; total: number }>(
      runCli(["list", "procedures", "--query", "deep research", "--json"], root),
    );
    assert.equal(listed.ok, true, JSON.stringify(listed.error));
    assert.equal(listed.data?.items[0]?.procedure_id, "deep-research");
    assert.ok((listed.data?.items[0]?.description.length ?? 0) <= 240);
    const shown = parseEnvelope<{ procedure_id: string }>(runCli(["show", "procedure:deep-research", "--json"], root));
    assert.equal(shown.data?.procedure_id, "deep-research");
    assert.equal(parseEnvelope(runCli(["instructions", "procedure:deep-research", "--json"], root)).error?.code, "workspace_unsupported");

    init(root);
    const instructions = parseEnvelope<{ packet: { activation_mode: string; procedure: { id: string; content_sha256: string } } }>(
      runCli(["instructions", "procedure:deep-research", "--json"], root),
    );
    assert.equal(instructions.ok, true, JSON.stringify(instructions.error));
    assert.equal(instructions.data?.packet.activation_mode, "standalone");
    assert.equal(instructions.data?.packet.procedure.id, "deep-research");
    assert.match(instructions.data?.packet.procedure.content_sha256 ?? "", /^[a-f0-9]{64}$/);

    for (const id of ["academic-paper", "generation-manuscript-drafting", "transform-revision-roadmap-parsing", "transform-revision-patching"]) {
      const manuscript = parseEnvelope<{ packet: { review_workspace?: { adapter?: string; descriptor_schema?: string; result_schema?: string; asset_path?: string | null } } }>(
        runCli(["instructions", `procedure:${id}`, "--json"], root),
      );
      assert.equal(manuscript.ok, true, JSON.stringify(manuscript.error));
      assert.equal(manuscript.data?.packet.review_workspace?.adapter, "annotation-intake", id);
      assert.equal(manuscript.data?.packet.review_workspace?.descriptor_schema, "review-workspace.v2", id);
      assert.equal(manuscript.data?.packet.review_workspace?.result_schema, "review-workspace-result.v2", id);
      assert.equal(manuscript.data?.packet.review_workspace?.asset_path, path.resolve("review-workspace/index.html"), id);
    }
  } finally {
    await cleanup(root);
  }
});

void test("profile and change instructions expose bounded executable contracts", async () => {
  const root = await tempProject();
  try {
    init(root);
    const profile = parseEnvelope<{ entries: Array<{ entry_id: string; entry_node_id: string; route_ref: string }>; review_workspace?: unknown }>(
      runCli(["instructions", "profile:academic-pipeline", "--json"], root),
    );
    assert.equal(profile.ok, true, JSON.stringify(profile.error));
    assert.equal(profile.data?.entries.some((entry) => entry.entry_id === "mid-entry" && entry.entry_node_id === "format" && entry.route_ref === "academic-pipeline:mid-entry"), true);
    assert.equal(profile.data?.review_workspace, undefined);

    const screening = parseEnvelope<{ entries: Array<{
      entry_id: string; title: string; route_ref: string; prerequisites: string;
      boundary_outputs: Array<{ role: string }>; formal_gates: Array<{ gate_id: string }>; risk_cost: string;
    }> }>(runCli(["instructions", "profile:sr-screener", "--json"], root));
    assert.equal(screening.ok, true, JSON.stringify(screening.error));
    assert.equal(screening.data?.entries.length, 1);
    const fullRunEntry = screening.data?.entries.find((entry) => entry.entry_id === "main");
    assert.equal(fullRunEntry?.route_ref, "sr-screener:protocol");
    assert.equal(fullRunEntry?.title, "Full systematic review screening run");
    assert.match(fullRunEntry?.prerequisites ?? "", /pilot records and labels/);
    assert.match(fullRunEntry?.risk_cost ?? "", /high\/long_horizon/);
    assert.deepEqual(fullRunEntry?.boundary_outputs.map((output) => output.role), ["prisma_counts", "literature_corpus"]);
    assert.deepEqual(fullRunEntry?.formal_gates.map((gate) => gate.gate_id), [
      "protocol-confirmation", "pilot-approval", "ta-quality", "ft-quality", "human-verification",
    ]);

    const humanizer = parseEnvelope<{ review_workspace: { adapter: string; mutation_authority: string; selector: string } }>(
      runCli(["instructions", "profile:paper-humanizer", "--json"], root),
    );
    assert.equal(humanizer.data?.review_workspace.adapter, "paper-humanizer");
    assert.equal(humanizer.data?.review_workspace.mutation_authority, "researchspec-cli-only");
    assert.equal((humanizer.data?.review_workspace as { descriptor_schema?: string } | undefined)?.descriptor_schema, "review-workspace.v2");
    assert.equal((humanizer.data?.review_workspace as { result_schema?: string } | undefined)?.result_schema, "review-workspace-result.v2");
    const response = parseEnvelope<{ review_workspace?: { adapter?: string; descriptor_schema?: string; result_schema?: string; asset_path?: string | null; review_stages?: unknown } }>(runCli(["instructions", "profile:review-response", "--json"], root));
    assert.equal(response.ok, true, JSON.stringify(response.error));
    assert.equal(response.data?.review_workspace?.adapter, "review-response");
    assert.equal(response.data?.review_workspace?.descriptor_schema, "revision-master-review-workspace.v1");
    assert.equal(response.data?.review_workspace?.result_schema, "revision-master-review-result.v1");
    assert.equal(response.data?.review_workspace?.asset_path, null);
    assert.equal(response.data?.review_workspace?.review_stages, null);

    assert.equal(parseEnvelope(runCli(["propose", "bounded-change", "--targets", "project.md", "--json"], root)).ok, true);
    const change = parseEnvelope<{ kind: string; allowed_actions: string[] }>(runCli(["instructions", "change:bounded-change", "--json"], root));
    assert.equal(change.ok, true);
    assert.equal(change.data?.kind, "change");
    assert.deepEqual(change.data?.allowed_actions, ["decide"]);
  } finally {
    await cleanup(root);
  }
});

void test("list cursors are stable, collection-bound, and stale after collection drift", async () => {
  const root = await tempProject();
  try {
    init(root);
    const first = parseEnvelope<{ items: Array<{ selector: string }>; next_cursor?: string }>(runCli(["list", "profiles", "--limit", "2", "--json"], root));
    assert.equal(first.ok, true);
    assert.ok(first.data?.next_cursor);
    const second = parseEnvelope<{ items: Array<{ selector: string }> }>(runCli(["list", "profiles", "--limit", "2", "--cursor", first.data?.next_cursor ?? "", "--json"], root));
    assert.equal(second.ok, true);
    assert.equal(first.data?.items.some((left) => second.data?.items.some((right) => right.selector === left.selector)), false);
    const mismatch = parseEnvelope(runCli(["list", "runs", "--cursor", first.data?.next_cursor ?? "", "--json"], root));
    assert.equal(mismatch.ok, false);
    assert.equal(mismatch.error?.code, "list_cursor_collection_mismatch");
  } finally {
    await cleanup(root);
  }
});

void test("non-interactive plugin installation requires explicit confirmation", async () => {
  const root = await tempProject();
  try {
    init(root);
    const result = parseEnvelope(runCli(["plugin", "install", "ecology", "--json"], root));
    assert.equal(result.ok, false);
    assert.equal(result.error?.code, "plugin_confirmation_required");
    const config = await readFile(path.join(root, "researchspec/config.yaml"), "utf8");
    assert.doesNotMatch(config, /ecology/);
  } finally {
    await cleanup(root);
  }
});

void test("graph propose, decide and archive manage schema 2 project changes", async () => {
  const root = await tempProject();
  try {
    init(root);
    const invalid = runCli(["propose", "invalid", "--targets", "../claims.yaml", "--json"], root);
    assert.equal(invalid.status, 2);
    assert.equal(parseEnvelope(invalid).error?.code, "change_target_invalid");
    const proposedRaw = runCli(["propose", "rejected-change", "--targets", "project.md,sources.yaml,claims.yaml,manuscript.yaml", "--with", "design,tasks", "--json"], root);
    const proposed = parseEnvelope(proposedRaw);
    assert.equal(proposed.ok, true, proposedRaw.stdout);
    const listedChanges = runCli(["list", "changes", "--json"], root);
    const listed = parseEnvelope<{ items: Array<{ id: string }> }>(listedChanges);
    assert.equal(listed.ok, true, listedChanges.stdout);
    assert.equal(listed.data?.items.some((item) => item.id === "rejected-change"), true, listedChanges.stdout);

    const decided = parseEnvelope(runCli(["decide", "change:rejected-change", "--decision", "reject", "--actor-name", "Researcher", "--reason", "Out of scope.", "--json"], root));
    assert.equal(decided.ok, true);
    const archived = parseEnvelope(runCli(["archive", "rejected-change", "--json"], root));
    assert.equal(archived.ok, true);
    assert.equal(parseEnvelope<{ items: Array<{ id: string; archived: boolean }> }>(runCli(["list", "changes", "--json"], root)).data?.items.some((item) => item.id === "rejected-change" && item.archived), true);
  } finally {
    await cleanup(root);
  }
});

void test("graph pack writes a deterministic context bundle", async () => {
  const root = await tempProject();
  try {
    init(root);
    const output = path.join(root, "pack.zip");
    const packed = parseEnvelope<{ bytes: number; sha256: string }>(runCli(["pack", "--output", output, "--scope", "all", "--json"], root));
    assert.equal(packed.ok, true);
    assert.ok((packed.data?.bytes ?? 0) > 0);
    assert.match(packed.data?.sha256 ?? "", /^[0-9a-f]{64}$/);
  } finally {
    await cleanup(root);
  }
});

void test("graph handoff renders a run handoff", async () => {
  const root = await tempProject();
  try {
    init(root);
    const startInput = path.join(root, "start.yaml");
    await writeFile(startInput, stringify({
      schema_version: "2",
      confirmed_at: "2026-08-15T12:00:00+08:00",
      entry_id: "main",
      entry_node_id: "rq",
      route_ref: "deep-research:quick",
      prerequisites: [],
      handoff_inputs: [],
      planned_outputs: [
        { role: "rq_brief", type: "markdown", path: "rq-brief.md", purpose: "research question brief" },
        { role: "research_report", type: "markdown", path: "report.md", purpose: "research report" },
      ],
      formal_gates: [],
      cost: { effort: "low", interaction: "low" },
    }), "utf8");
    const started = parseEnvelope<{ run_id: string }>(runCli(["start", "minimal", "--input", startInput, "--confirmed-by", "researcher", "--json"], root));
    assert.equal(started.ok, true);
    const rendered = parseEnvelope<{ handoff: { run_id: string } }>(runCli(["handoff", `run:${started.data?.run_id ?? ""}`, "--json"], root));
    assert.equal(rendered.ok, true);
    assert.equal(rendered.data?.handoff.run_id, started.data?.run_id);
  } finally {
    await cleanup(root);
  }
});

void test("plugin list works outside and inside a schema 2 workspace", async () => {
  const root = await tempProject();
  try {
    const outside = parseEnvelope(runCli(["plugin", "list", "--summary", "--json"], root));
    assert.equal(outside.ok, true);
    init(root);
    const installed = parseEnvelope<{ selected_plugins: string[] }>(runCli(["plugin", "list", "--installed", "--json"], root));
    assert.equal(installed.ok, true);
    assert.deepEqual(installed.data?.selected_plugins ?? [], []);
    const checked = parseEnvelope<{ target: string }>(runCli(["check", "plugins", "--json"], root));
    assert.equal(checked.ok, true, JSON.stringify(checked.error));
    assert.equal(checked.data?.target, "plugins");
  } finally {
    await cleanup(root);
  }
});

void test("plugin uninstall blocks when a projected profile has drifted", async () => {
  const root = await tempProject();
  try {
    const initialized = parseEnvelope(runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root));
    assert.equal(initialized.ok, true, JSON.stringify(initialized.error));
    const installed = parseEnvelope(runCli(["plugin", "install", "ecology", "--yes", "--json"], root));
    assert.equal(installed.ok, true, JSON.stringify(installed.error));

    const projectedProfilePath = path.join(root, "researchspec/profiles/plugin-ecology-biodiversity.yaml");
    await appendFile(projectedProfilePath, "\n# user drift\n", "utf8");

    const driftCheck = parseEnvelope<{ diagnostics: Array<{ code?: string }> }>(runCli(["check", "plugins", "--json"], root));
    assert.equal(driftCheck.ok, true, JSON.stringify(driftCheck.error));
    assert.equal(driftCheck.data?.diagnostics.some((item) => item.code === "plugin_projection_drift"), true);
    const strictDriftCheck = parseEnvelope<{ diagnostics: Array<{ code?: string }> }>(runCli(["check", "plugins", "--strict", "--json"], root));
    assert.equal(strictDriftCheck.ok, false);
    assert.equal(strictDriftCheck.data?.diagnostics.some((item) => item.code === "plugin_projection_drift"), true);

    const uninstalled = parseEnvelope(runCli(["plugin", "uninstall", "ecology", "--yes", "--json"], root));
    assert.equal(uninstalled.ok, false);
    assert.equal(uninstalled.error?.code, "plugin_projection_conflict");
    await readFile(projectedProfilePath, "utf8");

    const installedList = parseEnvelope<{ selected_plugins: string[] }>(runCli(["plugin", "list", "--installed", "--json"], root));
    assert.deepEqual(installedList.data?.selected_plugins ?? [], ["ecology"]);
  } finally {
    await cleanup(root);
  }
});

void test("plugin selection enables on-demand procedures and graph profiles without Agent projection", async () => {
  const root = await tempProject();
  try {
    const initialized = parseEnvelope(runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root));
    assert.equal(initialized.ok, true, JSON.stringify(initialized.error));

    const installed = parseEnvelope<{ selected_plugins: string[]; resolved_skill_ids: string[]; projected_tools: string[] }>(
      runCli(["plugin", "install", "ecology", "--yes", "--json"], root),
    );
    assert.equal(installed.ok, true, JSON.stringify(installed.error));
    assert.deepEqual(installed.data?.selected_plugins ?? [], ["ecology"]);
    assert.deepEqual(installed.data?.resolved_skill_ids ?? [], ["tooluniverse-ecology-biodiversity"]);
    assert.deepEqual(installed.data?.projected_tools ?? [], []);

    const status = parseEnvelope<{ plugins: { selected: string[]; resolved_skills: string[]; projected: string[] } }>(runCli(["status", "--json"], root));
    assert.equal(status.ok, true, JSON.stringify(status.error));
    assert.deepEqual(status.data?.plugins.selected ?? [], ["ecology"]);
    assert.deepEqual(status.data?.plugins.resolved_skills ?? [], ["tooluniverse-ecology-biodiversity"]);
    assert.deepEqual(status.data?.plugins.projected ?? [], []);

    const checked = parseEnvelope<{ target: string; diagnostics: unknown[] }>(runCli(["check", "plugins", "--json"], root));
    assert.equal(checked.ok, true, JSON.stringify(checked.error));
    assert.equal(checked.data?.target, "plugins");
    assert.deepEqual(checked.data?.diagnostics ?? [], []);

    const manifestPath = path.join(root, "researchspec/tool-installation-manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
      plugin_resolutions: Array<{ domain_id: string; resolved_skill_ids: string[] }>;
      installations: Array<{ source: { kind?: string; skill_id?: string } }>;
    };
    assert.equal(manifest.plugin_resolutions[0]?.domain_id, "ecology");
    assert.deepEqual(manifest.plugin_resolutions[0]?.resolved_skill_ids ?? [], ["tooluniverse-ecology-biodiversity"]);
    assert.equal(manifest.installations.some((item) => item.source.kind === "domain-skill"), false);
    assert.equal(manifest.installations.some((item) => item.source.kind === "plugin-capability"), false);

    const instructions = parseEnvelope<{ packet: { procedure: { id: string; content_sha256: string; content: string }; activation_mode: string } }>(
      runCli(["instructions", "procedure:plugin-tooluniverse-ecology-biodiversity", "--json"], root),
    );
    assert.equal(instructions.ok, true, JSON.stringify(instructions.error));
    assert.equal(instructions.data?.packet.procedure.id, "plugin-tooluniverse-ecology-biodiversity");
    assert.equal(instructions.data?.packet.activation_mode, "standalone");
    assert.match(instructions.data?.packet.procedure.content_sha256 ?? "", /^[a-f0-9]{64}$/);
    assert.match(instructions.data?.packet.procedure.content ?? "", /^---\nname: plugin-tooluniverse-ecology-biodiversity/);

    const reconfigured = parseEnvelope(runCli(["update", "--tools", "none", "--json"], root));
    assert.equal(reconfigured.ok, true, JSON.stringify(reconfigured.error));
    assert.equal(parseEnvelope(runCli(["instructions", "procedure:plugin-tooluniverse-ecology-biodiversity", "--json"], root)).ok, true);

    const uninstalled = parseEnvelope<{ selected_plugins: string[] }>(runCli(["plugin", "uninstall", "ecology", "--yes", "--json"], root));
    assert.equal(uninstalled.ok, true, JSON.stringify(uninstalled.error));
    assert.deepEqual(uninstalled.data?.selected_plugins ?? [], []);
    const unavailable = parseEnvelope(runCli(["instructions", "procedure:plugin-tooluniverse-ecology-biodiversity", "--json"], root));
    assert.equal(unavailable.ok, false);
    assert.equal(unavailable.error?.code, "procedure_domain_selection_required");

    const reconciledManifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
      plugin_resolutions: unknown[];
      installations: Array<{ source: { kind?: string } }>;
    };
    assert.deepEqual(reconciledManifest.plugin_resolutions, []);
    assert.equal(reconciledManifest.installations.some((item) => item.source.kind === "domain-skill"), false);
  } finally {
    await cleanup(root);
  }
});

void test("plugin transactions reject stale config or manifest snapshots before projection", async () => {
  const registry = await loadPluginRegistry();
  const extensions = await loadPluginExtensionRegistry();
  for (const relativePath of ["config.yaml", "tool-installation-manifest.json"]) {
    const root = await tempProject();
    try {
      const initialized = runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root);
      assert.equal(initialized.status, 0, initialized.stderr);
      const workspace = path.join(root, "researchspec");
      const installed = runCli(["plugin", "install", "ecology", "--yes", "--json"], root);
      assert.equal(installed.status, 0, installed.stderr);
      const index = await loadGraphWorkspaceIndex(workspace);
      const transaction = await planWorkspacePluginTransaction({
        workspace,
        index,
        registry,
        extensions,
        selectedDomainIds: index.config.plugins.selected,
        force: false,
      });
      const configPath = path.join(workspace, "config.yaml");
      const manifestPath = path.join(workspace, "tool-installation-manifest.json");
      assert.equal(transaction.writePlan.operations.find((operation) => operation.path === configPath)?.action, "skip-unchanged");
      assert.equal(transaction.writePlan.operations.find((operation) => operation.path === manifestPath)?.action, "skip-unchanged");
      const target = path.join(workspace, relativePath);
      assert.ok(transaction.writePlan.readPreconditions?.some((precondition) => precondition.path === target));
      const projectedProfilePath = path.join(workspace, "profiles/plugin-ecology-biodiversity.yaml");
      const beforeProjection = await readFile(projectedProfilePath, "utf8");
      await writeFile(target, `${await readFile(target, "utf8")}\n# concurrent edit\n`, "utf8");
      await assert.rejects(
        () => executeWritePlan(transaction.writePlan),
        (error: unknown) => (error as NodeJS.ErrnoException).code === "EWRITE_CONFLICT",
      );
      assert.equal(await readFile(projectedProfilePath, "utf8"), beforeProjection);
      assert.match(await readFile(target, "utf8"), /concurrent edit/);
    } finally {
      await cleanup(root);
    }
  }
});

void test("plugin transaction treats a concurrently created missing manifest as a conflict", async () => {
  const root = await tempProject();
  try {
    const initialized = runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root);
    assert.equal(initialized.status, 0, initialized.stderr);
    const workspace = path.join(root, "researchspec");
    const manifestPath = path.join(workspace, "tool-installation-manifest.json");
    await rm(manifestPath);
    const index = await loadGraphWorkspaceIndex(workspace);
    const transaction = await planWorkspacePluginTransaction({
      workspace,
      index,
      registry: await loadPluginRegistry(),
      extensions: await loadPluginExtensionRegistry(),
      selectedDomainIds: ["ecology"],
      force: false,
    });
    await writeFile(manifestPath, "concurrent creator\n", "utf8");
    await assert.rejects(
      () => executeWritePlan(transaction.writePlan),
      (error: unknown) => (error as NodeJS.ErrnoException).code === "EWRITE_CONFLICT",
    );
    await assert.rejects(
      readFile(path.join(root, ".agents/skills/tooluniverse-ecology-biodiversity/SKILL.md"), "utf8"),
      { code: "ENOENT" },
    );
    assert.equal(await readFile(manifestPath, "utf8"), "concurrent creator\n");
  } finally {
    await cleanup(root);
  }
});

void test("plugin transactions roll back install, uninstall, and update together", async () => {
  const registry = await loadPluginRegistry();
  const extensions = await loadPluginExtensionRegistry();
  for (const mode of ["install", "uninstall", "update"] as const) {
    const root = await tempProject();
    try {
      const initialized = runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root);
      assert.equal(initialized.status, 0, initialized.stderr);
      if (mode !== "install") {
        const installed = runCli(["plugin", "install", "ecology", "--yes", "--json"], root);
        assert.equal(installed.status, 0, installed.stderr);
      }
      const workspace = path.join(root, "researchspec");
      const profilePath = path.join(workspace, "profiles/plugin-ecology-biodiversity.yaml");
      if (mode === "update") await appendFile(profilePath, "\n# update drift\n", "utf8");
      const configPath = path.join(workspace, "config.yaml");
      const manifestPath = path.join(workspace, "tool-installation-manifest.json");
      const beforeConfig = await readFile(configPath, "utf8");
      const beforeManifest = await readFile(manifestPath, "utf8");
      const beforeProfile = mode === "install" ? undefined : await readFile(profilePath, "utf8");
      const index = await loadGraphWorkspaceIndex(workspace);
      const selected = mode === "install" ? ["ecology"] : mode === "uninstall" ? [] : index.config.plugins.selected;
      const transaction = await planWorkspacePluginTransaction({
        workspace,
        index,
        registry,
        extensions,
        selectedDomainIds: selected,
        force: mode === "update",
        strictRemoval: mode === "uninstall",
      });
      assert.ok(transaction.writePlan.operations.some((operation) => ["create", "refresh", "remove-owned"].includes(operation.action)), mode);
      const fault = new Error(`plugin rollback sentinel: ${mode}`);
      await assert.rejects(
        () => executeWritePlan(transaction.writePlan, { validateCommittedState: () => Promise.reject(fault) }),
        (error: unknown) => error === fault,
      );
      assert.equal(await readFile(configPath, "utf8"), beforeConfig);
      assert.equal(await readFile(manifestPath, "utf8"), beforeManifest);
      if (mode === "install") await assert.rejects(readFile(profilePath, "utf8"), { code: "ENOENT" });
      else assert.equal(await readFile(profilePath, "utf8"), beforeProfile);
    } finally {
      await cleanup(root);
    }
  }
});

void test("plugin update force refreshes only the requested domain projection", async () => {
  const root = await tempProject();
  try {
    const initialized = runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root);
    assert.equal(initialized.status, 0, initialized.stderr);
    const installed = runCli(["plugin", "install", "ecology", "historical-studies", "--yes", "--json"], root);
    assert.equal(installed.status, 0, installed.stderr);

    const workspace = path.join(root, "researchspec");
    const ecologyPath = path.join(workspace, "profiles/plugin-ecology-biodiversity.yaml");
    const historicalPath = path.join(workspace, "profiles/plugin-historical-research.yaml");
    const ecologySource = await readFile(ecologyPath, "utf8");
    await appendFile(ecologyPath, "\n# ecology drift\n", "utf8");
    const historicalDrift = `${await readFile(historicalPath, "utf8")}\n# historical drift\n`;
    await writeFile(historicalPath, historicalDrift, "utf8");
    const configBefore = await readFile(path.join(workspace, "config.yaml"), "utf8");
    const manifestBefore = await readFile(path.join(workspace, "tool-installation-manifest.json"), "utf8");

    const updated = runCli(["plugin", "update", "ecology", "--force", "--json"], root);
    const updateEnvelope = parseEnvelope<{ selected_plugins: string[] }>(updated);
    assert.equal(updateEnvelope.ok, true, JSON.stringify(updateEnvelope.error));
    assert.deepEqual(updateEnvelope.data?.selected_plugins, ["ecology", "historical-studies"]);
    assert.equal(await readFile(ecologyPath, "utf8"), ecologySource);
    assert.equal(await readFile(historicalPath, "utf8"), historicalDrift);
    assert.equal(await readFile(path.join(workspace, "config.yaml"), "utf8"), configBefore);
    assert.equal(await readFile(path.join(workspace, "tool-installation-manifest.json"), "utf8"), manifestBefore);
  } finally {
    await cleanup(root);
  }
});
