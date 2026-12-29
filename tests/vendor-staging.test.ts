import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { commitVendorStage, pathExists, prepareVendorStage } from "../src/vendor-converters/shared/staging.js";

function projection(id: string) {
  return [`vendors/${id}/sample/SKILL.md`, `vendor-bundles/${id}.json`, `vendor-manifests/${id}.json`, `conversion-reports/${id}.md`];
}

async function writeFiles(root: string, files: string[], value: string) {
  for (const file of files) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), value);
  }
}

void test("staging replaces only the target projection and shared registry", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "researchspec-staging-"));
  const output = path.join(root, "output");
  const stage = path.join(root, "stage");
  const target = [...projection("target"), "registry.json"];
  const sibling = projection("sibling");
  const retired = "vendors/target/old/SKILL.md";
  try {
    await writeFiles(output, [...target, retired, ...sibling], "original");
    await prepareVendorStage(output, stage, "target");
    for (const file of [...target, retired]) assert.equal(await pathExists(path.join(stage, file)), false, file);
    for (const file of sibling) assert.equal(await readFile(path.join(stage, file), "utf8"), "original", file);

    await writeFiles(stage, target, "updated");
    await writeFiles(stage, sibling, "must stay in staging");
    await commitVendorStage(stage, output, "target");
    for (const file of target) assert.equal(await readFile(path.join(output, file), "utf8"), "updated", file);
    for (const file of sibling) assert.equal(await readFile(path.join(output, file), "utf8"), "original", file);
    assert.equal(await pathExists(path.join(output, retired)), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
