import path from "node:path";

export const SHARED_SKILL_ROOT = ".agents/skills";

export type SkillDestination =
  | { kind: "shared"; directory: typeof SHARED_SKILL_ROOT }
  | { kind: "compatibility"; directory: string; hostId: string };

export interface SkillDestinations {
  roots: readonly SkillDestination[];
  byConsumer: ReadonlyMap<string, string>;
}

interface SkillAsset {
  skillId: string;
  relativePath: string;
  content: string | Uint8Array;
  executable: boolean;
}

export function* projectSkillFiles(projectRoot: string, root: string, assets: readonly SkillAsset[]) {
  for (const { skillId, relativePath, content, executable } of assets) {
    const manifestPath = path.posix.join(root, skillId, relativePath.split(path.sep).join("/"));
    yield { target: path.join(projectRoot, manifestPath), manifestPath, content, executable, skillId };
  }
}
