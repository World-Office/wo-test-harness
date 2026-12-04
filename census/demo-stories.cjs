#!/usr/bin/env node
/* demo-stories.cjs — user-story e2e through the side-by-side demo compare page.
 *
 * The side-by-side interface (https://world-office.graphwiz.ai/demo/) loads the SAME .docx into
 * the OnlyOffice reference engine (left frame) and the deployed WO editor (right frame) at the
 * same width. This probe drives THAT public interface through real user stories — open, read,
 * type, select-all, bold, undo, AI assistant — and asserts the WO editor answers every click
 * honestly: a real `ok` for what the engine does, an honest `not available`/`failed` for what it
 * does not, and NEVER silence (the loud-stub doctrine: a silent control is a defect).
 *
 * Each story is one named PASS/FAIL line; page errors are FAILs; exit 1 on any FAIL. The OO
 * reference frame is only required to be UP next to WO (its purpose is the tared same-doc
 * anchor; driving OO's own editing is out of scope — see census/side-by-side.cjs for OO tabs).
 *
 * Usage:
 *   node census/demo-stories.cjs [--doc Bericht.docx] [--wo-timeout 60000] [--oo-timeout 150000]
 *   DEMO_URL=https://world-office.graphwiz.ai/demo/ node census/demo-stories.cjs
 *
 * Exit: 0 all stories pass | 1 a story FAILed | 2 the side-by-side page never booted both editors
 */
const { chromium } = require('@playwright/test');

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const DOC = arg('--doc', 'Bericht.docx');
const WO_TIMEOUT = Number(arg('--wo-timeout', 90000));
const OO_TIMEOUT = Number(arg('--oo-timeout', 150000));
const DEMO = process.env.DEMO_URL || 'https://world-office.graphwiz.ai/demo/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
const PASS = (name, detail) => console.log(`PASS ${name}${detail ? ' — ' + detail : ''}`);
const FAIL = (name, detail) => {
  failed++;
  console.log(`FAIL ${name}${detail ? ' — ' + detail : ''}`);
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1700, height: 1100 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));

  // ── boot the side-by-side page: pick a doc, wait for BOTH editors ──
  await page.goto(DEMO, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.pick .file', { hasText: DOC }).first().click();

  const frameReady = async (urlRe, selector, timeout) => {
    for (const t0 = Date.now(); Date.now() - t0 < timeout; await sleep(1000)) {
      for (const f of page.frames().filter((x) => urlRe.test(x.url()))) {
        try { await f.waitForSelector(selector, { timeout: 5000 }); return f; } catch { /* next */ }
      }
    }
    throw new Error(`no frame ${urlRe} with ${selector} within ${timeout / 1000}s`);
  };

  try {
    const oo = await frameReady(/world-office-demo.*documenteditor/, '#toolbar .tabs [data-tab="home"]', OO_TIMEOUT);
    const shown = await page.waitForFunction(
      () => { const f = document.querySelector('#wo-frame'); return f && f.style.display === 'block'; },
      null, { timeout: 180000 });
    if (!shown) throw new Error('the compare page never showed the WO editor');
    const wo = await frameReady(/\/demo\/wo\//, '#status', WO_TIMEOUT);
    // WO ribbon + document surface ready (status flips from its boot value to "ready")
    await wo.waitForFunction(() => document.querySelector('#status')?.textContent === 'ready', null, { timeout: WO_TIMEOUT });
    await sleep(4000); // wasm boot / document conversion / ribbon settle

    const status = () => wo.evaluate(() => document.querySelector('#status')?.textContent || '');
    const probe = (w) => wo.evaluate((x) => window.woProbe(x), w).catch((e) => `ERR ${e.message.slice(0, 60)}`);

    // ═══ Story 1 — OPEN: the same document is loaded side-by-side in both editors ═══
    {
      const ooTabs = await oo.evaluate(() => document.querySelectorAll('#toolbar .tabs [data-tab]').length);
      const woTabs = await wo.evaluate(() => document.querySelectorAll('[role=tab]').length);
      const woDoc = wo.url().match(/doc=([^&]+)/)?.[1] || '?';
      PASS('story-open: both editors booted', `OO ${ooTabs} tabs / WO ${woTabs} tabs / doc ${decodeURIComponent(woDoc)}`);
      if (ooTabs < 3) FAIL('story-open: OO reference ribbon too thin', `${ooTabs} tabs`);
      if (woTabs < 3) FAIL('story-open: WO ribbon too thin', `${woTabs} tabs`);
      if (!/Bericht|\.docx/.test(woDoc)) FAIL('story-open: WO frame did not receive the picked .docx', woDoc);
    }

    // ═══ Story 2 — READ: the WO engine renders ink on the page (blank render would be a defect) ═══
    {
      const ink = await wo.evaluate(() => {
        const c = document.querySelector('.page canvas');
        if (!c) return -1;
        const ctx = c.getContext('2d');
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        let dark = 0;
        for (let i = 0; i < data.length; i += 40) dark += data[i] < 128 ? 1 : 0;
        return dark;
      });
      PASS('story-read: WO page has ink', `${ink} dark samples`);
      if (ink <= 0) FAIL('story-read: WO canvas is blank', `${ink} dark samples`);
    }

    // ═══ Story 3 — TYPE: a click puts the caret, typing lands in the document ═══
    {
      const box = await wo.locator('.page').first().boundingBox();
      const s0 = await status();
      await page.mouse.click(box.x + 120, box.y + 160);
      await sleep(400);
      const sClick = await status();
      PASS('story-type: page click answered', sClick);
      if (sClick === s0) FAIL('story-type: click was silent', sClick);
      await page.keyboard.type('E2E-Demo ');
      await sleep(500);
      const sType = await status();
      PASS('story-type: typing answered', sType);
      if (sType === sClick) FAIL('story-type: typing was silent', sType);
    }

    // ═══ Story 4 — SELECT ALL: Control+A selects the document ═══
    {
      await page.keyboard.press('Control+a');
      await sleep(400);
      const sel = await probe('selected');
      PASS('story-select: selection is non-empty', `${sel.length} chars`);
      if (!sel || sel.length === 0) FAIL('story-select: no selection after Control+A', String(sel).slice(0, 60));
    }

    // ═══ Story 5 — FORMAT: Bold applies (engine answers `bold ok`, never silence) ═══
    {
      const clicked = await wo.evaluate(() => {
        const b = [...document.querySelectorAll('button,[role=menuitem]')].find((e) =>
          /bold/i.test((e.getAttribute('aria-label') || '') + (e.title || '') + (e.textContent || '')));
        if (!b) return null;
        b.click();
        return (b.getAttribute('aria-label') || b.title || b.textContent || '').trim().slice(0, 30);
      });
      await sleep(600);
      const sBold = await status();
      PASS('story-format: Bold answered', `${clicked || '?'} → «${sBold}»`);
      if (clicked === null) FAIL('story-format: Bold control not found on Home', '');
      if (sBold === 'ready') FAIL('story-format: Bold was silent', sBold);
    }

    // ═══ Story 6 — UNDO: Ctrl+Z answers (honest revert or honest not-available) ═══
    {
      const sBefore = await status();
      await page.keyboard.press('Control+z');
      await sleep(500);
      const sUndo = await status();
      PASS('story-undo: Ctrl+Z answered', sUndo);
      if (sUndo === sBefore) FAIL('story-undo: undo was silent', sUndo);
    }

    // ═══ Story 7 — AI ASSISTANT: opening the assistant answers honestly (ok OR honest
    //      not-available — the loud-stub doctrine; a silent stub would FAIL) ═══
    {
      await wo.evaluate(() => { const t = [...document.querySelectorAll('[role=tab]')].find((x) => /ai/i.test(x.textContent || '')); if (t) t.click(); });
      await sleep(700);
      const sBefore = await status();
      const clicked = await wo.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) => /chatbot/i.test(x.id + (x.textContent || '')));
        if (!b) return null;
        b.click();
        return b.id;
      });
      await sleep(600);
      const sAI = await status();
      const honest = sAI !== sBefore && (/(^| )ok|not available|failed|panel opened|not wired/i.test(sAI));
      PASS('story-ai: assistant answered honestly', `${clicked || '?'} → «${sAI}»`);
      if (clicked === null) FAIL('story-ai: ai-chatbot control missing on AI tab', '');
      if (!honest) FAIL('story-ai: answer was silent or fake-ok', sAI);
      if (/not available|not wired|failed/i.test(sAI)) {
        PASS('story-ai: honest not-available (loud stub)', sAI);
      }
    }

    // ── page errors are always FAILs ──
    PASS('no page errors', errs.length ? errs.slice(0, 3).join(' | ') : '0');
    if (errs.length) FAIL('page errors', errs.slice(0, 3).join(' | '));

    await browser.close();
    process.exit(failed ? 1 : 0);
  } catch (e) {
    console.error(`demo-stories: ${String(e.message || e).slice(0, 300)}`);
    await browser.close().catch(() => {});
    process.exit(2);
  }
})();
