import { createHash } from "node:crypto";
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";

const output = process.argv[2];
if (!["dist", ".test-dist", ".harness-dist"].includes(output)) throw new Error("Expected a TypeScript output directory.");

// Only ship registered content, even if the source tree contains local drafts.
const registered = new Set();
for (const root of ["skills/capabilities", "skills/arsu/profiles", "skills/plugins/extensions"]) {
  const registry = JSON.parse(readFileSync(`${root}/registry.json`, "utf8"));
  for (const entry of registry.capabilities ?? []) registered.add(entry.manifest_sha256);
  for (const entry of registry.profiles ?? []) registered.add(entry.profile_sha256);
}

const documents = {};
for (const file of globSync([
  "skills/capabilities/*/manifest.yaml",
  "skills/arsu/profiles/*.yaml",
  "skills/plugins/extensions/capabilities/*/manifest.yaml",
  "skills/plugins/extensions/profiles/*.yaml",
]).sort()) {
  const text = readFileSync(file, "utf8");
  const digest = createHash("sha256").update(text).digest("hex");
  if (!registered.has(digest)) continue;
  const value = parse(text);
  const json = JSON.stringify(value);
  // Unrepresentable values must still go through the normal YAML parser.
  if (json !== undefined && isDeepStrictEqual(JSON.parse(json), value)) {
    documents[digest] = json;
  }
}

writeFileSync(`${output}/src/core/compiled-registry-yaml.js`, `export default ${JSON.stringify(documents)};\n`);
