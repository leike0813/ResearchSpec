import { validateLiteratureAdapterCatalog } from "./contracts.js";

export const ZOTERO_LITERATURE_ADAPTER_ID = "zotero-library" as const;

const catalog = [{
  adapter_id: ZOTERO_LITERATURE_ADAPTER_ID,
  install_policy: "optional",
  display: {
    name: "Zotero Agents",
    description: "7 Zotero literature Skills. Requires Zotero with the zotero-agents plugin.",
    setup_url: "https://github.com/leike0813/zotero-agents",
  },
  skills: [
    {
      skill_id: "zotero-library-agent",
      version: "0.5.3",
      source_path: "literature-adapters/zotero/skills/zotero-library-agent",
      role: "router",
      visibility: "broad-route",
      capabilities: ["bounded-task-routing", "provider-evidence-handoff", "live-readiness-inspection", "structured-recovery"],
      authority_boundary: "none",
      researchspec_workflow_authority: "none",
      hard_skill_dependencies: ["zotero-bridge-cli"],
    },
    {
      skill_id: "zotero-library-query",
      version: "0.5.3",
      source_path: "literature-adapters/zotero/skills/zotero-library-query",
      role: "task",
      visibility: "explicit-or-nested",
      capabilities: ["current-library-query", "provider-evidence-handoff", "live-readiness-inspection", "structured-recovery"],
      authority_boundary: "zotero-read",
      researchspec_workflow_authority: "none",
      hard_skill_dependencies: ["zotero-bridge-cli"],
    },
    {
      skill_id: "zotero-literature-acquisition",
      version: "0.5.3",
      source_path: "literature-adapters/zotero/skills/zotero-literature-acquisition",
      role: "task",
      visibility: "explicit-or-nested",
      capabilities: ["external-literature-acquisition", "duplicate-aware-selection", "provider-evidence-handoff", "live-readiness-inspection", "structured-recovery"],
      authority_boundary: "zotero-acquisition",
      researchspec_workflow_authority: "none",
      hard_skill_dependencies: ["zotero-bridge-cli"],
    },
    {
      skill_id: "zotero-literature-analysis",
      version: "0.5.3",
      source_path: "literature-adapters/zotero/skills/zotero-literature-analysis",
      role: "task",
      visibility: "explicit-or-nested",
      capabilities: ["source-evidence-analysis", "provider-evidence-handoff", "live-readiness-inspection", "structured-recovery"],
      authority_boundary: "zotero-read",
      researchspec_workflow_authority: "none",
      hard_skill_dependencies: ["zotero-bridge-cli"],
    },
    {
      skill_id: "zotero-research-synthesis",
      version: "0.5.3",
      source_path: "literature-adapters/zotero/skills/zotero-research-synthesis",
      role: "task",
      visibility: "explicit-or-nested",
      capabilities: ["cross-source-synthesis", "provider-evidence-handoff", "live-readiness-inspection", "structured-recovery"],
      authority_boundary: "zotero-read",
      researchspec_workflow_authority: "none",
      hard_skill_dependencies: ["zotero-bridge-cli"],
    },
    {
      skill_id: "zotero-library-curation",
      version: "0.5.3",
      source_path: "literature-adapters/zotero/skills/zotero-library-curation",
      role: "task",
      visibility: "explicit-only",
      capabilities: ["approved-library-curation", "duplicate-aware-selection", "live-readiness-inspection", "structured-recovery"],
      authority_boundary: "zotero-curation",
      researchspec_workflow_authority: "none",
      hard_skill_dependencies: ["zotero-bridge-cli"],
    },
    {
      skill_id: "zotero-bridge-cli",
      version: "0.5.3",
      source_path: "literature-adapters/zotero/skills/zotero-bridge-cli",
      role: "mechanism",
      visibility: "mechanism-direct",
      capabilities: ["exact-cli-operations", "live-readiness-inspection", "structured-recovery"],
      authority_boundary: "zotero-mechanism",
      researchspec_workflow_authority: "none",
      hard_skill_dependencies: [],
    },
  ],
  profile_template_path: "literature-adapters/zotero/profile.template.json",
  source: {
    bundle_repository: "leike0813/zotero-library-agent-bundle",
    bundle_tag: "host-bridge/hbrs-4941ab678f4af83ec61ecda8",
    bundle_commit: "ab2b3a7132e6192275aeb3816ab8d66738f53886",
    bundle_tree: "a045b0c80e661ac9b140867ee54917b3cd13e55f",
    source_repository: "leike0813/zotero-agents",
    source_commit: "ad5dfb629d9494142c214d67427298be9317184d",
  },
  versions: {
    bundle: "0.5.3",
    cli: "0.5.2",
  },
  identity: {
    release_set_id: "hbrs-4941ab678f4af83ec61ecda8",
    protocol: "host-bridge.v2",
    cli_schema: "zotero-bridge.cli.v5",
    build_fingerprint: "bb038d8cf16b66d785d2e058a9f5d30dc4c5224d0b3eaf317205b0ac26d83093",
    command_catalog_checksum: "ef9f886c481e1438b42bab59309e658cf89719528af7da82d1ce770de6b1c56e",
    binary_aggregate_sha256: "6d33f3b6b3cd6405f87275c73379a3c51b70c47ce7a47a23dffa5897da1ac82f",
    content_digests: {
      cli_bundle: "da2974300c61bf2321b40f7a6f56321b06895e18955b63d1741fffbf02c2ee36",
      library_agent: "b6db48e41ea693eec610b82e88676f7c0ce3e73aa5c87762b908463c7f154bee",
      librarian_profile: "09823439e877a8c77f9de53a26793ec711c75f03729a54609fa35b64b03108b1",
    },
  },
  license: { expression: "AGPL-3.0-only", source_path: "LICENSES/AGPL-3.0.txt" },
  runtimes: [
    { platform: "win32-x64", source_path: "literature-adapters/zotero/bin/win32-x64/zotero-bridge.exe", binary: "zotero-bridge.exe", sha256: "cdea5d902c2d233aa692f778914acd0403596ea3f74e4b6a3b7d9ae3560cca2c", bytes: 10511360, executable: true },
    { platform: "darwin-x64", source_path: "literature-adapters/zotero/bin/darwin-x64/zotero-bridge", binary: "zotero-bridge", sha256: "3c741f93188becf2b5f7fa017ae7e2e323a1b0a8d4e307f6c1f64a95fb417cda", bytes: 10650932, executable: true },
    { platform: "darwin-arm64", source_path: "literature-adapters/zotero/bin/darwin-arm64/zotero-bridge", binary: "zotero-bridge", sha256: "769306cde92cc5de2262c61082d090052be76916444e7b30d7afde97aa510d2e", bytes: 10070288, executable: true },
    { platform: "linux-x86", source_path: "literature-adapters/zotero/bin/linux-x86/zotero-bridge", binary: "zotero-bridge", sha256: "ed5e88c029040908b58ac1aa0c35bb8ea81d02c66a378dc1155a2cc52ce99b7b", bytes: 10497820, executable: true },
    { platform: "linux-x64", source_path: "literature-adapters/zotero/bin/linux-x64/zotero-bridge", binary: "zotero-bridge", sha256: "2ef042e18d4a14ad03d7cc9b14ec3c3bac37183c01ba96b1471f09766e0ab121", bytes: 10173544, executable: true },
    { platform: "linux-arm", source_path: "literature-adapters/zotero/bin/linux-arm/zotero-bridge", binary: "zotero-bridge", sha256: "dc54e3108cc2cc18b5d5a0101dc9db1b2a10961e518edfd028d9ee7ff8616ff6", bytes: 8617740, executable: true },
    { platform: "linux-arm64", source_path: "literature-adapters/zotero/bin/linux-arm64/zotero-bridge", binary: "zotero-bridge", sha256: "b15c342a0b1ba05762fc7a7cd664fd9add2b20f5c4780bc16ff2fadd12c59c47", bytes: 9154376, executable: true },
  ],
}] as const;

export const LITERATURE_ADAPTER_CATALOG = validateLiteratureAdapterCatalog(catalog);
export const LITERATURE_ADAPTER_IDS = LITERATURE_ADAPTER_CATALOG.map((adapter) => adapter.adapter_id);
export const LITERATURE_ADAPTER_SKILL_IDS = LITERATURE_ADAPTER_CATALOG.flatMap((adapter) =>
  adapter.skills.map((skill) => skill.skill_id)
);

export function getLiteratureAdapter(adapterId: string) {
  return LITERATURE_ADAPTER_CATALOG.find((adapter) => adapter.adapter_id === adapterId);
}

export function parseLiteratureAdapterExpression(expression: string): string[] {
  const ids = [...new Set(expression.toLowerCase().split(",").map((value) => value.trim()).filter(Boolean))];
  if (ids.includes("all") || ids.includes("none")) {
    if (ids.length !== 1) throw new Error("'all' and 'none' cannot be combined with literature Adapter IDs.");
    return ids[0] === "all"
      ? LITERATURE_ADAPTER_CATALOG.filter((adapter) => adapter.install_policy === "optional").map((adapter) => adapter.adapter_id)
      : [];
  }
  assertLiteratureAdapterSelection(ids);
  return ids;
}

export function assertLiteratureAdapterSelection(ids: readonly string[]): void {
  const unknown = ids.filter((id) => !getLiteratureAdapter(id));
  if (unknown.length) throw new Error(`Unknown literature Adapter ID: ${unknown.join(", ")}. Valid IDs: ${LITERATURE_ADAPTER_IDS.join(", ")}`);
}

export function desiredLiteratureAdapters(selectedIds: readonly string[]) {
  assertLiteratureAdapterSelection(selectedIds);
  const selected = new Set(selectedIds);
  return LITERATURE_ADAPTER_CATALOG.filter((adapter) => adapter.install_policy === "fixed" || selected.has(adapter.adapter_id));
}
