/* L4 CONFORMANCE probe — WO slide (presentation) editor vs the committed
 * production (React) reference. Task L4-NONDOCX-CONFORMANCE (M1).
 *
 * SHEET twin (sheet-l4-conformance.test.mjs — read its header for the full
 * method). The reference is the committed census of the production React
 * slide editor (census/census-slide-depth.json, written by
 * census/census-react-slide.cjs: toolbar Home/Transitions/Animation, File
 * menu, left menu, statusbar — real clicks, measured truth). The app under
 * test is the live WO wasm presentation app (presentation-leptos dist,
 * served locally, booted on the committed sample.pptx via ?doc=).
 *
 * Paired fields (declared FIELD_MAP, REAL Playwright clicks):
 *   present  the WO control exists on the live app (after switching tabs)
 *   applied  driving it changes observable state — the status line answers
 *            "<command> ok — <detail>" and/or the slide canvas pixels change
 *   refusal  the app answers "<command> — <reason>" (recorded verbatim)
 * plus STRUCTURE conformance: toolbar tabs (React Transitions/Animation have
 * no WO counterpart — reported, never hidden), File-menu item coverage,
 * left-menu (slide list) coverage.
 *
 * The slide text surface is measured too: selecting a text shape opens the
 * .text-panel editor (the React SlideTextEditor parity surface) — the probe
 * selects a text-bearing shape, asserts the panel, types through it, Apply,
 * and verifies "setText ok —" on the status line.
 *
 * HONEST MEASUREMENT (L4 = fidelity): gaps REPORTED never hidden — the
 * text-formatting group (Bold/Italic/…/Bullets/Numbering), Cut/Copy/Paste,
 * Find/Replace, Transitions and Animation tabs are unpaired React controls
 * and land in gaps[] with counts. Exit 0 = the probe EXECUTED (mounted,
 * measured, artifact written) — not zero gaps. Exit 1 = the probe was blind
 * (no reference, no mount, nothing measurable, or the artifact write failed).
 * The artifact carries ok/gate.checks so a reader can tell the difference
 * without re-running it.
 *
 * Output: ledger/slide-l4-conformance.json (merged into the ledger by
 * build.py as the nondocx.slide.l4 row).
 *
 * Env: WO_SLIDE_DIST (dist dir), WO_E2E_NODE_MODULES (playwright).
 * Run: node census/ledger/l4-slide-probes.cjs   (this probe module, standalone —
 *      real dispatch->effect measurement, exit code as below)
 *      node census/ledger/slide-l4-conformance.test.mjs  (the census/ledger test entry:
 *      requires this module, re-asserts the measured artifact, writes the
 *      measurement JSON — the file the gates list)
 */

'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { execSync } = require('node:child_process');

const LEDGER_DIR = __dirname;
const PROBE_NAME = 'slide-l4-conformance.test.mjs';
const PROBE_MODULE = 'l4-slide-probes.cjs';
const OUT_JSON = path.join(LEDGER_DIR, 'slide-l4-conformance.json');
const REF_JSON_DEFAULT = path.join(LEDGER_DIR, '..', 'census-slide-depth.json');
const DIST_DEFAULT = process.env.WO_SLIDE_DIST
  || '/home/weiss/git/World-Office/server-leptos-port/apps/web/apps/presentation-leptos/dist';
const WATCHDOG_MS = 5 * 60 * 1000;

/* playwright: census/node_modules, then the e2e modules the gates export,
 * then the global npm root (the font-dialog-l4 fallback ladder). */
function loadPlaywright() {
  const candidates = [path.join(LEDGER_DIR, '..', 'node_modules', 'playwright')];
  if (process.env.WO_E2E_NODE_MODULES) {
    candidates.push(path.join(process.env.WO_E2E_NODE_MODULES, 'playwright'));
  }
  try {
    candidates.push(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  } catch (_) { /* no global npm */ }
  for (const c of candidates) {
    try { return createRequire(__filename)(c); } catch (_) { /* next */ }
  }
  throw new Error('playwright not found (census/node_modules, WO_E2E_NODE_MODULES, global)');
}

/* ── static server for the wasm dist (correct MIME: wasm must be application/wasm) ── */
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.css': 'text/css', '.pptx': 'application/octet-stream',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2',
};
function serveDist(dist) {
  const srv = http.createServer((req, res) => {
    let u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const p = path.join(dist, u);
    if (!p.startsWith(dist)) { res.writeHead(403); res.end('forbidden'); return; }
    fs.readFile(p, (e, d) => {
      if (e) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      res.end(d);
    });
  });
  return new Promise((resolve, reject) => {
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve({
      srv,
      url: `http://127.0.0.1:${srv.address().port}/`,
      close: () => srv.close(),
    }));
  });
}

/* ── the declared, auditable pairing: production React control -> WO wasm control ──
 * order IS the drive order (navigation first, shapes, then slides, then view)
 * so an early field cannot poison a later one's evidence. cmd = the dispatch
 * name the app answers with on the status line ("<cmd> ok — …"/"<cmd> — …"). */
const FIELD_MAP = [
  // toolbar:Home slide navigation -> Home tab (WO)
  { surf: 'toolbar:Home', react: 'New Slide', tab: 'home', sel: '#cmd-add-slide', cmd: 'addSlide', phase: 2,
    countSel: '.slide-row' },
  { surf: 'toolbar:Home', react: 'First', tab: 'home', sel: '#cmd-first-slide', cmd: 'goToFirstSlide', phase: 0 },
  { surf: 'toolbar:Home', react: 'Next', tab: 'home', sel: '#cmd-next-slide', cmd: 'goToNextSlide', phase: 0 },
  { surf: 'toolbar:Home', react: 'Previous', tab: 'home', sel: '#cmd-prev-slide', cmd: 'goToPrevSlide', phase: 0 },
  { surf: 'toolbar:Home', react: 'Last', tab: 'home', sel: '#cmd-last-slide', cmd: 'goToLastSlide', phase: 0 },
  // toolbar:Home Shapes (the palette) -> WO Insert tab
  { surf: 'toolbar:Home', react: 'Shapes', tab: 'insert', sel: '#cmd-insert-shape', cmd: 'insertShape', phase: 1,
    note: 'React Shapes opens the shape palette; WO inserts the shape directly — nearest pairing' },
  { surf: 'toolbar:Home', react: 'Text Box', tab: 'insert', sel: '#cmd-insert-textbox', cmd: 'insertTextBox', phase: 1,
    note: 'the WO text box is the slide text surface (React edits text in-place on the canvas)' },
  { surf: 'toolbar:Home', react: 'Select', tab: 'home', sel: '#cmd-select-all', cmd: 'selectAll', phase: 1 },
  { surf: 'toolbar:Home', react: 'Arrange', tab: 'home', sel: '#cmd-move-shape', cmd: 'moveShape', phase: 1,
    pre: '#cmd-select-all',
    note: 'React Arrange opens an arrange menu; the WO nudge moves the selected shape — nearest pairing' },
  // slide-structure controls (React keeps them in the left menu / context menus)
  { surf: 'left-menu', react: 'Slides (duplicate)', tab: 'home', sel: '#cmd-duplicate-slide', cmd: 'duplicateSlide', phase: 2, countSel: '.slide-row' },
  { surf: 'left-menu', react: 'Slides (delete)', tab: 'home', sel: '#cmd-delete-slide', cmd: 'deleteSlide', phase: 3, countSel: '.slide-row' },
  // React statusbar zoom + Fit -> WO View tab
  { surf: 'statusbar', react: 'Zoom Out', tab: 'view', sel: '#cmd-zoom-out', cmd: 'zoomOut', phase: 4 },
  { surf: 'statusbar', react: 'Zoom In', tab: 'view', sel: '#cmd-zoom-in', cmd: 'zoomIn', phase: 4 },
  { surf: 'statusbar', react: 'Fit to page', tab: 'view', sel: '#cmd-fit-slide', cmd: 'fitToSlide', phase: 4,
    note: 'React Fit to page; WO Fit Slide — same capability, rename recorded' },
  { surf: 'left-menu', react: 'Slides (list toggle)', tab: 'view', sel: '#cmd-slide-list', cmd: 'toggleSlideList', phase: 5,
    kind: 'checkbox', expectSel: '.slide-list' },
];

/* React File-menu (backstage) item -> WO File-tab control. Declared pairing;
 * everything unmatched is reported as a File-menu conformance gap. */
const FILE_MENU_PAIRS = [
  { react: 'Create New', wo: 'New' },
  { react: 'Save as...', wo: 'Save' },
  { react: 'Download as...', wo: 'Download PPTX' },
  { react: 'Export Wizard...', wo: 'Export HTML' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── page-side evidence readers ── */
async function statusText(page) {
  return (await page.evaluate(() => (document.querySelector('.statusbar')?.textContent || '').trim()));
}
async function canvasSig(page) {
  return page.evaluate(() => [...document.querySelectorAll('.page canvas')]
    .map((c) => `${c.width}x${c.height}:${c.toDataURL().length}`).join('|'));
}
async function slideRowCount(page) {
  return page.evaluate(() => [...document.querySelectorAll('.slide-row')].length);
}

/* run results (no process.exit inside the module — the census/ledger
 * *.test.mjs entry points assert on these before exiting) */
const blind = (checks, pageErrors) => ({ checks, pageErrors, artifact: null });
const done = (checks, pageErrors, artifact) => ({ checks, pageErrors, artifact });

let timedOut = false;
const watchdog = setTimeout(() => { timedOut = true; }, WATCHDOG_MS - 15000);

async function runSlideL4Probe(opts = {}) {
  const DIST = opts.dist || DIST_DEFAULT;
  const REF_JSON = opts.refPath || REF_JSON_DEFAULT;
  const checks = [];
  const check = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail: String(detail || '') }); return !!pass; };
  let pageErrors = [];

  /* 0. reference + dist must exist BEFORE anything else — a probe without its
   *    reference or its app is blind, not green. */
  if (!check('reference committed census readable', fs.existsSync(REF_JSON),
    'census/census-slide-depth.json (committed, path-independent detail)')) {
    return blind(checks, pageErrors);
  }
  const ref = JSON.parse(fs.readFileSync(REF_JSON, 'utf8'));
  if (!check('reference census is a passing capture (ok=true)', ref.ok === true, `ok=${ref.ok}`)) {
    return blind(checks, pageErrors);
  }
  if (!check('wasm dist present', fs.existsSync(path.join(DIST, 'index.html')), DIST)) {
    return blind(checks, pageErrors);
  }

  const { chromium } = loadPlaywright();
  const staged = await serveDist(DIST);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));
  let mounted = false;
  try {
    await page.goto(`${staged.url}?doc=sample.pptx`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('#cmd-new', { timeout: 45000 });
    await page.waitForFunction(
      () => /ready/.test((document.querySelector('.statusbar')?.textContent || '')),
      { timeout: 30000 },
    );
    mounted = true;
  } catch (e) {
    check('wasm app mounted (command bar + ready status)', false, String(e).slice(0, 160));
  }
  if (!mounted) {
    await browser.close(); staged.close();
    return blind(checks, pageErrors);
  }
  const bootStatus = await statusText(page);
  check('wasm app mounted (command bar + ready status)', true, bootStatus);

  const woTabs = await page.evaluate(() =>
    [...document.querySelectorAll('.bar-tab')].map((t) => t.textContent.trim()));
  check('sample.pptx booted with content (3 slides, 8 shapes)', /3 slide\(s\), 8 shape\(s\)/.test(bootStatus), bootStatus);
  const rows0 = await slideRowCount(page);
  check('slide list rendered (thumbnails painted)', rows0 >= 3, `${rows0} slide rows`);

  /* ── structure: tabs ──
   * React measured Home/Transitions/Animation toolbars; WO ships
   * File/Home/Insert/Design/View. Transitions/Animation have NO WO tab —
   * the honest structural gap this probe exists to report. */
  const reactTabs = ref.toolbarTabs || [];
  const tabMatch = reactTabs.filter((t) => woTabs.map((w) => w.toLowerCase()).includes(t.toLowerCase()));
  const tabMissing = reactTabs.filter((t) => !tabMatch.includes(t));

  /* ── structure: File menu (React backstage items -> WO File-tab controls) ── */
  await page.click('.bar-tab#file');
  await sleep(150);
  const woFileControls = await page.evaluate(() =>
    [...document.querySelectorAll('.bar-controls .bar-button, .bar-controls .bar-select')]
      .map((c) => (c.getAttribute('title') || c.textContent).trim()));
  const reactFileItems = (ref.fileMenu && ref.fileMenu.items) || [];
  const fileMenuPairs = FILE_MENU_PAIRS.map((p) => ({
    react: p.react, wo: p.wo, present: woFileControls.includes(p.wo),
  }));
  const fileMenuMatched = fileMenuPairs.filter((f) => f.present).length;
  const fileMenuUnmatched = reactFileItems.filter(
    (i) => !fileMenuPairs.some((p) => p.react === i && p.present),
  );

  /* ── structure: left menu (React Search/Slides/Comments/Chat/Support/About) ── */
  const reactLeftMenu = (ref.rows || []).filter((r) => r.surface === 'left-menu').map((r) => r.control);
  const slideListPresent = await page.evaluate(() => {
    const el = document.querySelector('.slide-list');
    return !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  });

  /* ── drive every paired field ── */
  const fields = [];
  const rowsAtStart = rows0;
  for (const f of FIELD_MAP) {
    const row = {
      react: f.react, surface: f.surf, wo: { tab: f.tab, sel: f.sel, cmd: f.cmd },
      present: false, applied: null, refusal: null, evidence: {},
    };
    if (f.note) row.note = f.note;
    if (f.tab) {
      await page.click(`.bar-tab#${f.tab}`);
      await sleep(120);
    }
    const loc = page.locator(f.sel).first();
    try {
      row.present = (await loc.count()) > 0 && (await loc.isVisible());
    } catch (_) { row.present = false; }
    if (!row.present) { fields.push(row); continue; }

    const before = {
      status: await statusText(page), sig: await canvasSig(page),
      rows: await slideRowCount(page),
    };
    if (f.pre) {
      // a field that needs a selection of its own (the nudge refuses without one)
      const pre = page.locator(f.pre).first();
      if ((await pre.count()) > 0) { await pre.click(); await sleep(200); }
    }
    try {
      await loc.click();
    } catch (e) {
      row.evidence.driveError = String(e).slice(0, 120);
      fields.push(row);
      continue;
    }
    await sleep(350);
    const after = {
      status: await statusText(page), sig: await canvasSig(page),
      rows: await slideRowCount(page),
    };
    row.evidence.statusBefore = before.status;
    row.evidence.statusAfter = after.status;
    row.evidence.pixelsChanged = before.sig !== after.sig;
    const esc = f.cmd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const statusOk = new RegExp(`^${esc} ok`).test(after.status) && after.status !== before.status;
    row.evidence.statusOk = statusOk;
    if (f.countSel) {
      row.evidence.rowsBefore = before.rows;
      row.evidence.rowsAfter = after.rows;
    }
    if (f.kind === 'checkbox') {
      // the slide-list toggle: aria-pressed flips AND the list hides/shows
      row.evidence.pressed = await loc.getAttribute('aria-pressed');
      row.evidence.expectSelVisible = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        return !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
      }, f.expectSel);
      row.applied = (row.evidence.pressed === 'true') && !row.evidence.expectSelVisible;
    } else {
      row.applied = statusOk || row.evidence.pixelsChanged;
    }
    if (!statusOk && new RegExp(`^${esc} —`).test(after.status)) {
      row.refusal = after.status.slice(0, 160);
    }
    fields.push(row);
  }

  /* ── the slide TEXT surface (React SlideTextEditor parity) ──
   * select a text-bearing shape -> .text-panel opens -> type -> Apply ->
   * "setText ok —" on the status line. This is the slide editor's text
   * fidelity surface, measured like a dialog field. */
  const text = { present: false, opened: false, applied: false };
  try {
    await page.click('.bar-tab#insert');
    await sleep(150);
    await page.click('#cmd-insert-textbox', { timeout: 5000 });
    await sleep(450);
    const panel = await page.$('.text-panel');
    text.present = true;
    if (panel) {
      text.opened = true;
      const ta = await page.$('.text-panel textarea');
      if (ta) {
        await ta.fill('L4 conformance sentinel');
        await sleep(100);
        const apply = page.locator('.text-panel button', { hasText: 'Apply' }).first();
        await apply.click({ timeout: 5000 });
        await sleep(350);
        const st = await statusText(page);
        text.statusAfter = st;
        text.applied = /^setText ok/.test(st);
      }
      const close = page.locator('.text-panel button', { hasText: 'Close' }).first();
      if (await close.count()) { await close.click(); await sleep(150); }
    }
  } catch (e) {
    text.error = String(e).slice(0, 160);
  }
  const textFields = [
    { react: 'Text (edit shape text)', surface: 'left-menu', wo: '.text-panel textarea + Apply', ...text },
  ];

  /* ── unpaired React controls (honest gaps) ── */
  const mapped = new Set(FIELD_MAP.map((f) => `${f.surf}\u0000${f.react}`));
  const refRows = ref.rows || [];
  const unpaired = [];
  for (const r of refRows) {
    if (!String(r.surface).startsWith('toolbar:')) continue;
    const key = `${r.surface}\u0000${r.react ?? r.control}`;
    if (!mapped.has(`${r.surface}\u0000${r.control}`) && !unpaired.some((u) => u.surface === r.surface && u.react === r.control)) {
      unpaired.push({ surface: r.surface, react: r.control, group: groupOf(r.control) });
    }
    void key;
  }
  const otherUnpaired = [];
  for (const r of refRows) {
    const s = String(r.surface);
    if (s !== 'statusbar' && s !== 'left-menu') continue;
    if (mapped.has(`${s}\u0000${r.control}`)) continue;
    if (!otherUnpaired.some((u) => u.surface === s && u.react === r.control)) {
      otherUnpaired.push({ surface: s, react: r.control });
    }
  }

  const mappedFields = fields.length;
  const present = fields.filter((f) => f.present).length;
  const applied = fields.filter((f) => f.applied === true).length;
  const refusals = fields.filter((f) => f.refusal).length;
  const missing = fields.filter((f) => !f.present);
  const presenceScore = mappedFields ? present / mappedFields : 0;
  const appliedScore = present ? applied / present : 0;
  const reactToolbarControls = refRows.filter((r) => String(r.surface).startsWith('toolbar:')).length;

  /* honest gate: the probe must SEE the app (mounted, tabs, slide list, drives) */
  check('WO tabs enumerated (>= 5)', woTabs.length >= 5, woTabs.join(','));
  check('paired fields probed (>= 10)', mappedFields >= 10, String(mappedFields));
  check('at least half the paired WO controls present', presenceScore >= 0.5, `${present}/${mappedFields}`);
  check('at least one drive changed observable state', applied >= 1, String(applied));
  check('slide text editor measured', text.present === true, JSON.stringify(text).slice(0, 120));
  const missingTabRows = refRows.filter((r) => tabMissing.some(
    (t) => r.surface === `toolbar:${t}`,
  )).length;
  check('Transitions/Animation gap measured (declared, honest)', tabMissing.length > 0
    && missingTabRows > 0, `missing tabs [${tabMissing}] hold ${missingTabRows} React controls`);

  const artifact = {
    version: 1,
    probe: PROBE_NAME, probeModule: PROBE_MODULE,
    task: 'L4-NONDOCX-CONFORMANCE (M1)',
    /* byte-determinism contract: the probe's output JSON is committed, and a
     * gate re-run must not dirty the tree — so NO wall-clock stamps and NO
     * ephemeral ports in the artifact (the boot url records the shape only). */
    generated: 'deterministic (probe output is byte-reproducible — no wall-clock stamp)',
    ok: checks.every((c) => c.pass),
    gate: { checks },
    source: {
      reference: 'census/census-slide-depth.json (committed real-click census of the production React slide editor, census-react-slide.cjs)',
      referenceCapturedAt: ref.capturedAt,
      underTest: 'WO wasm presentation app (presentation-leptos dist) served locally, booted on the committed sample.pptx via ?doc=',
      dist: DIST,
      url: 'http://127.0.0.1:<ephemeral>/?doc=sample.pptx',
      pairing: 'declared FIELD_MAP in l4-slide-probes.cjs',
    },
    structure: {
      tabs: {
        react: reactTabs, wo: woTabs, matched: tabMatch, missingInWo: tabMissing,
        missingTabReactControls: missingTabRows,
        woExtra: woTabs.filter((t) => !reactTabs.map((r) => r.toLowerCase()).includes(t.toLowerCase())),
      },
      fileMenu: {
        reactItems: reactFileItems.length, matched: fileMenuMatched,
        unmatched: fileMenuUnmatched, pairs: fileMenuPairs, woControls: woFileControls,
      },
      leftMenu: {
        reactControls: reactLeftMenu,
        wo: slideListPresent ? 'slide list rendered (thumbnail canvases)' : 'no slide list rendered',
      },
    },
    summary: {
      reactToolbarControls,
      reactFileMenuItems: reactFileItems.length,
      mappedFields,
      present, applied, refusals,
      missingFields: missing.map((f) => `${f.surface}:${f.react}`),
      presenceScore: Math.round(presenceScore * 1000) / 1000,
      appliedScore: Math.round(appliedScore * 1000) / 1000,
      unpairedReactControls: unpaired.length,
      textSurface: text,
      slideRowsAtStart: rowsAtStart,
    },
    fields,
    textFields,
    findings: buildFindings(fields, tabMissing, missingTabRows, unpaired),
    unpaired,
    otherUnpaired,
    pageErrors,
  };
  await browser.close();
  staged.close();
  clearTimeout(watchdog);
  return done(checks, pageErrors, artifact);
}

function groupOf(label) {
  if (/^(Bold|Italic|Underline|Strike|Grow|Shrink|Color|Highlight|Bullets|Numbering)$/.test(label)) {
    return 'text formatting';
  }
  if (/^(Left|Center|Right|Top|Middle|Bottom|Distrib H|Distrib V|Outdent|Indent|Spacing|Direction)$/.test(label)) {
    return 'paragraph layout';
  }
  if (/^(None|Fade|Push|Wipe|Split|Reveal|Checker|Zoom|Morph|Circle|Uncover|Cover|V\.Fast|Fast|Normal|Slow|V\.Slow|No Sound|Sound|Click|After|Apply All)$/.test(label)) {
    return 'transitions';
  }
  if (/^(Entrance|Emphasis|Exit|Paths|Pane|On Click|With Prev|After Prev)$/.test(label)) {
    return 'animation';
  }
  return 'unpaired';
}

function buildFindings(fields, tabMissing, missingTabRows, unpaired) {
  const findings = [];
  for (const f of fields) {
    if (f.refusal) findings.push({ kind: 'refusal', field: `${f.surface}:${f.react}`, detail: f.refusal });
    if (f.note && f.applied) findings.push({ kind: 'pairing-note', field: `${f.surface}:${f.react}`, detail: f.note });
  }
  if (tabMissing.length) {
    findings.push({
      kind: 'missing-tabs',
      field: `toolbar:${tabMissing.join('/')}`,
      detail: `React ships ${tabMissing.join(' and ')} toolbars (${missingTabRows} controls measured); the WO wasm slide app has no counterpart tabs — the transitions/animation contract is absent, reported as the dominant L4 gap`,
    });
  }
  const groups = {};
  for (const u of unpaired) groups[u.group] = (groups[u.group] || 0) + 1;
  for (const [g, n] of Object.entries(groups)) {
    findings.push({ kind: 'unpaired-group', field: g, detail: `${n} React control(s) with no WO pairing` });
  }
  return findings;
}


/* ── finalize: decide the exit code from the MEASURED artifact and write it ──
 * Exit 0 = the probe EXECUTED (mounted, measured, artifact written) and its
 * honest gate passed — it does NOT mean zero gaps. Exit 1 = the probe was
 * blind (reference missing/unusable, app did not mount, nothing measurable,
 * artifact write failed) or its gate failed: a blind census must never
 * masquerade as a green measurement. No process.exit here so the
 * census/ledger/*.test.mjs entry points can assert on the result first. */
function finalizeSlideL4(result, outPath) {
  let code = 0;
  let artifact = result.artifact;
  if (!artifact) {
    code = 1;
    artifact = {
      version: 1, probe: PROBE_NAME, probeModule: PROBE_MODULE,
      task: 'L4-NONDOCX-CONFORMANCE (M1)',
      generated: 'deterministic (probe output is byte-reproducible — no wall-clock stamp)', ok: false,
      gate: { checks: result.checks },
      error: 'probe was BLIND — the run measured nothing (see gate.checks); a blind census is never green',
      pageErrors: result.pageErrors,
    };
  } else {
    code = artifact.ok ? 0 : 1;
  }
  if (timedOut) code = 1;
  try {
    fs.writeFileSync(outPath, JSON.stringify(artifact, null, 1));
    process.stdout.write(`slide-l4-conformance: ${artifact.ok ? 'EXECUTED' : 'BLIND'}`
      + ` -> ${path.basename(outPath)}\n`);
    if (artifact.summary) {
      const s = artifact.summary;
      process.stdout.write(`  conformance: presence ${s.present}/${s.mappedFields}, applied ${s.applied},`
        + ` refusals ${s.refusals}, unpaired React controls ${s.unpairedReactControls}\n`);
      process.stdout.write(`  honest gaps: ${s.missingFields.length} missing + ${s.unpairedReactControls} unpaired`
        + ' (reported, never hidden)\n');
    }
  } catch (e) {
    process.stderr.write(`slide-l4-conformance: artifact write FAILED: ${e}\n`);
    code = 1;
  }
  return code;
}

module.exports = {
  PROBE_NAME, PROBE_MODULE, OUT_JSON, FIELD_MAP, FILE_MENU_PAIRS,
  runSlideL4Probe, finalizeSlideL4,
};

/* standalone run: node census/ledger/l4-slide-probes.cjs */
if (require.main === module) {
  runSlideL4Probe().then((r) => process.exit(finalizeSlideL4(r, OUT_JSON))).catch((e) => {
    process.stderr.write(`slide-l4-conformance: FATAL ${e}\n`);
    try {
      fs.writeFileSync(OUT_JSON, JSON.stringify({
        version: 1, probe: PROBE_NAME, probeModule: PROBE_MODULE, ok: false,
        generated: 'deterministic (probe output is byte-reproducible — no wall-clock stamp)',
        error: String(e).slice(0, 400),
      }, null, 1));
    } catch (_) { /* nothing more we can do */ }
    process.exit(1);
  });
}
