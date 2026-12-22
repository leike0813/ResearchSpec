import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(repoRoot, "review-workspace", "src");

const TARGETS = [
  {
    id: "v2",
    template: "v2.template.html",
    css: "v2.css",
    js: "v2.js",
    output: path.join(repoRoot, "review-workspace", "index.html"),
    required: [
      /connect-src 'none'/,
      /review-workspace\.v2/,
      /review-workspace-result\.v2/,
      /href="\.\/v1\.html"/,
      /\/\/ @browser-check:start/,
      /\/\/ @browser-check:end/,
    ],
  },
  {
    id: "revision-master",
    template: "revision-master.template.html",
    css: "revision-master.css",
    js: "revision-master.js",
    output: path.join(repoRoot, "review-workspace", "revision-master.html"),
    required: [
      /connect-src 'none'/,
      /__REVISION_MASTER_DATA__/,
      /revision-master-review-workspace\.v1/,
      /revision-master-review-result\.v1/,
    ],
  },
];

function normalizeText(text) {
  return `${text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n*$/, "")}\n`;
}

function assertNoRawHexOutsideBaseRoot(css, label) {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rootMatch = /:root\s*\{([\s\S]*?)\}/.exec(withoutComments);
  if (!rootMatch) throw new Error(`${label}: missing base :root token block`);
  const rest = withoutComments.slice(0, rootMatch.index) + withoutComments.slice(rootMatch.index + rootMatch[0].length);
  const bad = [...rest.matchAll(/:[^;{}]*(#[0-9a-fA-F]{3,8})\b/g)].map((match) => match[1]);
  if (bad.length > 0) {
    throw new Error(`${label}: raw hex color(s) found outside base :root: ${[...new Set(bad)].slice(0, 8).join(", ")}`);
  }
}

function assertAllThemesComplete(tokensCss) {
  const withoutComments = tokensCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const requiredThemes = ["clear", "ink", "moss", "abyss", "graphite"];
  for (const theme of requiredThemes) {
    const re = new RegExp(`:root\\[data-theme="${theme}"\\]\\s*\\{([\\s\\S]*?)\\}`);
    const match = re.exec(withoutComments);
    if (!match) throw new Error(`shared-tokens.css: missing theme block for "${theme}"`);
    for (const token of ["--bg:", "--surface:", "--surface-paper:", "--fg:", "--accent:", "--hl-agent-bg:", "--hl-user-bg:", "--diff-del-bg:", "--diff-add-bg:"]) {
      if (!match[1].includes(token)) throw new Error(`shared-tokens.css: theme "${theme}" missing token ${token}`);
    }
  }
  if (!/html\[data-theme="abyss"\][\s\S]*color-scheme:\s*dark/.test(withoutComments)) {
    throw new Error("shared-tokens.css: dark themes must declare color-scheme: dark");
  }
}

function validateAssembled(html, target) {
  for (const pattern of target.required) {
    if (!pattern.test(html)) throw new Error(`${target.id}: missing required marker ${pattern}`);
  }
  if (/<script\s+src=|<link\s+[^>]*href=/i.test(html)) {
    throw new Error(`${target.id}: external <script src> or <link href> is forbidden`);
  }
  const forbidden = /\b(?:innerHTML|insertAdjacentHTML|document\.write|eval)\b/.exec(html);
  if (forbidden) {
    throw new Error(`${target.id}: forbidden unsafe DOM/eval API detected: ${forbidden[0]}`);
  }
  const styleMatch = /<style>([\s\S]*?)<\/style>/.exec(html);
  if (!styleMatch) throw new Error(`${target.id}: missing <style> block`);
  assertNoRawHexOutsideBaseRoot(styleMatch[1], target.id);

  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1) {
    throw new Error(`${target.id}: expected exactly 1 executable <script> block, found ${scripts.length}`);
  }
  new Function(scripts[0][1]);
}

function parseArgs(argv) {
  let check = false;
  let only = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") check = true;
    else if (arg === "--only") {
      only = argv[i + 1] ?? null;
      i += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { check, only };
}

const { check, only } = parseArgs(process.argv.slice(2));
const sharedTokensCss = normalizeText(await readFile(path.join(srcDir, "shared-tokens.css"), "utf8")).trimEnd();
const sharedUiCss = normalizeText(await readFile(path.join(srcDir, "shared-ui.css"), "utf8")).trimEnd();
const sharedUiJs = normalizeText(await readFile(path.join(srcDir, "shared-ui.js"), "utf8")).trimEnd();

assertAllThemesComplete(sharedTokensCss);
assertNoRawHexOutsideBaseRoot(`${sharedTokensCss}\n${sharedUiCss}`, "shared-css");

const selected = only ? TARGETS.filter((item) => item.id === only) : TARGETS;
if (selected.length === 0) throw new Error(`Unknown target: ${String(only)}`);

for (const target of selected) {
  const [template, pageCss, pageJs, marksCss, marksJs] = await Promise.all([
    readFile(path.join(srcDir, target.template), "utf8"),
    readFile(path.join(srcDir, target.css), "utf8"),
    readFile(path.join(srcDir, target.js), "utf8"),
    target.id === "v2" ? readFile(path.join(srcDir, "image-marks.css"), "utf8") : "",
    target.id === "v2" ? readFile(path.join(srcDir, "image-marks.js"), "utf8") : "",
  ]);
  const assembled = normalizeText(
    template
      .replace("/* __SHARED_TOKENS_CSS__ */", () => sharedTokensCss)
      .replace("/* __SHARED_UI_CSS__ */", () => sharedUiCss)
      .replace("/* __PAGE_CSS__ */", () => normalizeText(pageCss + "\n" + marksCss).trimEnd())
      .replace("/* __SHARED_UI_JS__ */", () => sharedUiJs)
      .replace("/* __PAGE_JS__ */", () => normalizeText(marksJs + "\n" + pageJs).trimStart().trimEnd()),
  );
  validateAssembled(assembled, target);
  if (check) {
    const existing = await readFile(target.output, "utf8");
    if (existing !== assembled) {
      throw new Error(`${path.relative(repoRoot, target.output)} is out of date; run pnpm review-workspace:build`);
    }
    process.stdout.write(`OK ${path.relative(repoRoot, target.output)}\n`);
  } else {
    await writeFile(target.output, assembled, "utf8");
    process.stdout.write(`Built ${path.relative(repoRoot, target.output)} (${assembled.length} chars)\n`);
  }
}
