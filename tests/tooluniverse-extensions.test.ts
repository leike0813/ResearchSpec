import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { loadPluginExtensionRegistry, resolveDomainExtensions } from "../src/plugins/extensions.js";
import { cleanup, parseEnvelope, runCli, tempProject } from "./helpers/cli.js";
import { runPluginProfiles } from "./helpers/plugin-profiles.js";

function brief(scope: string) {
  return {
    scope,
    source_ledger: [{ source: "local-input", state: "reviewed" }],
    method_plan: [{ step: 1, method: "reviewed ToolUniverse workflow" }],
    work_products: [{ path: "work.json", state: "reviewed" }],
    validation_results: [{ check: "evidence", result: "complete" }],
    conclusions: "Evidence-backed ToolUniverse result with limitations.",
  };
}

void test("ToolUniverse bulk registry and domain assignments are complete", async () => {
  const extensions = await loadPluginExtensionRegistry();
  const ids = [...extensions.capabilities.keys()].filter((id) => id.startsWith("plugin-tooluniverse-"));
  assert.equal(ids.length, 130);
  assert.equal([...extensions.profiles.keys()].filter((id) => id.startsWith("plugin-tooluniverse-")).length, 130);
  assert.equal(ids.filter((id) => extensions.capabilities.get(id)?.manifest.execution_type === "mixed").length, 42);
  assert.equal(ids.filter((id) => extensions.capabilities.get(id)?.manifest.execution_type === "llm").length, 88);

  const catalog = JSON.parse(await readFile(path.resolve(".", "src/plugins/domain-catalog.json"), "utf8")) as {
    domains: Array<{ domain_id: string; skills: string[] }>;
  };
  const mappedDomains = catalog.domains.filter((domain) => domain.skills.some((skill) => skill.startsWith("tooluniverse-")));
  assert.equal(mappedDomains.length, 30);
  for (const domain of mappedDomains) {
    const expected = domain.skills
      .filter((skill) => skill.startsWith("tooluniverse-"))
      .map((skill) => `plugin-tooluniverse-${skill.slice("tooluniverse-".length)}`)
      .sort();
    const actualCapabilities = resolveDomainExtensions(extensions, [domain.domain_id]).capabilityIds.filter((id) => id.startsWith("plugin-tooluniverse-"));
    const actualProfiles = resolveDomainExtensions(extensions, [domain.domain_id]).profileIds.filter((id) => id.startsWith("plugin-tooluniverse-"));
    assert.deepEqual(actualCapabilities, expected, domain.domain_id);
    assert.deepEqual(actualProfiles, expected, domain.domain_id);
  }
});

void test("representative ToolUniverse profiles run through the graph engine", async () => {
  const cases = [
    { domain_id: "analytical-chemistry", profile_id: "plugin-tooluniverse-metabolomics" },
    { domain_id: "computational-modeling-and-simulation", profile_id: "plugin-tooluniverse-computational-biophysics" },
  ] as const;

  const root = await tempProject();
  try {
    const initialized = parseEnvelope(runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root));
    assert.equal(initialized.ok, true, JSON.stringify(initialized.error));

    for (const entry of cases) {
      const installed = parseEnvelope<{ resolved_capability_ids: string[] }>(
        runCli(["plugin", "install", entry.domain_id, "--yes", "--json"], root),
      );
      assert.equal(installed.ok, true, JSON.stringify(installed.error));
      assert.equal(installed.data?.resolved_capability_ids.includes(entry.profile_id), true, entry.profile_id);
    }

    await runPluginProfiles(root, cases.map(({ profile_id }) => ({ profile_id, brief: brief(profile_id) })));
  } finally {
    await cleanup(root);
  }
});
