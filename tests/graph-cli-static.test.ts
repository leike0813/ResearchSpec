import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { CLI_TOP_LEVEL_COMMANDS, cliHelpTarget } from "../src/cli/command-catalog.js";
import { ControlSelectorSchema, InspectionSelectorSchema } from "../src/core/contracts/control-selector.js";
import { cleanup, runCli, tempProject } from "./helpers/cli.js";

void test("graph CLI still exposes the complete public command registry", () => {
  assert.equal(CLI_TOP_LEVEL_COMMANDS.length, 16);
  const help = runCli(["--help"]);
  assert.equal(help.status, 0);
  for (const command of ["init", "update", "status", "instructions", "start", "advance", "check", "doctor", "list", "show", "handoff", "pack", "propose", "decide", "archive", "plugin"]) {
    assert.match(help.stdout, new RegExp(`\\b${command}\\b`));
  }
});

void test("research selectors are inspection-only and only schema discovery is workspace-independent", async () => {
  const root = await tempProject();
  try {
    for (const selector of ["schema:academic-research", "spec:claims"]) {
      assert.ok(InspectionSelectorSchema.safeParse(selector).success);
      assert.ok(!ControlSelectorSchema.safeParse(selector).success);
    }
    assert.equal(runCli(["show", "schema:academic-research", "--json"], root).status, 0);
    assert.equal(runCli(["instructions", "spec:claims", "--json"], root).status, 1);
  } finally { await cleanup(root); }
});

void test("graph CLI reports its package version without a workspace", async () => {
  const packageJson = JSON.parse(await readFile("package.json", "utf8")) as { version: string };
  const version = runCli(["--version"]);
  assert.equal(version.status, 0);
  assert.equal(version.stdout.trim(), packageJson.version);
});

void test("static help target resolution remains catalog-backed", () => {
  assert.equal(cliHelpTarget(["plugin", "install", "domain-id", "--summary"]), "researchspec plugin install --help");
  assert.equal(cliHelpTarget(["advance", "node:run/node", "--input", "advance.yaml"]), "researchspec advance --help");
  assert.equal(cliHelpTarget(["doctor", "search-cache", "--clear"]), "researchspec doctor search-cache --help");
  assert.equal(cliHelpTarget(["unknown"]), "researchspec --help");
});

void test("missing workspace uses the stable unsupported envelope", async () => {
  const root = await tempProject();
  try {
    const status = runCli(["status", "--json"], root);
    assert.equal(status.status, 1);
    assert.match(status.stdout, /workspace_missing|workspace_unsupported/);
  } finally {
    await cleanup(root);
  }
});
