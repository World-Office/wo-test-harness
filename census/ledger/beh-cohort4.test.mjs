#!/usr/bin/env node
/* L2 BEHAVIORAL probe cohort BEH-COHORT-4: BEH-26 / BEH-27 / BEH-28
 * (census/behavioral-inventory.md) — the fourth LIVE behavioral tier, and the
 * first one driving the LIVE WASM editors (not the retired wysiwyg):
 *
 *   BEH-26  Sheet UI editing      -> sheet-leptos: click a grid cell, open the
 *                                   function-arguments host, TYPE the formula
 *                                   args with real keystrokes, Confirm (commit)
 *                                   -> the engine's computed value is announced,
 *                                   the app's own SERIALIZED xlsx (captured from
 *                                   the real File>Save WOPI PUT) carries the
 *                                   committed formula in the exact target cell,
 *                                   and a reload from those saved bytes keeps it
 *   BEH-27  Slide insert/edit     -> presentation-leptos: add a slide (slide
 *                                   count changes in UI AND in the serialized
 *                                   pptx parts), insert a textbox (a shape part
 *                                   lands in the new slide XML), insert shape +
 *                                   connector; the PICTURE insert tier is probed
 *                                   and its absence is measured, never hidden
 *   BEH-28  Diagram editor edit   -> visio-leptos: clear the page, insert 2
 *                                   shapes, select both, CONNECT them, nudge
 *                                   (move) the selection -> the serialized vsdx
 *                                   parts mutate (BeginShape/EndShape cells =
 *                                   the glued connector; PinX moved), and a
 *                                   reload from the saved bytes preserves the
 *                                   census (boot detail + select-all count)
 *
 * "Serialized result" = the BYTES the app itself puts on the wire: every case
 * boots a server-backed session (?doc_id=...) against a stubbed docserver
 * implemented with Playwright route interception (GET /api/documents/<id>/
 * contents serves the fixture; the File>Save PUT is captured byte-exactly),
 * so assertions run on the app's REAL xlsx/pptx/vsdx serialization — unpacked
 * in-process with a minimal ZIP reader (node:zlib, no new dependencies).
 *
 * Boot recipe = gate/smoke.cjs of each wasm app (python3 http.server on a
 * free port serving the app's trunk dist/, ?doc_id session boot, `.statusbar`
 * ready wait), with beh-cohort1/2/3's honesty contract and per-case FRESH
 * browser contexts. Exit 0 iff the probe RAN and MEASURED cleanly (every case
 * completed and recorded measured{} data) — measured gaps stay pass:false in
 * beh-cohort4.json, reported never hidden; a broken probe exits 1, loud.
 *
 * Writes ledger/beh-cohort4.json.
 *
 * Env: WO_WASM_APPS_DIR (the apps/web/apps dir holding sheet-leptos,
 * presentation-leptos, visio-leptos; default = the on-disk leptos-port
 * checkout).
 */
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const LEDGER_DIR = path.dirname(new URL(import.meta.url).pathname);
const CENSUS_DIR = path.join(LEDGER_DIR, '..');
const OUT = path.join(LEDGER_DIR, 'beh-cohort4.json');

const DEFAULT_APPS_DIR = '/home/weiss/git/World-Office/server-leptos-port/apps/web/apps';
const APPS = {
  sheet: { dir: 'sheet-leptos', fixture: 'sample.xlsx', ready: '2 sheet(s)' },
  slide: { dir: 'presentation-leptos', fixture: 'sample.pptx', ready: '3 slide(s)' },
  visio: { dir: 'visio-leptos', fixture: 'sample.vsdx', ready: '1 page(s), 4 shape(s)' },
};

function resolveAppsDir() {
  const env = process.env.WO_WASM_APPS_DIR;
  if (env) {
    if (!fs.existsSync(path.join(env, 'sheet-leptos', 'dist', 'index.html'))) {
      throw new Error(`WO_WASM_APPS_DIR=${env} has no sheet-leptos/dist/index.html`);
    }
    return { dir: env, source: 'env WO_WASM_APPS_DIR' };
  }
  if (fs.existsSync(path.join(DEFAULT_APPS_DIR, 'sheet-leptos', 'dist', 'index.html'))) {
    return { dir: DEFAULT_APPS_DIR, source: 'on-disk leptos-port checkout' };
  }
  throw new Error('no wasm apps dir found: set WO_WASM_APPS_DIR to apps/web/apps '
    + '(expected ' + DEFAULT_APPS_DIR + ')');
}

const BOOT_SETTLE = 400;   // let the boot status/paint settle after `ready`
const UI_SETTLE = 250;     // leptos re-render settle after a click

function loadPlaywright() {
  const candidates = [path.join(CENSUS_DIR, 'node_modules', 'playwright')];
  try { candidates.push(require.resolve('playwright')); } catch (_) { /* NODE_PATH optional */ }
  const { execSync } = require('node:child_process');
  try { candidates.push(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
  catch (_) { /* global npm optional */ }
  for (const c of candidates) {
    try { return require(c); } catch (_) { /* try next */ }
  }
  throw new Error('playwright not found (census/node_modules, NODE_PATH, nor global npm root)');
}

async function launchChromiumWithRetry(pw, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await pw.chromium.launch({ args: ['--no-sandbox'] });
    } catch (e) {
      lastErr = e;
      if (i < attempts) await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
  throw lastErr;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function startStaticServer(port, dir) {
  return spawn('/usr/bin/python3',
    ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', dir],
    { stdio: ['ignore', 'ignore', 'pipe'] });
}

/* ── minimal ZIP reader (fixture/save bytes are xlsx/pptx/vsdx zips) ───────── */

function unzip(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  let i = b.length - 22;
  while (i >= 0 && b.readUInt32LE(i) !== 0x06054b50) i--;
  if (i < 0) throw new Error('not a zip archive (no EOCD)');
  const count = b.readUInt16LE(i + 10);
  let off = b.readUInt32LE(i + 16);
  const entries = {};
  for (let n = 0; n < count; n++) {
    if (off + 46 > b.length || b.readUInt32LE(off) !== 0x02014b50) break;
    const method = b.readUInt16LE(off + 10);
    const csize = b.readUInt32LE(off + 20);
    const nameLen = b.readUInt16LE(off + 28);
    const extraLen = b.readUInt16LE(off + 30);
    const cmtLen = b.readUInt16LE(off + 32);
    const lho = b.readUInt32LE(off + 42);
    const name = b.slice(off + 46, off + 46 + nameLen).toString('utf8');
    if (lho + 30 > b.length) break;
    const lNameLen = b.readUInt16LE(lho + 26);
    const lExtraLen = b.readUInt16LE(lho + 28);
    const start = lho + 30 + lNameLen + lExtraLen;
    const raw = b.slice(start, start + csize);
    entries[name] = method === 0 ? Buffer.from(raw) : zlib.inflateRawSync(raw);
    off += 46 + nameLen + extraLen + cmtLen;
  }
  return entries;
}

const unescapeXml = (s) => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/* The `<c r="A1" ...>...</c>` cell element of `ref` inside a worksheet xml. */
function cellElement(sheetXml, ref) {
  const m = new RegExp(`<c r="${ref}"([^>]*?)/>|<c r="${ref}"([^>]*)>([\\s\\S]*?)</c>`)
    .exec(sheetXml);
  if (!m) return null;
  if (m[3] === undefined) return { attrs: m[1] || '', inner: '' };
  return { attrs: m[2] || '', inner: m[3] };
}

/* visio page XML -> { [shapeId]: "PinX,PinY" } */
function visioPins(entries) {
  const out = {};
  for (const [name, buf] of Object.entries(entries)) {
    if (!/page\d+\.xml$/.test(name)) continue;
    const xml = buf.toString('utf8');
    for (const m of xml.matchAll(/<Shape ID="([^"]+)"[\s\S]*?<\/Shape>/g)) {
      const px = /<Cell N="PinX" V="([^"]+)"/.exec(m[0]);
      const py = /<Cell N="PinY" V="([^"]+)"/.exec(m[0]);
      if (px) out[m[1]] = `${px[1]},${py ? py[1] : '?'}`;
    }
  }
  return out;
}

/* ── stubbed docserver (Playwright route) + boot ───────────────────────────── */

function docRoute(store) {
  return async (route) => {
    const req = route.request();
    const method = req.method();
    const url = req.url();
    try {
      if (method === 'GET' && /\/contents$/.test(url)) {
        await route.fulfill({ status: 200, body: store.bytes,
          contentType: 'application/octet-stream' });
        return;
      }
      if (method === 'PUT' && /\/contents$/.test(url)) {
        const body = req.postDataBuffer();
        store.bytes = body || Buffer.alloc(0);
        store.puts += 1;
        store.putUrls.push(url);
        await route.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify({ ok: true }) });
        return;
      }
      if (method === 'POST' && /\/api\/documents\/new$/.test(url)) {
        await route.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify({ doc_id: 'probe-new',
            url: '/api/documents/probe-new/contents', name: 'probe' }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ ok: true }) });
    } catch (_) {
      try { await route.abort(); } catch (_) { /* context closed */ }
    }
  };
}

async function bootApp(browser, { port, docId, store, ready, settle = BOOT_SETTLE }) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e).slice(0, 160)));
  await page.route('**/api/documents/**', docRoute(store));
  await page.goto(`http://127.0.0.1:${port}/index.html?doc_id=${docId}`,
    { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(
    (needle) => document.querySelector('.statusbar')?.textContent?.includes(needle),
    ready, { timeout: 30000 },
  );
  await page.waitForTimeout(settle);
  const boot = (await page.textContent('.statusbar')).trim();
  return { ctx, page, errors, boot };
}

const status = (page) => page.textContent('.statusbar').then((s) => s.trim());

async function waitStatusIncludes(page, needle, timeout = 10000) {
  await page.waitForFunction(
    (n) => document.querySelector('.statusbar')?.textContent?.includes(n),
    needle, { timeout },
  );
  return status(page);
}

async function clickTab(page, label) {
  await page.click(`.bar-tab:has-text("${label}")`, { timeout: 5000 });
  await page.waitForTimeout(UI_SETTLE);
}

async function clickCmd(page, id) {
  await page.click(`#${id}`, { timeout: 5000 });
  await page.waitForTimeout(UI_SETTLE);
}

/* ══════════════════════════════ cases ══════════════════════════════ */

const CASES = [
  // ── BEH-26: sheet UI editing (sheet-leptos) ──────────────────────
  {
    id: 'BEH-26a', beh: 'BEH-26', app: 'sheet',
    name: 'click a cell, TYPE an IF() formula through the arguments host, commit -> engine value + serialized xlsx formula + reload keeps it',
    scenario: async (page, env) => {
      // A real grid click first: click-to-select is the sheet's input tier.
      const box = await page.locator('.page canvas').first().boundingBox();
      if (!box) throw new Error('no sheet canvas painted');
      await page.mouse.click(box.x + Math.min(180, box.width * 0.3),
        box.y + Math.min(90, box.height * 0.2));
      await page.waitForTimeout(UI_SETTLE);
      const afterClick = await status(page);
      const clicked = /selected ([A-Z]+\d+)/.exec(afterClick);

      // Open the IF() host on the selected cell and TYPE the arguments.
      await clickTab(page, 'Data');
      await clickCmd(page, 'cmd-func-if');
      await page.waitForSelector('.funcpanel', { timeout: 5000 });
      const targetText = await page.textContent('.fx-target');
      const target = /([A-Z]+\d+)/.exec(targetText || '');
      const args = ['B2>15', '1', '3'];
      for (let i = 0; i < 3; i++) {
        const inp = page.locator('.fx-input').nth(i);
        await inp.fill('');
        await inp.pressSequentially(args[i]);   // REAL keystrokes
      }
      await page.click('#fx-confirm', { timeout: 5000 });
      const commit = await waitStatusIncludes(page, 'funcIf ok');
      const evaluates = /evaluates it to (\S+)/.exec(commit);

      // File > Save: the REAL serialization on the wire (WOPI PUT), captured.
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      const save = await waitStatusIncludes(page, 'saveDocument ok');
      const bytes = env.store.bytes;
      const entries = unzip(bytes);
      const sheetNames = Object.keys(entries).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
      let hit = null;
      for (const n of sheetNames) {
        const xml = entries[n].toString('utf8');
        const cell = cellElement(xml, target[1]);
        if (cell) {
          const f = /<f>([^<]*)<\/f>/.exec(cell.inner);
          const v = /<v>([^<]*)<\/v>/.exec(cell.inner);
          const t = /t="([^"]+)"/.exec(cell.attrs);
          if (f) hit = { part: n, formula: unescapeXml(f[1]), rawV: v ? v[1] : null,
            cellType: t ? t[1] : null };
        }
      }
      // Reload from the SAVED bytes through the app's own boot path.
      const re = await bootApp(env.browser, { port: env.port, docId: env.docId + '-re',
        store: { bytes, puts: 0, putUrls: [] }, ready: env.spec.ready });
      // Click the same cell in the reloaded sheet: the committed formula must be there.
      const reBox = await re.page.locator('.page canvas').first().boundingBox();
      await re.page.mouse.click(reBox.x + Math.min(180, reBox.width * 0.3),
        reBox.y + Math.min(90, reBox.height * 0.2));
      await re.page.waitForTimeout(UI_SETTLE);
      const reClick = await status(re.page);
      await re.ctx.close();

      let cachedValue = null;
      if (hit && hit.rawV != null) {
        const ssXml = entries['xl/sharedStrings.xml'];
        if (hit.cellType === 's' && ssXml) {
          const idx = parseInt(hit.rawV, 10);
          const strings = [...ssXml.toString('utf8').matchAll(/<t[^>]*>([^<]*)<\/t>/g)]
            .map((m) => unescapeXml(m[1]));
          cachedValue = Number.isInteger(idx) ? strings[idx] : null;
        } else cachedValue = hit.rawV;
      }
      return {
        measured: {
          click: clicked ? clicked[1] : afterClick,
          fxTarget: target ? target[1] : targetText,
          typed: args,
          commitStatus: commit, evaluatesTo: evaluates ? evaluates[1] : null,
          saveStatus: save.slice(0, 140), savedBytes: bytes.length, puts: env.store.puts,
          worksheetParts: sheetNames, formulaCell: hit,
          cachedValueKind: cachedValue == null ? 'none'
            : (/^=/.test(cachedValue) ? 'formula-text (not the computed number)'
              : cachedValue),
          reloadCellStatus: reClick,
          pageErrors: env.pageErrors,
        },
        checks: [
          ['a grid click selected a real cell (the sheet input tier)',
            !!clicked, `status=${JSON.stringify(afterClick)}`],
          ['the arguments host targeted the clicked cell', !!target
            && !!clicked && target[1] === clicked[1],
            `fx=${target ? target[1] : targetText} clicked=${clicked ? clicked[1] : null}`],
          ['commit announced the engine COMPUTED VALUE (IF over B2=12: test false -> 3)',
            !!evaluates && evaluates[1] === '3', `status=${JSON.stringify(commit)}`],
          ['save round-tripped the app serialization (PUT captured, status honest)',
            env.store.puts === 1 && /saveDocument ok/.test(save)
            && bytes.length > 0 && !!entries['xl/workbook.xml'],
            `puts=${env.store.puts} bytes=${bytes.length} status=${save.slice(0, 90)}`],
          ['SERIALIZED xlsx carries the committed formula in the exact target cell',
            !!hit && hit.formula === 'IF(B2>15,1,3)',
            `hit=${JSON.stringify(hit)}`],
          ['SERIALIZED xlsx caches the computed value 3 (not the formula text)',
            !!(hit && hit.rawV != null) && cachedValue === '3',
            `cached=${JSON.stringify(cachedValue)}`],
          ['RELOAD from the saved bytes keeps the committed formula in the cell',
            !!target && new RegExp(`selected ${target[1]}`).test(reClick)
              && reClick.includes('IF(B2>15,1,3)'),
            `reload=${JSON.stringify(reClick)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-26b', beh: 'BEH-26', app: 'sheet',
    name: 'TYPE a VLOOKUP() through the host -> evaluates over the fixture table; committed formula serializes into the cell',
    scenario: async (page, env) => {
      await clickTab(page, 'Data');
      await clickCmd(page, 'cmd-vlookup');
      await page.waitForSelector('.funcpanel', { timeout: 5000 });
      const target = /([A-Z]+\d+)/.exec(await page.textContent('.fx-target'));
      const args = ['Pads', 'A2:B6', '2', 'EXACT'];
      for (let i = 0; i < 4; i++) {
        const inp = page.locator('.fx-input').nth(i);
        await inp.fill('');
        await inp.pressSequentially(args[i]);
      }
      await page.click('#fx-confirm', { timeout: 5000 });
      const commit = await waitStatusIncludes(page, 'funcVLookup ok');
      const evaluates = /evaluates it to (\S+)/.exec(commit);
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      const save = await waitStatusIncludes(page, 'saveDocument ok');
      const entries = unzip(env.store.bytes);
      const sheetNames = Object.keys(entries).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
      let hit = null;
      for (const n of sheetNames) {
        const xml = entries[n].toString('utf8');
        const cell = cellElement(xml, target[1]);
        if (cell) {
          const f = /<f>([^<]*)<\/f>/.exec(cell.inner);
          if (f) hit = { part: n, formula: unescapeXml(f[1]) };
        }
      }
      return {
        measured: {
          fxTarget: target ? target[1] : null, typed: args,
          commitStatus: commit.slice(0, 160), evaluatesTo: evaluates ? evaluates[1] : null,
          saveBytes: env.store.bytes.length, puts: env.store.puts,
          formulaCell: hit,
        },
        checks: [
          ['commit announced the engine COMPUTED VALUE (VLOOKUP Pads over A2:B6 -> 7)',
            !!evaluates && evaluates[1] === '7', `status=${JSON.stringify(commit.slice(0, 140))}`],
          ['the typed formula landed in the SERIALIZED xlsx target cell',
            !!hit && hit.formula === 'VLOOKUP(Pads,A2:B6,2,FALSE)',
            `hit=${JSON.stringify(hit)}`],
          ['save PUT captured exactly once (the app real wire serialization)',
            env.store.puts === 1 && env.store.bytes.length > 0, `puts=${env.store.puts}`],
        ],
      };
    },
  },

  // ── BEH-27: slide insert/edit (presentation-leptos) ──────────────
  {
    id: 'BEH-27a', beh: 'BEH-27', app: 'slide',
    name: 'insert a slide -> UI slide list AND serialized pptx parts mutate (sldIdLst + new slide part)',
    scenario: async (page, env) => {
      const rowsBefore = await page.locator('.slide-row').count();
      await clickTab(page, 'Home');
      await clickCmd(page, 'cmd-add-slide');
      const after = await waitStatusIncludes(page, 'addSlide ok');
      const rowsAfter = await page.locator('.slide-row').count();
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      const save = await waitStatusIncludes(page, 'saveDocument ok');
      const entries = unzip(env.store.bytes);
      const pres = entries['ppt/presentation.xml']?.toString('utf8') || '';
      const sldIds = (pres.match(/<p:sldId /g) || []).length;
      const slideParts = Object.keys(entries).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
      const newPart = entries['ppt/slides/slide4.xml'];
      return {
        measured: {
          rowsBefore, addStatus: after.slice(0, 140), rowsAfter,
          saveBytes: env.store.bytes.length, puts: env.store.puts,
          sldIdLstCount: sldIds, slideParts, newSlidePartBytes: newPart ? newPart.length : null,
          saveStatus: save.slice(0, 120),
        },
        checks: [
          ['addSlide moved the status honestly (4 slide(s) now)', /4 slide\(s\) now/.test(after),
            `status=${JSON.stringify(after.slice(0, 120))}`],
          ['the slide LIST follows the deck (3 -> 4 thumbnails)',
            rowsBefore === 3 && rowsAfter === 4, `rows ${rowsBefore} -> ${rowsAfter}`],
          ['SERIALIZED pptx sldIdLst holds 4 slides', sldIds === 4, `sldIdLst=${sldIds}`],
          ['SERIALIZED pptx gained the slide4 part (parts mutate correctly)',
            !!newPart && slideParts.includes('ppt/slides/slide4.xml'),
            `parts=${JSON.stringify(slideParts)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-27b', beh: 'BEH-27', app: 'slide',
    name: 'insert a TEXTBOX on a fresh slide -> the serialized slide part gains the shape',
    scenario: async (page, env) => {
      await clickTab(page, 'Home');
      await clickCmd(page, 'cmd-add-slide');           // current slide becomes the new #4
      await waitStatusIncludes(page, 'addSlide ok');
      await clickTab(page, 'Insert');
      await clickCmd(page, 'cmd-insert-textbox');
      const after = await waitStatusIncludes(page, 'insertTextBox ok');
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      const save = await waitStatusIncludes(page, 'saveDocument ok');
      const entries = unzip(env.store.bytes);
      const slide4 = entries['ppt/slides/slide4.xml']?.toString('utf8') || '';
      const spCount = (slide4.match(/<p:sp>/g) || []).length;
      const hasTextBox = slide4.includes('name="TextBox"');
      return {
        measured: {
          insertStatus: after.slice(0, 140), saveBytes: env.store.bytes.length,
          slide4SpCount: spCount, slide4HasTextBoxShape: hasTextBox,
          slide4Bytes: slide4.length, saveStatus: save.slice(0, 120),
        },
        checks: [
          ['insertTextBox answered honestly', /insertTextBox ok/.test(after),
            `status=${JSON.stringify(after.slice(0, 120))}`],
          ['the new slide part serializes a shape', spCount >= 1, `p:sp count=${spCount}`],
          ['SERIALIZED slide4.xml carries the TEXTBOX shape', hasTextBox,
            `slide4 bytes=${slide4.length} hasTextBox=${hasTextBox}`],
        ],
      };
    },
  },
  {
    id: 'BEH-27c', beh: 'BEH-27', app: 'slide',
    name: 'insert shape + connector mutate the slide parts; the PICTURE insert tier is probed and its absence measured (honest gap)',
    scenario: async (page, env) => {
      const fixtureSp = (() => {
        try {
          const xml = unzip(env.fixtureBytes)['ppt/slides/slide1.xml']?.toString('utf8') || '';
          return (xml.match(/<p:sp>/g) || []).length;
        } catch (_) { return -1; }
      })();
      await clickTab(page, 'Insert');
      const insertButtons = await page.$$eval('.bar-controls button',
        (els) => els.map((e) => ({ id: e.id, label: e.title || e.textContent })));
      await clickCmd(page, 'cmd-insert-shape');
      const shapeStatus = await waitStatusIncludes(page, 'insertShape ok');
      await clickCmd(page, 'cmd-insert-connector');
      const connStatus = await waitStatusIncludes(page, 'insertConnectorStraight ok');
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      await waitStatusIncludes(page, 'saveDocument ok');
      const entries = unzip(env.store.bytes);
      const slide1 = entries['ppt/slides/slide1.xml']?.toString('utf8') || '';
      const spAfter = (slide1.match(/<p:sp>/g) || []).length;
      const cxnAfter = (slide1.match(/<p:cxnSp>/g) || []).length;
      const pictureControls = insertButtons.filter((b) =>
        /picture|image|photo/i.test(b.label));
      return {
        measured: {
          insertTabControls: insertButtons,
          shapeStatus: shapeStatus.slice(0, 120), connectorStatus: connStatus.slice(0, 120),
          slide1SpBefore: fixtureSp, slide1SpAfter: spAfter, slide1CxnSpAfter: cxnAfter,
          pictureInsertControls: pictureControls,
          pictureInsertPresent: pictureControls.length > 0,
        },
        checks: [
          ['insertShape + insertConnectorStraight both answered honestly',
            /insertShape ok/.test(shapeStatus) && /insertConnectorStraight ok/.test(connStatus),
            `shape=${JSON.stringify(shapeStatus.slice(0, 90))} conn=${JSON.stringify(connStatus.slice(0, 90))}`],
          ['SERIALIZED slide1.xml gained the inserted shapes (parts mutate: p:sp shape + p:cxnSp connector)',
            fixtureSp >= 0 && spAfter === fixtureSp + 1 && cxnAfter === 1,
            `p:sp ${fixtureSp} -> ${spAfter}, p:cxnSp -> ${cxnAfter}`],
          ['PICTURE insert is available on the Insert tab (OO insert-picture parity)',
            pictureControls.length > 0,
            `insert controls=${JSON.stringify(insertButtons.map((b) => b.label))}`],
        ],
      };
    },
  },

  // ── BEH-28: diagram editor editing (visio-leptos) ────────────────
  {
    id: 'BEH-28a', beh: 'BEH-28', app: 'visio',
    name: 'clear page, insert 2 shapes, CONNECT them, MOVE the selection -> vsdx parts mutate (connector cells + PinX)',
    scenario: async (page, env) => {
      // Baseline serialization of the booted fixture (4 shapes).
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      await waitStatusIncludes(page, 'saveDocument ok');
      const baseline = Buffer.from(env.store.bytes);
      const baselinePins = visioPins(unzip(baseline));

      // Shape tier: clear the page, then insert exactly two shapes.
      await clickTab(page, 'Home');
      await clickCmd(page, 'cmd-select-all');
      const selAll1 = await status(page);
      await clickCmd(page, 'cmd-delete');
      const delStatus = await waitStatusIncludes(page, 'shape(s) removed');
      await clickCmd(page, 'cmd-insert-rectangle');
      const ins1 = await waitStatusIncludes(page, 'insertRectangle ok');
      await clickCmd(page, 'cmd-insert-ellipse');
      const ins2 = await waitStatusIncludes(page, 'insertEllipse ok');
      const id1 = /#(\d+)/.exec(ins1);
      const id2 = /#(\d+)/.exec(ins2);
      // Mid serialization: the two inserted shapes at their insert position.
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      await waitStatusIncludes(page, 'saveDocument ok');
      const mid = Buffer.from(env.store.bytes);
      const midPins = visioPins(unzip(mid));

      // Connect tier: exactly the two new shapes, then connect.
      await clickTab(page, 'Home');
      await clickCmd(page, 'cmd-select-all');
      const selAll2 = await status(page);
      await clickCmd(page, 'cmd-connect');
      const connect = await waitStatusIncludes(page, 'connectShapes ok');

      // Move tier: nudge the (still 2-shape) selection.
      await clickCmd(page, 'cmd-move');
      const move = await waitStatusIncludes(page, 'moveShape ok');

      // The final serialization: parts must have mutated.
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      await waitStatusIncludes(page, 'saveDocument ok');
      const final = Buffer.from(env.store.bytes);
      const entries = unzip(final);
      const pageXml = Object.keys(entries).find((n) => /page\d+\.xml$/.test(n));
      const xml = entries[pageXml] ? entries[pageXml].toString('utf8') : '';
      const finalPins = visioPins(entries);
      const begin = /<Cell N="BeginShape" V="([^"]+)"/.exec(xml);
      const end = /<Cell N="EndShape" V="([^"]+)"/.exec(xml);
      // The nudge moved the whole selection: every shape present in BOTH the
      // mid and the final serialization that changed position was moved.
      const pinDelta = Object.keys(finalPins)
        .filter((id) => midPins[id] != null)
        .map((id) => ({ id, before: midPins[id], after: finalPins[id] }))
        .filter((p) => p.before !== p.after);
      return {
        measured: {
          baselineShapes: Object.keys(baselinePins).length,
          selectAll1: selAll1.slice(0, 90), deleteStatus: delStatus.slice(0, 120),
          insert1: ins1.slice(0, 120), insert2: ins2.slice(0, 120),
          id1: id1 ? id1[1] : null, id2: id2 ? id2[1] : null,
          midShapeCount: Object.keys(midPins).length,
          selectAll2: selAll2.slice(0, 90), connectStatus: connect.slice(0, 140),
          moveStatus: move.slice(0, 160),
          pageXmlPart: pageXml, finalShapeCount: Object.keys(finalPins).length,
          beginShape: begin ? begin[1] : null, endShape: end ? end[1] : null,
          pinDelta, bytesChanged: !baseline.equals(final),
        },
        checks: [
          ['delete cleared the fixture page (parts tier starts clean)',
            /\d+ shape\(s\) removed/.test(delStatus), `status=${JSON.stringify(delStatus.slice(0, 100))}`],
          ['two inserts reported NEW shape ids', !!id1 && !!id2 && id1[1] !== id2[1],
            `ids=${id1 && id1[1]},${id2 && id2[1]}`],
          ['connect selected EXACTLY the 2 inserted shapes and glued them',
            /2 shape\(s\) selected/.test(selAll2) && /connectShapes ok/.test(connect)
              && /\d+ connectors on the page/.test(connect),
            `sel=${JSON.stringify(selAll2.slice(0, 60))} conn=${JSON.stringify(connect.slice(0, 100))}`],
          ['SERIALIZED vsdx carries the connector (BeginShape/EndShape on the inserted ids)',
            !!begin && !!end && !!id1 && !!id2 && begin[1] === id1[1] && end[1] === id2[1],
            `begin=${begin && begin[1]} end=${end && end[1]} want=${id1 && id1[1]}->${id2 && id2[1]}`],
          ['MOVE landed in the serialization (PinX/PinY of BOTH selected shapes changed mid-save -> final-save)',
            pinDelta.length === 2 && id1 && id2
              && pinDelta.some((p) => p.id === id1[1]) && pinDelta.some((p) => p.id === id2[1]),
            `delta=${JSON.stringify(pinDelta)}`],
          ['the saved vsdx bytes mutated vs the baseline (serialization follows the edits)',
            !baseline.equals(final),
            `baseline=${baseline.length}B final=${final.length}B`],
        ],
      };
    },
  },
  {
    id: 'BEH-28b', beh: 'BEH-28', app: 'visio',
    name: 'RELOAD from the saved bytes preserves the edited diagram census (boot detail + select-all count + connector cells re-serialize)',
    scenario: async (page, env) => {
      // Build the "saved document" first: same edit flow as BEH-28a, compactly.
      await clickTab(page, 'Home');
      await clickCmd(page, 'cmd-select-all');
      await clickCmd(page, 'cmd-delete');
      await waitStatusIncludes(page, 'shape(s) removed');
      await clickCmd(page, 'cmd-insert-rectangle');
      await waitStatusIncludes(page, 'insertRectangle ok');
      await clickCmd(page, 'cmd-insert-ellipse');
      await waitStatusIncludes(page, 'insertEllipse ok');
      await clickCmd(page, 'cmd-select-all');
      await clickCmd(page, 'cmd-connect');
      await waitStatusIncludes(page, 'connectShapes ok');
      await clickTab(page, 'File');
      await clickCmd(page, 'cmd-save');
      await waitStatusIncludes(page, 'saveDocument ok');
      const saved = Buffer.from(env.store.bytes);
      const savedShapes = Object.keys(visioPins(unzip(saved))).length;

      // RELOAD: a fresh context whose docserver serves the SAVED bytes.
      const reStore = { bytes: saved, puts: 0, putUrls: [] };
      const re = await bootApp(env.browser, { port: env.port, docId: env.docId + '-re',
        store: reStore, ready: 'ready' });
      const bootDetail = (await re.page.textContent('.statusbar')).trim();
      await clickTab(re.page, 'Home');
      await clickCmd(re.page, 'cmd-select-all');
      const reSel = await status(re.page);
      const reCount = /(\d+) shape\(s\) selected/.exec(reSel);
      // And the reloaded document re-serializes the connector cells (persistence).
      await clickTab(re.page, 'File');
      await clickCmd(re.page, 'cmd-save');
      await waitStatusIncludes(re.page, 'saveDocument ok');
      const resavedXml = Object.entries(unzip(reStore.bytes))
        .filter(([n]) => /page\d+\.xml$/.test(n))
        .map(([, b]) => b.toString('utf8')).join('');
      const reBegin = /<Cell N="BeginShape" V="([^"]+)"/.exec(resavedXml);
      const reEnd = /<Cell N="EndShape" V="([^"]+)"/.exec(resavedXml);
      await re.ctx.close();
      return {
        measured: {
          savedShapeCellCount: savedShapes, reloadBoot: bootDetail.slice(0, 120),
          reloadSelectAll: reSel.slice(0, 90),
          reselectedCount: reCount ? Number(reCount[1]) : null,
          reloadResaveHasConnectorCells: !!(reBegin && reEnd),
          begin: reBegin ? reBegin[1] : null, end: reEnd ? reEnd[1] : null,
        },
        checks: [
          ['the app boots the SAVED bytes as a real document', /ready/.test(bootDetail),
            `boot=${JSON.stringify(bootDetail)}`],
          ['RELOADED selection census matches the saved serialization (shapes survive)',
            !!reCount && reCount[1] === String(savedShapes),
            `selectAll=${JSON.stringify(reSel.slice(0, 70))} savedShapeCells=${savedShapes}`],
          ['the CONNECTOR survives reload + re-serialize (BeginShape/EndShape again)',
            !!(reBegin && reEnd), `begin=${reBegin && reBegin[1]} end=${reEnd && reEnd[1]}`],
        ],
      };
    },
  },
];

/* ══════════════════════════════ runner ══════════════════════════════ */

(async () => {
  const out = {
    probe: 'ledger/beh-cohort4.test.mjs',
    feature: 'behavior.cohort-4',
    beh_rows: ['BEH-26', 'BEH-27', 'BEH-28'],
    asserts_on: "the LIVE wasm editors' own serialized bytes (xlsx/pptx/vsdx captured from the real File>Save WOPI PUT via Playwright route interception, unpacked with node:zlib) + .statusbar/UI state (func host, slide list, selection counts)",
    honesty: 'exit 0 = ran and measured cleanly; pass:false cases are measured gaps (e.g. BEH-27 picture insert), reported in this JSON — never hidden; broken probes exit 1',
    apps_dir: null, apps_source: null,
    cases: [], ok: false, error: null,
    // NOTE: intentionally NO timestamp here — every field is deterministic so
    // re-running the probe rewrites this file byte-identically (replay-safe:
    // a gate re-run in a merged checkout never dirties the tree).
  };

  const apps = resolveAppsDir();
  out.apps_dir = apps.dir;
  out.apps_source = apps.source;

  const servers = [];
  let browserRef = null;
  try {
    const ports = {};
    const fixtureBytes = {};
    for (const [key, spec] of Object.entries(APPS)) {
      const dist = path.join(apps.dir, spec.dir, 'dist');
      const fixture = path.join(dist, spec.fixture);
      if (!fs.existsSync(fixture)) throw new Error(`missing fixture ${fixture}`);
      fixtureBytes[key] = fs.readFileSync(fixture);
      const port = await freePort();
      ports[key] = port;
      servers.push({ key, proc: startStaticServer(port, dist) });
    }
    await new Promise((r) => setTimeout(r, 500));

    browserRef = await launchChromiumWithRetry(loadPlaywright());

    for (const c of CASES) {
      const spec = APPS[c.app];
      const port = ports[c.app];
      const docId = `beh4-${c.id.toLowerCase()}`;
      const store = { bytes: fixtureBytes[c.app], puts: 0, putUrls: [] };
      const rec = { id: c.id, beh: c.beh, app: spec.dir, name: c.name,
        pass: false, result: null, measured: {}, checks: [], error: null };
      let mainCtx = null;
      try {
        const booted = await bootApp(browserRef, { port, docId, store, ready: spec.ready });
        mainCtx = booted.ctx;
        const env = { port, docId, store, spec, fixtureBytes: fixtureBytes[c.app],
          browser: browserRef, pageErrors: booted.errors };
        const r = await c.scenario(booted.page, env);
        rec.measured = r.measured || {};
        rec.checks = (r.checks || []).map(([name, ok, detail]) => (
          { name, ok: !!ok, detail: String(detail).slice(0, 220) }));
        rec.pass = rec.checks.length > 0 && rec.checks.every((k) => k.ok);
        rec.result = rec.pass ? 'pass' : 'measured-gap';
        if (!Object.keys(rec.measured).length) rec.measured = { note: 'no measurement recorded' };
        if (booted.errors.length) rec.measured.pageErrors = booted.errors;
        await mainCtx.close();
        mainCtx = null;
      } catch (e) {
        rec.error = String(e && e.message || e).slice(0, 300);
        rec.result = 'broken (could not measure)';
        rec.measured = { note: 'case did not complete: ' + rec.error };
        if (mainCtx) { try { await mainCtx.close(); } catch (_) { /* best effort */ } }
      }
      out.cases.push(rec);
      console.log(`  ${rec.pass ? 'ok  ' : (rec.error ? 'BROKEN' : 'GAP  ')} ${c.id} [${c.beh}/${c.app}] ${c.name}`
        + (rec.error ? ' — ' + rec.error : '')
        + (rec.pass ? '' : ' — ' + rec.checks.filter((k) => !k.ok)
          .map((k) => k.name + ' (' + k.detail + ')').join('; ')));
    }
    // HONEST MEASUREMENT contract: green = ran + measured, not all-passed.
    out.ok = out.cases.every((c) => !c.error && c.checks.length > 0);
    out.passed = out.cases.filter((c) => c.pass).length;
    out.measuredGaps = out.cases.filter((c) => !c.pass && !c.error)
      .map((c) => `${c.id}:${c.checks.filter((k) => !k.ok).length} failed checks`);
  } catch (e) {
    out.error = String(e && e.message || e).slice(0, 300);
  } finally {
    try { if (browserRef) await browserRef.close(); } catch (_) { /* best effort */ }
    for (const s of servers) { try { s.proc.kill('SIGTERM'); } catch (_) { /* best effort */ } }
  }

  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  const passed = out.cases.filter((c) => c.pass).length;
  const gaps = out.cases.filter((c) => !c.pass && !c.error).map((c) => c.id).join(',') || 'none';
  const summary = `beh-cohort4: ran=${out.ok} pass=${passed}/${out.cases.length}`
    + ` measuredGaps=[${gaps}] beh=[${out.beh_rows.join(',')}] apps=${apps.source}`;
  console.log(summary);
  process.exit(out.ok && !out.error ? 0 : 1);
})();
