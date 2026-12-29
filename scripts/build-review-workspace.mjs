import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(repoRoot, "review-workspace", "src");

const CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

const TARGETS = [
  {
    id: "v2",
    title: "ResearchSpec · 交互审阅批注工作台",
    entry: path.join(srcDir, "apps", "v2", "main.tsx"),
    output: path.join(repoRoot, "review-workspace", "index.html"),
    extraHead: '<meta name="review-result" content="review-workspace-result.v2">',
    extraBodyBeforeScript: "",
    required: [/connect-src 'none'/, /review-workspace\.v2/, /review-workspace-result\.v2/],
  },
  {
    id: "revision-master",
    title: "ResearchSpec · 论文修订工作台",
    entry: path.join(srcDir, "apps", "revision-master", "main.tsx"),
    output: path.join(repoRoot, "review-workspace", "revision-master.html"),
    extraHead: '<meta name="review-result" content="revision-master-review-result.v1">',
    extraBodyBeforeScript: '<script type="application/json" id="revision-master-data">__REVISION_MASTER_DATA__</script>',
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

async function collectFiles(dir, exts) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectFiles(full, exts)));
    } else if (entry.isFile() && exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results.sort();
}

export async function assertSafeSourceTree(rootDir = srcDir) {
  const files = await collectFiles(rootDir, [".ts", ".tsx"]);
  if (files.length === 0) throw new Error("No TypeScript source files found in review-workspace/src");
  const forbidden = /\b(?:dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write|document\.writeln|eval\s*\(|new\s+Function)\b/;
  for (const file of files) {
    const content = await readFile(file, "utf8");
    const stripped = content.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const match = forbidden.exec(stripped);
    if (match) {
      throw new Error(`${path.relative(repoRoot, file)}: forbidden unsafe DOM/eval API detected in source: ${match[0]}`);
    }
  }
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
    if (!match) throw new Error(`design/tokens.css: missing theme block for "${theme}"`);
    for (const token of [
      "--bg:",
      "--surface:",
      "--surface-paper:",
      "--fg:",
      "--accent:",
      "--hl-agent-bg:",
      "--hl-user-bg:",
      "--diff-del-bg:",
      "--diff-add-bg:",
    ]) {
      if (!match[1].includes(token)) throw new Error(`design/tokens.css: theme "${theme}" missing token ${token}`);
    }
  }
  if (!/html\[data-theme="abyss"\][\s\S]*color-scheme:\s*dark/.test(withoutComments)) {
    throw new Error("design/tokens.css: dark themes must declare color-scheme: dark");
  }
}

function validateAssembled(html, target) {
  for (const pattern of target.required) {
    if (!pattern.test(html)) throw new Error(`${target.id}: missing required marker ${pattern}`);
  }
  if (/<script\s+src=|<link\s+[^>]*href=/i.test(html)) {
    throw new Error(`${target.id}: external <script src> or <link href> is forbidden`);
  }
  const forbiddenBundle = /\b(?:document\.write|eval\s*\()\b/.exec(html);
  if (forbiddenBundle) {
    throw new Error(`${target.id}: forbidden runtime API detected in bundle: ${forbiddenBundle[0]}`);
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

async function bundleTarget(target) {
  const result = await build({
    configFile: false,
    root: srcDir,
    logLevel: "silent",
    plugins: [react()],
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
    build: {
      write: false,
      target: "es2022",
      minify: true,
      cssMinify: false,
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      lib: {
        entry: target.entry,
        name: target.id === "v2" ? "ResearchSpecReviewV2" : "ResearchSpecRevisionMaster",
        formats: ["iife"],
        fileName: () => `${target.id}.js`,
      },
    },
  });

  const outputs = Array.isArray(result) ? result : [result];
  let jsCode = "";
  const cssParts = [];
  for (const item of outputs) {
    if (!("output" in item)) continue;
    for (const chunk of item.output) {
      if (chunk.type === "chunk" && chunk.isEntry) {
        jsCode = chunk.code;
      } else if (chunk.type === "asset" && chunk.fileName.endsWith(".css")) {
        cssParts.push(typeof chunk.source === "string" ? chunk.source : Buffer.from(chunk.source).toString("utf8"));
      }
    }
  }
  if (!jsCode) throw new Error(`${target.id}: Vite build produced no entry JS chunk`);
  return { jsCode, appCss: cssParts.join("\n") };
}

function escapeInlineScript(code) {
  return code.replace(/<\/script/gi, "<\\/script");
}

function assembleHtml(target, tokensCss, appCss, jsCode) {
  const policy = target.id === "v2"
    ? CSP.replace("font-src 'none'", "font-src data:").replace("style-src 'unsafe-inline'", "style-src 'unsafe-inline' 'self'")
    : CSP;
  const fullCss = normalizeText(`${tokensCss}\n${appCss}`).trimEnd();
  const safeJs = normalizeText(escapeInlineScript(jsCode)).trimEnd();
  const lines = [
    "<!doctype html>",
    '<html lang="zh-CN">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width,initial-scale=1">',
    `  <meta http-equiv="Content-Security-Policy" content="${policy}">`,
    `  <title>${target.title}</title>`,
    `  ${target.extraHead}`,
    "  <style>",
    ...(target.id === "v2" ? ['@import "paper-font.css";'] : []),
    fullCss,
    "  </style>",
    "</head>",
    "<body>",
    '  <div id="root"></div>',
    ...(target.extraBodyBeforeScript ? [`  ${target.extraBodyBeforeScript}`] : []),
    "  <script>",
    safeJs,
    "  </script>",
    "</body>",
    "</html>",
  ];
  return normalizeText(lines.join("\n"));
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

async function main() {
  const { check, only } = parseArgs(process.argv.slice(2));
  await assertSafeSourceTree();
  const tokensCss = normalizeText(await readFile(path.join(srcDir, "design", "tokens.css"), "utf8")).trimEnd();
  assertAllThemesComplete(tokensCss);

  const selected = only ? TARGETS.filter((item) => item.id === only) : TARGETS;
  if (selected.length === 0) throw new Error(`Unknown target: ${String(only)}`);

  const digestFile = path.join(repoRoot, "review-workspace/templates.json");
  const hashes = check || only ? JSON.parse(await readFile(digestFile, "utf8")) : {};
  for (const target of selected) {
    const { jsCode, appCss } = await bundleTarget(target);
    const assembled = assembleHtml(target, tokensCss, appCss, jsCode);
    validateAssembled(assembled, target);
    const name = path.basename(target.output);
    const hash = createHash("sha256").update(assembled).digest("hex");
    if (check) {
      const existing = await readFile(target.output, "utf8");
      if (existing !== assembled || hashes[name] !== hash) {
        throw new Error(`${path.relative(repoRoot, target.output)} is out of date; run pnpm review-workspace:build`);
      }
      process.stdout.write(`OK ${path.relative(repoRoot, target.output)}\n`);
    } else {
      hashes[name] = hash;
      await writeFile(target.output, assembled, "utf8");
      process.stdout.write(`Built ${path.relative(repoRoot, target.output)} (${assembled.length} chars)\n`);
    }
  }
  if (!check) await writeFile(digestFile, JSON.stringify(hashes, null, 2) + "\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
