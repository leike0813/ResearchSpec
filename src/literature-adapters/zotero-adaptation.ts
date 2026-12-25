import { parse as parseYaml } from "yaml";
import { z } from "zod";

interface ZoteroProvenance {
  source: {
    repository: string;
    immutable_tag: string;
    revision: string;
    tree: string;
    source_repository: string;
    source_commit: string;
    release_set_id: string;
  };
  license: { expression: string; source_path: string; source_sha256: string };
  included_tree_sha256?: string;
}

export function isZoteroSkillResource(relativePath: string): boolean {
  return relativePath === "SKILL.md"
    || /^references\/.+\.(md|json)$/.test(relativePath)
    || /^assets\/(runner|output\.schema|profile\.template|agent-surface)\.json$/.test(relativePath);
}

export function adaptIncludedFile(sourcePath: string, bytes: Uint8Array): Uint8Array | string {
  if (!sourcePath.endsWith(".md")) return bytes;
  let text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (sourcePath.endsWith("/SKILL.md")) {
    const header = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text.slice(0, 8192));
    if (!header) throw new Error("Missing Zotero Skill frontmatter.");
    z.object({ name: z.literal(sourcePath.split("/")[1]), description: z.string().trim().min(1) }).parse(parseYaml(header[1]));
  }
  if (sourcePath === "skills/zotero-library-agent/SKILL.md") {
    text = text.replace(
      "Use the runner pending envelope only while a concrete user decision is required.",
      "A supported Agent host may use the preserved runner pending envelope only while a concrete user decision is required. ResearchSpec itself never executes or interprets that runner.",
    );
  }
  if (sourcePath === "skills/zotero-bridge-cli/SKILL.md") {
    text = text
      .replace("A run-local CLI shim, an installed `zotero-bridge` executable, or the bundled installer when neither is available.", "The project-local `zotero-bridge` runtime.")
      .replace("Use `ZOTERO_BRIDGE_HOST_PROFILE` or `ZOTERO_BRIDGE_HOST_HOME` only when the packaged installer needs to select the Zotero-side connection profile. ", "")
      .replace(
        "Prefer a run-local shim supplied with the current workspace. Otherwise use the installed executable. Use the bundled installer only when neither exists.",
        "Use the project-local runtime installed by ResearchSpec. If it is missing, ask the user to run `researchspec init . --literature-adapters zotero-library` with GitHub access. Do not invoke an upstream installer or modify PATH.",
      );
    if (!text.includes("Use the project-local runtime installed by ResearchSpec.")) {
      throw new Error("Unsupported Zotero CLI setup guidance.");
    }
  }
  return text;
}

export function renderNotice(audit: ZoteroProvenance): string {
  return `# Zotero Literature Adapter Notice\n\nResearchSpec distributes adapted material and fetches the selected platform CLI on demand from [zotero-library-agent-bundle](${audit.source.repository}) at immutable tag \`${audit.source.immutable_tag}\`, bundle commit \`${audit.source.revision}\`, and source commit \`${audit.source.source_commit}\`.\n\nThe redistributed material is licensed under AGPL-3.0-only. ResearchSpec excludes the upstream installers and provider-specific Agent configuration. The seven runner files and seven output schemas are preserved as opaque upstream runtime metadata. ResearchSpec delivery does not execute binaries, runners, or output schemas.\n`;
}

export function renderDerivation(audit: ZoteroProvenance, skillId?: string): string {
  return `${JSON.stringify({
    schema_version: "1",
    generated_skill_id: skillId,
    adapter_id: "zotero-library",
    release_set_id: audit.source.release_set_id,
    upstream: {
      repository: audit.source.repository,
      immutable_tag: audit.source.immutable_tag,
      bundle_revision: audit.source.revision,
      bundle_tree: audit.source.tree,
      source_repository: audit.source.source_repository,
      source_commit: audit.source.source_commit,
    },
    audit_included_tree_sha256: audit.included_tree_sha256,
    license: audit.license,
    adaptations: [
      "removed upstream installer guidance",
      "added ResearchSpec project-local runtime guidance",
      "preserved runner and output schema bytes as opaque runtime metadata",
    ],
  }, null, 2)}\n`;
}
