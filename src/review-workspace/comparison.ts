import { createHash } from "node:crypto";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { retained } from "./rounds.js";
import { frozenPageImages } from "./pdf-delivery.js";
import type { ReviewWorkspaceV2 } from "./v2.js";

export const PublishedEdition = z.strictObject({
  edition_id: z.uuid(), ordinal: z.number().int().positive(), workspace_id: z.uuid(), digest: z.string(),
});
export type Published = z.infer<typeof PublishedEdition>;
export const EditionIds = z.array(z.uuid()).min(2).max(64);
export const HistoryRequest = z.strictObject({ edition_id: z.uuid().optional() });

export function editionDigest(workspace: ReviewWorkspaceV2) {
  return createHash("sha256").update(JSON.stringify(workspace)).digest("hex");
}

export function publication(workspace: ReviewWorkspaceV2, digest: string): Published {
  if (!workspace.round) throw new Error("Review series required.");
  return { edition_id: workspace.round.edition_id, ordinal: workspace.round.ordinal, workspace_id: workspace.workspace_id, digest };
}

// Only entries copied from the grant's current publication at publish time are eligible.
export async function projectEdition(root: string, current: ReviewWorkspaceV2, entry: Published) {
  const dir = path.join(root, "work", "reviews", entry.workspace_id);
  const workspace = await retained(root, path.join(dir, "workspace.json"));
  if (!isDeepStrictEqual(publication(workspace, editionDigest(workspace)), entry) ||
      workspace.round.series_id !== current.round?.series_id || !isDeepStrictEqual(workspace.manuscript, current.manuscript))
    throw new Error("Invalid published edition.");
  const { blocks, comparison, bilingual, pdf } = workspace.document;
  const pages = await frozenPageImages(root, dir, workspace);
  const resources = new Map(workspace.assets.map(a => [a.id, a]));
  const images: Record<string, string> = {};
  const pageIds = new Set(pdf?.pages.map(p => p.image_id));
  const keys = new Map<string, string>();
  const visible = blocks.map(block => {
    const id = block.resource_id;
    if (block.kind === "image" && id && !keys.has(id)) {
      const asset = pageIds.has(id) ? { mime: "image/jpeg", base64: pages?.[id] } : resources.get(id);
      if (asset?.base64) {
        const data = "data:" + asset.mime + ";base64," + asset.base64;
        const key = createHash("sha256").update(data).digest("hex");
        keys.set(id, key);
        images[key] = data;
      }
    }
    return { ...block, resource_id: id ? keys.get(id) ?? null : null, source_path: null, note: null };
  });
  const side = (role: string, offset: number, language = "") => ({ role, language, offset });
  const sides = comparison ? [side("底稿", 0), side("候选", comparison.rows.length)]
    : bilingual ? [side("原文", 0, bilingual.source_language),
      side("译文", bilingual.rows.reduce((n, r) => n + r.source.length, 0), bilingual.translation_language)]
    : [side("正文", 0)];
  return { edition_id: entry.edition_id, ordinal: entry.ordinal, blocks: visible, images, sides,
    pages: pdf?.pages.map(({ image_id, number }) => ({ image_id, number })) ?? [] };
}
