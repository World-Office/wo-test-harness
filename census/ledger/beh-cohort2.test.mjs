#!/usr/bin/env node
/* L2 BEHAVIORAL probe cohort BEH-COHORT-2: BEH-01 / BEH-05 / BEH-06 / BEH-07 /
 * BEH-08 / BEH-10 / BEH-18 (census/behavioral-inventory.md) — the second
 * LIVE-input behavioral tier. Same contract as BEH-COHORT-1, more input
 * surfaces: plain typing, Tab semantics, selection, clipboard, undo/redo,
 * autocorrect and reflow-on-mutation.
 *
 * Drives the RUNNING vanilla wysiwyg editor the way a user does (real,
 * trusted key/mouse events via Playwright -> CDP) and asserts the resulting
 * document state is CORRECT — not merely that the editor exists:
 *
 *   BEH-01  plain typing      -> text inserted at the caret, caret advances,
 *                                serialization (`__WO_FLAT_HTML__`) updates
 *   BEH-05  Tab semantics     -> BODY (indent OR declared divergence — the
 *                                probe records which is implemented), TABLE
 *                                (next cell + row-wrap), DIALOG (focus move)
 *   BEH-06  selection         -> mouse drag across an inline boundary,
 *                                Shift+Arrows, Ctrl+A across block+table,
 *                                triple-click paragraph select
 *   BEH-07  clipboard         -> internal copy/cut/paste (formatting kept),
 *                                plain-text paste (no elements), paste-special
 *                                Ctrl+Shift+V keep-text-only (format stripped)
 *   BEH-08  undo/redo         -> type/format then Ctrl+Z / Ctrl+Y restores the
 *                                EXACT prior serialized state
 *   BEH-10  autocorrect       -> quote->smart-quote, `--`->en dash, bare URL
 *                                (substitution fires OR loud no-op, recorded)
 *   BEH-18  reflow on mutation-> typing above a page boundary recomputes the
 *                                `.wo-page` sheet grid (count grows or content
 *                                moves down), text stays ON sheets
 *
 * Assertions go on the SERIALIZED document — window.__WO_FLAT_HTML__() (the
 * editor's single serialization point: save payload, offline queue, export)
 * parsed into blocks — plus live-DOM placement/selection where relevant.
 *
 * This probe is an HONEST MEASUREMENT: it exits 0 iff it RAN and MEASURED
 * cleanly (every case completed and recorded its measured{} data), NOT iff
 * every behavior passed. Gaps land in beh-cohort2.json as
 * pass:false / result:"measured-gap" — reported, never hidden, never faked.
 * A crash, a boot failure or a case that could not even take its measurement
 * is `broken`, exits 1, and is loud.
 *
 * Boot recipe = ledger/beh-cohort1.test.mjs = ledger/link-dialog-l4.test.mjs:
 * editor dir resolution (env -> historical -> preserved legacy/
 * wysiwyg-python-editor git archive -> snapshot), python3 http.server on a
 * free port, stubbed fetch seeding GET /api/documents/<id>/html. Each case
 * gets a FRESH context (no state bleed; localStorage cleared so autocorrect
 * runs on its default config). Keypress recipe: click #editor, then
 * ed.focus() FIRST, then a collapsed Range on the seed text node, then
 * page.keyboard.press IMMEDIATELY (no awaits in between — the editor's async
 * re-sync decays ranges onto detached nodes). Wait REFLOW_SETTLE for
 * scheduleReflow's 600ms debounce before reading state.
 *
 * Writes ledger/beh-cohort2.json.
 *
 * Env: WO_EDITOR_DIR (explicit editor dir override).
 */
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const LEDGER_DIR = path.dirname(new URL(import.meta.url).pathname);
const CENSUS_DIR = path.join(LEDGER_DIR, '..');
const OUT = path.join(LEDGER_DIR, 'beh-cohort2.json');

const EDITOR_RELPATH = 'apps/web/apps/documenteditor-wysiwyg';
const HISTORICAL_EDITOR_DIR
  = '/home/weiss/git/World-Office/server/' + EDITOR_RELPATH;
const SNAPSHOT_EDITOR_DIRS = [
  '/home/weiss/git/wo-server-fleet/' + EDITOR_RELPATH,
];
const PRESERVED_SOURCES = [
  { repo: '/home/weiss/git/World-Office/server',
    refs: ['legacy/wysiwyg-python-editor', 'origin/legacy/wysiwyg-python-editor',
           'codeberg/legacy/wysiwyg-python-editor'] },
  { repo: '/home/weiss/git/wo-server-fleet',
    refs: ['8ff58b9f4dd8db0613396e10a675d11958f659ed'] },
];

function hasEditorIndex(dir) {
  try { return fs.statSync(path.join(dir, 'index.html')).isFile(); } catch (_) { return false; }
}

function extractPreservedEditor() {
  for (const src of PRESERVED_SOURCES) {
    for (const ref of src.refs) {
      try {
        const commit = execFileSync('git', ['-C', src.repo, 'rev-parse', ref],
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        const tar = execFileSync('git', ['-C', src.repo, 'archive', commit, '--', EDITOR_RELPATH],
          { maxBuffer: 512 * 1024 * 1024 });
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-beh2-editor-'));
        execFileSync('tar', ['-x', '-C', tmp], { input: tar, stdio: ['pipe', 'ignore', 'ignore'] });
        const dir = path.join(tmp, EDITOR_RELPATH);
        if (hasEditorIndex(dir)) {
          return { dir, root: tmp,
            source: `preserved git archive ${path.basename(src.repo)} ${ref}@${commit.slice(0, 9)}` };
        }
        fs.rmSync(tmp, { recursive: true, force: true });
      } catch (_) { /* try next ref/repo */ }
    }
  }
  return null;
}

function resolveEditorDir() {
  const env = process.env.WO_EDITOR_DIR;
  if (env) {
    if (!hasEditorIndex(env)) throw new Error(`WO_EDITOR_DIR=${env} has no index.html — not an editor dir`);
    return { dir: env, source: 'env WO_EDITOR_DIR' };
  }
  if (hasEditorIndex(HISTORICAL_EDITOR_DIR)) {
    return { dir: HISTORICAL_EDITOR_DIR, source: 'on-disk historical checkout' };
  }
  const extracted = extractPreservedEditor();
  if (extracted) return extracted;
  for (const dir of SNAPSHOT_EDITOR_DIRS) {
    if (hasEditorIndex(dir)) {
      console.error(`beh-cohort2: WARNING measuring stale snapshot checkout ${dir} `
        + '(preserved legacy/wysiwyg-python-editor ref unavailable) — artifact records the source');
      return { dir, source: 'on-disk snapshot checkout (stale)' };
    }
  }
  throw new Error('no editor dir found: WO_EDITOR_DIR unset, historical checkout missing ('
    + HISTORICAL_EDITOR_DIR + '), no preserved legacy/wysiwyg-python-editor ref extractable, '
    + 'no snapshot checkout (not in ' + SNAPSHOT_EDITOR_DIRS.join(', ') + ')');
}

const BOOT_MS = 2500;        // editor async re-sync after load
const REFLOW_SETTLE = 800;   // scheduleReflow debounce is 600ms
const CLIP_SETTLE = 400;     // clipboard round-trip / async pasteTextOnly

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

function stubInit(ctx) {
  localStorage.clear();
  window.__COLLAB__ = false;
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = (init && init.method) || 'GET';
    if (method === 'GET' && url.includes('/api/documents/') && url.includes('/html')) {
      return Promise.resolve(new Response(JSON.stringify({ html: ctx.seed, name: 'demo.docx' }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      }));
    }
    return Promise.resolve(new Response(JSON.stringify({ ok: true }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
  };
  navigator.sendBeacon = () => true;
}

const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/* In-page: snapshot the SERIALIZED document (__WO_FLAT_HTML__ parsed into
 * blocks) + live-DOM placement (sheets, selection, focus). */
async function snapshot(page) {
  return page.evaluate(() => {
    const ed = document.getElementById('editor');
    const flat = typeof window.__WO_FLAT_HTML__ === 'function'
      ? window.__WO_FLAT_HTML__()
      : ed.innerHTML;
    const parsed = new DOMParser().parseFromString(flat, 'text/html');
    const kids = [...parsed.body.children].filter((el) => el.tagName !== 'BR');
    const blocks = kids.map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length > 0);
    const rawBlocks = kids.map((el) => el.textContent || '');
    const offSheet = [];
    const bareRootText = [];
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (!(n.textContent || '').trim()) continue;
      if (!n.parentElement.closest('.wo-page')) offSheet.push(n.textContent.trim().slice(0, 60));
      if (n.parentElement === ed) bareRootText.push(n.textContent.trim().slice(0, 60));
    }
    const sel = window.getSelection();
    const anc = sel && sel.anchorNode;
    const anchorCell = anc ? (anc.nodeType === 1
      ? (anc.closest ? anc.closest('td, th') : null)
      : (anc.parentElement ? anc.parentElement.closest('td, th') : null)) : null;
    const selection = sel ? {
      text: sel.toString(),
      rangeCount: sel.rangeCount,
      isCollapsed: sel.isCollapsed,
      anchorOffset: sel.anchorOffset,
      focusOffset: sel.focusOffset,
      anchorTag: anc ? (anc.nodeType === 1 ? anc.tagName
        : (anc.parentElement ? anc.parentElement.tagName : null)) : null,
      anchorCellText: anchorCell ? anchorCell.textContent : null,
      anchorCellIndex: anchorCell
        ? [...anchorCell.closest('tr').cells].indexOf(anchorCell) : null,
    } : null;
    const activeEl = document.activeElement ? {
      id: document.activeElement.id || null,
      tag: document.activeElement.tagName,
      inDialog: !!(document.activeElement.closest
        && document.activeElement.closest('[id$="-dialog"], .dialog-overlay, .insert-pop')),
    } : null;
    const pages = [...ed.querySelectorAll('.wo-page')];
    return {
      flat,
      hasBr: /<br\b/i.test(flat),
      blocks,
      rawBlocks,
      offSheet,
      bareRootText,
      sheets: pages.length,
      selection,
      activeEl,
      anchorCount: parsed.body.querySelectorAll('a').length,
      boldCount: parsed.body.querySelectorAll('strong, b').length,
      emCount: parsed.body.querySelectorAll('em, i').length,
      editorAlive: !!ed && ed.children.length > 0,
    };
  });
}

/* In-page: focus FIRST, then place the caret / selection. The caller must
 * do its keyboard/mouse input immediately after this resolves.
 * spec:
 *   {p, offset}            p-th <p>, offset inside its first text node
 *   {cell:[r,c], offset}   table cell, offset inside its first text node
 *   {text, offset|'end'}   first text node containing `text`
 */
function placeCaret(page, spec) {
  return page.evaluate((s) => {
    const ed = document.getElementById('editor');
    let tn = null;
    let offset = 0;
    if (s.p !== undefined) {
      const para = ed.querySelectorAll('p')[s.p];
      if (!para) return 'no-p';
      const w = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
      tn = w.nextNode();
      if (!tn) return 'no-text';
      offset = s.offset === 'end' ? tn.textContent.length : (s.offset || 0);
    } else if (s.cell) {
      const tbl = ed.querySelector('table');
      const td = tbl && tbl.rows[s.cell[0]] && tbl.rows[s.cell[0]].cells[s.cell[1]];
      if (!td) return 'no-cell';
      const w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
      tn = w.nextNode();
      if (!tn) return 'no-cell-text';
      offset = s.offset === 'end' ? tn.textContent.length : (s.offset || 0);
    } else if (s.text !== undefined) {
      const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const i = n.textContent.indexOf(s.text);
        if (i >= 0) {
          tn = n;
          offset = s.offset === 'end' ? i + s.text.length
            : (s.offset !== undefined ? i + s.offset : i);
          break;
        }
      }
      if (!tn) return 'no-needle:' + s.text;
    } else {
      return 'bad-spec';
    }
    ed.focus();
    const r = document.createRange();
    r.setStart(tn, Math.min(offset, tn.textContent.length));
    r.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    return {
      ok: true,
      focused: (document.activeElement || {}).id || null,
      text: tn.textContent,
      offset,
    };
  }, spec);
}

/* Non-collapsed selection over `text` (inside a single text node). */
function selectText(page, needle) {
  return page.evaluate((text) => {
    const ed = document.getElementById('editor');
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.textContent.indexOf(text);
      if (i >= 0) {
        ed.focus();
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + text.length);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        return { ok: true, node: n.textContent, start: i };
      }
    }
    return { ok: false };
  }, needle);
}

/* Viewport coords of the first/last char of `text` — for real mouse drags. */
function pointAtText(page, needle, last = false) {
  return page.evaluate(({ text, last: l }) => {
    const ed = document.getElementById('editor');
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.textContent.indexOf(text);
      if (i >= 0) {
        const r = document.createRange();
        r.setStart(n, l ? i + text.length - 1 : i);
        r.setEnd(n, l ? i + text.length : i + 1);
        const rect = r.getBoundingClientRect();
        return {
          ok: rect.width > 0 || rect.height > 0,
          x: l ? rect.right - 2 : rect.left + 1,
          y: (rect.top + rect.bottom) / 2,
          text: n.textContent,
        };
      }
    }
    return { ok: false };
  }, { text: needle, last });
}

/* Doc-Y position + sheet index of a block — reserved for layout probes. */

async function readClipboardText(page) {
  try {
    return await page.evaluate(() => navigator.clipboard.readText());
  } catch (_) {
    return null; // clipboard read unavailable — recorded, never asserted
  }
}

/* Cases. Each scenario does its own live-input sequence (fresh context per
 * case) and returns { measured, checks }. checks = [name, ok, detail]. */
const CASES = [
  {
    id: 'BEH-01a', beh: 'BEH-01', name: 'Plain typing inserts text at the caret and updates serialization',
    seed: '<p>head tail</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const placed = await placeCaret(page, { p: 0, offset: 4 }); // after "head"
      if (!placed || !placed.ok) throw new Error('caret not placed: ' + JSON.stringify(placed));
      await page.keyboard.type(' mid');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          typed: ' mid', offset: 4,
          beforeBlock: before.blocks[0], afterBlock: after.blocks[0],
          serializationChanged: after.flat !== before.flat,
          flatLenBefore: before.flat.length, flatLenAfter: after.flat.length,
        },
        checks: [
          ['text inserted at caret (head| mid|tail)', after.blocks[0] === 'head mid tail',
            `blocks=${JSON.stringify(after.blocks)}`],
          ['serialization updated', after.flat !== before.flat && after.flat.includes('head mid tail'),
            `flat=${after.flat.slice(0, 120)}`],
          ['no block split from typing', after.blocks.length === 1,
            `blockCount=${after.blocks.length}`],
        ],
      };
    },
  },
  {
    id: 'BEH-01b', beh: 'BEH-01', name: 'Caret advances past the typed text',
    seed: '<p>abc</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 0 });
      if (!placed || !placed.ok) throw new Error('caret not placed: ' + JSON.stringify(placed));
      const before = await snapshot(page);
      await page.keyboard.type('XY');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          typed: 'XY',
          offsetBefore: before.selection ? before.selection.anchorOffset : null,
          offsetAfter: after.selection ? after.selection.anchorOffset : null,
          anchorNodeText: placed.text, afterNodeText: after.selection ? null : null,
          afterBlock: after.blocks[0],
        },
        checks: [
          ['caret advanced by the typed length (0 -> >=2)',
            after.selection && after.selection.anchorOffset >= 2,
            `offsetBefore=${before.selection && before.selection.anchorOffset} offsetAfter=${after.selection && after.selection.anchorOffset}`],
          ['typed text precedes the old text (XYabc)', after.blocks[0] === 'XYabc',
            `blocks=${JSON.stringify(after.blocks)}`],
          ['caret still inside the editor',
            after.activeEl && after.activeEl.id === 'editor',
            `activeEl=${JSON.stringify(after.activeEl)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-05a', beh: 'BEH-05', declared: true,
    name: 'Tab in BODY — record which semantics is implemented (indent vs divergence)',
    seed: '<p>alpha beta</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const placed = await placeCaret(page, { p: 0, offset: 5 }); // between "alpha" and " "
      if (!placed || !placed.ok) throw new Error('caret not placed: ' + JSON.stringify(placed));
      await page.keyboard.press('Tab');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const tabIn = (after.rawBlocks[0] || '').includes('\t');
      const struct = await page.evaluate(() => {
        const flat = window.__WO_FLAT_HTML__();
        const body = new DOMParser().parseFromString(flat, 'text/html').body;
        return {
          firstTag: body.children[0] ? body.children[0].tagName : null,
          indent: !!body.querySelector('blockquote, li, ul, ol'),
          marginAttr: body.children[0] && body.children[0].getAttribute('style') || '',
        };
      });
      return {
        measured: {
          implemented: tabIn
            ? 'BODY Tab = literal tab character inserted (execCommand insertText "\\t", OO InsertTab parity) — NOT a list/paragraph indent'
            : 'BODY Tab did NOT insert a tab character',
          blockTag: struct.firstTag, indentStructure: struct.indent,
          blockStyle: struct.marginAttr,
          blockBefore: before.blocks[0], blockAfter: after.blocks[0],
          statusAfter: 'declared divergence recorded: document key inserts a tab char (source: editor.js Tab handler, "Plain body text: Tab inserts a tab character (OO InsertTab)")',
        },
        checks: [
          ['Tab inserted a literal tab character into the block', tabIn,
            `raw=${JSON.stringify((after.rawBlocks[0] || '').slice(0, 30))}`],
          ['no indent/list structure was created', !struct.indent,
            `indent=${struct.indent} tag=${struct.firstTag}`],
          ['block stays a plain <p>', struct.firstTag === 'P', `tag=${struct.firstTag}`],
          ['text otherwise preserved', norm(after.blocks[0]) === 'alpha beta',
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-05b', beh: 'BEH-05', name: 'Tab in TABLE — moves to the next cell; last cell appends a row',
    seed: '<table><tbody><tr><td>aaa</td><td>bbb</td><td>ccc</td></tr></tbody></table><p>tail</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { cell: [0, 0], offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed in cell: ' + JSON.stringify(placed));
      const path = [];
      await page.keyboard.press('Tab');
      let s = await snapshot(page);
      path.push({ step: 'Tab 1', cell: s.selection && s.selection.anchorCellText,
        collapsed: s.selection && s.selection.isCollapsed });
      await page.keyboard.press('Tab');
      s = await snapshot(page);
      path.push({ step: 'Tab 2', cell: s.selection && s.selection.anchorCellText,
        collapsed: s.selection && s.selection.isCollapsed });
      const rowsBefore = await page.evaluate(() =>
        document.querySelectorAll('#editor table tr').length);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(REFLOW_SETTLE);
      s = await snapshot(page);
      const rowsAfter = await page.evaluate(() =>
        document.querySelectorAll('#editor table tr').length);
      path.push({ step: 'Tab 3 (last cell)', cell: s.selection ? s.selection.anchorCellText : null,
        collapsed: s.selection ? s.selection.isCollapsed : null,
        rowAppended: rowsAfter > rowsBefore });
      return {
        measured: {
          path, rowsBefore, rowsAfter,
          implemented: 'TABLE Tab = MoveToNextCell (row wrap at edges); Tab in the last cell of the last row appends a fresh row (AddNewRow)',
        },
        checks: [
          ['Tab 1 moved to cell 2 ("bbb")', path[0].cell === 'bbb', JSON.stringify(path[0])],
          ['Tab 2 moved to cell 3 ("ccc")', path[1].cell === 'ccc', JSON.stringify(path[1])],
          ['Tab 3 in the last cell appended a row', rowsAfter === rowsBefore + 1,
            `rows ${rowsBefore} -> ${rowsAfter}`],
          ['caret collapsed in the new row first cell',
            s.selection && s.selection.isCollapsed && s.selection.anchorCellIndex === 0,
            `cellIndex=${s.selection && s.selection.anchorCellIndex}`],
          ['tail paragraph untouched', afterBlocksTail(s), `blocks=${JSON.stringify(s.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-05c', beh: 'BEH-05', name: 'Tab in DIALOG — focus moves to the next dialog control (modal trap)',
    seed: '<p>body text</p>',
    scenario: async (page, h) => {
      // Real user route to the link dialog: Insert ribbon tab, then the
      // toolbar Link button (id-wired buttons need a real, visible click).
      await page.click('.ribbon-tab[data-tab="insert"]', { timeout: 5000 });
      await page.click('#btn-link', { timeout: 5000 });
      await page.waitForFunction(() => {
        const d = document.getElementById('link-dialog');
        return d && d.classList.contains('open');
      }, { timeout: 5000 });
      const before = await snapshot(page);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(200);
      const after = await snapshot(page);
      const docUnchanged = after.flat === before.flat;
      return {
        measured: {
          dialog: 'link-dialog (modal, in DIALOG_IDS so the manual Tab trap owns it)',
          focusBefore: before.activeEl, focusAfter: after.activeEl,
          focusMoved: !!(before.activeEl && after.activeEl
            && before.activeEl.id !== after.activeEl.id),
          stayedInDialog: !!(after.activeEl && after.activeEl.inDialog),
          docUnchanged,
        },
        checks: [
          ['dialog opened with focus on its first input (link-url)',
            before.activeEl && before.activeEl.id === 'link-url' && before.activeEl.inDialog,
            JSON.stringify(before.activeEl)],
          ['Tab moved focus to another dialog control',
            after.activeEl && after.activeEl.id !== 'link-url'
              && after.activeEl.id !== null && after.activeEl.inDialog,
            JSON.stringify(after.activeEl)],
          ['focus never left the dialog (modal trap)', after.activeEl && after.activeEl.inDialog,
            JSON.stringify(after.activeEl)],
          ['Tab did not mutate the document', docUnchanged, 'flat compared before/after'],
        ],
      };
    },
  },
  {
    id: 'BEH-06a', beh: 'BEH-06', name: 'Mouse drag selects across an inline (strong -> plain) boundary',
    seed: '<p><strong>Alpha</strong> beta gamma</p><p>delta epsilon</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const from = await pointAtText(page, 'Alpha', false);
      const to = await pointAtText(page, 'gamma', true);
      if (!from.ok || !to.ok) throw new Error('drag anchors not found: ' + JSON.stringify({ from, to }));
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(200);
      const after = await snapshot(page);
      const sel = after.selection || {};
      const selText = norm(sel.text);
      return {
        measured: {
          dragFrom: 'start of "Alpha" (inside <strong>)', dragTo: 'end of "gamma" (plain <p> text)',
          selected: selText, selectedLen: (sel.text || '').length,
          anchorTag: sel.anchorTag, isCollapsed: sel.isCollapsed,
        },
        checks: [
          ['selection is non-collapsed', !sel.isCollapsed, `isCollapsed=${sel.isCollapsed}`],
          ['selection starts at the drag origin ("Alpha…")', /^Alpha/.test(selText),
            `selected=${JSON.stringify(selText)}`],
          ['selection crosses the inline boundary (strong text + plain text)',
            selText.includes('Alpha') && selText.includes('beta'),
            `selected=${JSON.stringify(selText)}`],
          ['selection ends inside "gamma" (no runaway into block 2)',
            selText.includes('gamm') && !selText.includes('delta'),
            `selected=${JSON.stringify(selText)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-06b', beh: 'BEH-06', name: 'Shift+ArrowRight extends the selection character-wise',
    seed: '<p>abcdef</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 2 }); // before "c"
      if (!placed || !placed.ok) throw new Error('caret not placed: ' + JSON.stringify(placed));
      for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowRight');
      await page.waitForTimeout(200);
      const after = await snapshot(page);
      const sel = after.selection || {};
      return {
        measured: {
          pressed: 'Shift+ArrowRight x3 from offset 2',
          selected: sel.text, anchorOffset: sel.anchorOffset, focusOffset: sel.focusOffset,
          isCollapsed: sel.isCollapsed,
        },
        checks: [
          ['exactly "cde" selected', norm(sel.text) === 'cde',
            `selected=${JSON.stringify(sel.text)}`],
          ['selection non-collapsed', !sel.isCollapsed, `isCollapsed=${sel.isCollapsed}`],
          ['extend spans offsets 2..5',
            Math.min(sel.anchorOffset, sel.focusOffset) === 2
              && Math.max(sel.anchorOffset, sel.focusOffset) === 5,
            `anchor=${sel.anchorOffset} focus=${sel.focusOffset}`],
        ],
      };
    },
  },
  {
    id: 'BEH-06c', beh: 'BEH-06', name: 'Ctrl+A selects across block AND table boundaries',
    seed: '<p>one two</p><p>three</p><table><tbody><tr><td>cellx</td><td>celly</td></tr></tbody></table>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 0 });
      if (!placed || !placed.ok) throw new Error('caret not placed: ' + JSON.stringify(placed));
      await page.keyboard.press('Control+a');
      await page.waitForTimeout(200);
      const after = await snapshot(page);
      const selText = norm(after.selection && after.selection.text);
      return {
        measured: {
          pressed: 'Control+a',
          selectedLen: (after.selection && after.selection.text || '').length,
          selected: selText.slice(0, 120),
          isCollapsed: after.selection && after.selection.isCollapsed,
        },
        checks: [
          ['selection non-collapsed (whole doc)', after.selection && !after.selection.isCollapsed,
            `isCollapsed=${after.selection && after.selection.isCollapsed}`],
          ['covers paragraph 1', selText.includes('one two'), `selected=${JSON.stringify(selText)}`],
          ['covers paragraph 2 across the block boundary', selText.includes('three'),
            `selected=${JSON.stringify(selText)}`],
          ['covers table cell text across the table boundary',
            selText.includes('cellx') && selText.includes('celly'),
            `selected=${JSON.stringify(selText)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-06d', beh: 'BEH-06', name: 'Triple-click selects exactly the paragraph under the mouse',
    seed: '<p>para one here</p><p>para two</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      await page.locator('#editor p').first().click({ clickCount: 3 });
      await page.waitForTimeout(200);
      const after = await snapshot(page);
      const selText = norm(after.selection && after.selection.text);
      return {
        measured: {
          action: 'triple-click on paragraph 1',
          selected: selText, isCollapsed: after.selection && after.selection.isCollapsed,
        },
        checks: [
          ['whole paragraph 1 selected', selText === 'para one here',
            `selected=${JSON.stringify(selText)}`],
          ['does NOT bleed into paragraph 2', !selText.includes('para two'),
            `selected=${JSON.stringify(selText)}`],
          ['selection non-collapsed', after.selection && !after.selection.isCollapsed,
            `isCollapsed=${after.selection && after.selection.isCollapsed}`],
        ],
      };
    },
  },
  {
    id: 'BEH-07a', beh: 'BEH-07', clipboard: true,
    name: 'Internal copy/cut/paste — rich round-trip keeps formatting; cut moves text',
    seed: '<p>copy <strong>bold</strong> tail</p><p>target</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      // -- copy "bold" (inside <strong>) and paste at the end of block 2 --
      const sel = await selectText(page, 'bold');
      if (!sel.ok) throw new Error('copy selection not placed');
      await page.keyboard.press('Control+c');
      await page.waitForTimeout(CLIP_SETTLE);
      const clipAfterCopy = await readClipboardText(page);
      let placed = await placeCaret(page, { text: 'target', offset: 'end' });
      if (!placed || !placed.ok) throw new Error('paste caret not placed');
      await page.keyboard.press('Control+v');
      await page.waitForTimeout(REFLOW_SETTLE);
      const afterCopy = await snapshot(page);
      const copyOk = norm(afterCopy.blocks[1]) === 'targetbold'
        && afterCopy.boldCount > before.boldCount;
      // -- cut "copy " from block 1 and paste it into block 2 --
      const sel2 = await selectText(page, 'copy ');
      if (!sel2.ok) throw new Error('cut selection not placed');
      await page.keyboard.press('Control+x');
      await page.waitForTimeout(CLIP_SETTLE);
      const afterCut = await snapshot(page);
      const clipAfterCut = await readClipboardText(page);
      placed = await placeCaret(page, { text: 'target', offset: 'end' });
      if (!placed || !placed.ok) throw new Error('paste caret not placed');
      await page.keyboard.press('Control+v');
      await page.waitForTimeout(REFLOW_SETTLE);
      const afterPasteCut = await snapshot(page);
      return {
        measured: {
          clipAfterCopy, clipAfterCut,
          boldCountBefore: before.boldCount, boldCountAfterCopy: afterCopy.boldCount,
          blocksAfterCopy: afterCopy.blocks, blocksAfterCut: afterCut.blocks,
          blocksAfterCutPaste: afterPasteCut.blocks,
          clipboardRoute: 'trusted Ctrl+C / Ctrl+X / Ctrl+V (native clipboard), permissions granted',
        },
        checks: [
          ['copy: pasted text landed in block 2', norm(afterCopy.blocks[1]) === 'targetbold',
            `blocks=${JSON.stringify(afterCopy.blocks)}`],
          ['copy: <strong>/<b> formatting survived the round-trip', copyOk,
            `boldCount ${before.boldCount} -> ${afterCopy.boldCount}`],
          ['cut: source text removed from block 1',
            norm(afterCut.blocks[0]) === 'bold tail' && !norm(afterCut.blocks[0]).includes('copy'),
            `blocks=${JSON.stringify(afterCut.blocks)}`],
          ['cut+paste: moved text landed in block 2',
            norm(afterPasteCut.blocks[1]).includes('copy'),
            `blocks=${JSON.stringify(afterPasteCut.blocks)}`],
          ['clipboard carried the cut payload', typeof clipAfterCut === 'string'
            && norm(clipAfterCut).includes('copy'), `clip=${JSON.stringify(clipAfterCut)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-07b', beh: 'BEH-07', clipboard: true,
    name: 'Paste plain-text — text lands verbatim, no elements introduced',
    seed: '<p>doc here</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const beforeEls = await page.evaluate(() =>
        document.querySelectorAll('#editor *').length);
      const wrote = await page.evaluate(() => navigator.clipboard.writeText('plain & simple')
        .then(() => true).catch(() => false));
      if (!wrote) throw new Error('clipboard.writeText unavailable (headless env)');
      const placed = await placeCaret(page, { p: 0, offset: 4 }); // after "doc "
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.press('Control+v');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const afterEls = await page.evaluate(() =>
        document.querySelectorAll('#editor *').length);
      return {
        measured: {
          clipboardText: 'plain & simple',
          blockBefore: before.blocks[0], blockAfter: after.blocks[0],
          elementCountBefore: beforeEls, elementCountAfter: afterEls,
          route: 'Ctrl+V with text/plain-only clipboard (editor paste handler: no text/html -> native plain path)',
        },
        checks: [
          ['plain text pasted verbatim (incl. "&")',
            norm(after.blocks[0]) === 'doc plain & simplehere',
            `blocks=${JSON.stringify(after.blocks)}`],
          ['no elements introduced by the paste', afterEls === beforeEls,
            `elements ${beforeEls} -> ${afterEls}`],
          ['serialization still one block', after.blocks.length === 1,
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-07c', beh: 'BEH-07', clipboard: true,
    name: 'Paste-special Ctrl+Shift+V (keep text only) — formatting stripped per mode',
    seed: '<p>dest:</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      // rich clipboard: <em>rich</em> text + plain fallback
      const richMode = await page.evaluate(async () => {
        try {
          const item = new ClipboardItem({
            'text/html': new Blob(['<em>rich</em> text'], { type: 'text/html' }),
            'text/plain': new Blob(['rich text'], { type: 'text/plain' }),
          });
          await navigator.clipboard.write([item]);
          return 'clipboard.write(text/html+text/plain)';
        } catch (_) {
          try {
            await navigator.clipboard.writeText('rich text');
            return 'clipboard.writeText fallback (plain only)';
          } catch (_2) { return null; }
        }
      });
      if (!richMode) throw new Error('clipboard write unavailable (headless env)');
      const placed = await placeCaret(page, { p: 0, offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.press('Control+Shift+V'); // PasteTextWithoutFormat
      await page.waitForTimeout(REFLOW_SETTLE + CLIP_SETTLE); // async readText path
      const after = await snapshot(page);
      return {
        measured: {
          clipboardMode: richMode,
          binding: 'Ctrl+Shift+V -> pasteTextOnly() (OO PasteTextWithoutFormat; reads clipboard as plain text, execCommand insertText)',
          blockBefore: before.blocks[0], blockAfter: after.blocks[0],
          emCountBefore: before.emCount, emCountAfter: after.emCount,
        },
        checks: [
          ['text landed via the paste-special path', norm(after.blocks[0]).includes('rich text'),
            `blocks=${JSON.stringify(after.blocks)}`],
          ['formatting stripped: no <em>/<i> in the doc', after.emCount === 0,
            `emCount ${before.emCount} -> ${after.emCount}`],
          ['no markup elements introduced', after.boldCount === 0 && after.anchorCount === 0,
            `bold=${after.boldCount} anchors=${after.anchorCount}`],
        ],
      };
    },
  },
  {
    id: 'BEH-08a', beh: 'BEH-08', name: 'Undo (Ctrl+Z) of a typed insert restores the EXACT prior serialized state',
    seed: '<p>keep</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      await page.waitForTimeout(200);
      // Snapshot BEFORE placing the caret (evaluates between placement and
      // input let the editor's async re-sync decay the range — cohort-1 gotcha).
      const flatBefore = await page.evaluate(() => window.__WO_FLAT_HTML__());
      const placed = await placeCaret(page, { p: 0, offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type('XYZ');
      await page.waitForTimeout(REFLOW_SETTLE);
      const typed = await snapshot(page);
      const flatTyped = await page.evaluate(() => window.__WO_FLAT_HTML__());
      // The editor captures history per input event, so undoing a 3-char
      // typing burst takes 3 Ctrl+Z steps — walk them, recording each.
      const undoWalk = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Control+z');
        await page.waitForTimeout(REFLOW_SETTLE);
        const flatNow = await page.evaluate(() => window.__WO_FLAT_HTML__());
        const blk = await page.evaluate(() => {
          const p = document.querySelector('#editor p');
          return (p && p.textContent || '').slice(0, 20);
        });
        undoWalk.push({ step: i + 1, block: blk });
      }
      const flatUndone = await page.evaluate(() => window.__WO_FLAT_HTML__());
      return {
        measured: {
          typed: 'XYZ',
          historyGranularity: 'per input event (per keystroke) — captureHistory on every input; one Ctrl+Z = one step',
          undoWalk,
          exactUndo: flatUndone === flatBefore,
          flatLenBefore: flatBefore.length, flatLenTyped: flatTyped.length,
          flatLenUndone: flatUndone.length,
          blocksTyped: typed.blocks,
        },
        checks: [
          ['typing mutated the doc ("keepXYZ")', norm(typed.blocks[0]) === 'keepXYZ',
            `blocks=${JSON.stringify(typed.blocks)}`],
          ['undo walked back per keystroke (XYZ -> XY -> X -> keep)',
            undoWalk.length === 3 && norm(undoWalk[2].block) === 'keep',
            `walk=${JSON.stringify(undoWalk.map((w) => w.block))}`],
          ['undo restored the EXACT prior serialized state', flatUndone === flatBefore,
            `lenBefore=${flatBefore.length} lenUndone=${flatUndone.length} equal=${flatUndone === flatBefore}`],
        ],
      };
    },
  },
  {
    id: 'BEH-08b', beh: 'BEH-08', name: 'Redo (Ctrl+Y) re-applies the undone mutation exactly',
    seed: '<p>keep</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type('XYZ'); // immediately after placement — no awaits
      await page.waitForTimeout(REFLOW_SETTLE);
      const flatTyped = await page.evaluate(() => window.__WO_FLAT_HTML__());
      const typedBlock = await page.evaluate(() => {
        const p = document.querySelector('#editor p');
        return (p && p.textContent || '').slice(0, 20);
      });
      // One Ctrl+Z = one history step (per-keystroke capture): drops "Z".
      await page.keyboard.press('Control+z');
      await page.waitForTimeout(REFLOW_SETTLE);
      const undoneBlock = await page.evaluate(() => {
        const p = document.querySelector('#editor p');
        return (p && p.textContent || '').slice(0, 20);
      });
      const flatUndone = await page.evaluate(() => window.__WO_FLAT_HTML__());
      await page.keyboard.press('Control+y');
      await page.waitForTimeout(REFLOW_SETTLE);
      const redoneBlock = await page.evaluate(() => {
        const p = document.querySelector('#editor p');
        return (p && p.textContent || '').slice(0, 20);
      });
      const flatRedone = await page.evaluate(() => window.__WO_FLAT_HTML__());
      return {
        measured: {
          typed: 'XYZ',
          blocksTyped: typedBlock, blocksUndone: undoneBlock, blocksRedone: redoneBlock,
          exactRedo: flatRedone === flatTyped,
          flatLenTyped: flatTyped.length, flatLenUndone: flatUndone.length,
          flatLenRedone: flatRedone.length,
        },
        checks: [
          ['undo removed the last insert step (XYZ -> keepXY)',
            norm(undoneBlock) === 'keepXY' && flatUndone !== flatTyped,
            `undoBlock=${JSON.stringify(undoneBlock)}`],
          ['redo re-applied the undone step EXACTLY', flatRedone === flatTyped,
            `lenTyped=${flatTyped.length} lenRedone=${flatRedone.length} equal=${flatRedone === flatTyped}`],
          ['block text back to the typed state', norm(redoneBlock) === 'keepXYZ',
            `redoBlock=${JSON.stringify(redoneBlock)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-08c', beh: 'BEH-08', name: 'Undo (Ctrl+Z) of a format (Ctrl+B bold) restores the EXACT prior state',
    seed: '<p>format me</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 0 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.waitForTimeout(200);
      const flatBefore = await page.evaluate(() => window.__WO_FLAT_HTML__());
      const before = await snapshot(page);
      const sel = await selectText(page, 'me');
      if (!sel.ok) throw new Error('format selection not placed');
      await page.keyboard.press('Control+b');
      await page.waitForTimeout(REFLOW_SETTLE);
      const formatted = await snapshot(page);
      const flatFormatted = await page.evaluate(() => window.__WO_FLAT_HTML__());
      await page.keyboard.press('Control+z');
      await page.waitForTimeout(REFLOW_SETTLE);
      const undone = await snapshot(page);
      const flatUndone = await page.evaluate(() => window.__WO_FLAT_HTML__());
      return {
        measured: {
          mutation: 'Ctrl+B (bold) over the selection "me"',
          boldCountBefore: before.boldCount, boldCountFormatted: formatted.boldCount,
          exactUndo: flatUndone === flatBefore,
          blocksFormatted: formatted.blocks, blocksUndone: undone.blocks,
          flatLenBefore: flatBefore.length, flatLenFormatted: flatFormatted.length,
        },
        checks: [
          ['bold applied by the shortcut (marker in serialization)',
            formatted.boldCount > before.boldCount,
            `boldCount ${before.boldCount} -> ${formatted.boldCount}`],
          ['text unchanged by the format', norm(formatted.blocks[0]) === 'format me',
            `blocks=${JSON.stringify(formatted.blocks)}`],
          ['undo restored the EXACT prior serialized state', flatUndone === flatBefore,
            `lenBefore=${flatBefore.length} lenUndone=${flatUndone.length}`],
          ['marker gone after undo', undone.boldCount === before.boldCount,
            `boldCount=${undone.boldCount}`],
        ],
      };
    },
  },
  {
    id: 'BEH-10a', beh: 'BEH-10',
    name: 'Autocorrect smart quotes: typed " after a word+space becomes a curly quote',
    seed: '<p>say </p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type('"');
      await page.keyboard.type(' ');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const raw = after.rawBlocks[0] || '';
      const hasCurly = raw.includes('\u201C');
      const hasStraight = raw.includes('"');
      return {
        measured: {
          typed: '" + space', got: hasCurly ? 'U+201C LEFT DOUBLE QUOTATION MARK' : raw.slice(0, 20),
          substitutionFired: hasCurly,
          engineHook: 'beforeinput smart-quotes (acSmartQuotes) — opening quote after whitespace; default config on (localStorage cleared per case)',
          blockAfter: after.blocks[0], rawSample: JSON.stringify(raw.slice(0, 20)),
        },
        checks: [
          ['smart quote substituted (U+201C in serialized text)', hasCurly,
            `raw=${JSON.stringify(raw.slice(0, 20))}`],
          ['no straight quote left in the doc', !hasStraight,
            `raw=${JSON.stringify(raw.slice(0, 20))}`],
          ['word + quote + space otherwise intact', norm(after.blocks[0]) === 'say \u201C',
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-10b', beh: 'BEH-10', name: 'Autocorrect dashes: "--" + space becomes an en dash',
    seed: '<p>dashes</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type(' --');
      await page.keyboard.type(' ');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const raw = after.rawBlocks[0] || '';
      const hasEn = raw.includes('\u2013');
      return {
        measured: {
          typed: '" --" + space', got: hasEn ? 'U+2013 EN DASH' : raw.slice(0, 20),
          substitutionFired: hasEn,
          engineHook: 'input replace-as-you-type table (AC_DEFAULT_TABLE "--" -> "\\u2013")',
          blockAfter: after.blocks[0], rawSample: JSON.stringify(raw.slice(0, 20)),
        },
        checks: [
          ['dash substitution fired (U+2013 in serialized text)', hasEn,
            `raw=${JSON.stringify(raw.slice(0, 20))}`],
          ['no raw "--" left in the doc', !raw.includes('--'),
            `raw=${JSON.stringify(raw.slice(0, 20))}`],
          ['surrounding text intact (leading word untouched)',
            raw.startsWith('dashes \u2013'), `raw=${JSON.stringify(raw.slice(0, 20))}`],
        ],
      };
    },
  },
  {
    id: 'BEH-10c', beh: 'BEH-10', declared: true,
    name: 'Autocorrect bare URL — record whether a substitution fires or it is a loud no-op',
    seed: '<p>see</p>',
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      const url = 'https://example.com';
      await page.keyboard.type(' ' + url);
      await page.keyboard.type(' ');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const textIntact = norm(after.blocks[0]) === 'see ' + url;
      const noAnchor = after.anchorCount === 0;
      return {
        measured: {
          typed: url + ' + space',
          outcome: textIntact && noAnchor
            ? 'LOUD NO-OP recorded: no URL autoformat/autolink substitution fires (no autolink hook in the autocorrect engine — replace-table, smart quotes and auto-lists only)'
            : 'substitution or rewrite fired — inspect blocks',
          textIntact, anchorCount: after.anchorCount,
          blockAfter: after.blocks[0],
        },
        checks: [
          ['URL round-trips verbatim (no substitution)', textIntact,
            `blocks=${JSON.stringify(after.blocks)}`],
          ['no <a>/link markup created', noAnchor, `anchors=${after.anchorCount}`],
          ['no characters rewritten', !((after.rawBlocks[0] || '').includes('\u2013')
            || (after.rawBlocks[0] || '').includes('\u2014')),
            `raw=${JSON.stringify((after.rawBlocks[0] || '').slice(0, 40))}`],
        ],
      };
    },
  },
  {
    id: 'BEH-18', beh: 'BEH-18', name: 'Reflow on mutation: typing above a page boundary recomputes the sheet grid',
    seed: (function loremSheets() {
      const para = ('Lorem ipsum dolor sit amet consectetur adipiscing elit sed do '
        + 'eiusmod tempor incididunt ut labore').slice(0, 118);
      const ps = [];
      for (let i = 0; i < 26; i++) ps.push('<p>' + para + ' ' + (i + 1) + '</p>');
      return ps.join('');
    })(),
    scenario: async (page, h) => {
      await page.locator('#editor').click();
      await page.waitForTimeout(REFLOW_SETTLE); // let the boot pagination settle
      // All BEFORE-measurement evaluates happen BEFORE caret placement (the
      // cohort-1 gotcha: evaluates between placement and input decay ranges).
      const before = await page.evaluate(() => {
        const ed = document.getElementById('editor');
        const psA = ed.querySelectorAll('p');
        const pages = [...ed.querySelectorAll('.wo-page')];
        const last = psA[psA.length - 1];
        return {
          sheets: pages.length,
          sentinelSheetIdx: last.closest('.wo-page') ? pages.indexOf(last.closest('.wo-page')) : -1,
          sentinelDocY: Math.round(last.getBoundingClientRect().top + window.scrollY),
          textLen: ed.textContent.length,
        };
      });
      const placed = await placeCaret(page, { p: 0, offset: 'end' }); // ABOVE the boundary
      if (!placed || !placed.ok) throw new Error('caret not placed in p0: ' + JSON.stringify(placed));
      const typedText = ' reflow probe word';
      const repeats = 24; // 432 chars: guarantees the edit crosses sheet 1's capacity
      for (let i = 0; i < repeats; i++) await page.keyboard.type(typedText); // immediately after placement
      await page.waitForTimeout(REFLOW_SETTLE * 2); // debounce 600 + repaginate
      const afterPos = await page.evaluate(() => {
        const ed = document.getElementById('editor');
        const psA = ed.querySelectorAll('p');
        const pages = [...ed.querySelectorAll('.wo-page')];
        const last = psA[psA.length - 1];
        return {
          sheets: pages.length,
          sentinelSheetIdx: last.closest('.wo-page') ? pages.indexOf(last.closest('.wo-page')) : -1,
          sentinelDocY: Math.round(last.getBoundingClientRect().top + window.scrollY),
          textLen: ed.textContent.length,
        };
      });
      const after = await snapshot(page);
      const typedLanded = afterPos.textLen === before.textLen + typedText.length * repeats;
      const reflowed = (afterPos.sheets > before.sheets)
        || (afterPos.sentinelSheetIdx > before.sentinelSheetIdx)
        || (afterPos.sentinelDocY > before.sentinelDocY + 5);
      return {
        measured: {
          typedChars: typedText.length * repeats, typedLanded,
          textLenBefore: before.textLen, textLenAfter: afterPos.textLen,
          sheetsBefore: before.sheets, sheetsAfter: afterPos.sheets,
          sentinelSheetBefore: before.sentinelSheetIdx, sentinelSheetAfter: afterPos.sentinelSheetIdx,
          sentinelDocYBefore: before.sentinelDocY, sentinelDocYAfter: afterPos.sentinelDocY,
          reflowed,
          engineHook: 'typing -> input + MutationObserver -> scheduleReflow (600ms debounce) -> paginateQuiet',
        },
        checks: [
          ['typing above the boundary landed in the doc (text length +432)', typedLanded,
            `textLen ${before.textLen} -> ${afterPos.textLen}`],
          ['pagination recomputed (sheet count grew OR sentinel moved down/to a later sheet)', reflowed,
            `sheets ${before.sheets} -> ${afterPos.sheets}, sheetIdx ${before.sentinelSheetIdx} -> ${afterPos.sentinelSheetIdx}, docY ${before.sentinelDocY} -> ${afterPos.sentinelDocY}`],
          ['sheets never decreased (no content loss)', afterPos.sheets >= before.sheets,
            `sheets ${before.sheets} -> ${afterPos.sheets}`],
          ['no text stranded off-sheet after the reflow', after.offSheet.length === 0,
            `offSheet=${JSON.stringify(after.offSheet)}`],
          ['no bare text directly under #editor', after.bareRootText.length === 0,
            `bare=${JSON.stringify(after.bareRootText)}`],
        ],
      };
    },
  },
];

/* helper used above (hoisted): the trailing <p>tail</p> must survive Tab row-wrap */
function afterBlocksTail(s) {
  return s.blocks.some((b) => b === 'tail');
}

(async () => {
  const out = {
    probe: 'ledger/beh-cohort2.test.mjs',
    feature: 'behavior.cohort-2',
    beh_rows: ['BEH-01', 'BEH-05', 'BEH-06', 'BEH-07', 'BEH-08', 'BEH-10', 'BEH-18'],
    asserts_on: 'window.__WO_FLAT_HTML__() serialized doc state (blocks/markup) + live-DOM placement (selection, sheets, focus)',
    honesty: 'exit 0 = ran and measured cleanly; pass:false cases are measured gaps or recorded declared divergences, reported in this JSON — never hidden',
    editor_dir: null, editor_source: null,
    cases: [], ok: false, error: null,
    capturedAt: new Date().toISOString(),
  };

  const editor = resolveEditorDir();
  out.editor_dir = editor.dir;
  out.editor_source = editor.source;

  const PORT = await freePort();
  const srv = startStaticServer(PORT, editor.dir);
  let browser;
  try {
    browser = await launchChromiumWithRetry(loadPlaywright());
    for (const c of CASES) {
      const rec = { id: c.id, beh: c.beh, name: c.name,
        pass: false, result: null, measured: {}, checks: [], error: null };
      try {
        const ctx = await browser.newContext();
        if (c.clipboard) {
          await ctx.grantPermissions(['clipboard-read', 'clipboard-write'],
            { origin: `http://127.0.0.1:${PORT}` });
        }
        const page = await ctx.newPage();
        await page.addInitScript(stubInit, { seed: c.seed });
        await page.goto(`http://127.0.0.1:${PORT}/index.html`,
          { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForSelector('#editor', { timeout: 20000 });
        await page.waitForTimeout(BOOT_MS);

        const r = await c.scenario(page, { port: PORT });
        rec.measured = r.measured || {};
        rec.checks = (r.checks || []).map(([name, ok, detail]) => (
          { name, ok: !!ok, detail: String(detail).slice(0, 220) }));
        rec.pass = rec.checks.length > 0 && rec.checks.every((k) => k.ok);
        rec.result = rec.pass
          ? (c.declared ? 'declared-divergence (implemented behaviour measured, recorded honestly)' : 'pass')
          : 'measured-gap';
        if (!Object.keys(rec.measured).length) rec.measured = { note: 'no measurement recorded' };
        await ctx.close();
      } catch (e) {
        rec.error = String(e && e.message || e).slice(0, 300);
        rec.result = 'broken (could not measure)';
        rec.measured = { note: 'case did not complete: ' + rec.error };
      }
      out.cases.push(rec);
      console.log(`  ${rec.pass ? 'ok  ' : (rec.error ? 'BROKEN' : 'GAP  ')} ${c.id} [${c.beh}] ${c.name}`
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
    try { if (browser) await browser.close(); } catch (_) { /* best effort */ }
    if (srv.kill) srv.kill('SIGTERM');
    if (editor.source.startsWith('preserved git archive') && editor.root) {
      try { fs.rmSync(editor.root, { recursive: true, force: true }); } catch (_) { /* best effort */ }
    }
  }

  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  const passed = out.cases.filter((c) => c.pass).length;
  const gaps = out.cases.filter((c) => !c.pass && !c.error).map((c) => c.id).join(',') || 'none';
  const summary = `beh-cohort2: ran=${out.ok} pass=${passed}/${out.cases.length}`
    + ` measuredGaps=[${gaps}] beh=[${out.beh_rows.join(',')}] editor=${editor.source}`;
  console.log(summary);
  process.exit(out.ok && !out.error ? 0 : 1);
})();
