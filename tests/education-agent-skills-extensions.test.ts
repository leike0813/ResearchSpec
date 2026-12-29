import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
    method_plan: [{ step: 1, method: "reviewed education workflow" }],
    work_products: [{ path: "work.json", state: "reviewed" }],
    validation_results: [{ check: "evidence", result: "complete" }],
    conclusions: "Evidence-backed education result with limitations and human oversight.",
  };
}

void test("Education Agent Skills bulk registry and domain assignments are complete", async () => {
  const extensions = await loadPluginExtensionRegistry();
  const ids = [...extensions.capabilities.keys()].filter((id) => id.startsWith("plugin-education-agent-skills-"));
  assert.equal(ids.length, 136);
  assert.equal([...extensions.profiles.keys()].filter((id) => id.startsWith("plugin-education-agent-skills-")).length, 136);
  assert.equal(ids.filter((id) => extensions.capabilities.get(id)?.manifest.execution_type === "llm").length, 136);
  let referenceCount = 0;
  for (const id of ids) {
    const manifest = extensions.capabilities.get(id)?.manifest;
    assert.ok(manifest);
    for (const reference of manifest.knowledge_refs) {
      assert.match(reference.path, /^references\/worked-[a-z-]+\.md$/);
      const rawId = id.replace(/^plugin-/, "");
      const rawReference = await readFile(path.join("skills/plugins/vendors/education-agent-skills", rawId, reference.path));
      const projectedReference = await readFile(path.join("skills/plugins/extensions/capabilities", id, reference.path));
      assert.deepEqual(projectedReference, rawReference, id);
      assert.equal(createHash("sha256").update(projectedReference).digest("hex"), reference.content_hash, id);
      referenceCount += 1;
    }
  }
  assert.equal(referenceCount, 6);

  const catalog = JSON.parse(await readFile(path.resolve(".", "src/plugins/domain-catalog.json"), "utf8")) as {
    domains: Array<{ domain_id: string; skills: string[] }>;
  };
  const mappedDomains = catalog.domains.filter((domain) => domain.skills.some((skill) => skill.startsWith("education-agent-skills-")));
  assert.equal(mappedDomains.length, 3);
  for (const domain of mappedDomains) {
    const expected = domain.skills
      .filter((skill) => skill.startsWith("education-agent-skills-"))
      .map((skill) => `plugin-education-agent-skills-${skill.slice("education-agent-skills-".length)}`)
      .sort();
    const actualCapabilities = resolveDomainExtensions(extensions, [domain.domain_id]).capabilityIds.filter((id) => id.startsWith("plugin-education-agent-skills-"));
    const actualProfiles = resolveDomainExtensions(extensions, [domain.domain_id]).profileIds.filter((id) => id.startsWith("plugin-education-agent-skills-"));
    assert.deepEqual(actualCapabilities, expected, domain.domain_id);
    assert.deepEqual(actualProfiles, expected, domain.domain_id);
  }
});

void test("representative Education Agent Skills profiles run through the graph engine", async () => {
  const cases = [
    "plugin-education-agent-skills-instructional-coaching-conversation-guide",
    "plugin-education-agent-skills-lesson-observation-protocol-designer",
  ] as const;

  const root = await tempProject();
  try {
    const initialized = parseEnvelope(runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root));
    assert.equal(initialized.ok, true, JSON.stringify(initialized.error));

    const installed = parseEnvelope<{ resolved_capability_ids: string[] }>(
      runCli(["plugin", "install", "education-systems", "--yes", "--json"], root),
    );
    assert.equal(installed.ok, true, JSON.stringify(installed.error));
    for (const profileId of cases) assert.equal(installed.data?.resolved_capability_ids.includes(profileId), true, profileId);

    await runPluginProfiles(root, cases.map((profile_id) => ({ profile_id, brief: brief(profile_id) })));
  } finally {
    await cleanup(root);
  }
});
