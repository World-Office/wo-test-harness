#!/usr/bin/env node
/* L2 BEHAVIORAL probe cohort BEH-COHORT-3: BEH-12 / BEH-13 / BEH-14 / BEH-16 /
 * BEH-17 / BEH-24 / BEH-25 (census/behavioral-inventory.md) — the third
 * LIVE-input behavioral tier. Same contract as cohorts 1+2, new surfaces:
 * dialog APPLY, keyboard shortcuts, the context menu, ribbon keyboard
 * navigation, contextual tabs, the track-changes flow and the comments flow.
 *
 * Drives the RUNNING vanilla wysiwyg editor the way a user does (real,
 * trusted key/mouse events via Playwright -> CDP) and asserts the resulting
 * document state is CORRECT — not merely that the editor exists:
 *
 *   BEH-12  dialog apply     -> open a real modal (link dialog, paragraph
 *                               settings), edit its fields, OK -> the field
 *                               values LAND IN the serialized document;
 *                               Cancel leaves the doc byte-identical
 *   BEH-13  shortcut keys    -> trusted Ctrl-combos from the OO shortcut
 *                               table (Ctrl+B/I/Z/Y/S/H/K/E, Ctrl+Shift+L)
 *                               fire their bound feature; an OO combo WO does
 *                               not bind (Ctrl+D) is measured as a loud no-op
 *   BEH-14  context menu     -> right-click in BODY / TABLE cell / IMAGE ->
 *                               the custom #ctx-menu opens and a row acts on
 *                               the RIGHT target (bold on the selection,
 *                               row-below in the table, alt-text dialog on
 *                               the image)
 *   BEH-16  ribbon keyboard  -> Shift+Tab from the document reaches the
 *                               ribbon tab strip, ArrowLeft/Right move AND
 *                               activate tabs (WAI-ARIA roving tabindex),
 *                               Tab walks into the active page's controls,
 *                               Enter fires the focused control (bold)
 *   BEH-17  contextual tabs  -> clicking a chart object auto-reveals AND
 *                               activates the chart-design contextual tab;
 *                               clicking away hides it (RIB-003)
 *   BEH-24  track changes    -> tracking on: typed inserts become
 *                               <ins class="track-insert">, deleted ranges
 *                               <del class="track-delete"> (author marked);
 *                               ACCEPT yields the exact accept-final state,
 *                               REJECT the exact reject-final state
 *   BEH-25  comments         -> add a comment on a selection (dialog ->
 *                               span.comment with data-id/author/comment),
 *                               REPLY lands in data-replies, RESOLVE sets
 *                               data-resolved, DELETE unwraps; the anchor
 *                               survives a later edit; store + UI agree
 *
 * Assertions go on the SERIALIZED document — window.__WO_FLAT_HTML__() (the
 * editor's single serialization point: save payload, offline queue, export)
 * parsed into blocks/markup — plus live-DOM state where the behavior IS the
 * UI (dialog open, ctx-menu rows, ribbon focus/aria-selected, comment panel).
 *
 * This probe is an HONEST MEASUREMENT: it exits 0 iff it RAN and MEASURED
 * cleanly (every case completed and recorded its measured{} data), NOT iff
 * every behavior passed. Gaps land in beh-cohort3.json as pass:false /
 * result:"measured-gap" — reported, never hidden, never faked. A crash, a
 * boot failure or a case that could not even take its measurement is
 * `broken`, exits 1, and is loud.
 *
 * Boot recipe = ledger/beh-cohort2.test.mjs = ledger/beh-cohort1.test.mjs
 * = ledger/link-dialog-l4.test.mjs: editor dir resolution (env ->
 * historical -> preserved legacy/wysiwyg-python-editor git archive ->
 * snapshot), python3 http.server on a free port, stubbed fetch seeding
 * GET /api/documents/<id>/html (plus a save-POST recorder for Ctrl+S).
 * Each case gets a FRESH context (no state bleed). Keypress recipe: click
 * #editor, then ed.focus() FIRST, then a collapsed Range on the seed text
 * node, then page.keyboard.press IMMEDIATELY (no awaits in between — the
 * editor's async re-sync decays ranges onto detached nodes). Wait
 * REFLOW_SETTLE for scheduleReflow's 600ms debounce before reading state.
 *
 * Writes ledger/beh-cohort3.json.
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
const OUT = path.join(LEDGER_DIR, 'beh-cohort3.json');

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
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-beh3-editor-'));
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
      console.error(`beh-cohort3: WARNING measuring stale snapshot checkout ${dir} `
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
const UI_SETTLE = 250;       // dialog/menu re-render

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
  window.__WO_SAVES__ = []; // Ctrl+S recorder: every POSTed save payload
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = (init && init.method) || 'GET';
    if (method === 'GET' && url.includes('/api/documents/') && url.includes('/html')) {
      return Promise.resolve(new Response(JSON.stringify({ html: ctx.seed, name: 'demo.docx' }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      }));
    }
    if (method === 'POST' && url.includes('/save')) {
      let html = null;
      try { html = JSON.parse((init && init.body) || '{}').html || null; } catch (_) { /* noop */ }
      window.__WO_SAVES__.push({ url, html });
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), {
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

const CHART_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80">'
  + '<rect width="120" height="80" fill="#4472c4"/></svg>';
const CHART_IMG = '<img class="vector-object" data-kind="chart" width="120" height="80" src="data:image/svg+xml;base64,'
  + Buffer.from(CHART_SVG).toString('base64') + '">';
const PLAIN_IMG = '<img width="80" height="60" src="data:image/gif;base64,'
  + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60">'
    + '<rect width="80" height="60" fill="#d05050"/></svg>').toString('base64') + '">';

/* In-page: snapshot the SERIALIZED document (__WO_FLAT_HTML__ parsed into
 * blocks/markup) + live-DOM placement (sheets, selection, focus, dialogs,
 * ctx-menu rows, comment threads, tracked-change markers). */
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
    const sel = window.getSelection();
    const anc = sel && sel.anchorNode;
    const anchorCell = anc ? (anc.nodeType === 1
      ? (anc.closest ? anc.closest('td, th') : null)
      : (anc.parentElement ? anc.parentElement.closest('td, th') : null)) : null;
    const selection = sel ? {
      text: sel.toString(),
      rangeCount: sel.rangeCount,
      isCollapsed: sel.isCollapsed,
      anchorCellText: anchorCell ? anchorCell.textContent : null,
    } : null;
    const activeEl = document.activeElement ? {
      id: document.activeElement.id || null,
      tag: document.activeElement.tagName,
      cls: String(document.activeElement.className || ''),
      dataTab: document.activeElement.getAttribute
        ? document.activeElement.getAttribute('data-tab') : null,
      dataCmd: document.activeElement.getAttribute
        ? document.activeElement.getAttribute('data-cmd') : null,
      inDialog: !!(document.activeElement.closest
        && document.activeElement.closest('[id$="-dialog"], .dialog-overlay, .insert-pop')),
      inRibbonBand: !!(document.activeElement.closest
        && document.activeElement.closest('#toolbar, .titlebar, .ribbon-tabs')),
    } : null;
    const openDialogs = ['find-dialog', 'link-dialog', 'paragraph-settings-dialog',
      'image-alt-dialog', 'trackchanges-dialog', 'comment-dialog']
      .filter((id) => { const d = document.getElementById(id); return d && d.classList.contains('open'); });
    const ctxMenu = document.getElementById('ctx-menu');
    const ctxRows = ctxMenu
      ? [...ctxMenu.querySelectorAll('button[data-ctx]')].map((b) => ({
        action: b.dataset.ctx, showif: b.getAttribute('data-showif') || null, hidden: b.hidden,
      })) : null;
    const tracked = {
      insLive: ed.querySelectorAll('ins.track-insert').length,
      delLive: ed.querySelectorAll('del.track-delete').length,
      insFlat: parsed.body.querySelectorAll('ins.track-insert').length,
      delFlat: parsed.body.querySelectorAll('del.track-delete').length,
      insTexts: [...ed.querySelectorAll('ins.track-insert')].map((x) => x.textContent),
      delTexts: [...ed.querySelectorAll('del.track-delete')].map((x) => x.textContent),
      firstAuthor: (ed.querySelector('ins.track-insert, del.track-delete') || {}).getAttribute
        ? ed.querySelector('ins.track-insert, del.track-delete').getAttribute('data-author') : null,
    };
    const commentsLive = [...ed.querySelectorAll('span.comment')].map((s) => ({
      id: s.getAttribute('data-id'),
      author: s.getAttribute('data-author'),
      text: s.getAttribute('data-comment'),
      replies: (() => { try { return JSON.parse(s.getAttribute('data-replies') || '[]'); } catch (_) { return []; } })(),
      resolved: s.getAttribute('data-resolved') === '1',
      wrapped: (s.textContent || '').trim(),
    }));
    const commentsFlat = [...parsed.body.querySelectorAll('span.comment')].map((s) => ({
      id: s.getAttribute('data-id'),
      text: s.getAttribute('data-comment'),
      replies: s.getAttribute('data-replies') || null,
      resolved: s.getAttribute('data-resolved') || null,
      wrapped: (s.textContent || '').trim(),
    }));
    const commentsPanel = document.getElementById('comments-panel');
    const reviewPanel = document.getElementById('review-panel');
    const pages = [...ed.querySelectorAll('.wo-page')];
    return {
      flat,
      hasBr: /<br\b/i.test(flat),
      blocks,
      rawBlocks,
      sheets: pages.length,
      selection,
      activeEl,
      openDialogs,
      trackOn: ed.classList.contains('track-on'),
      tracked,
      commentsLive,
      commentsFlat,
      commentsPanelVisible: !!commentsPanel && !commentsPanel.hidden,
      commentsItems: commentsPanel
        ? [...commentsPanel.querySelectorAll('#comments-list .review-item')].map((it) => ({
          resolved: it.classList.contains('resolved'),
          text: (it.querySelector('.review-text') || {}).textContent || '',
          replies: [...it.querySelectorAll('.review-reply-text')].map((r) => r.textContent || ''),
          actions: [...it.querySelectorAll('.review-actions button')].map((b) => b.textContent || ''),
        })) : null,
      reviewItems: reviewPanel && !reviewPanel.hidden
        ? reviewPanel.querySelectorAll('#review-list .review-item').length : null,
      anchorCount: parsed.body.querySelectorAll('a[href]').length,
      firstHref: (parsed.body.querySelector('a[href]') || {}).getAttribute
        ? parsed.body.querySelector('a[href]').getAttribute('href') : null,
      firstAnchorText: (parsed.body.querySelector('a[href]') || {}).textContent
        ? (parsed.body.querySelector('a[href]').textContent || '').trim() : null,
      boldCount: parsed.body.querySelectorAll('strong, b').length,
      emCount: parsed.body.querySelectorAll('em, i').length,
      ulCount: parsed.body.querySelectorAll('ul').length,
      olCount: parsed.body.querySelectorAll('ol').length,
      listItems: parsed.body.querySelectorAll('li').length,
      tableRowsFlat: parsed.body.querySelectorAll('table tr').length,
      tableCellsFlat: parsed.body.querySelectorAll('table td, table th').length,
      editorAlive: !!ed && ed.children.length > 0,
    };
  });
}

/* First serialized block's alignment, read honestly from its markup. */
async function firstBlockAlign(page) {
  return page.evaluate(() => {
    const flat = window.__WO_FLAT_HTML__();
    const el = new DOMParser().parseFromString(flat, 'text/html').body
      .children[0];
    if (!el) return null;
    const style = el.getAttribute('style') || '';
    const m = /text-align:\s*([a-z]+)/i.exec(style);
    return {
      tag: el.tagName,
      style,
      align: (m ? m[1] : (el.tagName === 'CENTER' ? 'center' : null)),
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
    // Caret box for a right-click at the caret (so placement -> right-click
    // needs NO intermediate evaluate: the decay discipline).
    const cr = r.getBoundingClientRect();
    return {
      ok: true,
      focused: (document.activeElement || {}).id || null,
      text: tn.textContent,
      offset,
      caret: (cr.width || cr.height)
        ? { x: cr.left + 2, y: (cr.top + cr.bottom) / 2 }
        : null,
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
        // Selection box for a right-click ON the selection (no intermediate
        // evaluate: the decay discipline).
        const rr = r.getBoundingClientRect();
        return {
          ok: true, node: n.textContent, start: i,
          caret: (rr.width || rr.height)
            ? { x: rr.left + 2, y: (rr.top + rr.bottom) / 2 } : null,
        };
      }
    }
    return { ok: false };
  }, needle);
}

/* (reserved) viewport coords of a text needle — superseded by the caret rect
 * returned from placeCaret/selectText, which keep placement+click in ONE
 * evaluate per the decay discipline. */

async function openRibbonTab(page, tab) {
  await page.click(`.ribbon-tab[data-tab="${tab}"]`, { timeout: 5000 });
}

/* Right-click at viewport coords and read the custom ctx-menu state. */
async function rightClick(page, x, y) {
  await page.mouse.click(x, y, { button: 'right' });
  await page.waitForTimeout(UI_SETTLE);
  return page.evaluate(() => {
    const m = document.getElementById('ctx-menu');
    if (!m) return { present: false };
    const visible = m.querySelectorAll('button[data-ctx]:not([hidden])');
    return {
      present: true,
      open: !m.hidden,
      visibleActions: [...visible].map((b) => b.dataset.ctx),
      rect: (() => { const r = m.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })(),
    };
  });
}

/* Keyboard-walk backwards from the editor into the ribbon (real keypresses,
 * no focus() bootstrap): Shift+Tab until focus lands on a ribbon tab. The
 * active ribbon page's controls precede the strip in backwards order, so
 * this can take dozens of hops on a full Home page. */
async function walkBackIntoRibbon(page, maxHops = 80) {
  const walk = [];
  for (let i = 0; i < maxHops; i++) {
    await page.keyboard.press('Shift+Tab');
    const f = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        id: el.id || null,
        tag: el.tagName,
        cls: String(el.className || '').slice(0, 60),
        dataTab: el.getAttribute ? el.getAttribute('data-tab') : null,
        isRibbonTab: !!(el.classList && el.classList.contains('ribbon-tab')),
        inRibbonBand: !!(el.closest && el.closest('#toolbar, .titlebar, .ribbon-tabs')),
      };
    });
    walk.push(f);
    if (f.isRibbonTab) return { ok: true, hops: i + 1, walk };
  }
  return { ok: false, hops: maxHops, walk };
}

/* Keyboard-walk forwards (Tab) until `pred` matches the active element. */
async function walkForwardTo(page, pred, maxHops = 40) {
  const path = [];
  for (let i = 0; i < maxHops; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate((p) => {
      const el = document.activeElement;
      return {
        id: el.id || null, tag: el.tagName,
        cls: String(el.className || '').slice(0, 40),
        dataCmd: el.getAttribute ? el.getAttribute('data-cmd') : null,
        hit: !!eval(p),
      };
    }, pred);
    path.push(f.id || f.dataCmd || f.cls || f.tag);
    if (f.hit) return { ok: true, hops: i + 1, path, focused: f };
  }
  return { ok: false, hops: maxHops, path };
}

/* Enable track changes through the real UI route (Collaboration tab button;
 * its click also opens the info dialog — close it like a user does). */
async function enableTrackChanges(page) {
  await openRibbonTab(page, 'collaboration');
  await page.click('#btn-track-changes', { timeout: 5000 });
  await page.waitForFunction(() => {
    const d = document.getElementById('trackchanges-dialog');
    return d && d.classList.contains('open');
  }, { timeout: 5000 });
  await page.click('#btn-trackchanges-close', { timeout: 5000 });
  await page.waitForTimeout(UI_SETTLE);
  return page.evaluate(() => ({
    trackOn: document.getElementById('editor').classList.contains('track-on'),
    ariaPressed: document.getElementById('btn-track-changes').getAttribute('aria-pressed'),
    dialogClosed: !document.getElementById('trackchanges-dialog').classList.contains('open'),
  }));
}

/* Accept/Reject every review item through the review panel buttons. */
async function reviewAll(page, action) {
  const clicks = [];
  for (let i = 0; i < 8; i++) {
    const n = await page.locator('#review-list .review-item').count();
    if (n === 0) break;
    const btn = page.locator('#review-list .review-item button')
      .filter({ hasText: action === 'accept' ? 'Accept' : 'Reject' }).first();
    await btn.click({ timeout: 5000 });
    await page.waitForTimeout(UI_SETTLE);
    clicks.push(n);
  }
  return clicks;
}

/* Cases. Each scenario does its own live-input sequence (fresh context per
 * case) and returns { measured, checks }. checks = [name, ok, detail]. */
const CASES = [
  // ── BEH-12: dialog apply ─────────────────────────────────────────
  {
    id: 'BEH-12a', beh: 'BEH-12', name: 'Link dialog OK: text + URL fields land in the document',
    seed: '<p>alpha beta</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      await openRibbonTab(page, 'insert');
      await page.click('#btn-link', { timeout: 5000 });
      await page.waitForFunction(() => document.getElementById('link-dialog').classList.contains('open'),
        { timeout: 5000 });
      await page.fill('#link-url', 'https://example.com/wo');
      await page.fill('#link-text', 'Linked text');
      await page.click('#btn-link-ok', { timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const anchor = after.blocks[0] || '';
      return {
        measured: {
          dialog: 'link-dialog (#link-url text field + #link-text text field)',
          urlTyped: 'https://example.com/wo', textTyped: 'Linked text',
          dialogClosedAfterOk: !after.openDialogs.includes('link-dialog'),
          anchorCount: after.anchorCount, firstHref: after.firstHref,
          firstAnchorText: after.firstAnchorText, blockAfter: after.blocks[0],
          serializationChanged: after.flat !== before.flat,
        },
        checks: [
          ['OK closed the dialog', !after.openDialogs.includes('link-dialog'),
            `openDialogs=${JSON.stringify(after.openDialogs)}`],
          ['the anchor landed in the serialized doc', after.anchorCount === 1,
            `anchors=${after.anchorCount} flat=${after.flat.slice(0, 140)}`],
          ['href is exactly the URL field value', after.firstHref === 'https://example.com/wo',
            `href=${JSON.stringify(after.firstHref)}`],
          ['anchor text is exactly the Text-to-display field value',
            after.firstAnchorText === 'Linked text', `text=${JSON.stringify(after.firstAnchorText)}`],
          ['anchor is inline in the original block', anchor.includes('alpha beta') && anchor.includes('Linked text'),
            `block=${JSON.stringify(anchor)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-12b', beh: 'BEH-12', name: 'Paragraph settings dialog OK: select + number fields land in the doc',
    seed: '<p>indent me please</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const placed = await placeCaret(page, { p: 0, offset: 4 }); // in "indent me"
      if (!placed || !placed.ok) throw new Error('caret not placed: ' + JSON.stringify(placed));
      const pt = placed.caret;
      if (!pt) throw new Error('no caret coords for right-click');
      const menu = await rightClick(page, pt.x, pt.y);
      if (!menu.open) throw new Error('ctx menu did not open: ' + JSON.stringify(menu));
      await page.click('#ctx-menu button[data-ctx="ParagraphSettings"]', { timeout: 5000 });
      await page.waitForFunction(() => document.getElementById('paragraph-settings-dialog').classList.contains('open'),
        { timeout: 5000 });
      await page.selectOption('#ps-align', 'center');
      await page.fill('#ps-first-line', '24');
      await page.click('#btn-ps-ok', { timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const align = await firstBlockAlign(page);
      return {
        measured: {
          dialog: 'paragraph-settings-dialog (via ctx menu ParagraphSettings row)',
          selectField: 'ps-align=center', numberField: 'ps-first-line=24',
          dialogClosedAfterOk: !after.openDialogs.includes('paragraph-settings-dialog'),
          firstBlock: align, blockText: after.blocks[0],
          serializationChanged: after.flat !== before.flat,
        },
        checks: [
          ['OK closed the dialog', !after.openDialogs.includes('paragraph-settings-dialog'),
            `openDialogs=${JSON.stringify(after.openDialogs)}`],
          ['the SELECT field landed (first block text-align:center)',
            align && align.align === 'center', `firstBlock=${JSON.stringify(align)}`],
          ['the NUMBER field landed (text-indent:24px)',
            !!(align && /text-indent:\s*24px/.test(align.style)), `style=${JSON.stringify(align && align.style)}`],
          ['the paragraph text is untouched', after.blocks[0] === 'indent me please',
            `blocks=${JSON.stringify(after.blocks)}`],
          ['serialization actually changed (apply, not no-op)', after.flat !== before.flat,
            `changed=${after.flat !== before.flat}`],
        ],
      };
    },
  },
  {
    id: 'BEH-12c', beh: 'BEH-12', name: 'Dialog Cancel leaves the document byte-identical',
    seed: '<p>untouched body</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      await openRibbonTab(page, 'insert');
      await page.click('#btn-link', { timeout: 5000 });
      await page.waitForFunction(() => document.getElementById('link-dialog').classList.contains('open'),
        { timeout: 5000 });
      await page.fill('#link-url', 'https://example.com/cancel');
      await page.fill('#link-text', 'never applied');
      await page.click('#btn-link-cancel', { timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          dialog: 'link-dialog', fieldsEdited: true, cancelClicked: true,
          dialogClosed: !after.openDialogs.includes('link-dialog'),
          serializationUnchanged: after.flat === before.flat,
          anchors: after.anchorCount, blocksBefore: before.blocks, blocksAfter: after.blocks,
        },
        checks: [
          ['Cancel closed the dialog', !after.openDialogs.includes('link-dialog'),
            `openDialogs=${JSON.stringify(after.openDialogs)}`],
          ['serialized doc byte-identical to pre-dialog state', after.flat === before.flat,
            `flatBefore=${before.flat.slice(0, 80)} flatAfter=${after.flat.slice(0, 80)}`],
          ['no anchor was created', after.anchorCount === 0, `anchors=${after.anchorCount}`],
          ['block text unchanged', after.blocks[0] === 'untouched body',
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },

  // ── BEH-13: shortcut keys ────────────────────────────────────────
  {
    id: 'BEH-13a', beh: 'BEH-13', name: 'Ctrl+B bolds the selection (wo-command bus)',
    seed: '<p>make target bold</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const sel = await selectText(page, 'target');
      if (!sel.ok) throw new Error('selection not placed');
      await page.keyboard.press('Control+b'); // IMMEDIATELY after placement
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+B', bound: 'emitCommand("bold")',
          boldCountBefore: before.boldCount, boldCountAfter: after.boldCount,
          selectionText: 'target', blockAfter: after.blocks[0],
          flatSnippet: (after.flat.match(/<(strong|b)[^>]*>[^<]*<\/(strong|b)>/) || [])[0] || null,
        },
        checks: [
          ['bold marker appeared in serialization', after.boldCount === before.boldCount + 1,
            `bold ${before.boldCount} -> ${after.boldCount}`],
          ['the SELECTED text is what got bolded', (after.flat.match(/<(strong|b)[^>]*>target<\/(strong|b)>/) || []).length > 0,
            `flat=${after.flat.slice(0, 140)}`],
          ['plain text outside the selection untouched', after.blocks[0] === 'make target bold',
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13b', beh: 'BEH-13', name: 'Ctrl+I italicizes the selection',
    seed: '<p>plain target line</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const sel = await selectText(page, 'target');
      if (!sel.ok) throw new Error('selection not placed');
      await page.keyboard.press('Control+i');
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+I', bound: 'emitCommand("italic")',
          emCountBefore: before.emCount, emCountAfter: after.emCount,
          flatSnippet: (after.flat.match(/<(em|i)[^>]*>[^<]*<\/(em|i)>/) || [])[0] || null,
        },
        checks: [
          ['italic marker appeared in serialization', after.emCount === before.emCount + 1,
            `em ${before.emCount} -> ${after.emCount}`],
          ['the SELECTED text is what got italicized', (after.flat.match(/<(em|i)[^>]*>target<\/(em|i)>/) || []).length > 0,
            `flat=${after.flat.slice(0, 140)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13c', beh: 'BEH-13', name: 'Ctrl+Z undoes the bold step byte-exactly',
    seed: '<p>undo target now</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const plain = await snapshot(page);
      const sel = await selectText(page, 'target');
      if (!sel.ok) throw new Error('selection not placed');
      await page.keyboard.press('Control+b');
      await page.waitForTimeout(UI_SETTLE);
      const bolded = await snapshot(page);
      await page.keyboard.press('Control+z');
      await page.waitForTimeout(REFLOW_SETTLE);
      const undone = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+Z', bound: 'runCommand("undo") (explicit snapshot chain)',
          flatPlainLen: plain.flat.length, flatBoldLen: bolded.flat.length,
          flatUndoneLen: undone.flat.length,
          byteIdenticalToPlain: undone.flat === plain.flat,
          boldAfterUndo: undone.boldCount,
        },
        checks: [
          ['bold step applied first (marker present)', bolded.boldCount === 1,
            `bold=${bolded.boldCount}`],
          ['Ctrl+Z restored the EXACT pre-format serialization', undone.flat === plain.flat,
            `plain=${plain.flat.slice(0, 90)} undone=${undone.flat.slice(0, 90)}`],
          ['bold marker gone after undo', undone.boldCount === 0, `bold=${undone.boldCount}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13d', beh: 'BEH-13', name: 'Ctrl+Y redoes the undone step byte-exactly',
    seed: '<p>redo target now</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const sel = await selectText(page, 'target');
      if (!sel.ok) throw new Error('selection not placed');
      await page.keyboard.press('Control+b');
      await page.waitForTimeout(UI_SETTLE);
      const bolded = await snapshot(page);
      await page.keyboard.press('Control+z');
      await page.waitForTimeout(UI_SETTLE);
      await page.keyboard.press('Control+y');
      await page.waitForTimeout(REFLOW_SETTLE);
      const redone = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+Y', bound: 'runCommand("redo")',
          flatBold: bolded.flat.length, flatRedone: redone.flat.length,
          byteIdenticalToBold: redone.flat === bolded.flat,
          boldAfterRedo: redone.boldCount,
        },
        checks: [
          ['Ctrl+Y re-applied the step byte-exactly', redone.flat === bolded.flat,
            `bold=${bolded.flat.slice(0, 90)} redone=${redone.flat.slice(0, 90)}`],
          ['bold marker back after redo', redone.boldCount === 1, `bold=${redone.boldCount}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13e', beh: 'BEH-13', name: 'Ctrl+S fires the save flow (POST payload carries the doc)',
    seed: '<p>save me ok</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type(' now');
      await page.keyboard.press('Control+s'); // IMMEDIATELY after input
      await page.waitForTimeout(600);
      const after = await snapshot(page);
      const saves = await page.evaluate(() => window.__WO_SAVES__);
      const statusAfter = await page.evaluate(() =>
        (document.getElementById('sb-save-state') || {}).textContent || null);
      return {
        measured: {
          combo: 'Ctrl+S', bound: 'saveDocument() -> POST /api/documents/<id>/save',
          savePosts: saves.length,
          lastPayloadHasDoc: !!(saves.length && /save me ok now/.test(saves[saves.length - 1].html || '')),
          saveUrl: saves.length ? saves[saves.length - 1].url : null,
          statusAfter,
        },
        checks: [
          ['the save POST fired exactly (>=1)', saves.length >= 1, `posts=${saves.length}`],
          ['the POST payload is the serialized document', !!(saves.length && /save me ok now/.test(saves[saves.length - 1].html || '')),
            `payload=${saves.length ? String(saves[saves.length - 1].html).slice(0, 100) : 'none'}`],
          ['save state reported to the user', /saved/i.test(String(statusAfter || '')),
            `status=${JSON.stringify(statusAfter)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13f', beh: 'BEH-13', name: 'Ctrl+H opens Find and lands in the REPLACE field',
    seed: '<p>find in me</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 0 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.press('Control+h'); // IMMEDIATELY after placement
      await page.waitForTimeout(UI_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+H', bound: 'openFindDialog(true) (document-scoped handler)',
          dialogOpen: after.openDialogs.includes('find-dialog'),
          focus: after.activeEl,
        },
        checks: [
          ['find-dialog opened', after.openDialogs.includes('find-dialog'),
            `openDialogs=${JSON.stringify(after.openDialogs)}`],
          ['focus is in the REPLACE field (Ctrl+H semantics)',
            after.activeEl && after.activeEl.id === 'find-replace',
            `activeEl=${JSON.stringify(after.activeEl)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13g', beh: 'BEH-13', name: 'Ctrl+K fires the hyperlink command (link dialog opens)',
    seed: '<p>link target here</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 5 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.press('Control+k'); // IMMEDIATELY after placement
      await page.waitForTimeout(UI_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+K', bound: 'emitCommand("link") -> insertLink()',
          dialogOpen: after.openDialogs.includes('link-dialog'),
          focus: after.activeEl,
          prefillText: await page.evaluate(() =>
            (document.getElementById('link-text') || {}).value || null),
        },
        checks: [
          ['link-dialog opened from the shortcut', after.openDialogs.includes('link-dialog'),
            `openDialogs=${JSON.stringify(after.openDialogs)}`],
          ['the URL field has focus (dialog ready for input)',
            after.activeEl && after.activeEl.id === 'link-url',
            `activeEl=${JSON.stringify(after.activeEl)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13h', beh: 'BEH-13', name: 'Ctrl+E centers the caret paragraph',
    seed: '<p>center this line</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await firstBlockAlign(page);
      const placed = await placeCaret(page, { p: 0, offset: 3 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.press('Control+e'); // IMMEDIATELY after placement
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await firstBlockAlign(page);
      const snap = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+E', bound: 'emitCommand("justifyCenter")',
          before, after, blockText: snap.blocks[0],
        },
        checks: [
          ['first block is centered in serialization', after && after.align === 'center',
            `before=${JSON.stringify(before)} after=${JSON.stringify(after)}`],
          ['text content untouched', snap.blocks[0] === 'center this line',
            `blocks=${JSON.stringify(snap.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13i', beh: 'BEH-13', name: 'Ctrl+Shift+L turns the paragraph into a bullet list',
    seed: '<p>bullet target line</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const placed = await placeCaret(page, { p: 0, offset: 3 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.press('Control+Shift+l'); // IMMEDIATELY after placement
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          combo: 'Ctrl+Shift+L', bound: 'emitCommand("insertUnorderedList")',
          ulBefore: before.ulCount, ulAfter: after.ulCount,
          listItemsAfter: after.listItems, blockAfter: after.blocks[0],
        },
        checks: [
          ['a <ul> with the text appeared in serialization',
            after.ulCount === before.ulCount + 1 && after.listItems >= 1,
            `ul ${before.ulCount} -> ${after.ulCount}, li=${after.listItems}`],
          ['the list wraps the original text', (after.blocks[0] || '').includes('bullet target line'),
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-13j', beh: 'BEH-13', declared: true,
    name: 'Ctrl+D (OO paragraph-dialog combo) — measured loudly, whatever it does',
    seed: '<p>ctrl-d probe</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const placed = await placeCaret(page, { p: 0, offset: 2 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.press('Control+d'); // IMMEDIATELY after placement
      await page.waitForTimeout(UI_SETTLE);
      const after = await snapshot(page);
      const dialogOpened = after.openDialogs.length > 0;
      return {
        measured: {
          combo: 'Ctrl+D',
          implemented: dialogOpened
            ? 'a dialog opened'
            : 'NO-OP: Ctrl+D is NOT bound in WO (only Ctrl+Alt+D = endnote) and not preventDefault-ed — browser-native territory (OO binds the paragraph dialog there). Recorded as a loud no-op, not skipped.',
          openDialogs: after.openDialogs,
          serializationUnchanged: after.flat === before.flat,
        },
        checks: [
          ['Ctrl+D opens a dialog (OO shortcut-table parity)', dialogOpened,
            `openDialogs=${JSON.stringify(after.openDialogs)} (WO keydown binds no "d" combo; recorded as measured gap / declared divergence)`],
          ['doc otherwise untouched', after.flat === before.flat,
            `changed=${after.flat !== before.flat}`],
        ],
      };
    },
  },

  // ── BEH-14: context menu ─────────────────────────────────────────
  {
    id: 'BEH-14a', beh: 'BEH-14', name: 'Right-click in BODY opens the custom context menu',
    seed: '<p>right click body text</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 6 }); // in "right click"
      if (!placed || !placed.ok) throw new Error('caret not placed');
      const pt = placed.caret;
      if (!pt) throw new Error('no caret coords for right-click');
      const menu = await rightClick(page, pt.x, pt.y);
      return {
        measured: {
          menu, nativeSuppressedContract: 'document contextmenu preventDefault outside #editor (OO parity)',
          alwaysRows: (menu.visibleActions || []).filter((a) => ['Cut', 'Copy', 'Paste'].includes(a)),
        },
        checks: [
          ['custom #ctx-menu opened (not hidden)', menu.present && menu.open,
            `menu=${JSON.stringify({ present: menu.present, open: menu.open })}`],
          ['clipboard rows present', ['Cut', 'Copy', 'Paste'].every((a) => (menu.visibleActions || []).includes(a)),
            `visible=${JSON.stringify(menu.visibleActions)}`],
          ['menu is positioned at the click point', menu.rect && menu.rect.w > 0 && menu.rect.h > 0,
            `rect=${JSON.stringify(menu.rect)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-14b', beh: 'BEH-14', name: 'Body menu Bold row acts on the SELECTED target',
    seed: '<p>bold me via ctx</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const sel = await selectText(page, 'bold me');
      if (!sel.ok) throw new Error('selection not placed');
      const pt = sel.caret;
      if (!pt) throw new Error('no selection coords for right-click');
      const menu = await rightClick(page, pt.x, pt.y);
      const formatRowsShown = ['Bold', 'Italic', 'Underline'].every((a) => (menu.visibleActions || []).includes(a));
      await page.click('#ctx-menu button[data-ctx="Bold"]', { timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          formatRowsShown,
          boldCountBefore: before.boldCount, boldCountAfter: after.boldCount,
          boldedText: (after.flat.match(/<(strong|b)[^>]*>([^<]*)<\/(strong|b)>/) || [])[2] || null,
          menuClosedAfterAct: !(await page.evaluate(() => !document.getElementById('ctx-menu').hidden)),
        },
        checks: [
          ['the menu opened with the format rows (non-collapsed text selection)', formatRowsShown,
            `visible=${JSON.stringify(menu.visibleActions)}`],
          ['Bold acted on the RIGHT target (the selection, nothing else)',
            (after.flat.match(/<(strong|b)[^>]*>bold me<\/(strong|b)>/) || []).length > 0,
            `flat=${after.flat.slice(0, 140)}`],
          ['exactly one bold marker created', after.boldCount === before.boldCount + 1,
            `bold ${before.boldCount} -> ${after.boldCount}`],
          ['the rest of the block stayed plain', after.blocks[0] === 'bold me via ctx',
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-14c', beh: 'BEH-14', name: 'Table-cell menu shows table rows; Insert row below acts in THAT table',
    seed: '<p>before table</p><table><tbody><tr><td>aaa</td><td>bbb</td></tr>'
      + '<tr><td>ccc</td><td>ddd</td></tr></tbody></table>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await snapshot(page);
      const placed = await placeCaret(page, { cell: [1, 1], offset: 'end' }); // cell "ddd"
      if (!placed || !placed.ok) throw new Error('caret not placed in cell: ' + JSON.stringify(placed));
      const box = await page.evaluate(() => {
        const tbl = document.querySelector('#editor table');
        const td = tbl.rows[1].cells[1];
        const r = td.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, cellText: td.textContent };
      });
      const menu = await rightClick(page, box.x, box.y);      const tableRowsShown = ['TableRowBelow', 'TableColRight', 'TableDeleteRow']
        .every((a) => (menu.visibleActions || []).includes(a));
      const bodyOnlyRowsLeaked = ['Bold', 'Italic'].every((a) => (menu.visibleActions || []).includes(a));
      await page.click('#ctx-menu button[data-ctx="TableRowBelow"]', { timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          rightClickedCell: box.cellText,
          tableRowsShown, characterRowsAlsoShown: bodyOnlyRowsLeaked,
          visibleActions: menu.visibleActions,
          rowsBefore: before.tableRowsFlat, rowsAfter: after.tableRowsFlat,
          cellsBefore: before.tableCellsFlat, cellsAfter: after.tableCellsFlat,
        },
        checks: [
          ['menu opened with the TABLE rows (data-showif="table")', tableRowsShown,
            `visible=${JSON.stringify(menu.visibleActions)}`],
          ['Insert row below acted on the right table (rows 2 -> 3)',
            after.tableRowsFlat === before.tableRowsFlat + 1,
            `rows ${before.tableRowsFlat} -> ${after.tableRowsFlat}`],
          ['new row carries the same column count', after.tableCellsFlat === before.tableCellsFlat + 2,
            `cells ${before.tableCellsFlat} -> ${after.tableCellsFlat}`],
          ['original cell text preserved', ['aaa', 'bbb', 'ccc', 'ddd'].every((t) => after.flat.includes(t)),
            `flat=${after.flat.slice(0, 160)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-14d', beh: 'BEH-14', name: 'Image menu shows image rows; Edit alt text opens the image dialog',
    seed: '<p>pic holder</p><p>' + PLAIN_IMG + '</p><p>after pic</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const img = page.locator('#editor img').first();
      await img.click({ button: 'right', timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      const menu = await page.evaluate(() => {
        const m = document.getElementById('ctx-menu');
        return {
          open: !m.hidden,
          visibleActions: [...m.querySelectorAll('button[data-ctx]:not([hidden])')].map((b) => b.dataset.ctx),
        };
      });
      const imageRowsShown = ['EditAltText', 'ReplaceImage', 'ActualSize']
        .every((a) => (menu.visibleActions || []).includes(a));
      await page.click('#ctx-menu button[data-ctx="EditAltText"]', { timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          imageRowsShown, visibleActions: menu.visibleActions,
          altDialogOpen: after.openDialogs.includes('image-alt-dialog'),
          openDialogs: after.openDialogs,
        },
        checks: [
          ['menu opened with the IMAGE rows (data-showif="image")', imageRowsShown,
            `visible=${JSON.stringify(menu.visibleActions)}`],
          ['EditAltText acted on the RIGHT target (image alt-text dialog opened)',
            after.openDialogs.includes('image-alt-dialog'),
            `openDialogs=${JSON.stringify(after.openDialogs)}`],
          ['image still in the doc', (await page.evaluate(() =>
            document.querySelectorAll('#editor img').length)) >= 1, 'img present'],
        ],
      };
    },
  },

  // ── BEH-16: ribbon keyboard navigation ───────────────────────────
  {
    id: 'BEH-16a', beh: 'BEH-16', name: 'Shift+Tab from the document reaches the ribbon tab strip',
    seed: '<p>nav start</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const focusBefore = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
      const walk = await walkBackIntoRibbon(page);
      return {
        measured: {
          route: 'Shift+Tab (trusted CDP keypresses) from #editor',
          focusBefore, reachedTab: walk.ok, hops: walk.hops,
          walk: walk.walk.map((w) => w.id || w.dataTab || w.cls || w.tag),
          landedOn: walk.walk[walk.walk.length - 1],
        },
        checks: [
          ['focus left the document and reached a .ribbon-tab', walk.ok,
            `hops=${walk.hops} walk=${JSON.stringify(walk.walk.slice(0, 8))}`],
          ['the reached element is inside the ribbon band', walk.ok && walk.walk[walk.walk.length - 1].inRibbonBand,
            `landed=${JSON.stringify(walk.walk[walk.walk.length - 1])}`],
        ],
      };
    },
  },
  {
    id: 'BEH-16b', beh: 'BEH-16', name: 'ArrowLeft/ArrowRight move focus AND activate ribbon tabs (roving tabindex)',
    seed: '<p>nav arrows</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const walk = await walkBackIntoRibbon(page);
      if (!walk.ok) throw new Error('Shift+Tab never reached a ribbon tab: ' + JSON.stringify(walk.walk));
      const startTab = await page.evaluate(() => ({
        tab: document.activeElement.getAttribute('data-tab'),
        selected: document.activeElement.getAttribute('aria-selected'),
      }));
      await page.keyboard.press('ArrowRight'); // trusted CDP key on the tablist
      await page.waitForTimeout(UI_SETTLE);
      const right = await page.evaluate(() => {
        const el = document.activeElement;
        const page2 = document.querySelector('.ribbon-page.active');
        return {
          focusedTab: el.getAttribute('data-tab'), focusedId: el.id || null,
          ariaSelected: el.getAttribute('aria-selected'),
          activePage: page2 ? page2.getAttribute('data-tab') : null,
          ownTabindex: el.getAttribute('tabindex'),
          otherTabindex: [...document.querySelectorAll('.ribbon-tab')]
            .filter((t) => t !== el).map((t) => t.getAttribute('tabindex')),
        };
      });
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(UI_SETTLE);
      const back = await page.evaluate(() => ({
        focusedTab: document.activeElement.getAttribute('data-tab'),
        ariaSelected: document.activeElement.getAttribute('aria-selected'),
        activePage: (document.querySelector('.ribbon-page.active') || {}).getAttribute
          ? document.querySelector('.ribbon-page.active').getAttribute('data-tab') : null,
      }));
      return {
        measured: {
          route: 'Shift+Tab into the strip, then ArrowRight/ArrowLeft on the tablist',
          enteredVia: { hops: walk.hops, tab: startTab.tab },
          afterRight: right, afterLeft: back,
        },
        checks: [
          ['ArrowRight moved focus to the NEXT visible tab', right.focusedTab === 'insert',
            `start=${startTab.tab} focused=${right.focusedTab}`],
          ['ArrowRight ACTIVATED that tab (aria-selected + page switch)',
            right.ariaSelected === 'true' && right.activePage === right.focusedTab,
            `aria=${right.ariaSelected} activePage=${right.activePage}`],
          ['roving tabindex: the selected tab is the only tab stop',
            right.ownTabindex === '0' && right.otherTabindex.every((t) => t === '-1'),
            `own=${right.ownTabindex} others=${JSON.stringify(right.otherTabindex)}`],
          ['ArrowLeft moved back and re-activated the start tab',
            back.focusedTab === startTab.tab && back.activePage === back.focusedTab,
            `back=${JSON.stringify(back)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-16c', beh: 'BEH-16', name: 'Tab walks into the active page controls; Enter fires the focused control (bold)',
    seed: '<p>fire target via keyboard</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const sel = await selectText(page, 'target'); // selection must survive the focus walk
      if (!sel.ok) throw new Error('selection not placed');
      const walk = await walkBackIntoRibbon(page);
      if (!walk.ok) throw new Error('Shift+Tab never reached a ribbon tab');
      // normalize onto the Home tab with the keyboard
      await page.keyboard.press('Home');
      await page.waitForTimeout(UI_SETTLE);
      const onHome = await page.evaluate(() => document.activeElement.getAttribute('data-tab'));
      const fwd = await walkForwardTo(page,
        'el.getAttribute && el.getAttribute("data-cmd") === "bold"', 40);
      const enteredPage = fwd.ok;
      let fired = null;
      if (enteredPage) {
        await page.keyboard.press('Enter'); // native button activation -> click -> emitCommand
        await page.waitForTimeout(REFLOW_SETTLE);
        const after = await snapshot(page);
        fired = {
          boldCount: after.boldCount,
          boldedText: (after.flat.match(/<(strong|b)[^>]*>([^<]*)<\/(strong|b)>/) || [])[2] || null,
          block: after.blocks[0],
        };
      }
      return {
        measured: {
          route: 'Shift+Tab -> Home -> Tab walk to #btn-bold -> Enter',
          onHome, controlReached: enteredPage, hopsToBold: fwd.hops,
          pathSample: fwd.path.slice(0, 12), boldResult: fired,
        },
        checks: [
          ['Home key landed on the first tab (WAI-ARIA tabs)', onHome === 'home',
            `onHome=${JSON.stringify(onHome)}`],
          ['Tab walk reached the Bold control on the active page', enteredPage,
            `hops=${fwd.hops} path=${JSON.stringify(fwd.path.slice(0, 10))}`],
          ['Enter on the focused control FIRED bold on the selection',
            fired && fired.boldCount === 1 && fired.boldedText === 'target',
            `fired=${JSON.stringify(fired)}`],
        ],
      };
    },
  },

  // ── BEH-17: contextual tabs ──────────────────────────────────────
  {
    id: 'BEH-17a', beh: 'BEH-17', name: 'Selecting a chart object auto-reveals + activates the chart-design contextual tab',
    seed: '<p>chart intro</p><p>' + CHART_IMG + '</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const before = await page.evaluate(() => {
        const t = document.querySelector('.ribbon-tab[data-tab="chart-design"]');
        return { hidden: t.hidden, selected: t.getAttribute('aria-selected'), cls: t.className };
      });
      await page.locator('#editor img[data-kind="chart"]').first()
        .click({ timeout: 5000 }); // real user route: click the object
      await page.waitForTimeout(UI_SETTLE);
      const after = await page.evaluate(() => {
        const t = document.querySelector('.ribbon-tab[data-tab="chart-design"]');
        const p = document.querySelector('.ribbon-page[data-tab="chart-design"]');
        return {
          hidden: t.hidden, selected: t.getAttribute('aria-selected'), cls: t.className,
          pageActive: p.classList.contains('active'),
          homeDeselected: document.querySelector('.ribbon-tab[data-tab="home"]').getAttribute('aria-selected'),
        };
      });
      return {
        measured: {
          contextualTab: 'chart-design (RIB-003)',
          before, after,
          object: 'img.vector-object[data-kind="chart"]',
        },
        checks: [
          ['contextual tab was hidden before selection', before.hidden === true,
            `before=${JSON.stringify(before)}`],
          ['selecting the object REVEALED the tab', after.hidden === false,
            `after=${JSON.stringify(after)}`],
          ['and ACTIVATED it (aria-selected + page switch)', after.selected === 'true' && after.pageActive,
            `selected=${after.selected} pageActive=${after.pageActive}`],
          ['it carries the contextual accent class', /contextual/.test(after.cls),
            `cls=${JSON.stringify(after.cls)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-17b', beh: 'BEH-17', name: 'Clicking away hides the contextual tab (home falls back)',
    seed: '<p>deselect intro</p><p>' + CHART_IMG + '</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      await page.locator('#editor img[data-kind="chart"]').first().click({ timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      const shown = await page.evaluate(() => {
        const t = document.querySelector('.ribbon-tab[data-tab="chart-design"]');
        return { hidden: t.hidden, selected: t.getAttribute('aria-selected') };
      });
      await page.locator('#editor p').first().click({ timeout: 5000 }); // click away
      await page.waitForTimeout(UI_SETTLE);
      const after = await page.evaluate(() => {
        const t = document.querySelector('.ribbon-tab[data-tab="chart-design"]');
        const p = document.querySelector('.ribbon-page.active');
        return {
          hidden: t.hidden, selected: t.getAttribute('aria-selected'), cls: t.className,
          activePage: p ? p.getAttribute('data-tab') : null,
        };
      });
      return {
        measured: {
          contextualTab: 'chart-design (RIB-003)',
          shownAfterPick: shown, afterDeselect: after,
          hidePath: 'click-elsewhere -> hideChartDesignTab() (aria-selected fallback to home)',
        },
        checks: [
          ['tab was shown after the object pick (setup)', shown.hidden === false && shown.selected === 'true',
            `shown=${JSON.stringify(shown)}`],
          ['clicking away HID the tab', after.hidden === true,
            `after=${JSON.stringify(after)}`],
          ['deselected it (aria-selected cleared)', after.selected === 'false',
            `selected=${after.selected}`],
          ['ribbon fell back to a normal tab', ['home', 'insert'].includes(after.activePage),
            `activePage=${JSON.stringify(after.activePage)}`],
        ],
      };
    },
  },

  // ── BEH-24: track changes flow ───────────────────────────────────
  {
    id: 'BEH-24a', beh: 'BEH-24', name: 'Tracking on: typed insert is MARKED (ins.track-insert + author)',
    seed: '<p>alpha beta gamma</p>',
    scenario: async (page) => {
      const tc = await enableTrackChanges(page);
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 6 }); // after "alpha "
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type('XX'); // IMMEDIATELY after placement
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          toggle: tc, typed: 'XX', tracked: after.tracked,
          markedContract: 'per-keystroke tracking: one input event -> one ins.track-insert (adjacent same-author insertions are NOT merged)',
          insJoined: after.tracked.insTexts.join(''),
          blockAfter: after.blocks[0], flatSnippet: after.flat.slice(0, 200),
        },
        checks: [
          ['track-changes toggled on via the ribbon button', tc.trackOn && tc.ariaPressed === 'true',
            `toggle=${JSON.stringify(tc)}`],
          ['the typed insert is MARKED in live DOM', after.tracked.insLive >= 1,
            `insLive=${after.tracked.insLive}`],
          ['and in SERIALIZED state carrying the full typed text',
            after.tracked.insFlat >= 1 && after.tracked.insTexts.join('') === 'XX',
            `ins=${JSON.stringify(after.tracked.insTexts)} flat=${after.flat.slice(0, 160)}`],
          ['the markers carry the author', !!after.tracked.firstAuthor,
            `author=${JSON.stringify(after.tracked.firstAuthor)}`],
          ['block text reflects the insert at the caret', after.blocks[0] === 'alpha XXbeta gamma',
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-24b', beh: 'BEH-24', name: 'Tracking on: deleting a selection is MARKED (del.track-delete keeps the text)',
    seed: '<p>alpha beta gamma</p>',
    scenario: async (page) => {
      const tc = await enableTrackChanges(page);
      await page.locator('#editor').click();
      const sel = await selectText(page, 'beta');
      if (!sel.ok) throw new Error('selection not placed');
      await page.keyboard.press('Backspace'); // IMMEDIATELY after placement
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      return {
        measured: {
          toggle: tc, deletedSelection: 'beta', tracked: after.tracked,
          delInFlat: /<del class="track-delete"[^>]*>beta<\/del>/.test(after.flat),
          flatSnippet: after.flat.slice(0, 200),
        },
        checks: [
          ['the deletion is MARKED in live DOM (not applied)', after.tracked.delLive === 1,
            `delLive=${after.tracked.delLive}`],
          ['and in SERIALIZED state with the text inside the del',
            after.tracked.delFlat === 1 && /<del class="track-delete"[^>]*>beta<\/del>/.test(after.flat),
            `flat=${after.flat.slice(0, 160)}`],
          ['the marker carries the author', !!after.tracked.firstAuthor,
            `author=${JSON.stringify(after.tracked.firstAuthor)}`],
          ['the text is NOT gone (tracked deletion, OO semantics)', after.flat.includes('beta'),
            `flat=${after.flat.slice(0, 120)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-24c', beh: 'BEH-24', name: 'ACCEPT every tracked change yields the exact accept-final state',
    seed: '<p>alpha beta gamma</p>',
    scenario: async (page) => {
      const tc = await enableTrackChanges(page);
      await page.locator('#editor').click();
      const placed = await placeCaret(page, { p: 0, offset: 6 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type('XX');
      const sel = await selectText(page, 'beta');
      if (!sel.ok) throw new Error('selection for delete not placed');
      await page.keyboard.press('Backspace');
      await page.waitForTimeout(UI_SETTLE);
      const marked = await snapshot(page);
      await page.click('#btn-review-changes', { timeout: 5000 }); // open the review panel
      await page.waitForTimeout(UI_SETTLE);
      const clicks = await reviewAll(page, 'accept');
      await page.waitForTimeout(REFLOW_SETTLE);
      const final = await snapshot(page);
      return {
        measured: {
          toggle: tc, marked: { ins: marked.tracked.insFlat, del: marked.tracked.delFlat },
          accepted: clicks, finalBlocks: final.blocks,
          finalFlat: final.flat.slice(0, 200),
          markersLeft: final.tracked.insLive + final.tracked.delLive,
        },
        checks: [
          ['setup marked tracked ins + tracked del (per-keystroke ins)',
            marked.tracked.insFlat >= 1 && marked.tracked.delFlat === 1,
            `marked=${JSON.stringify({ ins: marked.tracked.insFlat, del: marked.tracked.delFlat })}`],
          ['ACCEPT removed every marker', final.tracked.insLive + final.tracked.delLive === 0
            && final.tracked.insFlat + final.tracked.delFlat === 0,
            `left=${final.tracked.insLive + final.tracked.delLive}`],
          ['final state is EXACTLY accept-final (XX kept, beta gone)',
            final.blocks.length === 1 && final.blocks[0] === 'alpha XX gamma',
            `blocks=${JSON.stringify(final.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-24d', beh: 'BEH-24', name: 'REJECT every tracked change restores the exact pre-edit state',
    seed: '<p>alpha beta gamma</p>',
    scenario: async (page) => {
      const tc = await enableTrackChanges(page);
      await page.locator('#editor').click();
      const pristine = await snapshot(page);
      const placed = await placeCaret(page, { p: 0, offset: 6 });
      if (!placed || !placed.ok) throw new Error('caret not placed');
      await page.keyboard.type('XX');
      const sel = await selectText(page, 'beta');
      if (!sel.ok) throw new Error('selection for delete not placed');
      await page.keyboard.press('Backspace');
      await page.waitForTimeout(UI_SETTLE);
      const marked = await snapshot(page);
      await page.click('#btn-review-changes', { timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      const clicks = await reviewAll(page, 'reject');
      await page.waitForTimeout(REFLOW_SETTLE);
      const final = await snapshot(page);
      return {
        measured: {
          toggle: tc, marked: { ins: marked.tracked.insFlat, del: marked.tracked.delFlat },
          rejected: clicks, finalBlocks: final.blocks,
          byteIdenticalToPristine: final.flat === pristine.flat,
          markersLeft: final.tracked.insLive + final.tracked.delLive,
        },
        checks: [
          ['setup marked tracked ins + tracked del (per-keystroke ins)',
            marked.tracked.insFlat >= 1 && marked.tracked.delFlat === 1,
            `marked=${JSON.stringify({ ins: marked.tracked.insFlat, del: marked.tracked.delFlat })}`],
          ['REJECT removed every marker', final.tracked.insLive + final.tracked.delLive === 0,
            `left=${final.tracked.insLive + final.tracked.delLive}`],
          ['final state is EXACTLY reject-final (XX gone, beta back)',
            final.blocks.length === 1 && final.blocks[0] === 'alpha beta gamma',
            `blocks=${JSON.stringify(final.blocks)}`],
          ['serialized doc byte-identical to the pre-edit state', final.flat === pristine.flat,
            `pristine=${pristine.flat.slice(0, 80)} final=${final.flat.slice(0, 80)}`],
        ],
      };
    },
  },

  // ── BEH-25: comments flow ────────────────────────────────────────
  {
    id: 'BEH-25a', beh: 'BEH-25', name: 'Add a comment on a selection: dialog -> span.comment lands in store + serialization',
    seed: '<p>anchor word tail</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const sel = await selectText(page, 'word');
      if (!sel.ok) throw new Error('selection not placed');
      await openRibbonTab(page, 'collaboration');
      await page.click('#btn-comment', { timeout: 5000 });
      await page.waitForFunction(() => document.getElementById('comment-dialog').classList.contains('open'),
        { timeout: 5000 });
      await page.fill('#comment-body', 'First note');
      await page.click('#btn-comment-ok', { timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const c = after.commentsFlat[0] || {};
      return {
        measured: {
          route: 'select "word" -> Collaboration tab -> #btn-comment -> dialog -> OK',
          dialogClosed: !after.openDialogs.includes('comment-dialog'),
          comment: after.commentsFlat[0] || null, liveComment: after.commentsLive[0] || null,
          panelVisible: after.commentsPanelVisible, items: after.commentsItems,
          blockAfter: after.blocks[0],
        },
        checks: [
          ['dialog closed after Comment OK', !after.openDialogs.includes('comment-dialog'),
            `openDialogs=${JSON.stringify(after.openDialogs)}`],
          ['span.comment in SERIALIZED state with the body', after.commentsFlat.length === 1
            && c.text === 'First note',
            `comments=${JSON.stringify(after.commentsFlat)}`],
          ['the anchor wraps the SELECTED text ("word")', c.wrapped === 'word',
            `wrapped=${JSON.stringify(c.wrapped)}`],
          ['identity + authorship present (data-id/data-author)', !!c.id && !!(after.commentsLive[0] || {}).author,
            `id=${JSON.stringify(c.id)} author=${JSON.stringify((after.commentsLive[0] || {}).author)}`],
          ['comments panel opened and agrees with the store', after.commentsPanelVisible
            && (after.commentsItems || []).length === 1
            && ((after.commentsItems || [])[0] || {}).text === 'First note',
            `panel=${after.commentsPanelVisible} items=${JSON.stringify(after.commentsItems)}`],
          ['surrounding text untouched', after.blocks[0] === 'anchor word tail',
            `blocks=${JSON.stringify(after.blocks)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-25b', beh: 'BEH-25', name: 'REPLY to a comment: data-replies updated in store, serialization and UI',
    seed: '<p>anchor word tail</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const sel = await selectText(page, 'word');
      if (!sel.ok) throw new Error('selection not placed');
      await openRibbonTab(page, 'collaboration');
      await page.click('#btn-comment', { timeout: 5000 });
      await page.waitForFunction(() => document.getElementById('comment-dialog').classList.contains('open'),
        { timeout: 5000 });
      await page.fill('#comment-body', 'Root note');
      await page.click('#btn-comment-ok', { timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      await page.fill('#comments-panel .reply-textarea', 'Second note');
      await page.click('#comments-panel .review-reply-input button', { timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      let replies = [];
      try { replies = JSON.parse((after.commentsFlat[0] || {}).replies || '[]'); } catch (_) { /* noop */ }
      return {
        measured: {
          root: after.commentsFlat[0] || null, replies, items: after.commentsItems,
          uiReplyRows: ((after.commentsItems || [])[0] || {}).replies || [],
        },
        checks: [
          ['the reply landed in data-replies (serialized store)', replies.length === 1
            && replies[0].text === 'Second note',
            `replies=${JSON.stringify(replies)}`],
          ['the reply carries an author', !!(replies[0] || {}).author,
            `author=${JSON.stringify((replies[0] || {}).author)}`],
          ['the comments UI renders the reply thread', (((after.commentsItems || [])[0] || {}).replies || [])
            .includes('Second note'),
            `uiReplies=${JSON.stringify(((after.commentsItems || [])[0] || {}).replies)}`],
          ['root comment body untouched', (after.commentsFlat[0] || {}).text === 'Root note',
            `root=${JSON.stringify(after.commentsFlat[0])}`],
        ],
      };
    },
  },
  {
    id: 'BEH-25c', beh: 'BEH-25', name: 'RESOLVE a comment: data-resolved set in store + UI marks it resolved',
    seed: '<p>anchor word tail</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const sel = await selectText(page, 'word');
      if (!sel.ok) throw new Error('selection not placed');
      await openRibbonTab(page, 'collaboration');
      await page.click('#btn-comment', { timeout: 5000 });
      await page.waitForFunction(() => document.getElementById('comment-dialog').classList.contains('open'),
        { timeout: 5000 });
      await page.fill('#comment-body', 'Resolve me');
      await page.click('#btn-comment-ok', { timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      await page.locator('#comments-list .review-actions button', { hasText: 'Resolve' })
        .first().click({ timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const after = await snapshot(page);
      const c = after.commentsFlat[0] || {};
      return {
        measured: {
          comment: c, liveResolved: (after.commentsLive[0] || {}).resolved,
          items: after.commentsItems,
        },
        checks: [
          ['data-resolved="1" in the SERIALIZED store', c.resolved === '1',
            `comment=${JSON.stringify(c)}`],
          ['live DOM agrees (parseThread sees resolved)', (after.commentsLive[0] || {}).resolved === true,
            `live=${JSON.stringify(after.commentsLive[0])}`],
          ['the UI item is marked resolved', ((after.commentsItems || [])[0] || {}).resolved === true,
            `items=${JSON.stringify(after.commentsItems)}`],
          ['the anchored text survives resolve', c.wrapped === 'word',
            `wrapped=${JSON.stringify(c.wrapped)}`],
        ],
      };
    },
  },
  {
    id: 'BEH-25d', beh: 'BEH-25', name: 'DELETE a comment unwraps the anchor; and the anchor SURVIVES a later edit',
    seed: '<p>anchor word tail</p>',
    scenario: async (page) => {
      await page.locator('#editor').click();
      const sel = await selectText(page, 'word');
      if (!sel.ok) throw new Error('selection not placed');
      await openRibbonTab(page, 'collaboration');
      await page.click('#btn-comment', { timeout: 5000 });
      await page.waitForFunction(() => document.getElementById('comment-dialog').classList.contains('open'),
        { timeout: 5000 });
      await page.fill('#comment-body', 'Doomed note');
      await page.click('#btn-comment-ok', { timeout: 5000 });
      await page.waitForTimeout(UI_SETTLE);
      const withComment = await snapshot(page);
      // The anchor-survives-edit half: edit the paragraph AROUND the comment.
      const placed = await placeCaret(page, { text: 'tail', offset: 'end' });
      if (!placed || !placed.ok) throw new Error('caret not placed after comment');
      await page.keyboard.type(' more'); // IMMEDIATELY after placement
      await page.waitForTimeout(REFLOW_SETTLE);
      const edited = await snapshot(page);
      // Then delete the comment through the panel button (real UI route).
      await page.locator('#comments-list .review-actions button', { hasText: 'Delete' })
        .first().click({ timeout: 5000 });
      await page.waitForTimeout(REFLOW_SETTLE);
      const deleted = await snapshot(page);
      const before = withComment.commentsFlat[0] || {};
      const afterEdit = edited.commentsFlat[0] || {};
      return {
        measured: {
          added: before, afterEdit: afterEdit,
          editedBlocks: edited.blocks,
          afterDelete: { comments: deleted.commentsFlat.length, blocks: deleted.blocks },
          panelClosedAfterDelete: !deleted.commentsPanelVisible || (deleted.commentsItems || []).length === 0,
        },
        checks: [
          ['comment present before the edit', withComment.commentsFlat.length === 1,
            `comments=${JSON.stringify(withComment.commentsFlat)}`],
          ['ANCHOR SURVIVED the edit (same id, same wrap, same body)',
            afterEdit.id === before.id && afterEdit.wrapped === 'word' && afterEdit.text === 'Doomed note',
            `before=${JSON.stringify(before)} after=${JSON.stringify(afterEdit)}`],
          ['the edit landed around the anchor', edited.blocks[0] === 'anchor word tail more',
            `blocks=${JSON.stringify(edited.blocks)}`],
          ['DELETE removed the comment from store + serialization',
            deleted.commentsFlat.length === 0 && (deleted.commentsLive || []).length === 0,
            `afterDelete=${JSON.stringify(deleted.commentsFlat)}`],
          ['DELETE unwrapped the text (no content lost)', deleted.blocks[0] === 'anchor word tail more',
            `blocks=${JSON.stringify(deleted.blocks)}`],
        ],
      };
    },
  },
];

(async () => {
  const out = {
    probe: 'ledger/beh-cohort3.test.mjs',
    feature: 'behavior.cohort-3',
    beh_rows: ['BEH-12', 'BEH-13', 'BEH-14', 'BEH-16', 'BEH-17', 'BEH-24', 'BEH-25'],
    asserts_on: 'window.__WO_FLAT_HTML__() serialized doc state (blocks/markup/comment+track markers) + live-DOM UI state (dialogs, ctx-menu rows, ribbon focus/aria, panels)',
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
  const summary = `beh-cohort3: ran=${out.ok} pass=${passed}/${out.cases.length}`
    + ` measuredGaps=[${gaps}] beh=[${out.beh_rows.join(',')}] editor=${editor.source}`;
  console.log(summary);
  process.exit(out.ok && !out.error ? 0 : 1);
})();
