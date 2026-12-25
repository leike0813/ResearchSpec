import assert from "node:assert/strict";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { parse, stringify } from "yaml";

import { parseProjectSpecV2, ManuscriptSpecV2Schema, SourcesSpecV2Schema, ClaimsSpecV2Schema } from "../src/core/contracts/graph-workspace.js";
import { readLegacyWorkspace } from "../src/core/workspace/legacy-workspace.js";
import { cleanup, tempProject } from "./helpers/cli.js";
import { createLegacyWorkspace } from "./legacy-fixtures.js";

for (const version of ["0.1", "1"] as const) {
  void test(`schema ${version} preserves identity, research constraints and references`, async () => {
    const root = await tempProject();
    try {
      await createLegacyWorkspace(root, version, ["codex"]);
      const workspace = path.join(root, "researchspec");
      const spec = (name: string, fields: object) => writeFile(path.join(workspace, "specs", name + ".yaml"), stringify({ schema_version: version, ...fields }));
      const early = version === "0.1";
      await spec("sources", { sources: [{ source_id: "s", title: "Evidence", identifiers: { doi: "10.1234/example" }, [early ? "type" : "source_type"]: "article" }] });
      await spec("claims", { claims: [{ claim_id: "c", strength: "tentative", [early ? "text" : "wording"]: "Observed",
        [early ? "source_ids" : "supporting_source_ids"]: ["s"], [early ? "limitations" : "limits"]: ["Pilot only"] }] });
      if (early) {
        await spec("manuscript", { manuscript_id: "paper", title: "Study", status: "planning",
          sections: [{ section_id: "intro", heading: "Introduction", purpose: "Frame question", required_claim_ids: ["c"], level: 1 }] });
      } else {
        const flow = path.join(workspace, "subflows", "peer-review");
        await mkdir(flow);
        await writeFile(path.join(flow, "control.yaml"), stringify({ schema_version: "1", instance_id: "peer-review" }));
        await writeFile(path.join(flow, "handoff.md"), "Prior work");
        await spec("manuscript", { manuscript_id: "paper", working_title: "Study", output_type: null, language: null,
          audience: null, venue: null, citation_requirements: ["APA 7"], format_requirements: ["8000 words"],
          delivery: { working_format: "qmd", final_output_format: "pdf" },
          outline: [{ section_id: "intro", title: "Introduction", intent: "Frame question", claim_ids: ["c"] }] });
      }
      const { specs, tools } = await readLegacyWorkspace(workspace);
      assert.deepEqual(tools, ["codex"]);
      const project = parseProjectSpecV2(specs.get("specs/project.md") ?? "");
      assert.equal(project.frontmatter.project_id, "project");
      assert.match(project.body, /Research question/);
      const sources = SourcesSpecV2Schema.parse(parse(specs.get("specs/sources.yaml") ?? ""));
      assert.equal(sources.sources[0].identifiers?.doi, "10.1234/example");
      const claims = ClaimsSpecV2Schema.parse(parse(specs.get("specs/claims.yaml") ?? ""));
      assert.deepEqual(claims.claims[0].supporting_source_ids, ["s"]);
      assert.deepEqual(claims.claims[0].limits, ["Pilot only"]);
      assert.equal(claims.claims[0].strength, "tentative");
      const manuscript = ManuscriptSpecV2Schema.parse(parse(specs.get("specs/manuscript.yaml") ?? ""));
      assert.deepEqual(manuscript.outline[0].claim_ids, ["c"]);
      if (early) assert.deepEqual(manuscript.outline[0].extensions?.legacy_section, { level: 1 });
      else assert.equal(manuscript.delivery.final_output_format, "pdf");
      await spec("sources", { sources: [] });
      await assert.rejects(readLegacyWorkspace(workspace), /missing source/);
    } finally { await cleanup(root); }
  });
}

void test("historical state versions must match the configuration and layout", async () => {
  const root = await tempProject();
  try {
    await createLegacyWorkspace(root, "0.1");
    const workspace = path.join(root, "researchspec");
    const base = { schema_version: "0.1", agent_tools: { selected: [], delivery: "both" } };
    await writeFile(path.join(workspace, "config.yaml"), stringify({ ...base, profile: "arsu-v0-1" }));
    await writeFile(path.join(workspace, "tool-installation-manifest.json"), JSON.stringify({ schema_version: "1", package_version: "0.1.0", installations: [] }));
    assert.equal((await readLegacyWorkspace(workspace)).version, "0.1");
    await writeFile(path.join(workspace, "config.yaml"), stringify({ ...base, profile: "adaptive", plugins: { selected: [] } }));
    await assert.rejects(readLegacyWorkspace(workspace), /state.yaml/);
    await writeFile(path.join(workspace, "runs/current/state.yaml"), stringify({ schema_version: "1", run_id: "current", profile_mode: "adaptive" }));
    assert.equal((await readLegacyWorkspace(workspace)).version, "0.1");
    await mkdir(path.join(workspace, "subflows"));
    await assert.rejects(readLegacyWorkspace(workspace), /mixed/i);
  } finally { await cleanup(root); }
});
