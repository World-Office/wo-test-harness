#!/usr/bin/node
/* L4 FIDELITY probe: link-dialog FIELD-level parity (campaign L4-001).
 *
 * The structural census (census-wo-dialogs.cjs) proves the link dialog
 * EXISTS (and could only force-open it — "cmd insertLink" is not a routed
 * command; the real route is the #btn-link toolbar click / wo-command
 * "link"). This probe asks the L4 question: does the dialog carry the OO
 * Hyperlink window's FIELD contract, opened the way a user opens it?
 *
 *   1. boots the vanilla wysiwyg editor (served locally, fetch stubbed —
 *      same boot as ledger/roundtrip.cjs),
 *   2. clicks the REAL toolbar route (#btn-link),
 *   3. extracts the dialog's visible fields + buttons (same extraction as
 *      census-wo-dialogs.cjs),
 *   4. joins them against the declared OO contract below (the OO rig
 *      census cannot open OO's hyperlink window — the "Link" trigger
 *      there captures Bookmarks — so the OO field list is DECLARED here
 *      and pinned by this probe; it flips deliberately, PROBES-dict
 *      spirit from ai-contracts.py),
 *   5. functional check: fill the URL field + Insert -> an <a href>
 *      must appear in #editor (a field that exists but does nothing is
 *      not parity).
 *
 * Writes ledger/link-dialog-l4.json (merged by ledger/build.py as the
 * `dialog.link-dialog.l4` row). Exit code: 0 = measured (parity may be
 * false — gaps are reported, not hidden); 1 = probe broken (dialog never
 * opened / editor dead) — loud, never a silent stub.
 *
 * Env: WO_EDITOR_DIR (explicit editor dir override; default resolves the
 *      vanilla wysiwyg app — historical checkout, else the preserved
 *      legacy/wysiwyg-python-editor git ref, else an on-disk snapshot).
 */
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import net from 'node:net';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const LEDGER_DIR = path.dirname(new URL(import.meta.url).pathname);
const CENSUS_DIR = path.join(LEDGER_DIR, '..');
const OUT = path.join(LEDGER_DIR, 'link-dialog-l4.json');

// Editor app resolution (2026-12-04 fix for the dead default below). The
// vanilla wysiwyg editor was RETIRED from the server repo deployment
// (2026-11-16, commit 8ff58b9f4 "move documenteditor-wysiwyg off main to
// legacy/wysiwyg-python-editor") and /home/weiss/git/World-Office/server
// no longer ships it — the probe then died at page load ("#editor" never
// appears) and earlier still at browserType.launch during a parallel-probe
// storm. Resolution order, first hit wins:
//   1. WO_EDITOR_DIR env (explicit override; must contain index.html),
//   2. the historical canonical checkout, if it ever comes back,
//   3. git-archive extraction of the PRESERVED editor line
//      (legacy/wysiwyg-python-editor) into a temp dir — the editor's
//      final state incl. the Text-to-display link field (661546015),
//   4. last resort: any on-disk snapshot checkout (stale; recorded in
//      the artifact via editor_dir/editor_source so it stays auditable).
const EDITOR_RELPATH = 'apps/web/apps/documenteditor-wysiwyg';

// 2nd priority: the historical canonical checkout (pre-retire location).
const HISTORICAL_EDITOR_DIR
  = '/home/weiss/git/World-Office/server/' + EDITOR_RELPATH;
// Last resort: on-disk snapshot checkouts — NOT the editor line's tip
// (e.g. the wo-server-fleet checkout sits on a stale Oct-09 campaign
// snapshot without the Text-to-display field), so they are measured only
// when nothing better exists and are recorded in the artifact.
const SNAPSHOT_EDITOR_DIRS = [
  '/home/weiss/git/wo-server-fleet/' + EDITOR_RELPATH,
];

// Repos that carry the preserved editor line, most canonical first.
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
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-link-l4-editor-'));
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
      console.error(`link-dialog-l4: WARNING measuring stale snapshot checkout ${dir} `
        + '(preserved legacy/wysiwyg-python-editor ref unavailable) — artifact records the source');
      return { dir, source: 'on-disk snapshot checkout (stale)' };
    }
  }
  throw new Error('no editor dir found: WO_EDITOR_DIR unset, historical checkout missing ('
    + HISTORICAL_EDITOR_DIR + '), no preserved legacy/wysiwyg-python-editor ref extractable, '
    + 'no snapshot checkout (not in ' + SNAPSHOT_EDITOR_DIRS.join(', ') + ')');
}

// Declared OO Hyperlink window field contract (external link mode).
// OO order: Text to display, then the link target. WO ships URL only —
// that gap is the honest L4 delta this row reports.
const OO_FIELDS = ['Text to display', 'URL'];

const SEED_HTML = '<p>link l4 sentinel alpha text.</p>';
const BOOT_MS = 2500;

function loadPlaywright() {
  for (const c of [path.join(CENSUS_DIR, 'node_modules', 'playwright')]) {
    try { return require(c); } catch (_) { /* try next */ }
  }
  const { execSync } = require('node:child_process');
  try {
    return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  } catch (_) { /* fallthrough */ }
  throw new Error('playwright not found (census/node_modules nor global)');
}

/* chromium.launch can die transiently under a parallel-probe storm
 * ("browserType.launch: Target page, context or browser has been closed" —
 * the recorded 2026-11-16 failure while sibling probes launched fine);
 * retry with backoff so one bad spawn doesn't score the row L0. */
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
  const child = spawn('/usr/bin/python3',
    ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', dir],
    { stdio: ['ignore', 'ignore', 'pipe'] });
  let err = '';
  child.stderr.on('data', (d) => { err += d.toString(); });
  child._errbuf = () => err;
  return child;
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

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
  .replace(/\s+/g, ' ').trim();

(async () => {
  const out = {
    probe: 'ledger/link-dialog-l4.test.mjs',
    feature: 'dialog.link-dialog.l4',
    oo_fields: OO_FIELDS,
    openedBy: null, wo: null,
    covered: 0, total: OO_FIELDS.length, missing: [], mapping: {},
    parity: false, functional: false, functional_text: false, error: null,
    capturedAt: new Date().toISOString(),
  };

  const editor = resolveEditorDir();
  out.editor_dir = editor.dir;
  out.editor_source = editor.source;

  const PORT = await freePort();
  const srv = startStaticServer(PORT, editor.dir);
  const browser = launchChromiumWithRetry(loadPlaywright());
  try {
    const b = await browser;
    const ctx = await b.newContext();
    const page = await ctx.newPage();
    await page.addInitScript(stubInit, { seed: SEED_HTML });
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('#editor', { timeout: 20000 });
    await page.waitForTimeout(BOOT_MS);

    // 1) REAL user route: activate the Insert ribbon tab, then the visible
    //    toolbar button (id-wired buttons need a real click — a DOM el.click()
    //    on a hidden element is not proof).
    await page.click('.ribbon-tab[data-tab="insert"]', { timeout: 5000 });
    await page.click('#btn-link', { timeout: 5000 });
    await page.waitForTimeout(300);
    const opened = await page.evaluate(() => {
      const d = document.getElementById('link-dialog');
      // note: .dialog-overlay is position:fixed — offsetParent is null by
      // definition; visibility = the .open class + non-none display.
      return !!d && d.classList.contains('open')
        && (getComputedStyle(d).display || '') !== 'none';
    });
    if (!opened) throw new Error('link-dialog did not open via #btn-link click');
    out.openedBy = 'click #btn-link (toolbar Insert link)';

    // 2) measure the field contract (same extraction as census-wo-dialogs.cjs)
    out.wo = await page.evaluate((id) => {
      const el = document.getElementById(id);
      const titleEl = el.querySelector("[id$='-title']") || el.querySelector('h1,h2,h3');
      const fields = [];
      for (const lab of el.querySelectorAll('label')) {
        const text = (lab.textContent || '').trim();
        if (!text) continue;
        const idFor = lab.getAttribute('for');
        const ctrl = idFor ? el.querySelector('#' + CSS.escape(idFor)) : null;
        fields.push({
          label: text,
          tag: ctrl ? ctrl.tagName.toLowerCase() : 'text',
          type: ctrl ? (ctrl.getAttribute('type') || 'text') : 'text',
        });
      }
      const buttons = [...el.querySelectorAll('button')]
        .filter((bn) => bn.offsetParent !== null)
        .map((bn) => (bn.textContent || '').trim()).filter(Boolean);
      return { id, title: (titleEl && titleEl.textContent || '').trim(), fields, buttons };
    }, 'link-dialog');

    // 3) OO field join (declared contract): normalized exact or containment.
    for (const want of OO_FIELDS) {
      const wn = norm(want);
      const hit = out.wo.fields.find((f) => norm(f.label) === wn)
        || out.wo.fields.find((f) => wn.length >= 4 && (norm(f.label).includes(wn) || wn.includes(norm(f.label))));
      if (hit) { out.covered += 1; out.mapping[want] = hit.label; }
      else out.missing.push(want);
    }
    out.parity = out.missing.length === 0;

    // 4) functional: URL field + Insert must produce an anchor.
    await page.fill('#link-url', 'https://example.com/l4-probe');
    await page.click('#btn-link-ok', { timeout: 3000 });
    await page.waitForTimeout(300);
    out.functional = await page.evaluate(() =>
      !!document.querySelector('#editor a[href*="example.com/l4-probe"]'));

    // 5) functional: "Text to display" must drive the anchor text (OO
    //    semantics — a field that exists but does nothing is not parity).
    await page.click('.ribbon-tab[data-tab="insert"]', { timeout: 5000 });
    await page.click('#btn-link', { timeout: 5000 });
    await page.waitForTimeout(200);
    await page.fill('#link-text', 'Example display text');
    await page.fill('#link-url', 'https://example.com/l4-probe-text');
    await page.click('#btn-link-ok', { timeout: 3000 });
    await page.waitForTimeout(300);
    out.functional_text = await page.evaluate(() => {
      const a = document.querySelector('#editor a[href*="example.com/l4-probe-text"]');
      return !!a && (a.textContent || '').trim() === 'Example display text';
    });

    await ctx.close();
    await b.close();
  } catch (e) {
    out.error = String(e && e.message || e).slice(0, 300);
  } finally {
    if (srv.kill) srv.kill('SIGTERM');
    if (editor.source.startsWith('preserved git archive') && editor.root) {
      try { fs.rmSync(editor.root, { recursive: true, force: true }); } catch (_) { /* best effort */ }
    }
  }

  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  const summary = `link-dialog-l4: parity=${out.parity} covered=${out.covered}/${out.total}`
    + (out.missing.length ? ` missing=[${out.missing.join(', ')}]` : '')
    + ` functional=${out.functional} functional_text=${out.functional_text}`;
  console.log(summary);
  process.exit(out.error || !out.wo ? 1 : 0);
})();
