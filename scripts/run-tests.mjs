import { readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";

const testRoot = path.resolve(".test-dist/tests");
const suite = process.argv[2] ?? "all";
const platformTests = new Set([
  "adapters", "graph-security", "literature-adapters", "managed-installation-paths",
  "prompt-guard", "review-session", "semantic-cache", "workspace-migration", "write-plan", "zotero-release",
]);

const vendorTests = new Set([
  "arsu-anchors", "arsu-runtime-policy", "capability-parity", "extraction-index",
  "education-agent-skills-evidence", "education-agent-skills-extensions", "finrobot-preview",
  "patent-capabilities", "scientific-agent-skills-curated-entries", "scientific-agent-skills-extensions",
  "scientific-agent-skills-security-review", "tooluniverse-adaptations", "tooluniverse-extensions",
  "vendor-profiles", "vendor-staging",
]);

function selected(file) {
  if (!file.endsWith(".test.js")) return false;
  const name = path.basename(file, ".test.js");
  const browser = name === "review-session-browser";
  const vendor = /-(audit|converter|maintenance|ingest|ingest-draft)$/.test(name)
    || vendorTests.has(name);
  switch (suite) {
    case "all": return true;
    case "browser": return browser;
    case "platform": return platformTests.has(name);
    case "vendors": return vendor;
    case "core": return !browser && !vendor;
    default: throw new Error(`Unknown test suite: ${suite}`);
  }
}

const files = (await collect(testRoot)).filter(selected).sort();
if (files.length === 0) throw new Error(`No compiled tests found under ${testRoot}`);

const flags = suite === "browser" ? ["--test"] : ["--test", "--test-force-exit"];
const result = spawnSync(process.execPath, [...flags, ...files], {
  stdio: "inherit",
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await collect(target));
    else if (entry.isFile()) result.push(target);
  }
  return result;
}
