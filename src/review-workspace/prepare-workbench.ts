import { readFile } from "node:fs/promises";

import { revisionMasterResources } from "./instructions.js";
import { isReviewImage } from "./prepare.js";
import { RevisionMasterContextSchema } from "./revision-master.js";
import { prepareRevisionMasterReview, readRevisionMasterProjection } from "./revision-master-prepare.js";

type PreparedRevisionMasterReview = Awaited<ReturnType<typeof prepareRevisionMasterReview>>;

const NEXT_STEP = "核对本页候选后将反馈交回 Agent。正式 Gate 与 Decision 仍在对话中确认。";

/** Prepares a read-only Revision Master workbench from the owning task's existing projection state. */
export async function prepareWorkbench(input: {
  projectRoot: string;
  workRoot: string;
  entryPath: string;
  sourcePaths: string[];
  title: string;
  contextPath: string;
  dbPath: string;
}): Promise<PreparedRevisionMasterReview & { assetPath: string }> {
  const context = RevisionMasterContextSchema.parse(JSON.parse(await readFile(input.contextPath, "utf8")) as unknown);
  const resources = revisionMasterResources(context.stage);
  const imagePaths = [...new Set(input.sourcePaths)].filter(isReviewImage);

  const prepared = await prepareRevisionMasterReview({
    projectRoot: input.projectRoot,
    workRoot: input.workRoot,
    title: input.title,
    context,
    readProjection: () => readRevisionMasterProjection({
      toolPath: resources.toolPath,
      dbPath: input.dbPath,
      projectRoot: input.projectRoot,
      contextPath: input.contextPath,
    }),
    documents: [{ document_id: "entry", title: input.title, source_path: input.entryPath, role: "manuscript" }],
    sourcePaths: input.sourcePaths,
    imagePaths,
    nextStep: NEXT_STEP,
    templatePath: resources.assetPath,
  });
  return { ...prepared, assetPath: resources.assetPath };
}
