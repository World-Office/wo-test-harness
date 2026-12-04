#!/usr/bin/env node
/* L2 BEHAVIORAL probe cohort BEH-COHORT-1: BEH-02 / BEH-03 / BEH-04
 * (census/behavioral-inventory.md) — the first LIVE-keypress behavioral tier.
 *
 * Drives the RUNNING vanilla wysiwyg editor the way a user does (real,
 * trusted key events via Playwright keyboard -> CDP) and asserts the
 * resulting document state is CORRECT — not merely that the editor exists:
 *
 *   BEH-02  Enter              -> new block; following text moves to it
 *   BEH-03  Shift+Enter        -> soft break (<br>) in the SAME block, text
 *                                 stays on a .wo-page sheet (LRB-01 gray-void
 *                                 regression guard)
 *   BEH-04  Backspace / Delete / Ctrl+Backspace at block boundaries ->
 *                                 correct unit removed / blocks merged
 *                                 without corruption
 *
 * Assertions are made on the SERIALIZED document state —
 * window.__WO_FLAT_HTML__() (the editor's single serialization point: save
 * payload, offline queue, export) parsed into blocks — plus on-sheet
 * placement checks in the live DOM (every text node inside a .wo-page; no
 * bare text directly under #editor = the gray backdrop).
 *
 * Boot recipe = ledger/link-dialog-l4.test.mjs: editor dir resolution
 * (env -> historical -> preserved legacy/wysiwyg-python-editor git archive
 * -> snapshot), python3 http.server on a free port, stubbed fetch seeding
 * GET /api/documents/<id>/html. Each case gets a FRESH context (no state
 * bleed). The keypress recipe: click #editor, then ed.focus() FIRST,
 * then a collapsed Range on the seed text node, then page.keyboard.press
 * IMMEDIATELY (no awaits in between — the editor's async re-sync decays
 * ranges onto detached nodes). Wait REFLOW_SETTLE for scheduleReflow's
 * debounce before reading state.
 *
 * Writes ledger/beh-cohort1.json. Exit 0 iff every case asserted its real
 * effect (measurement may be false-parity — gaps are reported, never
 * hidden); 1 = probe broken or an effect regressed — loud, never silent.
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
const OUT = path.join(LEDGER_DIR, 'beh-cohort1.json');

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
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-beh1-editor-'));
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
      console.error(`beh-cohort1: WARNING measuring stale snapshot checkout ${dir} `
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

/* The probe cases. caret = {p: paragraph index, offset: offset in its first
 * text node}; key = the Playwright key sequence pressed at that caret. */
const CASES = [
  {
    id: 'BEH-02a', beh: 'BEH-02', name: 'Enter splits a paragraph — tail moves to the new block',
    seed: '<p>head mid tail</p>', caret: { p: 0, offset: 9 }, key: 'Enter',
    expect: (s) => [
      ['block count 1 -> 2', s.after.blocks.length === 2, `blocks=${JSON.stringify(s.after.blocks)}`],
      ['head stays in block 1', s.after.blocks[0] === 'head mid', `b0=${JSON.stringify(s.after.blocks[0])}`],
      ['tail moved to block 2', s.after.blocks[1] === 'tail', `b1=${JSON.stringify(s.after.blocks[1])}`],
      ['text preserved', s.preserved === 'head mid tail', `preserved=${JSON.stringify(s.preserved)}`],
    ],
  },
  {
    id: 'BEH-02b', beh: 'BEH-02', name: 'Enter mid-document adds a block, following text moves',
    seed: '<p>one</p><p>two.tail</p>', caret: { p: 1, offset: 4 }, key: 'Enter',
    expect: (s) => [
      ['block count 2 -> 3', s.after.blocks.length === 3, `blocks=${JSON.stringify(s.after.blocks)}`],
      ['tail is the new last block', s.after.blocks[2] === 'tail', `b2=${JSON.stringify(s.after.blocks[2])}`],
      ['leading blocks untouched', s.after.blocks[0] === 'one' && s.after.blocks[1] === 'two.',
        `blocks=${JSON.stringify(s.after.blocks)}`],
    ],
  },
  {
    id: 'BEH-03a', beh: 'BEH-03', name: 'Shift+Enter inserts a soft break — same block, text stays on sheet',
    seed: '<p>before after</p>', caret: { p: 0, offset: 7 }, key: 'Shift+Enter',
    expect: (s) => [
      ['still ONE block (no paragraph split)', s.after.blocks.length === 1,
        `blocks=${JSON.stringify(s.after.blocks)}`],
      ['<br> in serialized block', s.after.hasBr, `flat=${s.after.flat.slice(0, 160)}`],
      ['text preserved across the break', s.preserved === 'before after', `preserved=${JSON.stringify(s.preserved)}`],
      ['no text off-sheet (gray void)', s.after.offSheet.length === 0,
        `offSheet=${JSON.stringify(s.after.offSheet)}`],
      ['no bare text directly under #editor', s.after.bareRootText.length === 0,
        `bare=${JSON.stringify(s.after.bareRootText)}`],
    ],
  },
  {
    id: 'BEH-04a', beh: 'BEH-04', name: 'Backspace at block start merges with the previous block',
    seed: '<p>one</p><p>two</p>', caret: { p: 1, offset: 0 }, key: 'Backspace',
    expect: (s) => [
      ['blocks merged 2 -> 1', s.after.blocks.length === 1, `blocks=${JSON.stringify(s.after.blocks)}`],
      ['merged text corruption-free', s.preserved === 'onetwo', `preserved=${JSON.stringify(s.preserved)}`],
    ],
  },
  {
    id: 'BEH-04b', beh: 'BEH-04', name: 'Delete at block end merges the following block',
    seed: '<p>one</p><p>two</p>', caret: { p: 0, offset: 3 }, key: 'Delete',
    expect: (s) => [
      ['blocks merged 2 -> 1', s.after.blocks.length === 1, `blocks=${JSON.stringify(s.after.blocks)}`],
      ['merged text corruption-free', s.preserved === 'onetwo', `preserved=${JSON.stringify(s.preserved)}`],
    ],
  },
  {
    id: 'BEH-04c', beh: 'BEH-04', name: 'Backspace mid-block removes exactly one character',
    seed: '<p>abXcd</p>', caret: { p: 0, offset: 3 }, key: 'Backspace',
    expect: (s) => [
      ['single block survives', s.after.blocks.length === 1, `blocks=${JSON.stringify(s.after.blocks)}`],
      ['only X removed', s.preserved === 'abcd', `preserved=${JSON.stringify(s.preserved)}`],
    ],
  },
  {
    id: 'BEH-04d', beh: 'BEH-04', name: 'Ctrl+Backspace removes the whole preceding word',
    seed: '<p>alpha beta gamma</p>', caret: { p: 0, offset: 16 }, key: 'Control+Backspace',
    expect: (s) => [
      ['single block survives', s.after.blocks.length === 1, `blocks=${JSON.stringify(s.after.blocks)}`],
      ['word "gamma" removed as a unit', s.preserved === 'alpha beta', `preserved=${JSON.stringify(s.preserved)}`],
    ],
  },
];

/* In-page: snapshot BEFORE (sanity: seed actually loaded) and AFTER the
 * keypress — serialized blocks from __WO_FLAT_HTML__ + live-DOM placement. */
async function snapshot(page) {
  return page.evaluate(() => {
    const ed = document.getElementById('editor');
    const flat = typeof window.__WO_FLAT_HTML__ === 'function'
      ? window.__WO_FLAT_HTML__()
      : ed.innerHTML;
    const parsed = new DOMParser().parseFromString(flat, 'text/html');
    const blocks = [...parsed.body.children]
      .filter((el) => el.tagName !== 'BR')
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length > 0);
    const offSheet = [];
    const bareRootText = [];
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (!(n.textContent || '').trim()) continue;
      if (!n.parentElement.closest('.wo-page')) offSheet.push(n.textContent.trim().slice(0, 60));
      if (n.parentElement === ed) bareRootText.push(n.textContent.trim().slice(0, 60));
    }
    return {
      flat,
      hasBr: /<br\b/i.test(flat),
      blocks,
      offSheet,
      bareRootText,
      editorAlive: !!ed && ed.children.length > 0,
    };
  });
}

/* In-page: focus FIRST, then collapse a Range at the sentinel caret. The
 * caller must page.keyboard.press immediately after this resolves. */
function placeCaret(page, caret) {
  return page.evaluate(({ p, offset }) => {
    const ed = document.getElementById('editor');
    const ps = ed.querySelectorAll('p');
    const para = ps[p];
    if (!para) return 'no-p';
    const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
    const tn = walker.nextNode();
    if (!tn) return 'no-text';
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
  }, caret);
}

(async () => {
  const out = {
    probe: 'ledger/beh-cohort1.test.mjs',
    feature: 'behavior.cohort-1',
    beh_rows: ['BEH-02', 'BEH-03', 'BEH-04'],
    asserts_on: 'window.__WO_FLAT_HTML__() serialized doc state (blocks) + .wo-page sheet placement',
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
      const rec = { ...c, seed: c.seed, caret: c.caret, key: c.key,
        before: null, after: null, checks: [], ok: false, error: null };
      try {
        const ctx = await browser.newContext();
        const page = await ctx.newPage();
        await page.addInitScript(stubInit, { seed: c.seed });
        await page.goto(`http://127.0.0.1:${PORT}/index.html`,
          { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForSelector('#editor', { timeout: 20000 });
        await page.waitForTimeout(BOOT_MS);

        // REAL user route: click into the editor, then place the caret.
        await page.locator('#editor').click();
        rec.before = await snapshot(page);
        if (!rec.before.editorAlive) throw new Error('editor did not render the seed');
        const placed = await placeCaret(page, c.caret);
        if (!placed || !placed.ok) throw new Error('caret not placed: ' + JSON.stringify(placed));

        // Press IMMEDIATELY — no await in between (re-sync decays ranges).
        await page.keyboard.press(c.key);
        await page.waitForTimeout(REFLOW_SETTLE);

        rec.after = await snapshot(page);
        rec.preserved = norm(rec.after.blocks.join(' '));
        rec.checks = c.expect({
          before: rec.before, after: rec.after, preserved: rec.preserved,
        }).map(([name, ok, detail]) => ({ name, ok: !!ok, detail: String(detail).slice(0, 200) }));
        rec.ok = rec.checks.every((k) => k.ok);
        await ctx.close();
      } catch (e) {
        rec.error = String(e && e.message || e).slice(0, 300);
      }
      out.cases.push(rec);
      console.log(`  ${rec.ok ? 'ok  ' : 'FAIL'} ${c.id} [${c.beh}] ${c.name}`
        + (rec.error ? ' — ' + rec.error : '')
        + (rec.ok ? '' : ' — ' + rec.checks.filter((k) => !k.ok)
          .map((k) => k.name + ' (' + k.detail + ')').join('; ')));
    }
    out.ok = out.cases.every((c) => c.ok && !c.error);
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
  const passed = out.cases.filter((c) => c.ok).length;
  const summary = `beh-cohort1: ok=${out.ok} cases=${passed}/${out.cases.length}`
    + ` beh=[BEH-02,BEH-03,BEH-04] editor=${editor.source}`;
  console.log(summary);
  process.exit(out.ok && !out.error ? 0 : 1);
})();
