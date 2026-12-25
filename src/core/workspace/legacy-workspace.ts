import { lstat, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parse, stringify } from "yaml";
import { z } from "zod";

import { ClaimsSpecV2Schema, ManuscriptSpecV2Schema, ProjectFrontmatterV2Schema, SourcesSpecV2Schema } from "../contracts/graph-workspace.js";
import { RESEARCH_SPECS } from "../contracts/research-schema.js";
import { CurrentWorkspaceConfigSchema } from "../contracts/workspace-format.js";
import { StableIdSchema } from "../contracts/stable-specs.js";
import { stableSpecProblems } from "../runtime/graph-workspace-index.js";
import { assertPathWithinRoot } from "./path-boundary.js";
import { exists } from "./write-plan.js";

const EarlyConfig = CurrentWorkspaceConfigSchema.omit({ literature_adapters: true }).extend({
  schema_version: z.literal("0.1"),
  profile: z.enum(["arsu-v0-1", "strict", "adaptive"]),
  plugins: CurrentWorkspaceConfigSchema.shape.plugins.optional(),
});
const EarlyProject = z.strictObject({
  schema_version: z.literal("0.1"), project_id: StableIdSchema, title: z.string(),
  target_output: z.string(), primary_language: z.string(),
});
const EarlyManuscript = z.strictObject({
  schema_version: z.literal("0.1"), manuscript_id: StableIdSchema, title: z.string(), status: z.string(),
  sections: z.array(z.record(z.string(), z.unknown())),
});
const Manifest = z.strictObject({
  schema_version: z.literal("1"), package_version: z.string().min(1), installations: z.array(z.looseObject({})),
  plugin_resolutions: z.array(z.unknown()).optional(), literature_adapter_resolutions: z.array(z.unknown()).optional(),
});

function renameFields(input: unknown, names: Record<string, string>) {
  const record = z.record(z.string(), z.unknown()).parse(input);
  for (const [from, to] of Object.entries(names)) {
    if (!(from in record)) continue;
    if (to in record) throw new Error(`Ambiguous legacy fields: ${from}, ${to}`);
  }
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [Object.hasOwn(names, key) ? names[key] : key, value]));
}

export async function readLegacyWorkspace(workspace: string) {
  async function file(relative: string) {
    const target = path.join(workspace, relative);
    await assertPathWithinRoot(workspace, target);
    if (!(await lstat(target)).isFile()) throw new Error(`Expected regular file: ${target}`);
    return readFile(target, "utf8");
  }
  async function decode<T>(relative: string, convert: (text: string) => T) {
    try { return convert(await file(relative)); }
    catch (error) { throw new Error(`${relative}: ${error instanceof Error ? error.message : String(error)}`); }
  }
  const config = await decode("config.yaml", text => z.discriminatedUnion("schema_version", [EarlyConfig, CurrentWorkspaceConfigSchema]).parse(parse(text)));
  const version = config.schema_version;
  const manifest = await decode("tool-installation-manifest.json", text => Manifest.parse(JSON.parse(text)));
  const early = version === "0.1";
  if (await exists(path.join(workspace, early ? "subflows" : "runs"))) throw new Error("Mixed workspace layouts.");
  for (const name of ["changes", "specs", ...(early ? ["draft-patches", "runs/current"] : ["profiles", "subflows"])]) {
    const target = path.join(workspace, name);
    await assertPathWithinRoot(workspace, target);
    if (!(await lstat(target)).isDirectory()) throw new Error(`Expected directory: ${target}`);
  }
  if (early) {
    const adaptive = config.profile === "adaptive";
    await decode("runs/current/state.yaml", text => z.object({
      schema_version: z.literal(adaptive ? "1" : "0.2"), run_id: z.literal("current"),
      ...(adaptive ? { profile_mode: z.literal("adaptive") } : { workflow_id: z.literal("arsu-v0-1") }),
    }).parse(parse(text)));
    await decode("specs/workflow.yaml", text => z.object({}).parse(parse(text)));
    await decode("runs/current/artifact-registry.json", text => z.object({ run_id: z.literal("current"), artifacts: z.array(z.unknown()) }).parse(JSON.parse(text)));
    for (const kind of ["gate", "decision"]) await file(`runs/current/${kind}-ledger.jsonl`);
  } else {
    for (const id of ["academic-pipeline", "review-response", "paper-humanizer"]) {
      await decode(`profiles/${id}.yaml`, text => z.object({ schema_version: z.literal("1"), profile_id: z.literal(id) }).parse(parse(text)));
    }
    for (const name of await readdir(path.join(workspace, "subflows"))) {
      await decode(`subflows/${name}/control.yaml`, text => z.object({ schema_version: z.literal("1"), instance_id: StableIdSchema }).parse(parse(text)));
      await file(`subflows/${name}/handoff.md`);
    }
  }
  const { project, sources, claims, manuscript } = RESEARCH_SPECS;
  const target = { schema_version: "2" as const };
  const header = await decode(project.workspacePath, text => {
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
    if (!match) throw new Error("Missing project frontmatter.");
    const raw: unknown = parse(match[1]);
    const old = early ? EarlyProject.parse(raw) : undefined;
    const current = old ? { project_id: old.project_id, working_name: old.title || null }
      : ProjectFrontmatterV2Schema.extend({ schema_version: z.literal("1") }).parse(raw);
    const converted = ProjectFrontmatterV2Schema.parse({ ...current, ...target });
    return { old, text: `---\n${stringify(converted)}---\n${text.slice(match[0].length)}` };
  });
  const sourceData = await decode(sources.workspacePath, text => {
    const data = z.strictObject({ schema_version: z.literal(version), sources: z.array(z.unknown()) }).parse(parse(text));
    return SourcesSpecV2Schema.parse({ ...target, sources: early ? data.sources.map(item => renameFields(item, { type: "source_type" })) : data.sources });
  });
  const claimData = await decode(claims.workspacePath, text => {
    const data = z.strictObject({ schema_version: z.literal(version), claims: z.array(z.unknown()) }).parse(parse(text));
    return ClaimsSpecV2Schema.parse({ ...target, claims: early ? data.claims.map(item => renameFields(item, {
      text: "wording", source_ids: "supporting_source_ids", limitations: "limits",
    })) : data.claims });
  });
  const manuscriptData = await decode(manuscript.workspacePath, text => {
    const raw: unknown = parse(text);
    if (!early) return { ...ManuscriptSpecV2Schema.extend({ schema_version: z.literal("1") }).parse(raw), ...target };
    const old = EarlyManuscript.parse(raw);
    return ManuscriptSpecV2Schema.parse({
      ...ManuscriptSpecV2Schema.parse(parse(manuscript.template)), manuscript_id: old.manuscript_id,
      working_title: old.title || null, language: header.old?.primary_language || null, output_type: header.old?.target_output || null,
      outline: old.sections.map(({ level, status, ...item }) => {
        const section = renameFields(item, { heading: "title", purpose: "intent", required_claim_ids: "claim_ids" });
        if (level === undefined && status === undefined) return section;
        const extensions = z.record(z.string(), z.unknown()).parse(section.extensions ?? {});
        if ("legacy_section" in extensions) throw new Error("Ambiguous legacy_section metadata.");
        return { ...section, extensions: { ...extensions, legacy_section: { level, status } } };
      }),
    });
  });
  const issues = stableSpecProblems(sourceData, claimData, manuscriptData, workspace);
  if (issues.length) throw new Error(issues.map(item => `${item.path ?? workspace}: ${item.message}`).join("\n"));
  return {
    version, tools: [...new Set(config.agent_tools.selected)], delivery: config.agent_tools.delivery,
    plugins: config.plugins?.selected ?? [], adapters: early ? [] : config.literature_adapters.selected,
    installations: manifest.installations,
    specs: new Map([
      [project.workspacePath, header.text], [sources.workspacePath, stringify(sourceData)],
      [claims.workspacePath, stringify(claimData)], [manuscript.workspacePath, stringify(manuscriptData)],
    ]),
  };
}
