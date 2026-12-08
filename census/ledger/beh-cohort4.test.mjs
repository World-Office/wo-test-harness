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
 * WORD TIER — beh-33..36, the DIALOG-LEVEL L2 behavior tier for word. Cohorts
 * 1-3 measured the retired wysiwyg and fx-wo proves only the CONTROL level of
 * the live react word editor ("the click opens a dialog"); this tier drives
 * the LIVE react editor's dialog/panel surfaces the way a user does — open
 * via the real ribbon route, exercise the FIELDS with real keystrokes, APPLY,
 * and assert the landed effect on the app's own serialized DOCX (File >
 * Download as DOCX, the react editor's serialization on the wire) plus the
 * dialog surface itself (fields, counters, statusbar mirrors):
 *
 *   beh-33  Find & replace dialog apply -> .de-findreplace-panel: query a
 *           word that IS in the doc, Enter (find next), measure the match
 *           counter AND the engine's world-office:search-state events, then
 *           Replace-all and measure the doc mutation in the exported DOCX
 *   beh-34  Document language dialog apply -> .de-doc-lang-dialog (9
 *           languages): OK must close + mirror the choice on the statusbar
 *           language label AND carry it into the exported DOCX; Cancel must
 *           leave the applied language untouched
 *   beh-35  Comments dialog-level flow -> Collaboration > Add comment opens
 *           .de-comments-panel (textarea + Add); type a body, measure whether
 *           Add is enabled with a non-empty body and whether a comment lands
 *           (panel badge + serialized DOCX comment part)
 *   beh-36  Track-changes dialog-level flow -> Collaboration > Track changes
 *           toggle, then TYPE with tracking on: measure whether the insertions
 *           become tracked revisions in the serialized DOCX (w:ins/w:del) and
 *           whether a review/accept surface appears
 *
 * Measured truth is recorded per check; a failing check is a MEASURED GAP
 * (pass:false, result:'measured-gap') reported in beh-cohort4.json — never
 * hidden, never skipped. Each measured case prints a `PASS:` line (the probe
 * ran and measured; the gap counts ride along); a case that cannot be
 * measured prints `FAIL:` and fails the probe, loud.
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
 * checkout); WO_REACT_EDITOR_DIR / WO_DOCSERVER_BIN / SERVER_DIR (the live
 * react word editor dist + the wo-docserver binary serving it; defaults =
 * the on-disk World-Office server checkout, i.e. census/run-react-rig.sh's
 * rig, staged to a tempdir — the rig's own checkout is never touched).
 */
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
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

/* ══════════════ WORD TIER (beh-33..36): live react editor dialogs ══════════════
 *
 * Boot = census/run-react-rig.sh's recipe, staged to a tempdir so the rig's
 * own checkout is never touched: copy documenteditor-react/dist -> <tmp>/word,
 * then spawn the REAL wo-docserver on a free port (EDITOR_UI_DIR=<tmp>,
 * DEMO_DOC_PATH=census/rig/demo.docx, JWT_SECRET=rig-secret) and wait for
 * /word/ to serve 200. Assertions ride on the editor's own serialized DOCX
 * (File > Download as DOCX — the react editor's serialization on the wire,
 * word/document.xml unpacked in-process with the SAME minimal ZIP reader the
 * wasm tier uses) plus the dialog surfaces themselves. */

const REACT_EDITOR_RELPATH = 'apps/web/apps/documenteditor-react';
const HISTORICAL_REACT_DIR = '/home/weiss/git/World-Office/server/' + REACT_EDITOR_RELPATH;
const WO_SERVER_ROOT = '/home/weiss/git/World-Office/server';
const WORD_BOOT_MS = 4000;    // react + wasm renderer boot + demo doc load
const WORD_TYPE_DELAY = 20;   // ms per keystroke (trusted typing)
const WORD_SETTLE = 900;      // post-apply settle before reading state

function resolveReactEditorDir() {
  const env = process.env.WO_REACT_EDITOR_DIR;
  if (env) {
    if (!fs.existsSync(path.join(env, 'dist', 'index.html'))) {
      throw new Error(`WO_REACT_EDITOR_DIR=${env} has no dist/index.html`);
    }
    return { dir: env, source: 'env WO_REACT_EDITOR_DIR' };
  }
  if (fs.existsSync(path.join(HISTORICAL_REACT_DIR, 'dist', 'index.html'))) {
    return { dir: HISTORICAL_REACT_DIR, source: 'on-disk World-Office server checkout' };
  }
  throw new Error('no react word editor found: set WO_REACT_EDITOR_DIR to '
    + 'documenteditor-react (expected ' + HISTORICAL_REACT_DIR + ')');
}

function resolveDocserverBin() {
  const candidates = [];
  if (process.env.WO_DOCSERVER_BIN) candidates.push({ bin: process.env.WO_DOCSERVER_BIN, src: 'env WO_DOCSERVER_BIN' });
  const roots = [process.env.SERVER_DIR, WO_SERVER_ROOT].filter(Boolean);
  for (const root of roots) {
    for (const kind of ['debug', 'release']) {
      candidates.push({ bin: path.join(root, 'target', kind, 'wo-docserver'), src: `on-disk ${path.basename(root)} ${kind} build` });
    }
  }
  for (const c of candidates) {
    try { fs.accessSync(c.bin, fs.constants.X_OK); return c; } catch (_) { /* next */ }
  }
  throw new Error('no wo-docserver binary found (WO_DOCSERVER_BIN, SERVER_DIR/target/{debug,release}, '
    + WO_SERVER_ROOT + '/target/{debug,release})');
}

function stageReactEditor(appDir) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-beh4-word-'));
  fs.cpSync(path.join(appDir, 'dist'), path.join(tmp, 'word'), { recursive: true });
  return tmp;
}

function startDocserver(bin, stageDir, port, demoDocx) {
  return spawn(bin, [], {
    stdio: ['ignore', 'ignore', 'pipe'],
    env: {
      ...process.env,
      EDITOR_UI_DIR: stageDir,
      DEMO_DOC_PATH: demoDocx,
      JWT_SECRET: 'rig-secret',
      DOCSERVER_HOST: '127.0.0.1',
      DOCSERVER_PORT: String(port),
    },
  });
}

async function waitHttpOk(url, timeoutMs = 45000) {
  const t0 = Date.now();
  let lastErr = 'no attempt';
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
      if (res.ok) return;
      lastErr = 'HTTP ' + res.status;
    } catch (e) { lastErr = String(e && e.message || e).slice(0, 80); }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('react rig never came up at ' + url + ' (' + lastErr + ')');
}

/* Fresh react-editor session: per-case context (no state bleed) with the
 * engine's world-office:search-state events captured from page init. */
async function openWordEditor(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errors = [];
  ctx.addInitScript(() => {
    window.__WO_SEARCH_EVENTS = [];
    window.addEventListener('world-office:search-state', (e) => {
      const d = (e && e.detail) || {};
      window.__WO_SEARCH_EVENTS.push({
        query: d.query == null ? null : String(d.query),
        matches: d.matches == null ? null : Number(d.matches),
        currentIndex: d.currentIndex == null ? null : Number(d.currentIndex),
      });
    });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForSelector('#toolbar', { timeout: 25000 });
  await page.waitForTimeout(WORD_BOOT_MS);
  return { ctx, page, errors };
}

/* Ribbon controls are real elements with stable ids; a trusted locator click
 * first, DOM click fallback (same contract as census-react-word.cjs). */
async function wordClick(page, id) {
  try {
    await page.locator('#' + id).click({ timeout: 2500 });
    return 'real';
  } catch (_) {
    return page.evaluate((i) => {
      const el = document.getElementById(i);
      if (!el) return 'missing';
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      el.click();
      return 'dom';
    }, id);
  }
}

async function wordTab(page, labelRe) {
  await page.evaluate((src) => {
    const rx = new RegExp(src, 'i');
    const el = [...document.querySelectorAll('[role=tab]')].find((t) => rx.test((t.textContent || '').trim()));
    if (el) el.click();
  }, labelRe);
  await page.waitForTimeout(WORD_SETTLE);
}

/* Deterministic seed: click into the canvas, Ctrl+A, type over everything —
 * the serialized doc then IS the seed (plus whatever select-all leaves). */
async function seedWordDoc(page, text) {
  const canvas = await page.$('canvas');
  if (!canvas) throw new Error('no document canvas painted');
  await canvas.click({ position: { x: 300, y: 150 } });
  await page.waitForTimeout(400);
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(300);
  await page.keyboard.type(text, { delay: WORD_TYPE_DELAY });
  await page.waitForTimeout(WORD_SETTLE);
}

/* The react editor's serialization on the wire: File > Download as DOCX,
 * word/document.xml unpacked in-process (DOM-click recipe from react-e2e:
 * panel buttons are hover-gated for real clicks, DOM click always works).
 * The File control is a plain toolbar BUTTON in this build (not [role=tab]),
 * and the panel auto-closes once the download lands — a leftover panel is
 * closed best-effort so later ribbon routes stay reachable. */
async function wordSerialize(page, tag) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-beh4-xml-'));
  const to = path.join(dir, `${tag}.docx`);
  await page.evaluate(() => {
    const fileBtn = [...document.querySelectorAll('#toolbar button')]
      .find((x) => /^file$/i.test((x.textContent || '').trim()))
      || [...document.querySelectorAll('[role=tab]')]
        .find((e) => /file/i.test(e.textContent || ''));
    if (!fileBtn) throw new Error('no File control in the toolbar');
    fileBtn.click();
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.de-file-menu-panel button, .de-file-menu-panel [role=menuitem]')]
      .find((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().toLowerCase().startsWith('download'));
    if (!btn) throw new Error('File menu: no Download entry');
    btn.click();
  });
  await page.waitForTimeout(1200);
  const dlPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.de-file-menu-format-btn')]
      .find((b) => b.textContent.trim() === 'DOCX');
    if (!btn) throw new Error('File menu: no DOCX format button');
    btn.click();
  });
  const dl = await dlPromise;
  await dl.saveAs(to);
  const entries = unzip(fs.readFileSync(to));
  const xmlBuf = entries['word/document.xml'];
  if (!xmlBuf) throw new Error('exported docx carries no word/document.xml');
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* tmp */ }
  const xml = xmlBuf.toString('utf8');
  const text = (xml.match(/<w:t[^>]*>([^<]*)<\/w:t>/g) || [])
    .map((m) => m.replace(/<[^>]+>/g, '')).join('');
  // best-effort: a File view left open must not block the next ribbon route
  await page.evaluate(() => {
    const panel = [...document.querySelectorAll('.de-file-menu-panel')]
      .filter((e) => e.offsetWidth || e.offsetHeight || e.getClientRects().length).length;
    if (!panel) return;
    const fileBtn = [...document.querySelectorAll('#toolbar button')]
      .find((x) => /^file$/i.test((x.textContent || '').trim()));
    if (fileBtn) fileBtn.click();
  });
  await page.waitForTimeout(500);
  return { xml, text };
}

async function statusbarText(page) {
  return page.evaluate(() =>
    (document.querySelector('.de-statusbar') || {}).textContent);
}

const WORD_SEED = 'alpha beta gamma delta epsilon';

/* The react app can mount several instances of a surface (side strip + float);
 * every dialog-level interaction below addresses the VISIBLE one only and
 * fires the same DOM clicks the real handlers are wired on. */
async function waitWordSurface(page, sel, timeoutMs = 6000) {
  await page.waitForFunction(
    (s) => [...document.querySelectorAll(s)]
      .some((e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length)),
    sel, { timeout: timeoutMs },
  );
}

async function wordSurface(page, sel, fn) {
  return page.evaluate(({ sel, fnBody }) => {
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const roots = [...document.querySelectorAll(sel)].filter(vis);
    const root = roots[roots.length - 1];
    if (!root) return { missing: true };
    return new Function('root', fnBody)(root);
  }, { sel, fnBody: fn });
}

const WORD_CASES = [
  // ── beh-33: find & replace dialog apply ────────────────────────────
  {
    id: 'BEH-33a', beh: 'beh-33', name: 'find & replace panel: query a word in the doc, find-next, Replace-all -> match counter + engine search-state + doc mutation',
    scenario: async (page) => {
      await seedWordDoc(page, WORD_SEED);
      const route = await wordClick(page, 'btn-find');
      await waitWordSurface(page, '.de-findreplace-panel');
      const panel0 = await wordSurface(page, '.de-findreplace-panel', `{
        const findInput = !!root.querySelector('input');
        const buttons = [...root.querySelectorAll('button')].map((b) => b.title).filter(Boolean);
        const counter = (root.textContent.match(/(No matches|\\d+ of \\d+)/) || [])[1] || null;
        return { findInput, buttons, counter };
      }`);

      // REAL query: focus the find input of the visible panel, type a word in the doc.
      await wordSurface(page, '.de-findreplace-panel', `{ (root.querySelector('input') || {}).focus(); }`);
      await page.keyboard.type('beta', { delay: WORD_TYPE_DELAY });
      await page.waitForTimeout(WORD_SETTLE);
      const counterAfterQuery = await wordSurface(page, '.de-findreplace-panel', `{
        return (root.textContent.match(/(No matches|\\d+ of \\d+)/) || [])[1] || null;
      }`);
      const searchEvents = await page.evaluate(() => window.__WO_SEARCH_EVENTS || []);
      // find-next via the panel's own key contract (Enter = findNext)
      await page.keyboard.press('Enter');
      await page.waitForTimeout(WORD_SETTLE);

      // replace mode + Replace-all with real keystrokes
      await wordSurface(page, '.de-findreplace-panel', `{
        const b = [...root.querySelectorAll('button')].find((x) => x.title === 'Toggle replace');
        if (b) b.click();
      }`);
      await page.waitForTimeout(500);
      const replaceUi = await wordSurface(page, '.de-findreplace-panel', `{
        return {
          inputs: [...root.querySelectorAll('input')].map((i) => i.placeholder),
          buttons: [...root.querySelectorAll('button')].map((b) => b.title).filter(Boolean),
        };
      }`);
      await wordSurface(page, '.de-findreplace-panel', `{
        const inputs = [...root.querySelectorAll('input')];
        const target = inputs.find((i) => /Replace with/.test(i.placeholder)) || inputs[1];
        if (target) target.focus();
      }`);
      await page.keyboard.type('BETA', { delay: WORD_TYPE_DELAY });
      await page.waitForTimeout(300);
      await wordSurface(page, '.de-findreplace-panel', `{
        const b = [...root.querySelectorAll('button')].find((x) => x.title === 'Replace all matches');
        if (b) b.click();
      }`);
      await page.waitForTimeout(1500);
      const after = await wordSerialize(page, 'beh33');
      const text = after.text.replace(/\s+/g, ' ');

      return {
        measured: {
          route, panel0, counterAfterQuery,
          searchEvents: searchEvents.slice(0, 6),
          replaceUi,
          docTextAfterReplaceAll: text.slice(0, 160),
        },
        checks: [
          ['find panel opens via the ribbon route (find input + prev/next/toggle/close)',
            panel0 && panel0.findInput && panel0.buttons.length >= 4,
            `buttons=${JSON.stringify(panel0 && panel0.buttons)}`],
          ['querying a word PRESENT in the doc reports matches (counter / engine search-state)',
            /^\d+ of \d+$/.test(counterAfterQuery || '') || (searchEvents.some((e) => e.query === 'beta' && e.matches > 0)),
            `counter=${JSON.stringify(counterAfterQuery)} searchEvents=${JSON.stringify(searchEvents.slice(0, 3))}`],
          ['replace mode exposes the replace field + Replace current/all controls',
            replaceUi && replaceUi.inputs.some((p) => /Replace with/.test(p)) && replaceUi.buttons.some((t) => /Replace all/.test(t)),
            `ui=${JSON.stringify(replaceUi)}`],
          ['Replace-all rewrites the document (serialized DOCX carries BETA)',
            text.includes('BETA'),
            `docText=${JSON.stringify(text.slice(0, 120))}`],
        ],
      };
    },
  },

  // ── beh-34: document language dialog apply ─────────────────────────
  {
    id: 'BEH-34a', beh: 'beh-34', name: 'document language dialog: Cancel applies nothing; OK applies (statusbar mirror) and should serialize',
    scenario: async (page) => {
      await seedWordDoc(page, WORD_SEED);
      await wordTab(page, '^Home');
      const dlgGone = async () => {
        const r = await wordSurface(page, '.de-doc-lang-dialog', `return 'open';`);
        return !!(r && r.missing);   // wordSurface returns 'open' if a visible dialog exists
      };
      const route = await wordClick(page, 'btn-set-document-language');
      await waitWordSurface(page, '.de-doc-lang-dialog');
      const dlg0 = await wordSurface(page, '.de-doc-lang-dialog', `{
        const sel = root.querySelector('select');
        return {
          select: !!sel,
          options: sel ? [...sel.options].map((o) => o.value) : [],
          value: sel ? sel.value : null,
          buttons: [...root.querySelectorAll('button')].map((b) => (b.textContent || '').trim()),
        };
      }`);
      const pick = (lang) => wordSurface(page, '.de-doc-lang-dialog', `{
        const sel = root.querySelector('select');
        sel.value = '${lang}';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }`);
      const dlgButton = (label) => wordSurface(page, '.de-doc-lang-dialog', `{
        const b = [...root.querySelectorAll('button')]
          .find((x) => (x.textContent || '').trim().toLowerCase() === '${label}');
        if (!b) return 'missing';
        b.click();
        return 'clicked';
      }`);

      // CANCEL first (pristine en-US baseline): pick Spanish, Cancel -> nothing applied.
      await pick('es-ES');
      await page.waitForTimeout(300);
      const cancelClick = await dlgButton('cancel');
      await page.waitForTimeout(WORD_SETTLE);
      const statusbarAfterCancel = await statusbarText(page);
      const cancelClosed = await dlgGone();
      const cancelAppliedNothing = /\(United States\)/.test(statusbarAfterCancel || '')
        && !/Spanish/.test(statusbarAfterCancel || '');

      // OK path: fr-FR must close the dialog AND mirror on the statusbar label.
      await wordClick(page, 'btn-set-document-language');
      await waitWordSurface(page, '.de-doc-lang-dialog');
      await pick('fr-FR');
      await page.waitForTimeout(300);
      const okClick = await dlgButton('ok');
      await page.waitForTimeout(WORD_SETTLE);
      const statusbarAfterOk = await statusbarText(page);
      const okClosed = await dlgGone();
      const okMirrored = /French/.test(statusbarAfterOk || '');

      // Serialization: the applied document language should ride in the DOCX.
      const ser = await wordSerialize(page, 'beh34');
      const langInXml = (ser.xml.match(/<w:lang[^>]*>/g) || []).join(' ');

      return {
        measured: {
          route, dlg0, cancelClick, cancelClosed,
          statusbarAfterCancel: (statusbarAfterCancel || '').replace(/\s+/g, ' ').slice(0, 120),
          okClick, okClosed,
          statusbarAfterOk: (statusbarAfterOk || '').replace(/\s+/g, ' ').slice(0, 120),
          langInXml: langInXml || null,
        },
        checks: [
          ['dialog opens via the ribbon route with the language select + Cancel/OK',
            dlg0 && dlg0.select && dlg0.options.includes('fr-FR') && dlg0.buttons.includes('OK') && dlg0.buttons.includes('Cancel'),
            `options=${JSON.stringify(dlg0 && dlg0.options)} buttons=${JSON.stringify(dlg0 && dlg0.buttons)}`],
          ['Cancel closes the dialog without applying the picked language (en-US baseline intact)',
            cancelClosed && cancelAppliedNothing,
            `closed=${cancelClosed} statusbar=${JSON.stringify((statusbarAfterCancel || '').slice(0, 80))}`],
          ['OK applies: dialog closes and the statusbar language label mirrors the choice',
            okClosed && okMirrored,
            `closed=${okClosed} statusbar=${JSON.stringify((statusbarAfterOk || '').slice(0, 80))}`],
          ['applied language survives the serialized DOCX (w:lang carries fr-FR)',
            /fr-FR/.test(langInXml),
            `w:lang=${JSON.stringify(langInXml.slice(0, 120))}`],
        ],
      };
    },
  },

  // ── beh-35: comments dialog-level flow ─────────────────────────────
  {
    id: 'BEH-35a', beh: 'beh-35', name: 'comments panel: open via the ribbon route, type a body, Add Comment must be actionable and land a comment',
    scenario: async (page) => {
      await seedWordDoc(page, WORD_SEED);
      await wordTab(page, 'Collab');
      const route = await wordClick(page, 'btn-add-comment');
      await waitWordSurface(page, '.de-comments-panel');
      const panel0 = await wordSurface(page, '.de-comments-panel', `{
        const ta = root.querySelector('textarea');
        const add = [...root.querySelectorAll('button')]
          .find((b) => /add comment/i.test(b.textContent || ''));
        return {
          textarea: !!ta,
          placeholder: ta ? ta.placeholder : null,
          addBtn: !!add,
          addDisabledEmpty: add ? add.disabled : null,
          badge: (root.textContent.match(/Open comments \\(\\d+\\)|Close comments/) || [])[0] || null,
        };
      }`);

      await wordSurface(page, '.de-comments-panel', `{ (root.querySelector('textarea') || {}).focus(); }`);
      await page.keyboard.type('Review this behavior', { delay: WORD_TYPE_DELAY });
      await page.waitForTimeout(300);
      const typed = await wordSurface(page, '.de-comments-panel', `{
        const ta = root.querySelector('textarea');
        const add = [...root.querySelectorAll('button')]
          .find((b) => /add comment/i.test(b.textContent || ''));
        return { body: ta ? ta.value : null, addDisabledWithBody: add ? add.disabled : null };
      }`);

      // The Add contract, measured: click it and observe whether a comment lands.
      await wordSurface(page, '.de-comments-panel', `{
        const add = [...root.querySelectorAll('button')]
          .find((b) => /add comment/i.test(b.textContent || ''));
        if (add) add.click();
      }`);
      await page.waitForTimeout(WORD_SETTLE);
      const after = await wordSurface(page, '.de-comments-panel', `{
        const badge = (root.textContent.match(/Open comments \\((\\d+)\\)/) || [])[1] || null;
        return {
          badgeCount: badge,
          noCommentsYet: /No comments yet/.test(root.textContent || ''),
          text: (root.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 160),
        };
      }`);
      const toggleBadge = await page.evaluate(() => {
        const t = [...document.querySelectorAll('button')]
          .filter((e) => e.offsetWidth || e.offsetHeight || e.getClientRects().length)
          .map((e) => e.getAttribute('title') || '')
          .find((x) => /Open comments \(\d+\)|Close comments/.test(x));
        return t ? t.trim() : null;
      });
      const ser = await wordSerialize(page, 'beh35');

      return {
        measured: {
          route, panel0, typed, after, toggleBadge,
          docText: ser.text.replace(/\s+/g, ' ').slice(0, 120),
          commentXml: /commentsExtended|w:comment /i.test(ser.xml),
        },
        checks: [
          ['Add-comment panel opens via the ribbon route (textarea + Add button)',
            panel0 && panel0.textarea && panel0.addBtn,
            `placeholder=${JSON.stringify(panel0 && panel0.placeholder)} addBtn=${panel0 && panel0.addBtn}`],
          ['the body field accepts real typed text',
            typed && typed.body === 'Review this behavior',
            `body=${JSON.stringify(typed && typed.body)}`],
          ['Add Comment is actionable with a non-empty body (not hard-disabled)',
            typed && typed.body === 'Review this behavior' && typed.addDisabledWithBody === false,
            `addDisabledWithBody=${JSON.stringify(typed && typed.addDisabledWithBody)}`],
          ['a comment lands: the comments count grows above the pristine zero',
            after && after.noCommentsYet === false
              && /Open comments \([1-9]/.test(toggleBadge || ''),
            `toggleBadge=${JSON.stringify(toggleBadge)} panel=${JSON.stringify(after && after.text)}`],
        ],
      };
    },
  },

  // ── beh-36: track-changes dialog-level flow ────────────────────────
  {
    id: 'BEH-36a', beh: 'beh-36', name: 'track changes: toggle on, TYPE with tracking on -> insertions must become tracked revisions and a review surface must appear',
    scenario: async (page) => {
      await seedWordDoc(page, WORD_SEED);
      const before = await wordSerialize(page, 'beh36before');
      await wordTab(page, 'Collab');
      const toggle = await wordClick(page, 'btn-track-changes');
      await page.waitForTimeout(WORD_SETTLE);
      const toggleSurface = await page.evaluate(() => {
        const el = document.getElementById('btn-track-changes');
        if (!el) return null;
        const boundToggle = [...document.querySelectorAll('.track-changes-toggle,[class*="track-changes-toggle"]')]
          .some((e) => e.offsetWidth || e.offsetHeight || e.getClientRects().length);
        return {
          ariaPressed: el.getAttribute('aria-pressed'),
          cls: String(el.className),
          boundToggle,
        };
      });

      // TYPE with tracking on: click back into the doc, go to the end, type.
      const canvas = await page.$('canvas');
      await canvas.click({ position: { x: 400, y: 152 } });
      await page.waitForTimeout(400);
      await page.keyboard.press('Control+End');
      await page.waitForTimeout(300);
      await page.keyboard.type(' tracked word', { delay: WORD_TYPE_DELAY });
      await page.waitForTimeout(WORD_SETTLE);

      const after = await wordSerialize(page, 'beh36after');
      const insDel = (after.xml.match(/<w:(ins|del)[^>]*>/g) || []).join(' ');
      const review = await page.evaluate(() => ({
        trackPanel: [...document.querySelectorAll('[class*=track-changes-panel]')]
          .some((e) => e.offsetWidth || e.offsetHeight || e.getClientRects().length),
        acceptReject: [...document.querySelectorAll('button')]
          .filter((b) => /^(Accept|Reject)/i.test((b.textContent || '').trim()) && b.offsetParent !== null)
          .map((b) => (b.textContent || '').trim()),
      }));

      return {
        measured: {
          seedDocText: before.text.replace(/\s+/g, ' ').slice(0, 120),
          toggle, toggleSurface,
          docTextAfterType: after.text.replace(/\s+/g, ' ').slice(0, 140),
          insDelXml: insDel || null,
          review,
        },
        checks: [
          ['tracking toggle is clickable via the ribbon route and exposes bound state (aria-pressed / toggle surface)',
            toggle !== 'missing' && toggleSurface !== null
              && (toggleSurface.ariaPressed !== null || toggleSurface.boundToggle),
            `route=${toggle} surface=${JSON.stringify(toggleSurface)}`],
          ['typed text lands in the serialized DOCX',
            /tracked word/.test(after.text),
            `docText=${JSON.stringify(after.text.slice(0, 120))}`],
          ['insertions typed with tracking ON become tracked revisions (w:ins/w:del)',
            /<w:(ins|del)/.test(insDel),
            `insDel=${JSON.stringify(insDel.slice(0, 120)) || 'NONE'}`],
          ['a review surface with accept/reject appears for the tracked revisions',
            review.trackPanel || (review.acceptReject.length > 0 && /<w:(ins|del)/.test(insDel)),
            `review=${JSON.stringify(review)} insDel=${JSON.stringify(insDel.slice(0, 60)) || 'NONE'}`],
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
    beh_rows_word: ['beh-33', 'beh-34', 'beh-35', 'beh-36'],
    asserts_on: "the LIVE wasm editors' own serialized bytes (xlsx/pptx/vsdx captured from the real File>Save WOPI PUT via Playwright route interception, unpacked with node:zlib) + .statusbar/UI state (func host, slide list, selection counts); the WORD tier asserts the live react editor's dialog-level behavior — panel/dialog fields, engine search-state events, statusbar mirrors, and the app's own serialized DOCX (File > Download as DOCX, word/document.xml)",
    honesty: 'exit 0 = ran and measured cleanly; pass:false cases are measured gaps (e.g. BEH-27 picture insert, beh-33 find-replace), reported in this JSON — never hidden; broken probes exit 1. Every measured case prints a PASS: line (gaps ride along in the line); unmeasurable cases print FAIL:.',
    apps_dir: null, apps_source: null,
    word_editor_dir: null, word_editor_source: null, docserver_source: null,
    fixtures: null, wasm_error: null, word_error: null,
    cases: [], ok: false, error: null,
    // NOTE: intentionally NO timestamp here — every field is deterministic so
    // re-running the probe rewrites this file byte-identically (replay-safe:
    // a gate re-run in a merged checkout never dirties the tree).
  };

  const TIER = process.env.WO_BEH4_TIER === 'word' || process.env.WO_BEH4_TIER === 'wasm'
    ? process.env.WO_BEH4_TIER : 'both';   // debugging helper; the gate runs both

  const apps = TIER === 'word' ? null : resolveAppsDir();
  if (apps) { out.apps_dir = apps.dir; out.apps_source = apps.source; }
  const wordEditor = TIER === 'wasm' ? null : resolveReactEditorDir();
  if (wordEditor) out.word_editor_dir = wordEditor.dir;
  if (wordEditor) out.word_editor_source = wordEditor.source;
  const docserver = TIER === 'wasm' ? null : resolveDocserverBin();
  if (docserver) out.docserver_source = docserver.src;

  const servers = [];
  let browserRef = null;
  try {
    browserRef = await launchChromiumWithRetry(loadPlaywright());

    /* ── WASM tier (BEH-26/27/28). Tier-isolated: an environment regression
     * here is recorded loudly as wasm_error and must not take the word tier
     * down with it (and vice versa). ── */
    if (TIER !== 'word') {
      try {
        const ports = {};
        const fixtureBytes = {};
        out.fixtures = {};
        for (const [key, spec] of Object.entries(APPS)) {
          const dist = path.join(apps.dir, spec.dir, 'dist');
          const fixtureCandidates = [
            path.join(dist, spec.fixture),
            path.join(apps.dir, spec.dir, 'tests', 'fixture', spec.fixture),
          ];
          const fixture = fixtureCandidates.find((p) => fs.existsSync(p));
          if (!fixture) {
            throw new Error(`missing fixture for ${spec.dir} (looked in `
              + fixtureCandidates.join(' and ') + ')');
          }
          out.fixtures[key] = fixture.startsWith(dist) ? 'dist' : 'tests/fixture';
          fixtureBytes[key] = fs.readFileSync(fixture);
          const port = await freePort();
          ports[key] = port;
          servers.push({ key, proc: startStaticServer(port, dist) });
        }
        await new Promise((r) => setTimeout(r, 500));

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
      } catch (e) {
        out.wasm_error = String(e && e.message || e).slice(0, 300);
        console.log(`FAIL: wasm tier could not run (recorded, word tier continues) — ${out.wasm_error}`);
      }
    }

    /* ── WORD TIER (beh-33..36): live react editor dialog-level probes ── */
    if (TIER !== 'wasm') {
      try {
        const demoDocx = path.join(CENSUS_DIR, 'rig', 'demo.docx');
        if (!fs.existsSync(demoDocx)) throw new Error('missing demo doc ' + demoDocx);
        const stage = stageReactEditor(wordEditor.dir);
        const wordPort = await freePort();
        const wordProc = startDocserver(docserver.bin, stage, wordPort, demoDocx);
        const wordUrl = `http://127.0.0.1:${wordPort}/word/`;
        servers.push({ key: 'word', proc: wordProc });
        try {
          await waitHttpOk(wordUrl);
          for (const c of WORD_CASES) {
            const rec = { id: c.id, beh: c.beh, app: 'documenteditor-react (word)', name: c.name,
              pass: false, result: null, measured: {}, checks: [], error: null };
            let wctx = null;
            try {
              const booted = await openWordEditor(browserRef, wordUrl);
              wctx = booted.ctx;
              const r = await c.scenario(booted.page, { errors: booted.errors });
              rec.measured = r.measured || {};
              rec.checks = (r.checks || []).map(([name, ok, detail]) => (
                { name, ok: !!ok, detail: String(detail).slice(0, 220) }));
              rec.pass = rec.checks.length > 0 && rec.checks.every((k) => k.ok);
              rec.result = rec.pass ? 'pass' : 'measured-gap';
              if (!Object.keys(rec.measured).length) rec.measured = { note: 'no measurement recorded' };
              if (booted.errors.length) rec.measured.pageErrors = booted.errors;
              await wctx.close();
              wctx = null;
            } catch (e) {
              rec.error = String(e && e.message || e).slice(0, 300);
              rec.result = 'broken (could not measure)';
              rec.measured = { note: 'case did not complete: ' + rec.error };
              if (wctx) { try { await wctx.close(); } catch (_) { /* best effort */ } }
            }
            out.cases.push(rec);
            // WORD tier prints the PASS/FAIL contract line per case: PASS = the
            // probe ran and MEASURED the behavior (gap counts ride along); FAIL =
            // unmeasurable (probe broken), loud.
            const gapChecks = rec.checks.filter((k) => !k.ok);
            console.log(`${rec.error ? 'FAIL' : 'PASS'}: ${c.id} [${c.beh}] ${rec.pass ? 'pass' : 'measured'} `
              + `${rec.checks.filter((k) => k.ok).length}/${rec.checks.length} checks — ${c.name}`
              + (rec.error ? ' — ' + rec.error : '')
              + (rec.pass || rec.error ? '' : ' — gaps: ' + gapChecks
                .map((k) => k.name + ' (' + k.detail + ')').join('; ')));
          }
        } finally {
          try { if (wordProc && wordProc.kill) wordProc.kill('SIGTERM'); } catch (_) { /* best effort */ }
          try { fs.rmSync(stage, { recursive: true, force: true }); } catch (_) { /* best effort */ }
        }
      } catch (e) {
        out.word_error = String(e && e.message || e).slice(0, 300);
        console.log(`FAIL: word tier could not run (recorded) — ${out.word_error}`);
      }
    }

    // HONEST MEASUREMENT contract: green = ran + measured, not all-passed.
    out.ok = out.cases.every((c) => !c.error && c.checks.length > 0)
      && !out.wasm_error && !out.word_error;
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
  const wordCases = out.cases.filter((c) => String(c.beh || '').startsWith('beh-'));
  const wordGaps = wordCases.filter((c) => !c.pass && !c.error).map((c) => c.id).join(',') || 'none';
  const gaps = out.cases.filter((c) => !c.pass && !c.error).map((c) => c.id).join(',') || 'none';
  const verdict = out.ok && !out.error ? 'PASS' : 'FAIL';
  const summary = `${verdict}: beh-cohort4 ran=${out.ok} pass=${passed}/${out.cases.length}`
    + ` (word ${wordCases.filter((c) => !c.error).length}/${wordCases.length} measured,`
    + ` wordGaps=[${wordGaps}])`
    + ` measuredGaps=[${gaps}] beh=[${out.beh_rows.join(',')},${out.beh_rows_word.join(',')}]`
    + ` apps=${apps ? apps.source : 'skipped (WO_BEH4_TIER=word)'}`
    + ` word=${wordEditor ? wordEditor.source : 'skipped (WO_BEH4_TIER=wasm)'}`
    + (out.wasm_error ? ` WASM_ERROR=[${out.wasm_error}]` : '')
    + (out.word_error ? ` WORD_ERROR=[${out.word_error}]` : '');
  console.log(summary);
  process.exit(out.ok && !out.error ? 0 : 1);
})();
