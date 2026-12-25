import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { stringify } from "yaml";

// Minimal published layouts. Historical input must not follow changes to current templates.
export async function createLegacyWorkspace(root: string, version: "0.1" | "1", tools: string[] = []) {
  const workspace = path.join(root, "researchspec");
  const early = version === "0.1";
  const write = (name: string, text: string) => writeFile(path.join(workspace, name), text);
  const yaml = (name: string, value: object) => write(name, stringify(value));
  const schema = { schema_version: version };
  for (const dir of ["specs", "changes", ...(early ? ["draft-patches", "runs/current"] : ["profiles", "subflows"])]) {
    await mkdir(path.join(workspace, dir), { recursive: true });
  }
  await yaml("config.yaml", { ...schema, agent_tools: { selected: tools, delivery: "both" }, plugins: { selected: [] },
    ...(early ? { profile: "strict" } : { literature_adapters: { selected: [] } }) });
  await write("tool-installation-manifest.json", JSON.stringify({ schema_version: "1", package_version: "0.1.0",
    plugin_resolutions: [], literature_adapter_resolutions: [], installations: [] }));
  const project = { ...schema, project_id: "project", ...(early ? { title: "Study", target_output: "other", primary_language: "und" } : { working_name: null }) };
  await write("specs/project.md", `---\n${stringify(project)}---\n\n# Research question\n`);
  await yaml("specs/sources.yaml", { ...schema, sources: [] });
  await yaml("specs/claims.yaml", { ...schema, claims: [] });
  if (early) {
    await yaml("specs/manuscript.yaml", { ...schema, manuscript_id: "paper", title: "Paper", status: "planning", sections: [] });
    await yaml("specs/workflow.yaml", { schema_version: "0.2", workflow_id: "arsu-v0-1" });
    await yaml("runs/current/state.yaml", { schema_version: "0.2", run_id: "current", workflow_id: "arsu-v0-1", status: "not_started" });
    await write("runs/current/artifact-registry.json", JSON.stringify({ ...schema, run_id: "current", artifacts: [] }));
    for (const kind of ["decision", "gate"]) await write(`runs/current/${kind}-ledger.jsonl`, "");
  } else {
    await yaml("specs/manuscript.yaml", { ...schema, manuscript_id: "paper", output_type: null, working_title: null, language: null,
      audience: null, venue: null, citation_requirements: [], format_requirements: [], outline: [],
      delivery: { working_format: null, final_output_format: null } });
    for (const profile_id of ["academic-pipeline", "review-response", "paper-humanizer"]) {
      await yaml(`profiles/${profile_id}.yaml`, { ...schema, profile_id, profile_version: "1" });
    }
  }
}
