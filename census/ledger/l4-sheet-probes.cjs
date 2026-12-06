/* L4 CONFORMANCE probe — WO sheet (spreadsheet) editor vs the committed
 * production (React/Univer) reference. Task L4-NONDOCX-CONFORMANCE (M1).
 *
 * The word editor has 32 L4 dialog/fidelity probes; the non-docx editors had
 * NONE. This probe closes that for the SHEET editor the honest way:
 *
 *   REFERENCE  the committed census capture of the production React sheet
 *              editor (census/census-sheet-depth.json, written by
 *              census/census-react-sheet.cjs — real-click census of every
 *              toolbar surface, the File menu, left menu, sheet-tab bar and
 *              statusbar). Like font-dialog-l4.test.mjs uses the committed
 *              OO census, the reference is the committed measurement, never
 *              hand-copied labels.
 *   UNDER TEST the live WO wasm sheet app (server-leptos-port sheet-leptos
 *              dist, served locally, booted on the committed sample.xlsx —
 *              the same app the docserver ships; pass WO_SHEET_DIST to point
 *              at another build). Driven with REAL Playwright clicks.
 *
 * Per paired field (declared FIELD_MAP: React control -> WO control):
 *   present   the WO control exists on the live app (after switching to its tab)
 *   applied   driving it with REAL clicks changes observable state — the
 *             status line answers "<command> ok — <detail>" and/or the grid
 *             canvas pixels change
 *   refusal   the app answers "<command> — <reason>" (honest stub/precondition)
 * plus STRUCTURE conformance: toolbar tabs, File-menu item coverage
 * (React backstage items -> WO File-tab controls), sheet-tab bar.
 *
 * HONEST MEASUREMENT (L4 = fidelity): every gap is REPORTED, never hidden —
 * unpaired React controls land in gaps[] with counts, refusals keep their
 * reason. Exit 0 means the probe EXECUTED (mounted, measured, artifact
 * written) — it does NOT mean zero gaps. Exit 1 means the probe was blind
 * (reference missing/unusable, app did not mount, nothing measurable, or the
 * artifact could not be written): a blind census must never masquerade as a
 * green measurement. The artifact carries top-level ok/gate.checks so a
 * reader can tell a passing run from a blind one without re-running it.
 *
 * Output: ledger/sheet-l4-conformance.json (merged into the ledger by
 * build.py as the nondocx.sheet.l4 row).
 *
 * Env: WO_SHEET_DIST (dist dir), WO_E2E_NODE_MODULES (playwright).
 * Run: node census/ledger/l4-sheet-probes.cjs   (this probe module, standalone —
 *      real dispatch->effect measurement, exit code as below)
 *      node census/ledger/sheet-l4-conformance.test.mjs  (the census/ledger test entry:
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
const PROBE_NAME = 'sheet-l4-conformance.test.mjs';
const PROBE_MODULE = 'l4-sheet-probes.cjs';
const OUT_JSON = path.join(LEDGER_DIR, 'sheet-l4-conformance.json');
const REF_JSON_DEFAULT = path.join(LEDGER_DIR, '..', 'census-sheet-depth.json');
const DIST_DEFAULT = process.env.WO_SHEET_DIST
  || '/home/weiss/git/World-Office/server-leptos-port/apps/web/apps/sheet-leptos/dist';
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
  '.wasm': 'application/wasm', '.css': 'text/css', '.xlsx': 'application/octet-stream',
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
 * order IS the drive order (formatting first, structure later, view last) so an
 * early field cannot poison a later one's evidence. cmd = the dispatch name the
 * app answers with on the status line ("<cmd> ok — detail" / "<cmd> — reason"). */
const FIELD_MAP = [
  // toolbar:Home formatting group (React) -> Home tab (WO)
  { surf: 'toolbar:Home', react: 'Bold', tab: 'home', sel: '#cmd-bold', cmd: 'bold', phase: 0 },
  { surf: 'toolbar:Home', react: 'Italic', tab: 'home', sel: '#cmd-italic', cmd: 'italic', phase: 0 },
  { surf: 'toolbar:Home', react: 'Underline', tab: 'home', sel: '#cmd-underline', cmd: 'underline', phase: 0 },
  { surf: 'toolbar:Home', react: 'Strike', tab: 'home', sel: '#cmd-strike', cmd: 'strikethrough', phase: 0 },
  { surf: 'toolbar:Home', react: 'Increase Size', tab: 'home', sel: '#cmd-font-plus', cmd: 'increaseFontSize', phase: 0 },
  { surf: 'toolbar:Home', react: 'Decrease Size', tab: 'home', sel: '#cmd-font-minus', cmd: 'decreaseFontSize', phase: 0 },
  { surf: 'toolbar:Home', react: 'Text Color', tab: 'home', sel: '#cmd-text-color', cmd: 'textColor', kind: 'select', pick: 1, phase: 0 },
  { surf: 'toolbar:Home', react: 'Fill Color', tab: 'home', sel: '#cmd-fill-color', cmd: 'fillColor', kind: 'select', pick: 1, phase: 0 },
  { surf: 'toolbar:Home', react: 'Left', tab: 'home', sel: '#cmd-align-left', cmd: 'alignLeft', phase: 0 },
  { surf: 'toolbar:Home', react: 'Center', tab: 'home', sel: '#cmd-align-center', cmd: 'alignCenter', phase: 0 },
  { surf: 'toolbar:Home', react: 'Right', tab: 'home', sel: '#cmd-align-right', cmd: 'alignRight', phase: 0 },
  { surf: 'toolbar:Home', react: 'Merge & Center', tab: 'home', sel: '#cmd-merge', cmd: 'mergeCells', phase: 0, rangeFirst: true },
  { surf: 'toolbar:Home', react: 'Currency', tab: 'home', sel: '#cmd-currency', cmd: 'numberFormatCurrency', phase: 0 },
  { surf: 'toolbar:Home', react: 'Percent', tab: 'home', sel: '#cmd-percent', cmd: 'numberFormatPercent', phase: 0 },
  { surf: 'toolbar:Home', react: 'Decimal', tab: 'home', sel: '#cmd-decimal-plus', cmd: 'increaseDecimal', phase: 0 },
  { surf: 'toolbar:Home', react: 'Wrap Text', tab: 'edit', sel: '#cmd-wrap', cmd: 'wrapText', phase: 0 },
  // toolbar:Home edit group -> Edit tab (WO)
  { surf: 'toolbar:Home', react: 'Cut', tab: 'edit', sel: '#cmd-cut', cmd: 'cut', phase: 1 },
  { surf: 'toolbar:Home', react: 'Copy', tab: 'edit', sel: '#cmd-copy', cmd: 'copy', phase: 1 },
  { surf: 'toolbar:Home', react: 'Paste', tab: 'edit', sel: '#cmd-paste', cmd: 'paste', phase: 1 },
  { surf: 'toolbar:Home', react: 'Find', tab: 'edit', sel: '#cmd-find', cmd: 'find', phase: 1 },
  { surf: 'toolbar:Home', react: 'Replace', tab: 'edit', sel: '#cmd-replace', cmd: 'replace', phase: 1 },
  // toolbar:Home data group + toolbar:Formula functions -> Data tab (WO)
  { surf: 'toolbar:Home', react: 'Sum', tab: 'data', sel: '#cmd-sum', cmd: 'sum', phase: 1 },
  { surf: 'toolbar:Formula', react: 'Sum', tab: 'data', sel: '#cmd-sum', cmd: 'sum', phase: 1 },
  { surf: 'toolbar:Home', react: 'Sort', tab: 'data', sel: '#cmd-sort', cmd: 'sort', phase: 2 },
  { surf: 'toolbar:Home', react: 'Filter', tab: 'data', sel: '#cmd-filter', cmd: 'filter', phase: 2 },
  { surf: 'toolbar:Formula', react: 'Average', tab: 'data', sel: '#cmd-average', cmd: 'funcAverage', phase: 1 },
  { surf: 'toolbar:Formula', react: 'Count', tab: 'data', sel: '#cmd-count', cmd: 'funcCount', phase: 1 },
  { surf: 'toolbar:Formula', react: 'Min', tab: 'data', sel: '#cmd-min', cmd: 'funcMin', phase: 1 },
  { surf: 'toolbar:Formula', react: 'Max', tab: 'data', sel: '#cmd-max', cmd: 'funcMax', phase: 1 },
  { surf: 'toolbar:Formula', react: 'IF', tab: 'data', sel: '#cmd-func-if', cmd: 'funcIf', phase: 2, panel: true },
  { surf: 'toolbar:Formula', react: 'VLOOKUP', tab: 'data', sel: '#cmd-vlookup', cmd: 'funcVLookup', phase: 2, panel: true },
  // React statusbar zoom -> WO View tab
  { surf: 'statusbar', react: 'Zoom In', tab: 'view', sel: '#cmd-zoom-in', cmd: 'zoomIn', phase: 3 },
  { surf: 'statusbar', react: 'Zoom Out', tab: 'view', sel: '#cmd-zoom-out', cmd: 'zoomOut', phase: 3 },
  // React sheet-tab-bar 'Add sheet' -> WO sheet tab strip '+' (a REAL tab-bar control)
  { surf: 'sheet-tab-bar', react: 'Add sheet', tab: null, sel: '.sheettab.add', cmd: null, kind: 'sheettab', phase: 4 },
];

/* React File-menu (backstage) item -> WO File-tab control. Declared pairing;
 * everything unmatched is reported as a File-menu conformance gap. */
const FILE_MENU_PAIRS = [
  { react: 'Create New', wo: 'New' },
  { react: 'Save as...', wo: 'Save' },
  { react: 'Export to PDF', wo: 'Export PDF' },
  { react: 'Download as...', wo: 'Export ODS' },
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
async function clickGridCell(page) {
  const el = await page.$('.page canvas');
  if (!el) return null;
  const box = await el.boundingBox();
  if (!box) return null;
  await page.mouse.click(box.x + 90, box.y + 60); // cell A2 in the sample workbook
  await sleep(150);
  return statusText(page);
}

/* run results (no process.exit inside the module — the census/ledger
 * *.test.mjs entry points assert on these before exiting) */
const blind = (checks, pageErrors) => ({ checks, pageErrors, artifact: null });
const done = (checks, pageErrors, artifact) => ({ checks, pageErrors, artifact });

let timedOut = false;
const watchdog = setTimeout(() => { timedOut = true; }, WATCHDOG_MS - 15000);

async function runSheetL4Probe(opts = {}) {
  const DIST = opts.dist || DIST_DEFAULT;
  const REF_JSON = opts.refPath || REF_JSON_DEFAULT;
  const checks = [];
  const check = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail: String(detail || '') }); return !!pass; };
  let pageErrors = [];

  /* 0. reference + dist must exist BEFORE anything else — a probe without its
   *    reference or its app is blind, not green. */
  if (!check('reference committed census readable', fs.existsSync(REF_JSON),
    'census/census-sheet-depth.json (committed, path-independent detail)')) {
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
    await page.goto(`${staged.url}?doc=sample.xlsx`, { waitUntil: 'domcontentloaded', timeout: 45000 });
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
  check('wasm app mounted (command bar + ready status)', true, await statusText(page));

  /* boot truth: the committed sample booted with real content */
  const bootStatus = await statusText(page);
  const woTabs = await page.evaluate(() =>
    [...document.querySelectorAll('.bar-tab')].map((t) => t.textContent.trim()));
  check('sample.xlsx booted with content (2 sheets, 25 cells)', /2 sheet\(s\), 25 cell\(s\)/.test(bootStatus), bootStatus);

  /* ── structure: tabs ──
   * React measured File/Home/Formula toolbars; WO ships File/Home/Data/Sheets/View/Edit. */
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

  /* ── structure: sheet-tab bar (React 'Previous/Active/Add sheet') ── */
  const sheetTabs = await page.evaluate(() =>
    [...document.querySelectorAll('.sheettab')].map((t) => t.textContent.trim()));

  /* ── drive every paired field ── */
  await page.click('.bar-tab#home');
  await sleep(150);
  const anchor0 = await clickGridCell(page);

  const fields = [];
  for (const f of FIELD_MAP) {
    const row = {
      react: f.react, surface: f.surf, wo: { tab: f.tab, sel: f.sel, cmd: f.cmd },
      present: false, applied: null, refusal: null, evidence: {},
    };
    if (f.tab) {
      await page.click(`.bar-tab#${f.tab}`);
      await sleep(120);
    }
    const loc = page.locator(f.sel).first();
    try {
      row.present = (await loc.count()) > 0 && (await loc.isVisible());
    } catch (_) { row.present = false; }
    if (!row.present) { fields.push(row); continue; }

    // re-anchor the grid selection before each early-phase field (a later
    // phase's structural ops move content; formatting needs a selected cell)
    if (f.phase <= 1 && f.kind !== 'sheettab') {
      row.evidence.anchor = await clickGridCell(page);
    }
    if (f.rangeFirst) {
      // React 'Merge & Center' merges a RANGE: give the grid the same gesture
      // chance (click A2, shift-click B3) and record whether a range forms.
      const el = await page.$('.page canvas');
      const box = el ? await el.boundingBox() : null;
      if (box) {
        await page.mouse.click(box.x + 90, box.y + 60);
        await sleep(120);
        await page.keyboard.down('Shift');
        await page.mouse.click(box.x + 150, box.y + 90);
        await page.keyboard.up('Shift');
        await sleep(150);
        row.evidence.rangeStatus = await statusText(page);
      }
    }
    const before = { status: await statusText(page), sig: await canvasSig(page) };
    try {
      if (f.kind === 'select') {
        const opts = await loc.evaluate((el) => [...el.querySelectorAll('option')].map((o) => o.value));
        const want = opts[f.pick] !== undefined ? opts[f.pick] : opts[opts.length - 1];
        await loc.selectOption(want);
      } else {
        await loc.click();
      }
    } catch (e) {
      row.evidence.driveError = String(e).slice(0, 120);
      fields.push(row);
      continue;
    }
    await sleep(320);
    const after = { status: await statusText(page), sig: await canvasSig(page) };
    row.evidence.statusBefore = before.status;
    row.evidence.statusAfter = after.status;
    row.evidence.pixelsChanged = before.sig !== after.sig;
    if (f.kind === 'sheettab') {
      const now = await page.evaluate(() =>
        [...document.querySelectorAll('.sheettab')].map((t) => t.textContent.trim()));
      row.evidence.statusAfter = after.status;
      row.evidence.sheetTabs = now;
      row.evidence.insertSheetOk = /^insertSheet ok/.test(after.status);
      row.evidence.tabStripRepainted = now.length > sheetTabs.length;
      // the strip growing is the visual conformance bar; the engine + status
      // answering is recorded beside it (a strip that never repaints is an
      // honest L4 finding even when the command itself succeeded)
      row.applied = row.evidence.tabStripRepainted;
    } else if (f.cmd) {
      const esc = f.cmd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const statusOk = new RegExp(`^${esc} ok`).test(after.status) && after.status !== before.status;
      row.evidence.statusOk = statusOk;
      row.applied = statusOk || row.evidence.pixelsChanged;
      if (!statusOk && new RegExp(`^${esc} —`).test(after.status)) {
        row.refusal = after.status.slice(0, 160);
      }
      if (f.panel) {
        // the function-arguments host must have opened (React IF/VLOOKUP wizard)
        row.evidence.funcPanel = (await page.$('.funcpanel')) !== null;
        if (row.evidence.funcPanel) {
          row.applied = true; // the panel IS the wizard surface; opened = the click landed
          await page.keyboard.press('Escape'); // dismiss for the next field
          await sleep(120);
        }
      }
    }
    fields.push(row);
  }

  /* ── unpaired React controls (honest gaps) ──
   * every React toolbar control the FIELD_MAP does not pair, per surface. */
  const mapped = new Set(FIELD_MAP.map((f) => `${f.surf}\u0000${f.react}`));
  const refRows = ref.rows || [];
  const unpaired = [];
  for (const r of refRows) {
    if (!String(r.surface).startsWith('toolbar:')) continue;
    const key = `${r.surface}\u0000${r.control}`;
    if (!mapped.has(key)) unpaired.push({ surface: r.surface, react: r.control });
  }
  const otherUnpaired = [];
  for (const r of refRows) {
    const s = String(r.surface);
    if (s !== 'statusbar' && s !== 'sheet-tab-bar' && s !== 'left-menu') continue;
    if (!mapped.has(`${s}\u0000${r.control}`)) otherUnpaired.push({ surface: s, react: r.control });
  }

  const mappedFields = fields.length;
  const present = fields.filter((f) => f.present).length;
  const applied = fields.filter((f) => f.applied === true).length;
  const refusals = fields.filter((f) => f.refusal).length;
  const missing = fields.filter((f) => !f.present);

  /* notable honest findings (each one is a measured conformance gap, reported
   * here in words so the artifact reads like a census, not just a table) */
  const findings = [];
  for (const f of fields) {
    if (f.refusal) {
      findings.push({
        kind: 'refusal', field: `${f.surface}:${f.react}`, detail: f.refusal,
        rangeAttempt: f.evidence.rangeStatus || undefined,
      });
    }
  }
  const addSheet = fields.find((f) => f.react === 'Add sheet');
  if (addSheet && addSheet.evidence.insertSheetOk && !addSheet.evidence.tabStripRepainted) {
    findings.push({
      kind: 'stale-strip', field: 'sheet-tab-bar:Add sheet',
      detail: 'the + tab executes insertSheet (engine + status line) but the tab strip never repaints — the new sheet tab is not rendered',
      evidence: addSheet.evidence,
    });
  }
  const presenceScore = mappedFields ? present / mappedFields : 0;
  const appliedScore = present ? applied / present : 0;
  const reactToolbarControls = refRows.filter((r) => String(r.surface).startsWith('toolbar:')).length;

  /* honest gate: the probe must SEE the app (mounted, tabs, controls, cells) */
  check('WO tabs enumerated (>= 5)', woTabs.length >= 5, woTabs.join(','));
  check('sample cell selected (grid click reached the raster)', !!anchor0 && anchor0.length > 0, anchor0 || 'no status');
  check('paired fields probed (>= 20)', mappedFields >= 20, String(mappedFields));
  check('at least half the paired WO controls present', presenceScore >= 0.5, `${present}/${mappedFields}`);
  check('at least one drive changed observable state', applied >= 1, String(applied));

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
      reference: 'census/census-sheet-depth.json (committed real-click census of the production React sheet editor, census-react-sheet.cjs)',
      referenceCapturedAt: ref.capturedAt,
      underTest: 'WO wasm sheet app (sheet-leptos dist) served locally, booted on the committed sample.xlsx via ?doc=',
      dist: DIST,
      url: 'http://127.0.0.1:<ephemeral>/?doc=sample.xlsx',
      pairing: 'declared FIELD_MAP in l4-sheet-probes.cjs',
    },
    structure: {
      tabs: {
        react: reactTabs, wo: woTabs, matched: tabMatch, missingInWo: tabMissing,
        woExtra: woTabs.filter((t) => !reactTabs.map((r) => r.toLowerCase()).includes(t.toLowerCase())),
      },
      fileMenu: {
        reactItems: reactFileItems.length, matched: fileMenuMatched,
        unmatched: fileMenuUnmatched, pairs: fileMenuPairs, woControls: woFileControls,
      },
      sheetTabBar: {
        wo: sheetTabs,
        reactControls: refRows.filter((r) => r.surface === 'sheet-tab-bar').map((r) => r.control),
      },
      leftMenu: {
        reactControls: refRows.filter((r) => r.surface === 'left-menu').map((r) => r.control),
        wo: 'none (the wasm sheet app has no left menu — honest divergence)',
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
      otherUnpairedControls: otherUnpaired.length,
    },
    fields,
    findings,
    unpaired,
    otherUnpaired,
    pageErrors,
  };
  await browser.close();
  staged.close();
  clearTimeout(watchdog);
  return done(checks, pageErrors, artifact);
}


/* ── finalize: decide the exit code from the MEASURED artifact and write it ──
 * Exit 0 = the probe EXECUTED (mounted, measured, artifact written) and its
 * honest gate passed — it does NOT mean zero gaps. Exit 1 = the probe was
 * blind (reference missing/unusable, app did not mount, nothing measurable,
 * artifact write failed) or its gate failed: a blind census must never
 * masquerade as a green measurement. No process.exit here so the
 * census/ledger/*.test.mjs entry points can assert on the result first. */
function finalizeSheetL4(result, outPath) {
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
    process.stdout.write(`sheet-l4-conformance: ${artifact.ok ? 'EXECUTED' : 'BLIND'}`
      + ` -> ${path.basename(outPath)}\n`);
    if (artifact.summary) {
      const s = artifact.summary;
      process.stdout.write(`  conformance: presence ${s.present}/${s.mappedFields}, applied ${s.applied},`
        + ` refusals ${s.refusals}, unpaired React controls ${s.unpairedReactControls}\n`);
      process.stdout.write(`  honest gaps: ${s.missingFields.length} missing + ${s.unpairedReactControls} unpaired`
        + ' (reported, never hidden)\n');
    }
  } catch (e) {
    process.stderr.write(`sheet-l4-conformance: artifact write FAILED: ${e}\n`);
    code = 1;
  }
  return code;
}

module.exports = {
  PROBE_NAME, PROBE_MODULE, OUT_JSON, FIELD_MAP, FILE_MENU_PAIRS,
  runSheetL4Probe, finalizeSheetL4,
};

/* standalone run: node census/ledger/l4-sheet-probes.cjs */
if (require.main === module) {
  runSheetL4Probe().then((r) => process.exit(finalizeSheetL4(r, OUT_JSON))).catch((e) => {
    process.stderr.write(`sheet-l4-conformance: FATAL ${e}\n`);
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
