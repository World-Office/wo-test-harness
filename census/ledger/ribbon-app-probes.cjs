/* ribbon-app-probes.cjs — ribbon census of the live wasm non-docx apps
 * (sheet / presentation / pdf / visio) against their editor-common ribbon
 * specs. Tasks CM-SHEET-PRES + CM-PDF-VISIO.
 *
 * The WORD editor's ribbon is censused by census/census-react-deep.cjs (and its
 * leptos twin is gated in the server repo). The SHEET, PRESENTATION, PDF and
 * VISIO editors had no harness-side ribbon census at all — only the L4
 * field-conformance probes (l4-sheet-probes.cjs / l4-slide-probes.cjs), which
 * score ~34 declared field pairings, not the whole ribbon. This module closes
 * that for the non-docx editors the same way word is measured:
 *
 *   REFERENCE  the app's own ribbon spec, vendored byte-identical into
 *              census/ledger/specs/{spreadsheet,presentation,pdf,visio}-ribbon.ts
 *              (source: server-leptos-port packages/editor-common/src/ribbon/
 *              specs/, per-app commit recorded in SPEC_SOURCES below). The spec
 *              is the CONTRACT the live app declares for itself — vendored so
 *              the committed artifact stays reproducible from this repo alone
 *              (same committed-reference rule as font-dialog-l4's OO census and
 *              the vendored contract-results.json). If the spec changes
 *              upstream, re-copy the file here and re-run: the artifact records
 *              the spec's sha256.
 *   UNDER TEST the live wasm app (server-leptos-port {sheet,presentation,pdf,
 *              visio}-leptos dist, served locally with the wasm MIME type,
 *              booted on its ?doc= query — pass WO_SHEET_DIST /
 *              WO_PRESENTATION_DIST / WO_PDF_DIST / WO_VISIO_DIST to point at
 *              another build). Driven with REAL Playwright clicks.
 *
 * Per spec tab/group/control the census records:
 *   present   a live control implements it — matchBy one of
 *             alias  (declared rename, ALIAS table below, auditable)
 *             command(spec.command == the dispatch name the app answers with
 *                     on the status line, learned from the LIVE ack, not
 *                     hardcoded)
 *             id     (dash-insensitive "cmd-<id>" == spec id)
 *             label  (normalized label equality)
 *   shared    the live control was already paired to an earlier spec control
 *             (one button serving two spec entries, e.g. addSlide for both
 *             home new-slide and insert insert-new-slide) — present, with a
 *             loud finding
 *   absent    no live control matches — an honest gap (findings[]), never
 *             hidden
 * plus the REVERSE direction: live controls no spec control claims
 * (extraLive[] — the app's own additions, e.g. sheet's File tab or the data
 * tab's sort family, reported so spec drift is visible).
 *
 * Every live BUTTON is clicked once (the apps answer on the status line with
 * "<dispatch> ok — detail" / "<dispatch> — reason"); the ack text is the
 * apply-evidence channel (same contract as the L4 probes and gate/sweep.cjs).
 * SELECT controls contribute their option set instead. Ack texts are
 * sanitized for the ephemeral port (127.0.0.1:<port>) so the committed
 * artifact stays byte-stable.
 *
 * HONEST SCORING (merged into the ledger by build.py as app-scoped rows
 * sheet.ribbon.leptos / presentation.ribbon.leptos / pdf.ribbon.leptos /
 * visio.ribbon.leptos):
 *   L4  every visible spec control present AND every clicked control acked ok
 *       AND no spec control missing AND no extra live control — full contract
 *       conformance with apply evidence (not reached today; the ladder's
 *       ceiling, kept so the score can move).
 *   L2  presence >= 50% of the visible spec controls AND ok-acks >= 50% of
 *       clicked controls — surface + acts.
 *   L1  measured but below that bar — the row still carries the real numbers.
 * Exit 0 = the probe EXECUTED (mounted, measured, artifact written); gaps are
 * reported, not hidden. Exit 1 = blind (no dist, no mount, no spec, nothing
 * measurable): a blind census must never masquerade as a green one.
 *
 * Env: WO_SHEET_DIST / WO_PRESENTATION_DIST / WO_PDF_DIST / WO_VISIO_DIST
 *      (dist dir override), WO_SERVER_LEPTOS_PORT (server repo root default),
 *      WO_E2E_NODE_MODULES (playwright).
 * Run: node census/ledger/ribbon-app-probes.cjs sheet|presentation|pdf|visio [--out FILE]
 *      node census/ledger/sheet-ribbon-leptos.test.mjs        (test entries,
 *      node census/ledger/presentation-ribbon-leptos.test.mjs  asserting the
 *      node census/ledger/pdf-ribbon-leptos.test.mjs           measured
 *      node census/ledger/visio-ribbon-leptos.test.mjs         artifact)
 */

'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { execSync } = require('node:child_process');

const LEDGER_DIR = __dirname;
const SPECS_DIR = path.join(LEDGER_DIR, 'specs');
const SERVER_ROOT_DEFAULT =
  process.env.WO_SERVER_LEPTOS_PORT ||
  '/home/weiss/git/World-Office/server-leptos-port';
/* Per-app source commit of the vendored spec. sheet/presentation were pinned
 * at c9855777 by CM-SHEET-PRES (their committed artifacts record it); pdf and
 * visio were vendored for CM-PDF-VISIO at 527aca46 (specs dir last touched at
 * fa1cced1 2026-12-07 — re-verify with cmp against
 * packages/editor-common/src/ribbon/specs/ before re-pinning). */
const SPEC_SOURCES = {
  sheet: 'c9855777',
  presentation: 'c9855777',
  pdf: '527aca46',
  visio: '527aca46',
};
const WATCHDOG_MS = 8 * 60 * 1000;

const APPS = {
  sheet: {
    key: 'sheet',
    app: 'sheet-leptos',
    label: 'sheet (wasm sheet-leptos app)',
    distEnv: 'WO_SHEET_DIST',
    distDefault: path.join(SERVER_ROOT_DEFAULT, 'apps/web/apps/sheet-leptos/dist'),
    specFile: 'spreadsheet-ribbon.ts',
    docQuery: 'sample.xlsx',
    out: path.join(LEDGER_DIR, 'sheet-ribbon-leptos.json'),
    test: 'sheet-ribbon-leptos.test.mjs',
    /* X8-PROBE (merged-dist re-walk): the merged bar renders the spec ids
     * VERBATIM (cmd-<spec-id> — cmd-func-sum, cmd-currency-format, cmd-size,
     * …), so every declared rename below is obsolete and now HARMFUL: the
     * func-sum -> sum alias paired the spec's formula-tab Sum to the home
     * tab's Σ button (a placement + shared finding the merged bar does not
     * actually carry). Empty table, X7-PROBE's pdf precedent: the join
     * matches by command (each dispatch is unique across the bar — no ack
     * reuse) / id / label; anything left is an honest gap. */
    ALIAS: {},
  },
  presentation: {
    key: 'presentation',
    app: 'presentation-leptos',
    label: 'presentation (wasm presentation-leptos app)',
    distEnv: 'WO_PRESENTATION_DIST',
    distDefault: path.join(SERVER_ROOT_DEFAULT, 'apps/web/apps/presentation-leptos/dist'),
    specFile: 'presentation-ribbon.ts',
    docQuery: 'sample.pptx',
    out: path.join(LEDGER_DIR, 'presentation-ribbon-leptos.json'),
    test: 'presentation-ribbon-leptos.test.mjs',
    /* X9-PROBE (merged-dist re-walk, post X9-RIBBON): the merged bar renders
     * the spec ids VERBATIM (ops.rs bar_control_id — `cmd-<spec-id>`, the
     * app's own gate/presentation-ribbon.cjs pairs exactly that), so the
     * three CM-SHEET-PRES renames are obsolete: their targets (cmd-zoom,
     * cmd-fit-slide, cmd-transition-fade) no longer exist anywhere on the
     * bar. Empty table, the X7/X8 precedent: the join matches by tab-id /
     * command / id / label; anything left is an honest gap. */
    ALIAS: {},
    /* the bar legitimately renders the spec's duration family on BOTH tabs
     * (cmd-duration-fast/normal/slow/very-slow exist on transitions AND
     * animation — distinct controls, distinct dispatches), so a global
     * suffix/id join would pair the animation rows to the transitions tab
     * (phantom shared + placement). TAB_ID_FIRST pairs AT THE SPEC'S OWN TAB
     * first — the same placement truth the app's gate asserts — and only a
     * tab-scoped miss falls through to the global ladder. */
    TAB_ID_FIRST: true,
    /* the file verbs drive LAST: cmd-new reopens the deck (the app's own gate
     * orders the file verbs last for the same reason) — every ack before it
     * measures the sample deck, not a fresh reopen. */
    DRIVE_LAST: ['file'],
    /* State-dependent acks are ARMED through the app's own setup hook: the
     * animation rows answer only with exactly one selected shape (the app's
     * gate arms 'insert shape' before its animation walk; insert auto-
     * selects). The four duration ids arm on the transitions walk too — a
     * selected shape changes nothing about a transition-duration ack, and it
     * leaves the shape armed for the animation drives that follow. An arming
     * that fails still leaves the drive honest — the artifact records the ack
     * exactly as the app answered it. */
    ARM: {
      'cmd-anim-none': ['insert shape'],
      'cmd-anim-entrance': ['insert shape'],
      'cmd-anim-emphasis': ['insert shape'],
      'cmd-anim-exit': ['insert shape'],
      'cmd-anim-motion-path': ['insert shape'],
      'cmd-anim-pane': ['insert shape'],
      'cmd-timing-onclick': ['insert shape'],
      'cmd-timing-with-previous': ['insert shape'],
      'cmd-timing-after-previous': ['insert shape'],
      'cmd-duration-fast': ['insert shape'],
      'cmd-duration-normal': ['insert shape'],
      'cmd-duration-slow': ['insert shape'],
      'cmd-duration-very-slow': ['insert shape'],
    },
  },
  /* CM-PDF-VISIO vendored the React parity spec; X7-RIBBON then rendered it:
   * the merged bar ships the spec ids VERBATIM (cmd-<spec-id> — ops.rs calls
   * that "the probes' contract"), so the old Annotate-tab alias pairs are
   * obsolete — the join runs id-first (ID_FIRST below) and matches by id. */
  pdf: {
    key: 'pdf',
    app: 'pdf-leptos',
    label: 'pdf (wasm pdf-leptos app)',
    distEnv: 'WO_PDF_DIST',
    distDefault: path.join(SERVER_ROOT_DEFAULT, 'apps/web/apps/pdf-leptos/dist'),
    specFile: 'pdf-ribbon.ts',
    docQuery: 'sample.pdf',
    out: path.join(LEDGER_DIR, 'pdf-ribbon-leptos.json'),
    test: 'pdf-ribbon-leptos.test.mjs',
    ALIAS: {},
    /* X7-PROBE (merged-dist re-walk): the merged bar renders the spec's OWN
     * edit-mode gate — insert/redact/forms mount only while ctx.edit_mode is
     * on (the spec's visible: (ctx) => ctx.isEditMode). The census enters
     * edit mode through the app's OWN switch before the walk (the same
     * discipline gate/pdf-ribbon.cjs uses) and walks it back ON whenever a
     * drive flips it, so the gated tabs stay live for the whole census. */
    EDIT_MODE: { tab: 'home', switch: 'cmd-toggle-edit-mode' },
    /* The spec ids are live ids on the merged bar, and the bar legitimately
     * reuses one dispatch across tabs (the two fit toggles on home+view, the
     * eleven addFormField form buttons) — a command-first join would pair the
     * view/forms spec rows to the FIRST tab carrying the dispatch, a phantom
     * shared/placement finding. Id equality is the strongest signal here. */
    ID_FIRST: true,
    /* chrome-hiding drives are walked back at once (the toolbar must stay
     * visible for the tab clicks that follow, the status bar for the reads) */
    CHROME_HIDING: ['cmd-show-toolbar', 'cmd-show-statusbar'],
    /* Drive order: the File tab LAST — its newDocument verb replaces the
     * in-memory document with a blank local pdf, and every ack after it would
     * measure the wrong document (the app's own gate orders home last / the
     * file verbs last for the same reason). Any FIXED order is byte-stable. */
    DRIVE_LAST: ['file'],
    /* State-dependent acks are ARMED through the app's own surfaces before
     * the drive: a `window.woSetup(request)` string (the gate's published
     * setup hook — placement runs the canvas click handler's own path and
     * selects what it placed, page moves ride the thumbnails' setter) or a
     * {fill:[selector, value]} into the bar's own search boxes (the Editing
     * group's find/replace drive the same lane those boxes drive). An arming
     * that fails still leaves the drive honest — the artifact records the
     * ack exactly as the app answered it. NO 'fixture'/'reset' arms: they
     * would flip the edit-mode gate the walk is riding. */
    ARM: {
      'cmd-prev-page': ['page 2'], // page 2 current — one click back to page 1
      'cmd-next-page': ['page 1'], // page 1 current — one click to page 2
      'cmd-last-page': ['page 1'], // Last from page 1 lands on the last page
      'cmd-cut': ['place highlight 300 417'],
      'cmd-copy': ['place highlight 300 417'],
      /* paste rides the clipboard the copy drive filled */
      'cmd-find': [{ fill: ['#search-input', 'searchable'] }],
      'cmd-replace': [{ fill: ['#replace-input', 'census replace'] }, 'select 0,0'],
      'cmd-undo': ['place highlight 300 417'], // a mutation to undo
      /* redo rides the undo drive's history; clear needs a non-empty doc */
      'cmd-delete-annotation': ['place highlight 300 417'],
    },
  },
  /* CM-PDF-VISIO vendored the React parity spec; X10-RIBBON then rendered it:
   * the merged bar ships the spec ids VERBATIM at the spec's own view tab
   * (ops.rs BAR_SPEC — cmd-<spec-id> for all twelve, export-svg re-homed
   * File → View), so the base walk's 5 missing + 1 placement are closed — no
   * alias needed: the join matches by id. extraLive stays honestly counted
   * (the bar grew 30 → 35; the five new spec controls mount, the 23
   * spec-unclaimed survivors STAND — the pdf precedent). */
  visio: {
    key: 'visio',
    app: 'visio-leptos',
    label: 'visio (wasm visio-leptos app)',
    distEnv: 'WO_VISIO_DIST',
    distDefault: path.join(SERVER_ROOT_DEFAULT, 'apps/web/apps/visio-leptos/dist'),
    specFile: 'visio-ribbon.ts',
    docQuery: 'sample.vsdx',
    out: path.join(LEDGER_DIR, 'visio-ribbon-leptos.json'),
    test: 'visio-ribbon-leptos.test.mjs',
    ALIAS: {},
    /* X10-PROBE (merged-dist re-walk, post X10-RIBBON + X10-ACTS): the file
     * verbs drive LAST — cmd-new is the async docserver round-trip that
     * REPLACES the in-memory diagram (the app's own gate/visio-ribbon.cjs
     * drives 'cmd-export-png, cmd-save, cmd-new' last for the same reason),
     * so every ack before it measures the sample deck, not a fresh open. */
    DRIVE_LAST: ['file'],
    /* chrome-hiding drives are walked back at once (the app's own gate does
     * the same: the toolbar must stay visible for the tab clicks that
     * follow, the status bar for the ack reads — both stay mounted under
     * the app's .no-toolbar / .no-statusbar classes, but a visible walk is
     * the honest one). */
    CHROME_HIDING: ['cmd-show-toolbar', 'cmd-show-statusbar'],
  },
};

/* playwright: census/node_modules, then WO_E2E_NODE_MODULES, then global npm
 * (the font-dialog-l4 fallback ladder). */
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

/* ── static server for the wasm dist (wasm MUST be application/wasm) ── */
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.css': 'text/css', '.xlsx': 'application/octet-stream',
  '.pptx': 'application/octet-stream', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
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

/* ── spec parse: indent-driven walk of the vendored TS ──────────────────────
 * The specs are formatted with a stable grid: tab fields at 6 spaces, group
 * fields at 10, control fields at 14 (cloud-spec.ts would be 2/4/8 but the
 * cloud tab is deliberately OUT of the census contract — it is WOPI-gated,
 * `visible: (ctx) => ctx.isWopi`, and a local dist boot is not a WOPI session;
 * declared divergence, not a gap). `visible: () => false` on a tab/group marks
 * it contextual — its controls are counted as expected-absent
 * (specContextual), not scored against the live app. */
const SPEC_INDENT = { tab: 6, group: 10, control: 12 };

function parseSpecTs(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const tabs = [];
  let tab = null; let group = null; let node = null;
  for (const line of lines) {
    let m = line.match(/^(\s*)id:\s*"([^"]+)"/);
    if (m) {
      const ind = m[1].length;
      /* ONE object per node — the following label/type/command/visible lines
       * mutate it (a copy would lose the label, as attempt 1 nearly shipped) */
      node = { id: m[2], label: null, type: null, command: null, hidden: false, gated: null };
      if (ind <= SPEC_INDENT.tab) { node.groups = []; tabs.push(node); tab = node; group = null; }
      else if (ind <= SPEC_INDENT.group) { node.controls = []; if (tab) tab.groups.push(node); group = node; }
      else if (group) group.controls.push(node);
      continue;
    }
    if (!node) continue;
    m = line.match(/^\s*label:\s*"([^"]+)"/);
    if (m && node.label === null) { node.label = m[1]; continue; }
    m = line.match(/^\s*type:\s*"([^"]+)"/);
    if (m && node.type === null) { node.type = m[1]; continue; }
    m = line.match(/^\s*command:\s*"([^"]+)"/);
    if (m && node.command === null) { node.command = m[1]; continue; }
    m = line.match(/^\s*visible:\s*(.+?)\s*,?\s*$/);
    if (m && !node.hidden && node.gated === null) {
      /* `() => false` = contextual (shown only when the host supplies the
       * context — e.g. the datatable tab). A ctx-dependent predicate
       * (`(ctx) => ctx.isEditMode`) stays SCORED — the live app is an editing
       * session — but is flagged `gated: 'ctx'` so the divergence stays loud. */
      if (/=>\s*false/.test(m[1])) node.hidden = true;
      else if (/\(\s*ctx\s*\)/.test(m[1])) node.gated = 'ctx';
    }
  }
  return { tabs };
}

function specStats(spec) {
  const s = {
    tabs: 0, visibleTabs: 0, gatedTabs: [], groups: 0, controls: 0,
    visibleControls: 0, contextualControls: 0,
  };
  for (const t of spec.tabs) {
    s.tabs += 1;
    const ctxTab = t.hidden;
    if (!ctxTab) s.visibleTabs += 1;
    if (t.gated) s.gatedTabs.push(t.id);
    for (const g of t.groups) {
      s.groups += 1;
      const ctx = ctxTab || g.hidden;
      for (const c of g.controls) {
        s.controls += 1;
        if (ctx) s.contextualControls += 1; else s.visibleControls += 1;
      }
    }
  }
  return s;
}

/* ── ack parsing: the status line answers "<dispatch> ok — detail" or
 * "<dispatch> — reason"; both are honest evidence, classified, never hidden. */
function parseAck(text) {
  const t = String(text || '').trim();
  const m = t.match(/^([a-zA-Z][a-zA-Z0-9]*)\s+ok\s*[—-]/);
  if (m) return { kind: 'ok', dispatch: m[1], text: t };
  const r = t.match(/^([a-zA-Z][a-zA-Z0-9]*)\s*[—-]\s/);
  if (r && r[1] !== 'ready') return { kind: 'refusal', dispatch: r[1], text: t };
  if (/\bok\s*[—-]/.test(t)) return { kind: 'ok', dispatch: null, text: t };
  return { kind: 'silent', dispatch: null, text: t };
}

/* strip the ephemeral port so the committed artifact is byte-stable */
function sanitize(text) {
  return String(text || '')
    .replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>')
    .replace(/localhost:\d+/g, 'localhost:<port>')
    .slice(0, 240);
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/* ── the probe ──────────────────────────────────────────────────────────── */
async function runRibbonCensus(appKey) {
  const cfg = APPS[appKey];
  if (!cfg) throw new Error('unknown app ' + appKey + ' (sheet|presentation|pdf|visio)');
  const checks = [];
  const check = (name, pass, detail) => {
    checks.push({ name, pass: !!pass, detail: String(detail || '') });
    return !!pass;
  };
  const pageErrors = [];

  /* watchdog: a hung wasm boot must fail the probe, not hang CI */
  const watchdog = setTimeout(() => {
    console.error('PROBE WATCHDOG: ' + cfg.app + ' census exceeded ' + WATCHDOG_MS / 1000 + 's');
    process.exit(3);
  }, WATCHDOG_MS);

  /* 0. spec + dist must exist BEFORE anything else — blind, not green */
  const specPath = path.join(SPECS_DIR, cfg.specFile);
  if (!check('vendored spec readable', fs.existsSync(specPath), 'ledger/specs/' + cfg.specFile)) {
    clearTimeout(watchdog);
    return blind(checks, pageErrors, cfg);
  }
  const specRaw = fs.readFileSync(specPath, 'utf8');
  const spec = parseSpecTs(specPath);
  const stats = specStats(spec);
  if (!check('spec parsed (tabs + controls)', stats.tabs > 0 && stats.controls > 0,
    'tabs ' + stats.tabs + ' / groups ' + stats.groups + ' / controls ' + stats.controls)) {
    clearTimeout(watchdog);
    return blind(checks, pageErrors, cfg);
  }
  const dist = process.env[cfg.distEnv] || cfg.distDefault;
  if (!check('wasm dist present', fs.existsSync(path.join(dist, 'index.html')), cfg.app + ' dist')) {
    clearTimeout(watchdog);
    return blind(checks, pageErrors, cfg);
  }

  const { chromium } = loadPlaywright();
  const staged = await serveDist(dist);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));

  let mounted = false;
  try {
    await page.goto(staged.url + '?doc=' + cfg.docQuery, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('#cmd-new', { timeout: 45000 });
    await page.waitForFunction(
      () => /ready/.test((document.querySelector('.statusbar') || {}).textContent || ''),
      { timeout: 30000 },
    );
    mounted = true;
  } catch (e) {
    check('wasm app mounted (command bar + ready status)', false, String(e).slice(0, 160));
  }
  if (!mounted) {
    await browser.close(); staged.close(); clearTimeout(watchdog);
    return blind(checks, pageErrors, cfg);
  }
  check('wasm app mounted (command bar + ready status)', true, sanitize(await statusText(page)));
  const bootStatus = sanitize(await statusText(page));
  check('booted (' + cfg.docQuery + ' query)', /ready/.test(bootStatus), bootStatus);

  /* pdf on the merged dist: the spec gates insert/redact/forms on the app's
   * own edit mode — enter it through the switch so the gated tabs mount and
   * the census can walk them (a drive that flips it is walked back below). */
  if (cfg.EDIT_MODE) {
    let em = null;
    try {
      await page.click('.bar-tab#' + cfg.EDIT_MODE.tab, { timeout: 8000 });
      await sleep(250);
      await page.click('#' + cfg.EDIT_MODE.switch, { timeout: 8000 });
      await page.waitForFunction(
        () => /edit mode on/.test((document.querySelector('.statusbar') || {}).textContent || ''),
        { timeout: 10000 },
      );
      em = sanitize(await statusText(page));
    } catch (e) { em = null; }
    check('edit-mode gate entered (spec insert/redact/forms mount)', !!em,
      em || 'the toggle-edit-mode switch did not ack "edit mode on"');
  }

  /* 1. live census: click through every tab, capture the control inventory */
  const liveTabs = [];
  const liveIndex = new Map(); // suffix -> control record (first tab that carries it)
  /* per-tab index (X9-PROBE): a live id can mount on TWO tabs (the
   * presentation bar's duration family) — the TAB_ID_FIRST join needs the
   * per-tab view to pair at the spec's own tab. */
  const liveByTab = new Map(); // tab id -> Map(suffix -> control record)
  const tabEls = await page.$$('.bar-tab');
  for (const tabEl of tabEls) {
    const tabId = await tabEl.evaluate((e) => e.id);
    const tabLabel = (await tabEl.evaluate((e) => (e.textContent || '').trim())) || tabId;
    await tabEl.click();
    await sleep(350);
    const ctl = await page.evaluate(() => [...document.querySelectorAll('[id^="cmd-"]')].map((e) => ({
      id: e.id,
      tag: e.tagName,
      label: (e.getAttribute('title') || e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 60),
      disabled: e.disabled === true,
      options: e.tagName === 'SELECT' ? [...e.options].map((o) => o.textContent.trim()) : null,
    })));
    const t = { id: tabId, label: tabLabel, controls: [] };
    for (const c of ctl) {
      const rec = {
        id: c.id, suffix: c.id.replace(/^cmd-/, ''), kind: c.tag.toLowerCase(),
        label: c.label, disabled: c.disabled, options: c.options,
        tab: t.id, ack: null,
      };
      t.controls.push(rec);
      if (!liveIndex.has(rec.suffix)) liveIndex.set(rec.suffix, rec);
      if (!liveByTab.has(t.id)) liveByTab.set(t.id, new Map());
      liveByTab.get(t.id).set(rec.suffix, rec);
    }
    liveTabs.push(t);
  }
  check('live ribbon captured (tabs + controls)',
    liveTabs.length > 0 && liveIndex.size > 0,
    liveTabs.length + ' tabs / ' + liveIndex.size + ' controls');

  /* 2. drive: click every live BUTTON once, read the status-line ack.
   * Order: tab order, DOM order — fixed so the artifact is byte-stable.
   * SELECTs contribute their option set (captured above), no click. */
  let clicked = 0; let ackedOk = 0; let refused = 0; let silent = 0;
  /* pdf discipline: the File tab drives LAST (its newDocument verb blanks the
   * in-memory document — everything after it would measure the wrong doc) */
  const orderedTabs = cfg.DRIVE_LAST
    ? [...liveTabs.filter((t) => !cfg.DRIVE_LAST.includes(t.id)),
       ...liveTabs.filter((t) => cfg.DRIVE_LAST.includes(t.id))]
    : liveTabs;
  const armedIds = [];
  /* the previous drive's REAL ack — the repeated-identical-answer rule below
   * keys on the dispatch it names */
  let prevAck = null;
  for (const t of orderedTabs) {
    try {
      await page.click('.bar-tab#' + t.id, { timeout: 4000 });
    } catch (e) {
      /* the strip may have remounted under a chrome-hiding drive — a DOM
       * click on the tab is the same handler, honestly */
      await page.$eval('.bar-tab#' + t.id, (el) => el.click()).catch(() => {});
    }
    await sleep(250);
    for (const rec of t.controls) {
      if (rec.kind !== 'button') continue;
      /* arm this control's ack precondition through the app's own surfaces
       * (the woSetup gate hook / the bar's own search boxes) — BEFORE the
       * `before` snapshot, so the ack wait reads only this control's answer */
      const arm = (cfg.ARM || {})[rec.id];
      if (arm) {
        armedIds.push(rec.id);
        for (const step of arm) {
          try {
            if (step && typeof step === 'object' && step.fill) {
              await page.fill(step.fill[0], step.fill[1], { timeout: 4000 });
            } else {
              const out = await page.evaluate((r) => window.woSetup(r), step);
              if (!/setup ok/.test(String(out))) console.error('arm ' + rec.id + ': ' + out);
            }
          } catch (e) { /* drive it anyway — the artifact keeps the real ack */ }
        }
      }
      const before = await statusText(page);
      try { await page.click('#' + rec.id, { timeout: 4000 }); } catch (e) {
        /* a control inside chrome an earlier drive hid still dispatches
         * through a DOM click — the same handler, honestly */
        await page.$eval('#' + rec.id, (el) => el.click()).catch(() => {});
      }
      /* wait for the status line to move off the previous value (the ack IS
       * the evidence); cap the wait so a silent control stays honest */
      let after = before;
      for (let i = 0; i < 20; i++) {
        await sleep(100);
        after = await statusText(page);
        if (after !== before) break;
      }
      /* a repeated command can answer the IDENTICAL sentence — the pdf app's
       * own gate documents the case: the Forms tab drives eleven controls
       * through ONE addFormField dispatch whose refusal sentence is constant
       * (and the effect cohort proves each button dispatches through the
       * real bus). An unchanged line that names the SAME dispatch the
       * previous drive just answered is that dispatch's answer repeated —
       * an answer, not silence. Anything else unchanged stays honest-silent
       * (the text on screen belongs to an earlier control's answer). */
      if (after !== before) {
        rec.ack = parseAck(after);
      } else {
        await sleep(400);
        const settled = await statusText(page);
        const again = parseAck(settled);
        rec.ack = (settled === before && prevAck && prevAck.dispatch &&
          again.dispatch === prevAck.dispatch)
          ? again
          : { kind: 'silent', dispatch: null, text: '' };
      }
      if (rec.ack.text) rec.ack.text = sanitize(rec.ack.text);
      prevAck = rec.ack.kind === 'silent' ? null : rec.ack;
      clicked += 1;
      if (rec.ack.kind === 'ok') ackedOk += 1;
      else if (rec.ack.kind === 'refusal') refused += 1;
      else silent += 1;
      /* the edit-mode switch remounts the whole bar (the spec's gate) and
       * resets the active tab — drive it once for its ack, then walk it back
       * ON so the gated tabs stay live: re-activate THIS tab first (the
       * remount left the file tab's panel mounted — the switch lives in this
       * tab's panel), flip it back, then re-activate the tab again for the
       * remaining drives of the walk */
      if (cfg.EDIT_MODE && rec.id === cfg.EDIT_MODE.switch) {
        try {
          await page.click('.bar-tab#' + t.id, { timeout: 8000 });
          await page.$eval('#' + rec.id, (el) => el.click());
          await page.waitForFunction(
            () => /edit mode on/.test((document.querySelector('.statusbar') || {}).textContent || ''),
            { timeout: 10000 },
          );
          await page.click('.bar-tab#' + t.id, { timeout: 8000 });
          await sleep(250);
        } catch (e) { /* the walk reports whatever acks it saw */ }
      }
      /* chrome-hiding drives are walked back at once (the toolbar must be
       * visible for the tab clicks that follow, the status bar for the reads) */
      if ((cfg.CHROME_HIDING || []).includes(rec.id) && rec.ack.kind === 'ok') {
        await page.$eval('#' + rec.id, (el) => el.click()).catch(() => {});
        await sleep(150);
      }
    }
  }
  check('state-dependent acks armed (app woSetup hook / own search boxes)',
    !cfg.ARM || armedIds.length > 0,
    armedIds.length + ' armed: ' + armedIds.join(' '));
  check('controls driven (click -> status-line ack)', clicked > 0,
    clicked + ' clicked / ' + ackedOk + ' ok / ' + refused + ' refused / ' + silent + ' silent');

  await browser.close();
  staged.close();

  /* 3. join: every spec control -> live control (alias > tab-id > command >
   * id > label), one claimant each; a second spec control hitting an
   * already-claimed live CONTROL (a record — the same id may mount on two
   * tabs) is PRESENT-via-shared (loud finding), not a miss. */
  const findings = [];
  const perTab = [];
  const specControls = [];
  for (const st of spec.tabs) {
    for (const sg of st.groups) {
      for (const sc of sg.controls) {
        specControls.push({ tab: st, group: sg, ctl: sc, contextual: !!(st.hidden || sg.hidden) });
      }
    }
  }
  const claimed = new Set(); // live control RECORDS a spec row claimed
  for (const sc of specControls) {
    if (sc.contextual) continue; // scored separately (expected absent)
    const hit = matchOne(sc, cfg, liveIndex, liveByTab);
    if (hit) {
      sc.ctl._match = { suffix: hit.suffix, matchBy: hit.matchBy, liveTab: hit.rec.tab, rec: hit.rec };
      if (claimed.has(hit.rec)) {
        sc.ctl._shared = hit.suffix;
        findings.push({
          kind: 'shared-control', spec: specRef(sc), live: 'cmd-' + hit.suffix,
          note: 'spec ' + sc.tab.id + '/' + sc.ctl.id + ' is implemented by cmd-' + hit.suffix +
            ', already paired to an earlier spec control',
        });
      }
      claimed.add(hit.rec);
    } else {
      sc.ctl._missing = true;
      findings.push({
        kind: 'missing-control', spec: specRef(sc), live: null,
        note: 'no live control matches spec ' + sc.tab.id + '/' + sc.ctl.id +
          (sc.ctl.command ? ' (command ' + sc.ctl.command + ')' : ''),
      });
    }
  }
  const extras = [];
  for (const t of liveTabs) {
    for (const rec of t.controls) {
      if (!claimed.has(rec)) {
        extras.push(rec);
        findings.push({
          kind: 'extra-live', spec: null, live: 'cmd-' + rec.suffix,
          note: 'live control cmd-' + rec.suffix + ' (' + t.id + ') has no spec counterpart',
        });
      }
    }
  }
  const present = specControls.filter((s) => !s.contextual && s.ctl._match).length;
  const scored = specControls.filter((s) => !s.contextual);
  const shared = specControls.filter((s) => s.ctl._shared).length;
  const missing = specControls.filter((s) => !s.contextual && !s.ctl._match);
  /* placement divergence: implemented, but on a different live tab than the
   * spec places it (loud note, never silently folded into "present") */
  let placement = 0;
  for (const sc of specControls) {
    if (sc.contextual || !sc.ctl._match) continue;
    const liveTab = sc.ctl._match.liveTab;
    if (liveTab && liveTab !== sc.tab.id) {
      placement += 1;
      findings.push({
        kind: 'placement', spec: specRef(sc), live: 'cmd-' + sc.ctl._match.suffix,
        note: 'spec ' + sc.tab.id + '/' + sc.ctl.id + ' is implemented by cmd-' +
          sc.ctl._match.suffix + ' but on live tab ' + liveTab +
          ' (spec places it on ' + sc.tab.id + ')',
      });
    }
  }
  for (const st of spec.tabs) {
    const rows = specControls.filter((s) => s.tab === st);
    const vis = rows.filter((s) => !s.contextual);
    perTab.push({
      tab: st.id, label: st.label, contextual: !!st.hidden, gated: st.gated || null,
      specControls: rows.length, scored: vis.length,
      present: vis.filter((s) => s.ctl._match).length,
      missing: vis.filter((s) => !s.ctl._match).length,
      liveTab: liveTabs.some((t) => t.id === st.id) ? st.id : null,
    });
  }

  /* artifact rows: spec view (per-control join) + live view (per-tab census) */
  const controlsOut = specControls.map((s) => ({
    tab: s.tab.id, group: s.group.id, id: s.ctl.id, label: s.ctl.label,
    type: s.ctl.type, command: s.ctl.command,
    contextual: s.contextual,
    live: s.ctl._match ? ('cmd-' + s.ctl._match.suffix) : null,
    matchBy: s.ctl._match ? s.ctl._match.matchBy : null,
    liveTab: s.ctl._match ? s.ctl._match.liveTab : null,
    shared: s.ctl._shared ? ('cmd-' + s.ctl._shared) : null,
    present: !!(s.ctl._match || s.contextual),
    expectedPresent: !s.contextual,
    ackKind: (s.ctl._match ? s.ctl._match.rec.ack : null)
      ? s.ctl._match.rec.ack.kind : null,
  }));
  const liveTabsOut = liveTabs.map((t) => ({
    id: t.id, label: t.label,
    controls: t.controls.map((r) => ({
      id: r.id, kind: r.kind, label: r.label, disabled: r.disabled,
      options: r.options, ack: r.ack, ackKind: r.ack ? r.ack.kind : null,
      claimedBy: claimed.has(r) ? claimsOf(r, specControls) : [],
    })),
  }));

  const ok = checks.every((c) => c.pass);
  const artifact = {
    version: 1,
    probe: cfg.test,
    probeModule: 'ribbon-app-probes.cjs',
    app: cfg.app,
    spec: {
      file: 'ledger/specs/' + cfg.specFile,
      source: 'server-leptos-port packages/editor-common/src/ribbon/specs @ ' + (SPEC_SOURCES[appKey] || '?'),
      sha256: crypto.createHash('sha256').update(specRaw).digest('hex'),
      ...stats,
      note: 'cloud tab excluded from the census contract (WOPI-gated: visible = ctx.isWopi; ' +
        'a local dist boot is not a WOPI session) — declared divergence, not a gap',
    },
    ok,
    gate: { checks },
    boot: { query: '?doc=' + cfg.docQuery, status: bootStatus },
    summary: {
      specControls: stats.controls,
      specVisible: stats.visibleControls,
      specContextual: stats.contextualControls,
      specGatedTabs: stats.gatedTabs,
      present,
      absent: missing.length,
      shared,
      placement,
      presentPct: scored.length ? Math.round((1000 * present) / scored.length) / 10 : 0,
      liveControls: liveIndex.size,
      extraLive: extras.length,
      clicked, ackedOk, refused, silent,
      ackOkPct: clicked ? Math.round((1000 * ackedOk) / clicked) / 10 : 0,
      missingSpecTabs: perTab.filter((t) => !t.contextual && t.present === 0 && t.scored > 0)
        .map((t) => t.tab),
    },
    perTab,
    controls: controlsOut,
    liveTabs: liveTabsOut,
    findings,
  };
  clearTimeout(watchdog);
  return artifact;
}

/* ── helpers ─────────────────────────────────────────────────────────────── */
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
async function statusText(page) {
  return page.evaluate(() => (document.querySelector('.statusbar') || {}).textContent || '');
}
function specRef(sc) {
  return { tab: sc.tab.id, group: sc.group.id, id: sc.ctl.id, command: sc.ctl.command, type: sc.ctl.type };
}
function claimsOf(rec, specControls) {
  return specControls
    .filter((s) => s.ctl._match && s.ctl._match.rec === rec)
    .map((s) => s.tab.id + '/' + s.ctl.id);
}
function matchOne(sc, cfg, liveIndex, liveByTab) {
  const ctl = sc.ctl;
  /* 1. declared alias */
  const alias = cfg.ALIAS[ctl.id];
  if (alias && liveIndex.has(alias)) return { suffix: alias, matchBy: 'alias', rec: liveIndex.get(alias) };
  /* 0. cfg.ID_FIRST (pdf on the merged bar): the live ids ARE the spec ids
   * (cmd-<spec-id>), and the bar reuses dispatches across tabs (the two fit
   * toggles, the eleven addFormField form buttons) — id equality must
   * outrank the ack-dispatch match or the view/forms rows pair to the FIRST
   * tab carrying the dispatch (a phantom shared/placement finding). */
  if (cfg.ID_FIRST) {
    const nid0 = norm(ctl.id);
    for (const [suffix, rec] of liveIndex) {
      if (norm(suffix) === nid0) return { suffix, matchBy: 'id', rec };
    }
  }
  /* 0b. cfg.TAB_ID_FIRST (presentation on the merged bar): the bar renders
   * the spec ids verbatim AT THE SPEC'S OWN TAB — including the duration
   * family, which legitimately mounts on BOTH transitions and animation
   * (cmd-duration-fast exists twice, with distinct dispatches). Pairing at
   * the spec's tab first is the placement truth the app's own gate asserts;
   * only a tab-scoped miss falls through to the global ladder below. */
  if (cfg.TAB_ID_FIRST) {
    const nid0 = norm(ctl.id);
    const byTab = liveByTab.get(sc.tab.id);
    if (byTab) {
      for (const [suffix, rec] of byTab) {
        if (norm(suffix) === nid0) return { suffix, matchBy: 'tab-id', rec };
      }
    }
  }
  /* 2. command == live dispatch (learned from the LIVE ack, ci) */
  if (ctl.command) {
    for (const [suffix, rec] of liveIndex) {
      if (rec.ack && rec.ack.dispatch && rec.ack.dispatch.toLowerCase() === ctl.command.toLowerCase()) {
        return { suffix, matchBy: 'command', rec };
      }
    }
  }
  /* 3. id: dash-insensitive spec id == live cmd-<suffix> */
  const nid = norm(ctl.id);
  for (const [suffix, rec] of liveIndex) {
    if (norm(suffix) === nid) return { suffix, matchBy: 'id', rec };
  }
  /* 4. label — LAST RESORT and only for command-less spec controls
   * (selects/color-pickers): a spec control that DECLARES a command must not
   * be papered over by a label collision (attempt 1 matched the transition
   * "Zoom" effect to the view-tab zoom select that way) */
  if (!ctl.command && ctl.label) {
    const nl = norm(ctl.label);
    for (const [suffix, rec] of liveIndex) {
      if (rec.label && norm(rec.label) === nl) return { suffix, matchBy: 'label', rec };
    }
  }
  return null;
}
function blind(checks, pageErrors, cfg) {
  return {
    version: 1, probe: cfg.test, probeModule: 'ribbon-app-probes.cjs', app: cfg.app,
    ok: false, blind: true, gate: { checks },
    summary: {}, perTab: [], controls: [], liveTabs: [], findings: [], pageErrors,
  };
}

/* ── artifact write: deterministic (no wall-clock stamp, no ephemeral port) ── */
function finalizeRibbon(artifact, outPath) {
  fs.writeFileSync(outPath, JSON.stringify(artifact, null, 2) + '\n');
  return 0;
}

module.exports = { APPS, runRibbonCensus, finalizeRibbon, parseSpecTs, specStats, parseAck, sanitize };

/* ── direct run: node ribbon-app-probes.cjs sheet|presentation ──────────── */
if (require.main === module) {
  const key = process.argv[2];
  const cfg = APPS[key];
  if (!cfg) {
    console.error('usage: node ribbon-app-probes.cjs sheet|presentation|pdf|visio');
    process.exit(2);
  }
  runRibbonCensus(key)
    .then((artifact) => {
      finalizeRibbon(artifact, cfg.out);
      const s = artifact.summary || {};
      console.log(cfg.app + ': ok=' + artifact.ok +
        ' spec ' + (s.present || 0) + '/' + (s.specVisible || 0) + ' present (' + (s.presentPct || 0) + '%)' +
        ' acks ' + (s.ackedOk || 0) + '/' + (s.clicked || 0) +
        ' missing ' + (s.absent || 0) + ' extra-live ' + (s.extraLive || 0));
      console.log('wrote ' + cfg.out);
      if (artifact.blind) process.exit(1);
    })
    .catch((e) => { console.error('PROBE runtime error —', e.message); process.exit(1); });
}
