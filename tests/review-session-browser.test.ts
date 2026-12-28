import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { reviewPdf } from "./helpers/review-pdf.js";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

import { reviewWorkspacePreviewSamples } from "../harness/review-workspace-preview.js";
import { createReviewWorkspaceResultV2, ReviewWorkspaceV2Schema, reviewPreparationTool, startReviewSession, validateReviewResultAgainstWorkspace, validateRevisionMasterResult } from "../src/review-workspace.js";
import { roundSummary } from "../src/review-workspace/rounds.js";
import { shareReviewEditions, publishReviewSnapshot, revokeReviewSession, reviewDiscussionCommand } from "../src/review-workspace/session.js";
import { revisionMasterFixture } from "./helpers/revision-master.js";

const exec = promisify(execFile);
async function chromeBinary(): Promise<string | undefined> {
  const candidates = ["google-chrome", "chromium", "chromium-browser"];
  if (process.platform === "win32") {
    candidates.push(
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    );
  }
  for (const binary of candidates) {
    try { await exec(binary, ["--version"]); return binary; } catch { /* Try another installed browser. */ }
  }
}

for (const revisionMaster of [false, true]) {
  void test(`browser submits without download and clears cancelled selection (${revisionMaster ? "revision-master" : "v2"})`, async (t) => {
    const chrome = await chromeBinary();
    if (!chrome) {
      assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1", "Chrome is required for review browser acceptance");
      t.skip("No installed Chrome; browser acceptance was not checked."); return;
    }
    const root = await mkdtemp(path.join(tmpdir(), "rs-browser-"));
    const dir = path.join(root, "review");
    await mkdir(dir);
    const workspace = revisionMaster ? revisionMasterFixture() : reviewWorkspacePreviewSamples().bilingual;
    const workspacePath = path.join(dir, "workspace.json");
    await writeFile(workspacePath, JSON.stringify(workspace));
    const source = await readFile(path.resolve("review-workspace", revisionMaster ? "revision-master.html" : "index.html"), "utf8");
    const probe = `<script>
    (async () => {
      const delay = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
      const assert = (condition, message) => { if (!condition) throw new Error(message); };
      const setTextarea = (el, value) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
        setter.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      try {
        await delay(120);
        assert(document.getElementById(${JSON.stringify(revisionMaster ? "storage-banner" : "banner")}).hidden === false, 'storage warning banner visible');
        Object.defineProperty(crypto, 'randomUUID', { value: undefined });
        ${revisionMaster ? `
          const toggleReading = document.querySelector('#reading-panel button[aria-expanded]');
          if (toggleReading && toggleReading.getAttribute('aria-expanded') === 'false') { toggleReading.click(); await delay(); }
        ` : ""}
        const selection = getSelection();
        const paragraph = document.querySelector(${JSON.stringify(revisionMaster ? '#reading [data-block-id="paper:b2"]' : '#paper [lang="en"] p[data-text-target]')});
        assert(paragraph, 'paragraph exists');
        const tools = document.getElementById(${JSON.stringify(revisionMaster ? "add-selection" : "selection-action")});
        function firstText(node) {
          const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          return w.nextNode();
        }
        async function select(target = paragraph) {
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
          const range = document.createRange();
          const tNode = firstText(target);
          assert(tNode, 'text node exists');
          range.selectNodeContents(target);
          if (target.closest('[lang="en"]')) range.setEnd(tNode, 3);
          selection.removeAllRanges();
          selection.addRange(range);
          target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          document.dispatchEvent(new Event('selectionchange'));
          await delay();
        }
        await select(); assert(!tools.hidden, 'selection tool visible');
        selection.removeAllRanges(); document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); document.dispatchEvent(new Event('selectionchange')); await delay();
        assert(tools.hidden, 'cancelled selection tool hidden');
        await select(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await delay();
        assert(tools.hidden, 'Escape clears selection tools');
        await select();
        tools.focus(); selection.removeAllRanges(); document.dispatchEvent(new Event('selectionchange')); await delay();
        assert(!tools.hidden, 'keyboard activation keeps pending anchor');
        tools.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        tools.click();
        await delay();
        assert(document.getElementById('composer'), 'inline floating composer opens');
        document.getElementById('cancel').click();
        await delay();
        assert(!document.getElementById('composer'), 'cancel closes composer without empty annotation');
        await select();
        tools.click();
        await delay();
        setTextarea(document.getElementById('body'), 'Browser annotation');
        await delay();
        document.getElementById('confirm').click();
        await delay();
        ${revisionMaster ? `
          document.getElementById('undo').click(); await delay();
          document.getElementById('redo').click(); await delay();
        ` : `
          assert(document.querySelector('.card.user'), 'user note created');
          document.getElementById('undo').click(); await delay();
          assert(!document.querySelector('.card.user'), 'undo removes note');
          document.getElementById('redo').click(); await delay();
          assert(document.querySelector('.card.user'), 'redo restores note');
          await select(document.querySelector('#paper [lang="zh-Hans"] p[data-text-target]'));
          tools.click(); await delay();
          setTextarea(document.getElementById('body'), '译文批注');
          await delay();
          document.getElementById('confirm').click(); await delay();
          assert(document.querySelectorAll('#paper math').length === 2, 'both formulas render');
          await select(document.querySelector('#paper [lang="zh-Hans"] p[data-text-target]'));
          document.getElementById('selection-discuss').click(); await delay();
          const draft = document.getElementById('discussion-question');
          assert(document.querySelector('.discussion-source').textContent.includes('译文'), 'discussion identifies the translation');
          setTextarea(draft, 'Unsubmitted question');
          draft.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          await delay();
          document.querySelector('.review-switch button:last-child').click(); await delay();
          assert(document.getElementById('discussion-question').value === 'Unsubmitted question', 'draft retained');
        `}
        const themeBtn = document.getElementById('themeMenuBtn');
        assert(themeBtn, 'theme switcher button exists');
        const pickTheme = async (id) => {
          themeBtn.click();
          await delay();
          const opt = document.querySelector('[data-theme-opt="' + id + '"]');
          assert(opt, 'theme option ' + id + ' rendered');
          opt.click();
          await delay();
        };
        await pickTheme('abyss');
        assert(document.documentElement.getAttribute('data-theme') === 'abyss', 'theme switches to abyss');
        await pickTheme('warm');
        assert(document.documentElement.getAttribute('data-theme') === null, 'warm theme clears data-theme');
        URL.createObjectURL = () => { throw new Error('browser downloads unavailable'); };
        Storage.prototype.setItem = () => { throw new Error('browser storage unavailable'); };
        await pickTheme('graphite');
        assert(document.documentElement.getAttribute('data-theme') === 'graphite', 'theme still switches when storage is blocked');
        const button = document.getElementById('export');
        assert(!button.disabled, 'submission available');
        const submit = window.researchspecReviewSession.submit;
        window.researchspecReviewSession.submit = () => Promise.reject(new Error('temporary unavailable'));
        button.click(); await delay(100);
        assert(!button.disabled, 'failed submission can retry');
        window.researchspecReviewSession.submit = submit;
        button.click();
        for (let n = 0; n < 100 && !document.getElementById('submit-banner-path').textContent; n++) await delay();
        assert(!button.disabled, 'submission completed');
        assert(document.getElementById('submit-banner-path').textContent.includes(window.researchspecReviewSession.resultPath), 'acknowledged exact result path');
        document.title = 'REVIEW-BROWSER-PASS';
      } catch (error) { document.title = 'REVIEW-BROWSER-FAIL:' + error.message; }
    })();</script>`;
    const assetPath = path.join(root, "page.html");
    const storageBlocked = `<script>Storage.prototype.getItem=()=>{throw new Error('browser storage unavailable')};Storage.prototype.setItem=()=>{throw new Error('browser storage unavailable')};Storage.prototype.removeItem=()=>{throw new Error('browser storage unavailable')};</script>`;
    await writeFile(assetPath, source.replace("<body>", () => `<body>${storageBlocked}`).replace("</body>", () => probe + "</body>"));
    const session = await startReviewSession({ projectRoot: root, workspacePath, assetPath, scope: "local" });
    t.after(() => session.close());
    const { stdout } = await exec(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--user-data-dir=" + path.join(root, "chrome-profile"), "--virtual-time-budget=12000", "--dump-dom", session.url], { maxBuffer: 16 * 1024 * 1024, timeout: 35_000 });
    assert.ok(stdout.includes("<title>REVIEW-BROWSER-PASS</title>"), stdout.match(/<title>[^<]*<\/title>/)?.[0]);
    const result: unknown = JSON.parse(await readFile(session.resultPath, "utf8"));
    if (revisionMaster) assert.equal(validateRevisionMasterResult(result, workspace).feedback.annotations.length, 1);
    else {
      const validated = validateReviewResultAgainstWorkspace(result, workspace);
      assert.ok(!JSON.stringify(result).includes("Unsubmitted question"));
      const pair = validated.workspace.document.bilingual?.rows[1];
      assert.ok(pair);
      assert.equal(validated.comments.length, 2);
      assert.equal(validated.comments[0].anchor.exact_quote, "We ");
      assert.ok(pair.source.includes(validated.comments[0].anchor.block_id));
      assert.ok(pair.translation.includes(validated.comments[1].anchor.block_id));
    }
    assert.equal((await readdir(session.historyDir)).filter((file) => !file.includes("receipt")).length, 1);
  });
}

void test("text handles, range edits and unfinished drafts survive browser restart", { timeout: 45_000 }, async (t) => {
  const chrome = await chromeBinary();
  if (!chrome) {
    assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1");
    return t.skip("No installed Chrome");
  }
  const root = await mkdtemp(path.join(tmpdir(), "rs-edit-"));
  const sample = reviewWorkspacePreviewSamples().empty;
  const encoded = Buffer.from(JSON.stringify(sample), "utf8").toString("base64");
  const probe = `(async () => {
      const delay = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
      const check = (condition, label) => { if (!condition) throw Error(label); };
      const setTextarea = (el, value) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
        setter.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const bytes = Uint8Array.from(atob('${encoded}'), c => c.charCodeAt(0));
      const sample = JSON.parse(new TextDecoder().decode(bytes));
      await delay(120);
      const load = async (workspace, label) => {
        const transfer = new DataTransfer();
        transfer.items.add(new File([JSON.stringify(workspace)], 'empty.json', { type: 'application/json' }));
        const picker = document.getElementById('file');
        picker.files = transfer.files;
        picker.dispatchEvent(new Event('change', { bubbles: true }));
        for (let n = 0; n < 250 && picker.files.length; n++) await delay(20);
        check(!picker.files.length, 'file import completed: ' + label + ' files=' + picker.files.length);
        await delay();
      };
      await load(sample, 'sample');

      const paragraph = document.querySelector('#paper p[data-text-target]');
      check(paragraph, 'paragraph loaded');
      const fullText = paragraph.textContent;
      const existingCard = document.querySelector('.card.user');
      if (existingCard) {
        check(Boolean(document.getElementById('composer')) && document.getElementById('body').value === 'unfinished', 'editor restored');
        check(existingCard.querySelector('.card-body').textContent === 'initial', 'original saved note intact');
        check(document.getElementById('excerpt').textContent === fullText.slice(1, 5), 'uncommitted range restored separately: ' + document.getElementById('excerpt').textContent);
        document.getElementById('confirm').click();
        await delay();
        check(document.querySelector('.card.user blockquote').textContent === fullText.slice(1, 5), 'range edit committed');
        document.getElementById('undo').click();
        await delay();
        check(document.querySelector('.card.user blockquote').textContent === fullText.slice(0, 6), 'undo edit restores range');
        document.title = 'restored';
        return;
      }

      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      const tNode = walker.nextNode();
      const selRange = document.createRange();
      selRange.setStart(tNode, 0);
      selRange.setEnd(tNode, 6);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(selRange);
      paragraph.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      await delay();
      document.getElementById('selection-action').click();
      await delay();
      setTextarea(document.getElementById('body'), 'initial');
      await delay();
      document.getElementById('confirm').click();
      await delay();

      document.querySelector('.card.user [aria-label="编辑批注"]').click();
      await delay();
      document.getElementById('range-start').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await delay();
      document.getElementById('range-end').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      await delay();
      check(document.getElementById('excerpt').textContent === fullText.slice(1, 5), 'keyboard range adjust: ' + document.getElementById('excerpt').textContent);

      setTextarea(document.getElementById('body'), 'unfinished');
      document.getElementById('plus').click();
      await delay();
      check(document.getElementById('body').value === 'unfinished' &&
        document.getElementById('excerpt').textContent === fullText.slice(1, 5), 'reflow preserves draft and range');
      const typing = setInterval(() => setTextarea(document.getElementById('body'), 'unfinished'), 80);
      await new Promise(resolve => setTimeout(resolve, 5300));
      clearInterval(typing);
      const saved = JSON.parse(localStorage.getItem('researchspec-review-v2:${sample.workspace_id}:${sample.snapshot_id}'));
      check(saved && saved.editor && saved.editor.body === 'unfinished', 'periodic save during continuous input');
      await load({ ...sample, workspace_id: 'second-review' }, 'second-review');
      check(!document.querySelector('.card.user, #composer'), 'same manuscript in a new review has no inherited draft');
      const twin = { ...sample, workspace_id: 'twin', manuscript: { origin: 'spec', manuscript_id: 'twin-paper' } };
      await load(twin, 'twin');
      check(document.getElementById('doc').textContent === sample.title && !document.querySelector('.card.user, #composer'), 'same title stays isolated');
      document.getElementById('details').click();
      await delay();
      check(document.getElementById('info').textContent.includes(twin.manuscript.manuscript_id), 'identity in review details');
      document.getElementById('closeInfo').click();
      await delay();
      await load({ ...twin, title: 'invalid', manuscript: { origin: 'spec', manuscript_id: 'a..b' } }, 'invalid-reference');
      check(document.getElementById('doc').textContent === sample.title, 'reject invalid reference');
      const { manuscript, ...legacy } = twin;
      await load({ ...legacy, title: 'legacy' }, 'legacy');
      check(document.getElementById('doc').textContent === 'legacy', 'legacy workspace still readable');
      document.title = 'saved';
    })().catch(error => { document.title = 'ERR:' + error.message; })`;
  for (const expected of ["saved", "restored"]) {
    const page = await openPage(t, chrome, root, 1280, pathToFileURL(path.resolve("review-workspace/index.html")).href);
    try {
      await page.until("!!document.getElementById('file')");
      await page.send("Runtime.evaluate", { expression: probe, awaitPromise: true, returnByValue: true });
      assert.equal(await page.evaluate("document.title"), expected);
    } finally {
      await page.close();
    }
  }
});

void test("malicious HTML/XSS manuscript payloads render inert as plain text", async (t) => {
  const chrome = await chromeBinary();
  if (!chrome) {
    assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1");
    return t.skip("No installed Chrome");
  }
  const root = await mkdtemp(path.join(tmpdir(), "rs-xss-"));
  const file = path.join(root, "xss.html");
  const source = await readFile("review-workspace/index.html", "utf8");
  const sample = structuredClone(reviewWorkspacePreviewSamples().empty);
  const payload = `<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>`;
  sample.title = payload;
  const targetBlock = sample.document.blocks[1];
  assert.ok(targetBlock);
  targetBlock.text = payload;
  targetBlock.runs = [];
  const encoded = Buffer.from(JSON.stringify(sample), "utf8").toString("base64");
  const probe = `<script>
    (async () => {
      const bytes = Uint8Array.from(atob('${encoded}'), c => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], 'xss.json', { type: 'application/json' }));
      const picker = document.getElementById('file');
      picker.files = transfer.files;
      picker.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(r => setTimeout(r, 200));
      const hasText = document.getElementById('paper').textContent.includes('<img src=x');
      const executed = Boolean(window.__xss);
      const injectedImg = Boolean(document.querySelector('#paper img[src="x"]'));
      document.title = (!executed && !injectedImg && hasText) ? 'XSS-SAFE' : 'XSS-FAIL';
    })();
  </script>`;
  await writeFile(file, source.replace("</body>", () => probe + "</body>"));
  const { stdout } = await exec(
    chrome,
    ["--headless=new", "--disable-gpu", "--no-sandbox", "--user-data-dir=" + path.join(root, "profile"), "--virtual-time-budget=4000", "--dump-dom", pathToFileURL(file).href],
    { maxBuffer: 8 * 1024 * 1024, timeout: 20_000 },
  );
  assert.equal(stdout.match(/<title>([^<]*)<\/title>/)?.[1], "XSS-SAFE");
});

void test("selections spanning inline formulas annotate, highlight, adjust, and validate cleanly", { timeout: 45_000 }, async (t) => {
  const chrome = await chromeBinary();
  if (!chrome) {
    assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1");
    return t.skip("No installed Chrome");
  }
  const root = await mkdtemp(path.join(tmpdir(), "rs-inline-math-browser-"));
  const dir = path.join(root, "review");
  await mkdir(dir);
  const workspace = reviewWorkspacePreviewSamples()["article-rendered"];
  const workspacePath = path.join(dir, "workspace.json");
  await writeFile(workspacePath, JSON.stringify(workspace));
  const source = await readFile(path.resolve("review-workspace", "index.html"), "utf8");
  const probe = `<script>
    (async () => {
      const delay = (ms = 60) => new Promise(r => setTimeout(r, ms));
      const check = (cond, msg) => { if (!cond) throw new Error(msg); };
      const setTextarea = (el, value) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
        setter.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      try {
        await delay(150);
        const separatePs = Array.from(document.querySelectorAll('#paper > .review-block.paragraph [data-text-target]'));
        if (document.querySelector('.card.user')) {
          check(document.querySelectorAll('.card.user').length === 2, 'one card per saved comment after restart');
          check(separatePs.slice(0, 2).every(p => p.querySelector('mark.mine')), 'both highlights restored');
          document.title = 'INLINE-MATH-RESTORED';
          return;
        }
        // Locate the paragraph containing inline formula: "模型写作 $Y = β_0 + β_1 G + ε$，其中 G 是绿地覆盖率。"
        const flowP = Array.from(document.querySelectorAll('#paper .paper-flow-p')).find(p => p.querySelector('.review-block.formula.inline') && p.textContent.includes('模型写作'));
        check(flowP, 'inline formula flow paragraph found');
        const textBlocks = flowP.querySelectorAll('[data-text-target]:not(.tex-source)');
        check(textBlocks.length >= 2, 'text blocks around inline formula exist');
        const firstText = document.createTreeWalker(textBlocks[0], NodeFilter.SHOW_TEXT).nextNode();
        const secondText = document.createTreeWalker(textBlocks[1], NodeFilter.SHOW_TEXT).nextNode();
        check(firstText && secondText, 'text nodes around formula exist');

        // 1. Select across the inline formula
        const range = document.createRange();
        range.setStart(firstText, Math.min(2, firstText.nodeValue.length - 1));
        range.setEnd(secondText, Math.min(3, secondText.nodeValue.length));
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        document.getElementById('paper').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        await delay();
        const action = document.getElementById('selection-action');
        check(!action.hidden, 'selection across inline formula shows annotate button');

        // 1b. Also verify starting selection directly inside <math> snaps atomically
        const mathNode = flowP.querySelector('.review-block.formula.inline math');
        const mathText = mathNode && document.createTreeWalker(mathNode, NodeFilter.SHOW_TEXT).nextNode();
        if (mathText) {
          const rMath = document.createRange();
          rMath.setStart(mathText, 0);
          rMath.setEnd(secondText, Math.min(2, secondText.nodeValue.length));
          sel.removeAllRanges();
          sel.addRange(rMath);
          document.getElementById('paper').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          await delay();
          check(!action.hidden, 'selection starting inside <math> shows annotate button');
        }

        // Restore full cross-formula selection for editing + submission
        sel.removeAllRanges();
        sel.addRange(range);
        document.getElementById('paper').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        await delay();
        check(!action.hidden, 'cross-formula selection restored');

        action.click();
        await delay();
        check(Boolean(document.getElementById('composer')), 'composer opens for inline-formula selection');
        check(document.getElementById('excerpt').textContent.includes('β_0'), 'quote contains formula text');

        // 2. Adjust end boundary left across text/formula via keyboard handle
        const beforeExcerpt = document.getElementById('excerpt').textContent;
        document.getElementById('range-end').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        await delay();
        check(document.getElementById('excerpt').textContent.length < beforeExcerpt.length, 'keyboard handle adjusts multi-block range');

        setTextarea(document.getElementById('body'), '公式及上下文批注');
        await delay();
        document.getElementById('confirm').click();
        await delay();

        // 3. Inline formula receives continuous highlight class
        check(Boolean(flowP.querySelector('.review-block.formula.inline.inline-marked.mine')), 'inline formula highlighted continuously');

        // 4. Submit to session backend and verify schema validation
        document.getElementById('export').click();
        for (let n = 0; n < 100 && !document.getElementById('submit-banner-path').textContent; n++) await delay();
        check(document.getElementById('submit-banner-path').textContent.includes(window.researchspecReviewSession.resultPath), 'submitted inline-math result');

        // Reselecting adjacent paragraphs preserves the draft and creates one comment.
        separatePs[0].scrollIntoView({ block: 'start', behavior: 'instant' });
        const first = document.createTreeWalker(separatePs[0], NodeFilter.SHOW_TEXT).nextNode();
        const second = document.createTreeWalker(separatePs[1], NodeFilter.SHOW_TEXT).nextNode();
        const selectThrough = async (node) => {
          sel.setBaseAndExtent(first, 1, node, 3);
          document.getElementById('paper').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          await delay();
        };
        await selectThrough(first);
        action.click();
        await delay();
        setTextarea(document.getElementById('body'), '跨段意见');
        await delay();
        await selectThrough(second);
        check(action.hidden && document.getElementById('excerpt').textContent === first.data.slice(1, 3), 'ordinary selection keeps original target');
        document.getElementById('composer-reselect').click();
        await selectThrough(second);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await delay();
        check(document.getElementById('body').value === '跨段意见' && document.getElementById('excerpt').textContent === first.data.slice(1, 3), 'cancel restores original target and text');
        document.getElementById('composer-reselect').click();
        await selectThrough(second);
        const confirmRange = document.getElementById('selection-action');
        check(!confirmRange.hidden, 'confirm range available');
        confirmRange.click();
        await delay();
        check(document.getElementById('excerpt').textContent === first.data.slice(1) + '\\n\\n' + second.data.slice(0, 3), 'paragraph boundaries preserved');
        check(document.getElementById('range-handles').hidden, 'no drag across paragraphs');
        document.getElementById('confirm').click();
        await delay();
        check(separatePs.slice(0, 2).every(p => p.querySelector('mark.mine')), 'highlight both paragraphs');
        document.getElementById('export').click();
        for (let n = 0; n < 100 && document.getElementById('export').disabled; n++) await delay();

        // Crossing the next heading is still invalid.
        const rCross = document.createRange();
        rCross.setStart(separatePs[0], 0);
        rCross.setEnd(separatePs[2], separatePs[2].childNodes.length);
        sel.removeAllRanges();
        sel.addRange(rCross);
        document.getElementById('paper').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        await delay();
        check(document.getElementById('selection-action').hidden && !document.getElementById('toast').hidden, 'heading boundary rejected');

        document.title = 'INLINE-MATH-PASS';
      } catch (error) {
        document.title = 'INLINE-MATH-FAIL:' + error.message;
      }
    })();
  </script>`;
  const assetPath = path.join(root, "page.html");
  await writeFile(assetPath, source.replace("</body>", () => probe + "</body>"));
  const session = await startReviewSession({ projectRoot: root, workspacePath, assetPath, scope: "local" });
  t.after(() => session.close());
  for (const expected of ["INLINE-MATH-PASS", "INLINE-MATH-RESTORED"]) {
    const { stdout }: { stdout: string } = await exec(
      chrome,
      ["--headless=new", "--disable-gpu", "--no-sandbox", "--user-data-dir=" + path.join(root, "profile"), "--virtual-time-budget=12000", "--dump-dom", session.url],
      { maxBuffer: 16 * 1024 * 1024, timeout: 35_000 },
    );
    assert.equal(stdout.match(/<title>([^<]*)<\/title>/)?.[1], expected);
  }
  const saved: unknown = JSON.parse(await readFile(session.resultPath, "utf8"));
  const validated = validateReviewResultAgainstWorkspace(saved, workspace);
  assert.equal(validated.comments.length, 2);
  const span = validated.comments[1]?.anchor;
  assert.ok(span?.kind === "text" && span.end_block_id && span.exact_quote.includes("\n\n"));
  assert.equal(validated.comments[1]?.body, "跨段意见");
  const anchor = validated.comments[0]?.anchor;
  assert.ok(anchor && anchor.kind === "text" && anchor.end_block_id && anchor.end_block_id !== anchor.block_id);
  assert.ok(anchor.exact_quote.includes("β_0"));
});

// Drive Chrome's native selection and focus defaults, which dispatchEvent cannot exercise.
for (const width of [1280, 390]) {
  void test(`real drag, reflow and keyboard activation at ${String(width)}px`, { timeout: 25000 }, async (t) => {
    const chrome = await chromeBinary();
    if (!chrome) {
      assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1");
      return t.skip("No installed Chrome");
    }
    const root = await mkdtemp(path.join(tmpdir(), "rs-selection-"));
    const workspace = reviewWorkspacePreviewSamples().empty;
    const block = workspace.document.blocks[1];
    block.text = width === 390
      ? "Abstract: speed doubled across the manuscript, selecting lines and reading. ".repeat(6)
      : "First sentence words repeated across the manuscript, selecting lines and reading. ".repeat(6);
    block.runs = [{ text: block.text, marks: [] }];
    for (let i = 0; i < 30; ++i) workspace.document.blocks.push({ ...block, id: "long-" + String(i) });
    const results = workspace.document.blocks.at(-1);
    assert.ok(results);
    results.text = "Experimental results: speed improved by 30%.";
    results.runs = [{ text: results.text, marks: [] }];
    const assetPath = path.resolve("review-workspace/index.html");
    let live: Awaited<ReturnType<typeof startReviewSession>> | undefined;
    let url: string;
    if (width === 390) {
      await mkdir(path.join(root, "review"));
      const workspacePath = path.join(root, "review", "workspace.json");
      await writeFile(workspacePath, JSON.stringify(workspace));
      const session = await startReviewSession({ projectRoot: root, workspacePath, assetPath, scope: "local" });
      t.after(() => session.close());
      live = session;
      url = session.url;
    } else {
      const page = path.join(root, "offline.html");
      await copyFile("review-workspace/paper-font.css", path.join(root, "paper-font.css"));
      const bridge = `<script>window.researchspecReviewSession = {workspace:${JSON.stringify(workspace)}, uuid: () => crypto.randomUUID()}</script>`;
      await writeFile(page, (await readFile(assetPath, "utf8")).replace("<script>", () => bridge + "<script>"));
      url = pathToFileURL(page).href;
    }
    const { send, evaluate, until, mouse, key } = await openPage(t, chrome, root, width, url);
    await until("!!document.querySelector('#paper p[data-text-target]')");
    await evaluate(`
      window.p = document.querySelector('#paper p[data-text-target]');
      window.action = document.getElementById('selection-action');
      window.nearFocus = () => {
        const r = getSelection().getRangeAt(0).getClientRects()[0];
        const b = action.getBoundingClientRect();
        return action.checkVisibility({visibilityProperty:true}) && b.left >= 0 && b.right <= innerWidth &&
          b.top >= 0 && b.bottom <= innerHeight && Math.abs(b.top - r.top) < 60;
      };
      window.point = i => {
        const node = document.createTreeWalker(p, NodeFilter.SHOW_TEXT).nextNode();
        const range = new Range();
        range.setStart(node, i);
        range.setEnd(node, i+1);
        const rect = range.getBoundingClientRect();
        return {x: rect.left+1, y: rect.top+rect.height/2};
      }; void 0`);
    await evaluate(`document.fonts.load('16px "Review Serif"', '中文Text'); void 0`);
    await until("[...document.fonts].some(f => f.status === 'loaded')");
    await evaluate(`
      window.sc = document.getElementById('paper-scroll');
      window.passage = document.querySelector('[data-block-wrap="long-14"]');
      window.visible = () => passage.getBoundingClientRect().top < sc.getBoundingClientRect().bottom &&
        passage.getBoundingClientRect().bottom > sc.getBoundingClientRect().top;
      passage.scrollIntoView({block:'center'})`);
    await until("visible()");
    await delay(100);
    for (const control of ["focus", "fit", "plus", "zoom", "focus"]) {
      await evaluate("document.getElementById('" + control + "').click()");
      await delay(100);
      await until("visible()");
    }
    await evaluate("sc.scrollTop = 0");
    await until("point(4).y > sc.getBoundingClientRect().top");
    const start = await evaluate("point(4)") as {x: number; y: number};
    const end = await evaluate(width === 390 ? "point(65)" : "point(210)") as {x: number; y: number};
    assert.ok(end.y > start.y);
    await mouse("mousePressed", end);
    await mouse("mouseMoved", start);
    await mouse("mouseReleased", start);
    await until("!getSelection().isCollapsed && nearFocus()");
    await evaluate("p.style.fontFamily = 'MissingReviewFont, monospace'; void 0");
    await until("nearFocus()");
    if (width === 1280) {
      const outside = await evaluate("document.getElementById('paper').getBoundingClientRect().right + 8") as number;
      assert.ok(outside < width);
      // Start a fresh selection rather than dragging the previous highlighted text.
      await evaluate("getSelection().removeAllRanges()");
      await until("action.hidden");
      const reflowed = await evaluate("point(4)") as {x: number; y: number};
      const release = { x: outside, y: reflowed.y };
      await mouse("mousePressed", reflowed);
      await mouse("mouseMoved", release);
      await mouse("mouseReleased", release);
      await until("!action.hidden && !getSelection().isCollapsed");
      const previous = await evaluate("getSelection().toString()");
      await key("ArrowRight", 39, 8);
      await until(`getSelection().toString() !== ${JSON.stringify(previous)}`);
    }
    const quote = await evaluate("getSelection().toString()");
    await key("Tab", 9);
    await until("document.activeElement === action");
    await evaluate("getSelection().removeAllRanges()");
    if (width === 390) {
      await key("Tab", 9);
      await until("document.activeElement.id === 'selection-discuss'");
      await key("Enter", 13);
      await until("!!document.getElementById('discussion-question')");
      assert.equal(await evaluate("document.querySelector('.discussion-source').textContent.includes(" + JSON.stringify(quote) + ")"), true);
      assert.ok(live);
      const { sessionId } = live;
      const agent = (data: unknown) => reviewDiscussionCommand(root, sessionId, data);
      await evaluate(`
        window.el = selector => document.querySelector(selector);
        window.question = el('#discussion-question');
        window.addBlock = id => el('[data-block-wrap="' + id + '"] .discuss-whole').click();
        addBlock('long-1')`);
      await until("document.querySelectorAll('.discussion-target').length === 2");
      await evaluate("el('.discussion-target:last-child button[aria-label]').click()");
      await until("document.querySelectorAll('.discussion-target').length === 1");
      await evaluate("addBlock('long-29')");
      await until("el('.discussion-source').textContent.includes('Experimental results')");
      await evaluate(`
        Object.defineProperty(navigator, 'clipboard', {value: undefined});
        const realFetch = window.fetch;
        window.attempts = [];
        window.fetch = async (url, options) => {
          if (url === '/discussion') {
            const message = JSON.parse(options.body);
            if (message.action === 'ask' || message.action === 'revision_request') attempts.push(message.id);
            if (window.offline) throw new TypeError('offline');
          }
          return realFetch(url, options);
        };
        el('.discussion-quick button').click()`);
      await until("question.value && attempts.length === 0");
      await evaluate("question.select()");
      await send("Input.insertText", { text: "摘要和结果一致吗？" });
      await evaluate("window.offline = true; el('.discussion-send').click()");
      await until("!!el('.discussion-notice button')");
      assert.equal(await evaluate("question.value"), "摘要和结果一致吗？");
      await evaluate("window.offline = false; el('.discussion-notice button').click()");
      await until("!el('.discussion-send').disabled");
      await evaluate("el('.discussion-send').click()");
      await until("attempts.length === 2 && !!el('.discussion-turn')");
      assert.equal(await evaluate("attempts[0] === attempts[1]"), true);
      const first = await agent({ action: "wait", after: 0 });
      assert.equal(first.question, "摘要和结果一致吗？");
      assert.equal((first.references as { paragraph: string }[])[0]?.paragraph, results.text);
      assert.ok(!JSON.stringify(first).includes("long-14"));
      await until("el('.discussion-status').textContent.includes('已接收')");
      await agent({ action: "reply", id: first.id, answer: "请核对增幅。" });
      await until("!!el('.discussion-actions')");
      await evaluate("el('.discussion-actions button:nth-child(2)').click()");
      await until("el('.discussion-copy-fallback textarea')?.value === '请核对增幅。'");
      await evaluate("el('.discussion-actions button').click(); question.focus()");
      await send("Input.insertText", { text: "具体改哪一处？" });
      await evaluate("el('.discussion-send').click()");
      const follow = await agent({ action: "wait", after: 0 });
      assert.equal(follow.parent_id, first.id);
      assert.deepEqual(follow.references, first.references);
      await agent({ action: "reply", id: follow.id, answer: "核对摘要。" });
      await until("document.querySelectorAll('.discussion-actions').length === 2");
      await evaluate("el('.revision-open').click()");
      await until("!!el('.revision-editor textarea')");
      await evaluate("document.querySelectorAll('.revision-editor input')[1].click()");
      for (const [index, text] of ["Speed improved by 30%.", "精简措辞", "数值不变"].entries()) {
        await evaluate("document.querySelectorAll('.revision-editor textarea')[" + String(index) + "].focus()");
        await send("Input.insertText", { text });
      }
      await evaluate("el('.revision-editor .btn-primary').click()");
      await until("!!el('.revision-editor del')");
      assert.equal(await evaluate("attempts.length"), 3);
      await evaluate("el('.revision-editor .btn-primary').click()");
      await until("!!el('.revision-status button')");
      const suggestion = await agent({ action: "wait", after: 0 });
      assert.equal(suggestion.event, "revision_request");
      assert.equal((suggestion.anchor as { block_id: string }).block_id, results.id);
      await evaluate("el('.revision-status button').click()");
      await until("!el('.revision-status button')");
      assert.equal((await agent({ action: "revision_status", id: suggestion.id })).status, "cancelled");
      await evaluate("el('.discussion-actions .discuss-card').click()");
      await until("el('.discussion-edit .btn-primary')?.disabled");
      await evaluate("document.querySelectorAll('.discussion-edit input')[1].click(); el('#discussion-note').select()");
      await send("Input.insertText", { text: "核对实验结果中的百分比。" });
      await evaluate("el('.discussion-edit .btn-primary').click()");
      await until("!el('.discussion-edit')");
      await evaluate("el('#export').click()");
      await live.waitForResult({ timeoutMs: 3000 });
      const exported = await readFile(live.resultPath, "utf8");
      const { comments } = validateReviewResultAgainstWorkspace(JSON.parse(exported), workspace);
      assert.equal(comments.length, 1);
      assert.equal(comments[0].anchor.block_id, results.id);
      assert.equal(comments[0].body, "核对实验结果中的百分比。");
      assert.equal(await evaluate("attempts.length"), 4);
      assert.doesNotMatch(exported, /摘要和结果一致吗|请核对增幅|具体改哪一处/);
    } else {
      await key("Enter", 13);
      await until("document.querySelectorAll('#composer').length === 1");
      assert.equal(await evaluate("document.getElementById('excerpt').textContent"), quote);
      await key("Escape", 27);
      await until("!document.getElementById('composer') && action.hidden");
    }
  });
}

async function openPage(t: TestContext, chrome: string, root: string, width: number, url: string) {
  const profile = path.join(root, "profile");
  await rm(path.join(profile, "DevToolsActivePort"), { force: true });
  const browser = spawn(chrome, ["--headless", "--no-sandbox", "--disable-gpu", "--no-first-run",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"], { stdio: "ignore" });
  browser.unref();
  const refs: { socket?: WebSocket; closed?: boolean } = {};
  const close = async () => {
    if (refs.closed) return;
    refs.closed = true;
    const socket = refs.socket;
    if (socket) {
      const closed = new Promise<void>(resolve => socket.addEventListener("close", () => resolve(), { once: true }));
      socket.close();
      await Promise.race([closed, delay(1000)]);
    }
    if (browser.exitCode !== null) return;
    const exited = new Promise<void>(resolve => browser.once("exit", () => resolve()));
    browser.kill();
    await Promise.race([exited, delay(2000)]);
  };
  t.after(close);
  const portFile = path.join(profile, "DevToolsActivePort");
  let port = "";
  for (let n = 0; n < 100 && !port; n++) {
    await delay(50);
    port = (await readFile(portFile, "utf8").catch(() => "")).split("\n")[0];
  }
  assert.ok(port, "Chrome debugging port available");
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json() as { type: string; webSocketDebuggerUrl: string }[];
  const tab = pages.find(page => page.type === "page");
  assert.ok(tab);
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  refs.socket = ws;
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  // Commands are serialized. Ignore unsolicited page events.
  function send(method: string, params: object) {
    return new Promise<unknown>((resolve, reject) => {
      ws.onmessage = event => {
        const message = JSON.parse(String(event.data)) as { id?: number; error?: unknown; result: { exceptionDetails?: unknown; result?: { value?: unknown } } };
        if (message.id !== id) return;
        if (message.error || message.result.exceptionDetails) reject(new Error(JSON.stringify(message)));
        else resolve(message.result.result?.value);
      };
      ws.send(JSON.stringify({ id: ++id, method, params }));
    });
  }
  const evaluate = (expression: string) => send("Runtime.evaluate", { expression, returnByValue: true });
  const until = async (expression: string) => {
    for (let i = 0; i < 160; i++) {
      if (await evaluate(expression)) return;
      await delay(50);
    }
    assert.fail("Timed out waiting for " + expression);
  };
  const mouse = (type: string, point: object) => send("Input.dispatchMouseEvent",
    { type, ...point, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
  const key = async (key: string, windowsVirtualKeyCode: number, modifiers = 0) => {
    for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", {
      type, key, code: key, windowsVirtualKeyCode, modifiers, text: key === "Enter" && type === "keyDown" ? "\r" : undefined,
    });
  };
  await send("Emulation.setDeviceMetricsOverride", { width, height: 820, mobile: width === 390, deviceScaleFactor: 1 });
  await send("Page.navigate", { url });
  return { send, evaluate, until, mouse, key, close };
}

void test("native PDF retains page evidence after selection, zoom, image marks and submission", { timeout: 35000 }, async t => {
  const chrome = await chromeBinary();
  if (!chrome) {
    assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1");
    return t.skip("No Chrome");
  }
  for (const tool of ["pdfinfo", "pdftotext", "pdftoppm"]) {
    try { await exec(tool, ["-v"]); } catch { return t.skip("Missing " + tool); }
  }
  const root = await mkdtemp(path.join(tmpdir(), "rs-native-pdf-"));
  await writeFile(path.join(root, "draft.pdf"), reviewPdf(true));
  const { stdout } = await exec(process.execPath, [reviewPreparationTool, "--entry", "draft.pdf"], { cwd: root });
  const { workspace_path: workspacePath, asset_path: assetPath, offline_path: offline } = JSON.parse(stdout) as {
    workspace_path: string; asset_path: string; offline_path: string;
  };
  const workspace = ReviewWorkspaceV2Schema.parse(JSON.parse(await readFile(workspacePath, "utf8")));
  assert.ok(workspace.document.pdf);
  const [text, scan] = workspace.document.pdf.pages;
  const { send, until, evaluate, mouse } = await openPage(t, chrome, root, 1220, pathToFileURL(offline).href);
  await until("document.querySelector('.pdf-page img')?.naturalWidth > 0");
  assert.equal(await evaluate("!!window.researchspecReviewSession"), false);
  await evaluate(`(() => {
    const data = new DataTransfer();
    data.items.add(new File([JSON.stringify(${JSON.stringify(workspace)})], "workspace.json"));
    const input = document.querySelector("#file");
    input.files = data.files;
    input.dispatchEvent(new Event("change"));
  })()`);
  await until("!document.querySelector('.pdf-page img') && document.querySelector('.pdf-page')?.innerText.includes('First')");
  const session = await startReviewSession({ projectRoot: root, workspacePath, assetPath, scope: "local" });
  t.after(() => session.close());
  await send("Page.navigate", { url: session.url });
  await until("!!window.researchspecReviewSession && !!document.querySelector('.pdf-word')");
  await evaluate("window.el = s => document.querySelector(s); void 0");
  await until("document.fonts.status === 'loaded' && el('.pdf-page img').naturalWidth > 0");
  const rect = await evaluate("el('.pdf-word').getBoundingClientRect().toJSON()") as { left: number; right: number; y: number; height: number };
  const y = rect.y + rect.height / 2;
  await mouse("mousePressed", { x: rect.left + 1, y });
  await mouse("mouseMoved", { x: rect.right - 1, y });
  await mouse("mouseReleased", { x: rect.right - 1, y });
  await until("!el('#selection-action').hidden");
  await evaluate("el('#selection-action').click()");
  await until("!!el('#body')");
  await evaluate("el('#body').focus()");
  await send("Input.insertText", { text: "核对文字" });
  await evaluate("el('#confirm').click()");
  await until("!!el('.pdf-word mark')");
  await evaluate("el('#plus').click()");
  await until("el('.pdf-word mark').textContent === 'First'");
  await evaluate("el('#fit-page').click(); el('.pdf-sheet:last-child .pdf-tools button').click()");
  await until("!!el('[data-image-tool=point]') && el('.image-mark-svg').clientHeight > 0");
  await evaluate("el('[data-image-tool=point]').click()");
  const center = await evaluate("(() => {const r=el('.image-mark-svg').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()") as object;
  await mouse("mousePressed", center);
  await mouse("mouseReleased", center);
  await until("!!el('#image-mark-body')");
  await evaluate("el('#image-mark-body').focus()");
  await send("Input.insertText", { text: "核对扫描页" });
  await evaluate("el('#image-mark-confirm').click()");
  await until("!!el('[data-image-mark-id]:not([data-image-mark-id=__draft])')");
  await evaluate("el('#closeModal').click()");
  await until("!el('#closeModal')");
  await evaluate("el('#export').click()");
  await session.waitForResult({ timeoutMs: 5000 });
  const { comments, workspace: retained } = validateReviewResultAgainstWorkspace(JSON.parse(await readFile(session.resultPath, "utf8")), workspace);
  assert.equal(retained.assets.length, 0);
  assert.equal(comments.length, 2);
  assert.equal(comments[0].anchor.block_id, text.text_ids[0]);
  assert.equal(comments[0].anchor.exact_quote, "First");
  const anchor = comments[1].anchor;
  assert.ok(anchor.kind === "image" && anchor.mark.kind === "point");
  assert.equal(anchor.block_id, scan.image_id);
  assert.ok(Math.abs(anchor.mark.x - 0.5) < 0.02 && Math.abs(anchor.mark.y - 0.5) < 0.02);
});

void test("edition preview cancels without a receipt and requires explicit correction", { timeout: 35000 }, async t => {
  const chrome = await chromeBinary();
  if (!chrome) {
    assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1");
    return t.skip("No Chrome");
  }
  const root = await mkdtemp(path.join(tmpdir(), "rs-edition-"));
  async function prepare(...args: string[]) {
    const { stdout } = await exec(process.execPath, [reviewPreparationTool, ...args], { cwd: root });
    const { workspace_path, asset_path } = JSON.parse(stdout) as { workspace_path: string; asset_path: string };
    const workspace = ReviewWorkspaceV2Schema.parse(JSON.parse(await readFile(workspace_path, "utf8")));
    assert.ok(workspace.round);
    return { workspacePath: workspace_path, assetPath: asset_path, workspace, edition: workspace.round.edition_id };
  }
  const draft = (value: string) => "# 睡眠质量\n\n300 m 估计值为 " + value + "。\n\n复算方法\n\n" + "重复测量。\n\n".repeat(200);
  await writeFile(path.join(root, "paper.md"), draft("0.24"));
  const first = await prepare("--entry", "paper.md", "--start-series");
  const session = await startReviewSession({ projectRoot: root, scope: "local", ...first });
  t.after(async () => { await session.close(); await revokeReviewSession(root, session.sessionId); });
  const { evaluate, until, send, key } = await openPage(t, chrome, root, 1360, session.url);
  await until("window.researchspecReviewSession?.workspace?.round?.ordinal === 1");
  const bind = () => evaluate("window.el=s=>document.querySelector(s); void 0");
  await bind();
  const block = first.workspace.document.blocks[1];
  const initial = createReviewWorkspaceResultV2({ workspace: first.workspace, revision: 1, exportedAt: new Date().toISOString(),
    comments: Array.from({ length: 18 }, (_, i) => ({
      comment_id: "U-" + String(i), origin: "user", body: "核对 " + String(i),
      anchor: { kind: "whole", snapshot_id: first.workspace.snapshot_id, block_id: block.id,
        exact_quote: block.text, resource_id: null, prefix: "", suffix: "" },
    })) });
  await evaluate("void window.researchspecReviewSession.submit(" + JSON.stringify(initial) + ")");
  const saved = await session.waitForResult({ timeoutMs: 4000 });
  const summary = await roundSummary(root, first.workspacePath, [saved.submission_id]);
  const answers = summary.open.slice(0, 15).map(({ issue_id, revision }, i) =>
    i === 6 || i === 7 ? { issue_id, revision, action: "accepted", change: "modify", explanation: "已复算",
      before: { block_id: block.id, quote: i === 6 ? "0.24" : "估计值" },
      after: { block_id: block.id, quote: i === 6 ? "0.21" : "估计值" } }
    : { issue_id, revision, action: "declined", change: "none", explanation: "估计值与原表一致" });
  await writeFile(path.join(root, "two.md"), draft("0.21"));
  await writeFile(path.join(root, "answers.json"), JSON.stringify(answers));
  const second = await prepare("--entry", "two.md", "--round-from", path.relative(root, first.workspacePath).split(path.sep).join("/"),
    "--submission", saved.submission_id, "--responses", "answers.json");
  await publishReviewSnapshot(root, session.sessionId, second);
  await send("Page.reload", {});
  await until("!!document.querySelector('button[data-round-state=pending]')");
  await bind();
  await evaluate("el('[data-round-state=pending]').click()");
  await until("document.querySelectorAll('.card.round').length===3");
  await evaluate("el('[data-round-state=all]').click()");
  await until("document.querySelectorAll('[data-disp=resolve]').length===15");
  await shareReviewEditions(root, session.sessionId, [first.edition, second.edition]);
  await evaluate("el('#compare-editions').focus()");
  await key("Enter", 13);
  await until("!!el('.edition-scroll')");
  await key("Tab", 9);
  assert.equal(await evaluate("!!document.activeElement.closest('#revision-comparison')"), true);
  await key("Escape", 27);
  await until("document.activeElement.id==='compare-editions'");
  await evaluate(`el('[data-assess-group="${summary.open[0].issue_id}"] [data-disp=resolve]').click()`);
  await until("!!el('[data-disp=resolve][aria-pressed=true]')");
  await evaluate("el('#export').click()");
  await until("!!el('#preview-cancel')");
  assert.equal(await evaluate("document.querySelectorAll('[data-preview-kind=issue]').length"), 18);
  await evaluate("el('#preview-cancel').click()");
  await until("!el('#preview-cancel')");
  assert.equal(session.cursor, 1);
  await evaluate("el('#export').click()");
  await until("!!el('#preview-confirm')");
  await evaluate("el('#preview-confirm').click()");
  const receipt = await session.waitForResult({ after: saved.submission_id, timeoutMs: 4000 });
  const read = async (file: string) => validateReviewResultAgainstWorkspace(JSON.parse(await readFile(file, "utf8")), second.workspace);
  assert.equal((await read(receipt.history_path)).assessments?.[0].decision, "resolve");
  await until("!el('#preview-confirm')");
  await send("Page.reload", {});
  await until("!window.el && !!document.querySelector('[data-disp=resolve][aria-pressed=true]')");
  await bind();
  await evaluate("el('[data-disp=resolve][aria-pressed=true]').closest('.card').querySelector('[data-disp=return]').click()");
  await until("!!el('[id^=assess-reason-]')");
  await evaluate("el('#export').click()");
  assert.equal(await evaluate("!!el('#preview-confirm')"), false);
  await evaluate("el('[id^=assess-reason-]').focus()");
  await send("Input.insertText", { text: "请提供复算日志" });
  await evaluate("el('#export').click()");
  await until("!!el('#preview-confirm-corrections')");
  assert.equal(await evaluate("el('#preview-confirm').disabled"), true);
  await evaluate("el('#preview-confirm-corrections').click()");
  assert.equal(session.cursor, 2);
  await evaluate("el('#preview-confirm').click()");
  const corrected = await session.waitForResult({ after: receipt.submission_id, timeoutMs: 4000 });
  assert.equal((await read(corrected.history_path)).assessments?.[0].decision, "return");
  await writeFile(path.join(root, "three.md"), draft("0.17"));
  const third = await prepare("--entry", "three.md", "--round-from", path.relative(root, second.workspacePath).split(path.sep).join("/"),
    "--submission", receipt.submission_id, "--submission", corrected.submission_id);
  await publishReviewSnapshot(root, session.sessionId, third);
  await shareReviewEditions(root, session.sessionId, [first, second, third].map(v => v.edition));
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 820, mobile: true, deviceScaleFactor: 1 });
  await send("Page.reload", {});
  await until("window.researchspecReviewSession?.workspace?.round?.ordinal === 3 && !!document.querySelector('#compare-editions')");
  await bind();
  await evaluate(`{
    const request = window.fetch;
    window.questions = 0;
    window.fetch = (url, init) => {
      if (url === "/discussion" && JSON.parse(init.body).action === "ask") window.questions++;
      return request(url, init);
    };
  }`);
  await evaluate("el('#compare-editions').click()");
  await until("!!el('.edition-scroll')");
  const choose = async (name: string, index: number) => {
    await evaluate(`{ const sel=el('select[aria-label="${name}"]'); sel.selectedIndex=${String(index)}; sel.dispatchEvent(new Event('change',{bubbles:true})); }`);
  };
  const hasText = (text: string) => until("el('.edition-scroll')?.innerText.includes(" + JSON.stringify(text) + ")");
  await evaluate(`{
    const session = window.researchspecReviewSession;
    const load = session.history;
    session.history = async (id, signal) => {
      const data = await load(id, signal);
      if (id && data.ordinal === 2 && !window.releaseEdition)
        await new Promise(done => { window.releaseEdition = done; });
      return data;
    };
  }`);
  await choose("基准版本", 0);
  await hasText("0.24");
  await choose("基准版本", 1);
  await until("!!window.releaseEdition");
  await choose("基准版本", 0);
  await hasText("0.24");
  await hasText("0.17");
  await evaluate("window.releaseEdition()");
  await key("Tab", 9);
  assert.equal(await evaluate("el('.edition-scroll').innerText.includes('0.21')"), false);
  assert.equal(await evaluate("el('.edition-panes').lastElementChild.offsetTop > el('.edition-panes').firstElementChild.offsetTop"), true);
  assert.equal(await evaluate("!!el('#revision-comparison textarea, #revision-comparison [contenteditable]')"), false);
  await choose("按意见核查", 7);
  await hasText("0.21");
  assert.equal(await evaluate("el('.edition-scroll').innerText.includes('0.17')"), false);
  await choose("按意见核查", 8);
  await until("el('.edition-tools strong')?.innerText.includes('未改')");
  await choose("按意见核查", 0);
  await hasText("0.17");
  await evaluate("el('.edition-tools button').click()");
  await until("el('.edition-text small')?.innerText.includes('3')");
  await evaluate("document.querySelectorAll('.edition-tools input').forEach(input=>input.click())");
  await until("!!el('.edition-scroll del') && !!el('.edition-scroll ins')");
  await key("Escape", 27);
  await until("!el('#revision-comparison')");
  assert.equal(await evaluate("window.questions"), 0);
  assert.equal(session.cursor, 3);
});

void test("draft continuity protects two independent browser profiles and recovers the submitted receipt", { timeout: 45000 }, async t => {
  const chrome = await chromeBinary();
  if (!chrome) {
    assert.notEqual(process.env.REQUIRE_REVIEW_BROWSER, "1");
    return t.skip("No Chrome");
  }
  const root = await mkdtemp(path.join(tmpdir(), "rs-draft-"));
  const workspace = reviewWorkspacePreviewSamples().empty;
  const block = workspace.document.blocks[1];
  for (let i = 0; i < 36; i++) {
    const text = "第 " + String(i) + " 段。" + "城市绿地与睡眠质量。".repeat(12);
    workspace.document.blocks.push({ ...block, id: "p-" + String(i), text, runs: [] });
  }
  const workspacePath = path.join(root, "view", "workspace.json");
  await mkdir(path.dirname(workspacePath));
  await writeFile(workspacePath, JSON.stringify(workspace));
  const assetPath = path.resolve("review-workspace/index.html");
  const session = await startReviewSession({ projectRoot: root, workspacePath, assetPath, scope: "local", draftSync: "on" });
  t.after(async () => { await session.close(); await revokeReviewSession(root, session.sessionId); });
  const device = async (width: number) => {
    const dir = await mkdtemp(path.join(root, "device-"));
    const page = await openPage(t, chrome, dir, width, session.url);
    await page.until("!!document.querySelector('#draft-sync')");
    await page.evaluate(`window.el=s=>document.querySelector(s);
      window.phase=()=>el('#draft-sync').dataset.phase;
      Object.defineProperty(window, 'passage', { configurable: true, get: () => el('[data-block-wrap="p-18"]') });
      window.visible=()=>passage.getBoundingClientRect().bottom>el('#paper-scroll').getBoundingClientRect().top &&
        passage.getBoundingClientRect().top<el('#paper-scroll').getBoundingClientRect().bottom;
      void 0`);
    return page;
  };
  const a = await device(1360);
  await a.until("phase()==='saved'");
  await a.evaluate(`{
    window.phaseLog = [phase()];
    new MutationObserver(() => phaseLog.push(phase())).observe(el('#draft-sync'), { attributes: true, attributeFilter: ['data-phase'] });
    const sc = el('#paper-scroll');
    const box = sc.getBoundingClientRect();
    const rect = passage.getBoundingClientRect();
    sc.scrollTop += rect.top + rect.height * 0.5 - (box.top + sc.clientHeight * 0.23);
  }`);
  await a.until("visible()");
  await a.until("phaseLog.includes('saving') && phase()==='saved'");
  const savedPosition = await a.send("Runtime.evaluate", {
    expression: `window.researchspecReviewSession.draft(${JSON.stringify({ workspace_id: workspace.workspace_id, snapshot_id: workspace.snapshot_id })}).then(d => d.draft?.position ?? null)`,
    awaitPromise: true,
    returnByValue: true,
  });
  assert.equal((savedPosition as { block?: string } | null)?.block, "p-18", "saved reading position " + JSON.stringify(savedPosition));
  await a.evaluate("passage.querySelector('.whole').click()");
  await a.until("!!el('#body')");
  const edit = async (page: typeof a, text: string) => {
    await page.evaluate("el('#body').select()");
    await page.send("Input.insertText", { text });
    await page.until("el('#body').value===" + JSON.stringify(text));
    await delay(450);
  };
  await edit(a, "尚未提交的意见");
  await a.until("phase()==='saved'");
  const b = await device(980);
  await b.until("!!el('#draft-load')");
  await b.evaluate("el('#paper').style.setProperty('--font-manuscript','monospace');el('#draft-load').click()");
  await b.until("el('#body')?.value==='尚未提交的意见'");
  try {
    await b.until("visible()");
  } catch {
    const detail = await b.evaluate(`JSON.stringify({ scrollTop: el('#paper-scroll').scrollTop,
      top: passage.getBoundingClientRect().top, bottom: passage.getBoundingClientRect().bottom,
      viewTop: el('#paper-scroll').getBoundingClientRect().top, viewBottom: el('#paper-scroll').getBoundingClientRect().bottom })`);
    assert.fail("restored reading position is not visible: " + String(detail));
  }
  await b.until("phase()==='saved'");
  await b.evaluate(`{
    const fetchOriginal = window.fetch;
    window.fetch = async (url, options) => {
      const result = await fetchOriginal(url, options);
      if (url === '/draft' && !window.releaseSave && JSON.parse(options.body).save_id)
        await new Promise(done => { window.releaseSave = done; });
      return result;
    };
  }`);
  await edit(b, "B 的前一次修改");
  await b.until("!!window.releaseSave");
  await edit(b, "B 的修改");
  assert.equal(await b.evaluate("phase()"), "saving");
  await b.evaluate("window.releaseSave()");
  await b.until("phase()==='saved'");
  await edit(a, "A 的修改");
  await a.until("phase()==='conflict' && !!el('#draft-overwrite')");
  assert.equal(await a.evaluate("el('#draft-transfer').innerText.includes('B 的修改')"), true);
  await a.evaluate(`{
    const create = URL.createObjectURL;
    URL.createObjectURL = blob => { void blob.text().then(s => window.backup=JSON.parse(s)); return create(blob); };
    HTMLAnchorElement.prototype.click = () => {};
    el('#draft-backup').click();
  }`);
  await a.until("window.backup?.editor?.body==='A 的修改'");
  assert.equal(await a.evaluate("'workspace' in backup || 'token' in backup"), false);
  await a.evaluate("el('#draft-refresh').click()");
  await a.until("phase()==='conflict'");
  await a.evaluate("el('#draft-overwrite').click()");
  await a.evaluate("el('#draft-overwrite').click()");
  await a.until("phase()==='saved'");
  assert.equal(session.cursor, 0);
  await b.evaluate("el('#draft-sync').click()");
  await b.until("!!el('#draft-refresh')");
  await b.evaluate("el('#draft-refresh').click()");
  await b.until("!!el('#draft-load')");
  await b.evaluate("el('#draft-load').click()");
  await b.until("el('#body')?.value==='A 的修改'");
  await b.evaluate(`{
    const send = window.fetch;
    window.offline = true;
    window.fetch = async (url, options) => {
      if (url === '/draft' && window.offline) throw new Error('offline');
      const res = await send(url, options);
      if (url === '/result' && res.ok) throw new Error('lost response');
      return res;
    };
    Storage.prototype.setItem = () => {throw new Error('quota')};
  }`);
  await edit(b, "离线修改");
  await b.until("phase()==='offline'");
  assert.equal(await b.evaluate("el('#draft-sync').innerText.includes('内存')"), true);
  await b.evaluate("window.offline=false;window.dispatchEvent(new Event('online'))");
  await b.until("phase()==='saved'");
  await b.evaluate("el('#confirm').click()");
  await b.until("!el('#composer') && phase()==='saved'");
  await b.evaluate("el('#export').click()");
  const receipt = await session.waitForResult({ timeoutMs: 4000 });
  const result = validateReviewResultAgainstWorkspace(JSON.parse(await readFile(receipt.history_path, "utf8")), workspace);
  assert.equal(result.comments[0].body, "离线修改");
  assert.equal(result.export_revision, 1);
  await a.evaluate("el('#draft-sync').click()");
  await a.until("!!el('#draft-refresh')");
  await a.evaluate("el('#draft-refresh').click()");
  await a.until("!!el('#draft-load') && el('#draft-transfer').innerText.includes('#1')");
  await a.evaluate("el('#draft-load').click()");
  await a.until("phase()==='saved' && !el('#composer')");
  assert.equal(session.cursor, 1);
});
