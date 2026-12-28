import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { assertSafeSourceTree } from "../scripts/build-review-workspace.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const v2Html = readFileSync(path.join(here, "index.html"), "utf8");

await assertSafeSourceTree();

for (const pattern of [/review-workspace\.v2/, /review-workspace-result\.v2/, /connect-src 'none'/]) {
  assert.match(v2Html, pattern);
}
assert.doesNotMatch(v2Html, /<script\s+src=|<link\s+[^>]*href=/i);
assert.doesNotMatch(v2Html, /\b(?:document\.write|eval\s*\()\b/);

const script = v2Html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, "page script exists");
new Function(script);

const HASH = "a".repeat(64);
const IMAGE = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const FIXTURE = {
  schema_version: "2",
  workspace_id: "check-workspace",
  snapshot_id: "check-snapshot-1",
  adapter: "annotation-intake",
  title: "绿地与睡眠 · 审阅件",
  source: { format: "markdown", entry_path: "work/manuscript.md", files: [{ path: "work/manuscript.md", sha256: HASH }], capture_limitations: [] },
  document: {
    blocks: [
      { id: "h-intro", kind: "heading", text: "引言", runs: [], level: 1, source_path: "work/manuscript.md", resource_id: null, note: null },
      { id: "intro-1", kind: "paragraph", text: "城市绿地暴露与睡眠质量相关，但观察性数据不能证明因果。", runs: [{ text: "城市绿地暴露", marks: ["emphasis"] }, { text: "与睡眠质量相关，但观察性数据不能证明因果。", marks: [] }], level: null, source_path: "work/manuscript.md", resource_id: null, note: null },
      { id: "methods-formula", kind: "formula", text: "Y = β₀ + β₁G + ε", runs: [], level: null, source_path: null, resource_id: null, note: null },
      { id: "results-image", kind: "image", text: "图 1 · 社区绿地分布", level: null, source_path: null, resource_id: "fig-1", note: null },
      { id: "raw-env", kind: "raw-source", text: "\\begin{customresult}\n\\specialvalue{0.18}\n\\end{customresult}", runs: [], level: null, source_path: null, resource_id: null, note: "自定义环境无法可靠转换。" },
      { id: "methods-code", kind: "code", text: "lm(sleep ~ green + age, data = sample)", runs: [], level: null, source_path: null, resource_id: null, note: null },
      { id: "methods-footnote", kind: "footnote", text: "问卷分数越高表示自评睡眠质量越好。", runs: [], level: null, source_path: null, resource_id: null, note: null },
      { id: "intro-cite", kind: "citation", text: "[Wang et al., 2024]", runs: [], level: null, source_path: null, resource_id: null, note: null },
      { id: "ref-1", kind: "bibliography", text: "Wang, L., et al. (2024). Urban greenery and sleep.", runs: [], level: null, source_path: null, resource_id: null, note: null },
      { id: "results-cell-1", kind: "table-cell", text: "0.18", runs: [], level: null, source_path: null, resource_id: null, note: null },
      { id: "results-cell-2", kind: "table-cell", text: "120", runs: [], level: null, source_path: null, resource_id: null, note: null },
    ],
  },
  assets: [{ id: "fig-1", mime: "image/png", base64: IMAGE, source_path: null }],
  items: [
    { item_id: "A-001", title: "限定结论", source_text: "观察性数据不能证明因果。", source_pointer: "/comments/0", target: { kind: "quote", block_id: "intro-1", block_sha256: "b".repeat(64), exact_quote: "不能证明因果", prefix: "数据", suffix: "。" }, recommendation: { action: "保留关联性措辞", rationale: "样本有限", proposed_text: null, risk: "low" }, initial_disposition: "pending", metadata: {} },
    { item_id: "A-002", title: "补充变量定义", source_text: "公式变量说明", source_pointer: "/comments/1", target: { kind: "document" }, recommendation: { action: "补充变量定义", rationale: "读者可能困惑", proposed_text: null, risk: "ordinary" }, initial_disposition: "defer", metadata: {} },
  ],
  workflow: { selector: null, formal_action: "none", mutation_authority: "researchspec-cli-only", handoff_instruction: "把导出的结果交回 owning Agent。" },
};

const compareFixture = structuredClone(FIXTURE);
compareFixture.adapter = "paper-humanizer";
compareFixture.source.files.unshift({ path: "work/base.md", sha256: HASH });
compareFixture.document.blocks = [
  { ...compareFixture.document.blocks[1], id: "before-intro-1", text: "城市绿地显著改善睡眠质量。", runs: [], source_path: "work/base.md" },
  { ...compareFixture.document.blocks[1], id: "after-intro-1", runs: [], source_path: "work/manuscript.md" },
];
compareFixture.document.comparison = { base_path: "work/base.md", rows: [{ before_block_id: "before-intro-1", after_block_id: "after-intro-1" }] };
compareFixture.items = [{ ...compareFixture.items[0], target: { kind: "locator", label: "引言" } }];
compareFixture.document.item_locations = [{ item_id: "A-001", block_id: "after-intro-1", start: 0, end: 4 }];

function chromeBinary() {
  const candidates = ["google-chrome", "chromium", "chromium-browser"];
  if (process.platform === "win32") {
    candidates.push(
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    );
  }
  for (const candidate of candidates) {
    try { execFileSync(candidate, ["--version"], { stdio: "ignore" }); return candidate; } catch { /* try next */ }
  }
  return null;
}

function dumpWithImport(payload, mode = "default") {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
  const probe = `<script>(async function(){
    const delay = (ms = 60) => new Promise(r => setTimeout(r, ms));
    const setTextarea = (el, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const setSelect = (el, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const bytes = Uint8Array.from(atob('${encoded}'), c => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'check.json', { type: 'application/json' }));
    const picker = document.getElementById('file');
    picker.files = transfer.files;
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await delay(250);

    const paper = document.getElementById('paper');
    if (${JSON.stringify(mode)} === 'images') {
      const imgWrap = paper.querySelector('[data-block-id="results-image"]');
      imgWrap.click();
      await delay();
      const openBtn = Array.from(document.querySelectorAll('#overlap-menu button')).find(b => b.textContent.includes('画布'));
      openBtn.click();
      await delay(150);
      const modalImg = document.querySelector('#viewer img');
      modalImg.style.width = '240px';
      modalImg.style.height = '180px';
      modalImg.dispatchEvent(new Event('load'));
      await delay(150);
      const surface = document.querySelector('.img-wb-surface');
      const fire = (type, x, y) => {
        const rect = document.querySelector('.image-mark-svg').getBoundingClientRect();
        surface.dispatchEvent(new PointerEvent('pointer' + type, {
          bubbles: true, button: 0, pointerId: 4,
          clientX: rect.left + x * rect.width, clientY: rect.top + y * rect.height,
        }));
      };
      for (const kind of ['point', 'rectangle', 'ellipse', 'arrow', 'line', 'freehand', 'highlighter', 'callout']) {
        document.querySelector('[data-image-tool="' + kind + '"]').click();
        await delay();
        fire('down', .2, .3); fire('move', .5, .4); fire('up', .8, .7);
        await delay();
        setTextarea(document.getElementById('image-mark-body'), kind);
        await delay();
        document.getElementById('image-mark-confirm').click();
        await delay();
      }
      // Polygon via 3 clicks + Enter
      document.querySelector('[data-image-tool="polygon"]').click();
      await delay();
      fire('down', .2, .2); fire('up', .2, .2);
      fire('down', .7, .25); fire('up', .7, .25);
      fire('down', .5, .75); fire('up', .5, .75);
      await delay();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await delay();
      // Append a second shape to form a composite group mark
      document.querySelector('[data-image-append-shape]').click();
      await delay();
      document.querySelector('[data-image-tool="arrow"]').click();
      await delay();
      fire('down', .15, .15); fire('move', .4, .4); fire('up', .6, .6);
      await delay();
      setTextarea(document.getElementById('image-mark-body'), 'composite-group');
      await delay();
      document.getElementById('image-mark-confirm').click();
      await delay();
      document.getElementById('closeModal').click();
      await delay(100);
      const hasInlineBadge = Boolean(paper.querySelector('.block-image-badge'));
      const saved = JSON.parse(localStorage.getItem('researchspec-review-v2:check-workspace:check-snapshot-1'));
      document.title = saved.comments.map(c => c.anchor.mark.kind).join(',') + '|badge=' + hasInlineBadge;
      return;
    }

    if (${JSON.stringify(mode)} === 'comparison') {
      const rows = paper.querySelectorAll('.compare-row').length;
      const changes = paper.querySelectorAll('.diff-before, .diff-after').length;
      for (const id of ['before-intro-1', 'after-intro-1']) {
        paper.querySelector('[data-block-wrap="' + id + '"] .whole').click();
        await delay();
        setTextarea(document.getElementById('body'), id);
        await delay();
        document.getElementById('confirm').click();
        await delay();
      }
      const saved = JSON.parse(localStorage.getItem('researchspec-review-v2:check-workspace:check-snapshot-1'));
      document.title = 'rows=' + rows + ' changes=' + changes + ' comments=' + saved.comments.length + ' sides=' + saved.comments.map(c => c.anchor.block_id).join(',');
      return;
    }

    const before = paper.querySelector('[data-block-id="intro-1"]');
    const a = paper.querySelector('[data-block-id="intro-1"][data-text-target]');
    const b = paper.querySelector('[data-block-id="intro-cite"][data-text-target]');
    const action = document.getElementById('selection-action');
    let single = false, hiddenAfterCancel = false, reselected = false, mixed = false, created = false;
    if (a) {
      const r = document.createRange(); r.selectNodeContents(a);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      paper.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      await delay();
      single = action.hidden === false;
    }
    if (${JSON.stringify(mode)} === 'selection' && a) {
      const s = getSelection();
      s.removeAllRanges(); document.body.click(); document.dispatchEvent(new Event('selectionchange'));
      await delay();
      hiddenAfterCancel = action.hidden && !document.getElementById('composer');
      const r = document.createRange(); r.selectNodeContents(a);
      s.addRange(r); paper.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      await delay();
      reselected = action.hidden === false;
      action.click();
      await delay();
      setTextarea(document.getElementById('body'), '批注');
      await delay();
      document.getElementById('confirm').click();
      await delay();
      created = Boolean(document.querySelector('.card.user'));
      document.title = 'hiddenAfterCancel=' + hiddenAfterCancel + ' reselected=' + reselected + ' created=' + created;
      return;
    }
    if (a && b) {
      const r2 = document.createRange(); r2.setStart(a, 0); r2.setEnd(b, b.childNodes.length);
      const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(r2);
      paper.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      await delay();
      const toast = document.getElementById('toast');
      mixed = Boolean(toast && !toast.hidden && toast.textContent.includes('跨越'));
    }
    const expand = document.querySelector('#cards .expand');
    if (expand) { expand.click(); await delay(); }
    const cards = document.querySelectorAll('#cards .card').length;
    if (!document.querySelector('[data-card-id="A-002"]')) throw new Error('Unlocated suggestion missing');
    document.querySelector('#cards .card.agent .accept')?.click();
    await delay();
    setSelect(document.getElementById('disposition-filter'), 'include');
    await delay();
    const filtered = document.querySelectorAll('#cards .card').length;
    const bounded = before === paper.querySelector('[data-block-id="intro-1"]');
    document.title = 'single=' + single + ' mixed=' + mixed + ' bounded=' + bounded + ' cards=' + cards + ' filtered=' + filtered;
  })().catch(e => { document.title = 'ERR:' + e.message; });</script>`;
  const dir = mkdtempSync(path.join(tmpdir(), "rs-review-page-"));
  const file = path.join(dir, "page.html");
  writeFileSync(file, v2Html.replace("</body>", probe + "</body>"), "utf8");
  return execFileSync(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--user-data-dir=" + path.join(dir, "profile"), "--virtual-time-budget=6000", "--dump-dom", "file://" + file], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
}

const chrome = chromeBinary();
if (!chrome) {
  console.log("review-workspace page check: static + source gates OK; no Chrome found, browser stage skipped");
} else {
  const v2Dom = dumpWithImport(FIXTURE);
  assert.ok(v2Dom.includes("<title>single=true mixed=true bounded=true cards=2 filtered=1</title>"), v2Dom.match(/<title>[^<]*<\/title>/)?.[0]);
  assert.ok(v2Dom.includes("data-section-link="), "outline links to headings");
  assert.ok(v2Dom.includes("<em>城市绿地暴露</em>"), "typed runs render as formatting");
  assert.ok(v2Dom.includes("与睡眠质量相关，但观察性数据"), "paragraph text renders");
  assert.ok(v2Dom.includes(">不能证明因果</span></mark>") || v2Dom.includes(">不能证明因果</mark>"), "agent quote is highlighted");
  assert.ok(v2Dom.includes('aria-label="批注 A-001，按回车查看"'), "highlight is keyboard reachable");
  assert.ok(v2Dom.includes("data:image/png;base64,"), "image asset renders from local data");
  assert.ok(v2Dom.includes("<math") && v2Dom.includes('class="math-render"'), "formula renders as local MathML");
  assert.ok(v2Dom.includes('class="text-target tex-source"'), "formula keeps its raw TeX fallback");
  assert.ok(v2Dom.includes("begin{customresult}"), "raw LaTeX fallback stays visible");
  assert.ok(v2Dom.includes("<table"), "consecutive table cells render as a table");
  assert.ok(v2Dom.includes("整格批注"), "table cell supports a whole-cell comment");
  assert.ok(v2Dom.includes("脚注批注"), "footnote is its own annotatable block");
  assert.ok(v2Dom.includes("引用批注"), "citation marker supports a whole-object comment");
  assert.ok(v2Dom.includes("参考文献批注"), "bibliography entry is its own annotatable block");
  assert.ok(v2Dom.includes("lm(sleep ~ green + age, data = sample)"), "code block renders as its own block");
  const rails = v2Dom.slice(v2Dom.indexOf('id="cards"'));
  assert.ok(rails.includes("Agent") && rails.includes('aria-pressed="true"'), "rail renders the selected disposition");
  assert.ok(v2Dom.includes("显示 1 / 2 项"), "rail shows filtered item counts");
  const selectionDom = dumpWithImport(FIXTURE, "selection");
  assert.ok(selectionDom.includes("<title>hiddenAfterCancel=true reselected=true created=true</title>"), selectionDom.match(/<title>[^<]*<\/title>/)?.[0]);
  const imagesDom = dumpWithImport(FIXTURE, "images");
  assert.ok(imagesDom.includes("<title>point,rectangle,ellipse,arrow,line,freehand,highlighter,callout,group|badge=true</title>"), imagesDom.match(/<title>[^<]*<\/title>/)?.[0]);
  const compareDom = dumpWithImport(compareFixture, "comparison");
  assert.match(compareDom, /<title>rows=1 changes=[1-9][0-9]* comments=2 sides=before-intro-1,after-intro-1<\/title>/, compareDom.match(/<title>[^<]*<\/title>/)?.[0]);
  console.log("review-workspace page check: source gates + real browser import/selection/images/comparison OK");
}
