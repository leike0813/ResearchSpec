import { createHash } from "node:crypto";
import { lstat, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertPathWithinRoot } from "../core/workspace/path-boundary.js";
import type { ReviewWorkspaceV2 } from "./v2.js";

const MIB = 1024 * 1024;
export const MAX_SUBMISSION = 64 * MIB;
const MAX_HTML = 160 * MIB;
const IMAGES = "pdf-pages.json";

export function inlineJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function checkedHtml(html: string) {
  if (Buffer.byteLength(html) > MAX_HTML) throw new Error("PDF HTML exceeds 160 MiB. Split the PDF or use --pdf-text.");
  return html;
}

function embed(template: string, workspace: ReviewWorkspaceV2, images: Record<string, string>, offline: boolean) {
  const data = { snapshot: workspace.snapshot_id, images, workspace: offline ? workspace : undefined };
  return checkedHtml(template.replace("<script>", () =>
    '<script type="application/json" id="pdf-pages">' + inlineJson(data) + "</script><script>"));
}

export function checkPdfBudget(workspaceJson: string) {
  // The result includes the workspace. Leave 8 MiB for the envelope and reviewer's comments.
  if (Buffer.byteLength(workspaceJson) > MAX_SUBMISSION - 8 * MIB)
    throw new Error("Frozen PDF evidence exceeds 56 MiB. Split the PDF or use --pdf-text.");
}

export async function deliverPdf(dir: string, templatePath: string, workspace: ReviewWorkspaceV2, images: Record<string, string>) {
  const [css, license] = await Promise.all([
    readFile(path.join(path.dirname(templatePath), "paper-font.css"), "utf8"),
    readFile(path.resolve(path.dirname(templatePath), "../LICENSES/NotoSerifSC-OFL.txt"), "utf8"),
  ]);
  const template = (await readFile(templatePath, "utf8")).replace('@import "paper-font.css";', () => css + "\n/* " + license + " */");
  const html = embed(template, workspace, images, true);
  const offline = path.join(dir, "review.html");
  await writeFile(path.join(dir, IMAGES), JSON.stringify(images), { flag: "wx" });
  await writeFile(offline, html, { flag: "wx" });
  return offline;
}

// Only the declared frozen page rasters may enter the served page, never arbitrary sibling files.
export async function embedSessionPdf(root: string, dir: string, template: string, workspace: ReviewWorkspaceV2) {
  const images = await frozenPageImages(root, dir, workspace);
  return images ? embed(template, workspace, images, false) : template;
}

export async function frozenPageImages(root: string, dir: string, workspace: ReviewWorkspaceV2) {
  const pdf = workspace.document.pdf;
  if (!pdf) return;
  const file = path.join(dir, IMAGES);
  await assertPathWithinRoot(root, file);
  const info = await lstat(file).catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  });
  if (!info) return;
  if (!info.isFile() || info.size > 97 * MIB) throw new Error("Invalid PDF page bundle.");
  const input: unknown = JSON.parse(await readFile(file, "utf8"));
  if (!input || typeof input !== "object") throw new Error("Invalid PDF page bundle.");
  const images: Record<string, string> = {};
  for (const page of pdf.pages) {
    const data = (input as Record<string, unknown>)[page.image_id];
    if (typeof data !== "string") continue;
    const bytes = Buffer.from(data, "base64");
    if (createHash("sha256").update(bytes).digest("hex") !== page.image_sha256)
      throw new Error("Frozen PDF image mismatch on page " + String(page.number));
    images[page.image_id] = bytes.toString("base64");
  }
  return images;
}
