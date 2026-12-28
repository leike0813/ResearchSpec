import { parse } from "yaml";

type Documents = Record<string, string>;
let compiled: Promise<Documents> | undefined;

// Use the digest of the bytes just read, never the expected digest from the registry.
export async function parseRegistryYaml(text: string, actualDigest: string): Promise<unknown> {
  compiled ??= import(new URL("./compiled-registry-yaml.js", import.meta.url).href)
    .then((module: { default: Documents }) => module.default, () => ({}));
  const json = (await compiled)[actualDigest];
  return json === undefined ? parse(text) : JSON.parse(json);
}
