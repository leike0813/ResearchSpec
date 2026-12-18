import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  renderCliHandbook,
  renderMdxCliSidebar,
  renderMdxCommandPages,
} from "../dist/src/cli/handbook.js";
import { CLI_TOP_LEVEL_COMMANDS } from "../dist/src/cli/command-catalog.js";
import { renderProjectEntryMatrix } from "../dist/src/adapters/project-entry-matrix.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const FLAGS = new Set(process.argv.slice(2));
const checkMode = FLAGS.has("--check");
const handbookOnly = FLAGS.has("--handbook-only");
const siteOnly = FLAGS.has("--site-only");

const outputs = [];
const topLevelCommandIds = CLI_TOP_LEVEL_COMMANDS.map((command) => command.id);
if (topLevelCommandIds.length !== 16 || topLevelCommandIds.includes("submit")) {
  throw new Error(`CLI documentation requires exactly sixteen current top-level commands: ${topLevelCommandIds.join(", ")}`);
}

if (!siteOnly) {
  outputs.push({
    label: "handbook",
    filePath: path.join(projectRoot, "docs/user/cli-handbook.md"),
    content: renderCliHandbook(),
  });
  outputs.push({
    label: "project entry matrix",
    filePath: path.join(projectRoot, "docs/user/agent-entry-matrix.md"),
    content: renderProjectEntryMatrix(),
  });
}

if (!handbookOnly) {
  const cliDir = path.join(projectRoot, "website/docs/cli");
  await mkdir(cliDir, { recursive: true });

  const indexContent = [
    "---",
    "sidebar_position: 0",
    "title: CLI Command Reference",
    "description: Complete reference for all 16 ResearchSpec CLI commands, global options, JSON envelope, and exit codes",
    "---",
    "",
    "# CLI Command Reference",
    "",
    "> Generated from the typed public CLI catalog. Do not edit pages in this directory by hand.",
    "",
    "ResearchSpec exposes **16 top-level commands**. Most day-to-day academic work runs through your AI agent via `researchspec-navigate`; the CLI handles workspace setup, on-demand capability discovery, validation, and governed graph transitions.",
    "",
    "## Runtime Protocol at a Glance",
    "",
    "- **Setup & health**: `init` -> `check all --strict` -> `doctor`",
    "- **On-demand discovery (works outside a workspace)**: `list procedures --query \"...\"` -> `show procedure:<id>` -> `instructions procedure:<id>`",
    "- **Governed graph loop**: `status --json` -> `instructions <selector> --json` -> `start` / `decide` / `advance` -> `status --json`",
    "",
    "## Global Options",
    "",
    "| Option | Purpose |",
    "| --- | --- |",
    "| `--cwd <path>` | Override project working directory |",
    "| `--workspace <path>` | Explicit `researchspec` workspace directory |",
    "| `--json` | Emit one machine-readable JSON envelope (`schema_version: \"1\"`) |",
    "| `--dry-run` | Preview planned writes without modifying files |",
    "| `--force` | Refresh manifest-owned generated files |",
    "| `--yes` | Confirm low-risk non-interactive prompts |",
    "| `--quiet` | Suppress nonessential human output |",
    "",
    "## Exit Codes",
    "",
    "| Code | Meaning |",
    "| --- | --- |",
    "| `0` | Success |",
    "| `1` | Missing/unsupported workspace, item not found, or cancelled prompt |",
    "| `2` | Usage or input validation error |",
    "| `3` | Write, manifest ownership conflict, or cache error |",
    "| `4` | CLI startup or unexpected internal error |",
    "",
    "For runtime-dynamic contracts (valid selectors, prerequisites, required inputs, and confirmation gates in your current project), always run `researchspec status --json` and `researchspec instructions <selector> --json`.",
    "",
  ].join("\n") + "\n";
  outputs.push({
    label: "cli index",
    filePath: path.join(cliDir, "index.mdx"),
    content: indexContent,
  });

  for (const page of renderMdxCommandPages()) {
    outputs.push({
      label: `cli/${page.filename}`,
      filePath: path.join(cliDir, page.filename),
      content: page.content,
    });
  }

  const sidebarDir = path.join(projectRoot, "website");
  await mkdir(sidebarDir, { recursive: true });
  outputs.push({
    label: "sidebar",
    filePath: path.join(sidebarDir, "sidebars.cli.ts"),
    content: renderMdxCliSidebar(),
  });
}

let issues = 0;

for (const { label, filePath, content } of outputs) {
  if (checkMode) {
    const actual = await readFile(filePath, "utf8").catch(() => "");
    if (actual !== content) {
      process.stderr.write(`${label} does not match the typed CLI catalog renderer.\n`);
      issues += 1;
    }
  } else {
    const dir = path.dirname(filePath);
    await mkdir(dir, { recursive: true });
    await writeFile(filePath, content, "utf8");
  }
}

if (checkMode && issues > 0) {
  process.stderr.write(`${issues} output(s) are out of date. Run "pnpm docs:generate" to sync.\n`);
  process.exitCode = 1;
}
