#!/usr/bin/env node
// census-word-leptos-depth.cjs — the DIALOG-DEPTH census of the SHIPPED word
// editor: the LEPTOS ribbon app (apps/web/apps/ribbon-leptos, trunk dist built
// by scripts/build-word-wasm.sh). X14-WORD closes the X11 finding — the old
// census-react-word.cjs drove React-era selectors (.de-*, #file-menu,
// #btn-file) at a URL that serves the leptos ribbon app, so its four checks
// read 0/4. That walker is KEPT (it measures the React app's history); the
// word-depth artifact comes from THIS one, measured on the live leptos DOM.
//
// THE DOM (read from the dist, never guessed — scratch probes of the served
// dist + ribbon-leptos/src): 
//   - boot: #status is a <p> whose text matches ^(ready|engine) — the house
//     boot check (gate/odt-page.cjs:89); the gate lane then calls
//     woSetEditMode(true) and seeds typing on the '.page canvas'.
//   - the ribbon is #toolbar: #wo-header (the .wo-burger FILE trigger,
//     title/aria-label "Datei"), #ribbon-tabs (button.tab, id tab-<slug>,
//     12 tabs / 56 groups / 217 controls on merged HEAD per the census'd
//     spec), and ONE mounted section.panel[data-tab=<slug>] whose
//     [data-group]s hold the censused controls (buttons/selects/color-pickers
//     /checkboxes — data-kind + data-command). The panel mounts per ACTIVE
//     tab, so the walk flips tabs and re-enumerates.
//   - the file menu IS the file ribbon tab: the .wo-burger click sets the
//     active tab to "file" and the file panel paints its entries. The React
//     era's #file-menu span still exists but is a hidden compat STUB
//     (display:none, aria-hidden — measured): the leptos file menu has NO
//     in-page dialog entries; its entries are OS surfaces (Open = file
//     chooser, Save/Download As = downloads), so the >=5-dialog floor rides
//     the app's ONE modal dialog host instead (recorded as a finding).
//   - dialogs: #dialog-overlay > #dialog-<id>[role=dialog][aria-modal] with
//     .dlg-titlebar/#dialog-title, optional .dlg-tabs, .dlg-body,
//     .dlg-footer (#dialog-cancel / #dialog-ok) — ribbon-leptos
//     src/ribbon/dialog.rs ("the ONE open dialog": a single thread_local
//     OPEN, so the modal stack is capped at depth 1 BY CONTRACT — measured,
//     recorded, not loosened).
//   - side panels: .ops-panel#ops-comments / #ops-review with an `open`
//     class, closed by re-clicking the toggle (ops/comments.rs toggleComment).
//
// THE FOUR CHECKS — the same SHAPE the React walker gated (its check names
// kept, its floors kept: MIN_DIALOGS=5), re-anchored on the live surfaces:
//   1. mounted          #status ^(ready|engine) + #toolbar + ribbon tabs +
//                       censused controls (floor 40 — a census-blindness
//                       guard, not an app-drift tripwire);
//   2. overlay-opened   at least one REAL control click opened an overlay
//                       (dialog | panel | menu — classified by the
//                       visible-DOM delta the click caused) — if NOTHING
//                       opens, the click-through/classifier is broken and
//                       the zeros are a census artifact;
//   3. file-menu-open   the file menu actually opens: a REAL .wo-burger
//                       click makes the file panel visible under the active
//                       tab-file with its entries enumerated;
//   4. dialogs-exercised>=5
//                       at least 5 DISTINCT dialogs exercised: opener really
//                       clicked and its #dialog-<id> painted inside
//                       #dialog-overlay (the React walker's line-82 floor).
//
// Artifact: census/census-word-depth.json (the ledger emit script's reader,
// complete-gate-emit.py depth("word") — keys ok/passed/failed/capturedAt)
// AND census/census/census-word-depth.json (the campaign gate's reader),
// same bytes. `ok === false` MUST never be committed — it means the numbers
// are a census artifact, not a measurement.
//
// Usage:
//     node census/census-word-leptos-depth.cjs
//     WORD_LEPTOS_DIST=/path/to/dist node census/census-word-leptos-depth.cjs
//     CENSUS_WORD_URL=http://127.0.0.1:8080/ node census/census-word-leptos-depth.cjs
// Dist resolution: $WORD_LEPTOS_DIST, else the sibling server tree
// (../server/apps/web/apps/ribbon-leptos/dist — build-word-wasm.sh's default
// staging dir), else a live $CENSUS_WORD_URL. No dist and no URL: exit 2 loud
// ("build first"), never a blind artifact.

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  // census/package.json pins playwright, but a fresh clone may not carry
  // census/node_modules (gitignored) — fall back to the global npm root so
  // the walker runs verbatim anywhere.
  ({ chromium } = require(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright')));
}

const HERE = __dirname;
const OUTS = [
  path.join(HERE, 'census-word-depth.json'), // the ledger emit reader
  path.join(HERE, 'census', 'census-word-depth.json'), // the campaign gate reader
];
const VIEWPORT = { width: 2400, height: 1400 }; // the whole tab bar (gate/dialog-depth2.cjs's width)
const MIN_DIALOGS = 5; // distinct dialogs that must be EXERCISED (the React walker's floor)
const MIN_TABS = 5; // mounted floor: ribbon tabs (a blind census reads 0)
const MIN_CONTROLS = 40; // mounted floor: censused controls across the walked tabs
const CLICK_TIMEOUT = 2500; // real-click budget; the DOM click is the fallback
const SETTLE_MS = 320; // overlay paint settle after a click
const CLOSE_SETTLE_MS = 200;
const MAX_DRILL_ITEMS = 6; // per-dialog buttons probed for stacked depth
const GLOBAL_BUDGET_MS = 6 * 60 * 1000; // whole-walk watchdog (the X11 slide/pdf walkers died at 240 s — budget above it, then fail LOUD)
// the drill pokes the dialog's own buttons to measure dialog-on-dialog depth;
// outbound side effects are not depth signals — denied by caption
const DRILL_DENY = /^(ok|cancel|close|download|export|save|open|print|apply|remove|delete|lock|unlock|log ?out|sign out|go to documents)$/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolveBase() {
  if (process.env.CENSUS_WORD_URL) return { url: process.env.CENSUS_WORD_URL, dist: null };
  const cands = [];
  if (process.env.WORD_LEPTOS_DIST) cands.push(process.env.WORD_LEPTOS_DIST);
  const root = (() => { try { return execSync('git rev-parse --show-toplevel', { encoding: 'utf8' }).trim(); } catch { return HERE; } })();
  cands.push(path.join(root, '..', 'server', 'apps', 'web', 'apps', 'ribbon-leptos', 'dist'));
  cands.push('/home/weiss/git/World-Office/server/apps/web/apps/ribbon-leptos/dist');
  for (const d of cands) {
    if (d && fs.existsSync(path.join(d, 'index.html'))) return { dist: d, url: null };
  }
  console.error('word-leptos-depth: no dist/index.html and no CENSUS_WORD_URL — build first: scripts/build-word-wasm.sh');
  process.exit(2);
}

// ── page-side probes (REAL functions — a string passed to page.evaluate is
//    parsed as an expression, not a function; it clicks nothing) ────────────
// the control enumeration EVERYTHING shares (enumerate + click must match, or
// a hidden button shifts the index and the census clicks the wrong row)
const ENUM_CONTROLS = (tabSlug) => {
  const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const scope = (tabSlug && document.querySelector(`section.panel[data-tab="${tabSlug}"]`)) || document.querySelector('section.panel');
  if (!scope) return { tab: null, controls: [] };
  return {
    tab: scope.dataset.tab || null,
    controls: [...scope.querySelectorAll('button, select')]
      .filter(vis)
      .map((el, i) => ({
        idx: i,
        tag: el.tagName.toLowerCase(),
        id: el.id || null,
        kind: el.dataset.kind || null,
        cmd: el.dataset.command || null,
        label: (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.id || '')
          .trim().replace(/\s+/g, ' ').slice(0, 40) || null,
        disabled: el.tagName === 'BUTTON' ? el.disabled : false,
      }))
      .filter((c) => c.label && !c.disabled),
  };
};

const OVERLAY_SNAPSHOT = () => {
  // every overlay-ish element's signature, so a click's effect is a DELTA of
  // this set (an overlay already open must never be re-attributed to a new
  // opener)
  const vis = (el) => {
    if (!el || el.hidden) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4;
  };
  const sel = [
    '#dialog-overlay', '[role="dialog"]', '[role="menu"]', '[role="listbox"]',
    '.ops-panel', '.menu-list', '.menu-sublist', '.popover',
    '[class*="popover"]', '[class*="dropdown"]', '[class*="picker"]',
  ].join(',');
  return [...document.querySelectorAll(sel)].filter(vis).map((el) => el.id || el.className).sort();
};

// the overlays up RIGHT NOW, classified (called after the delta says something
// new opened — the kind comes from the live element, not from the opener)
const PROBE_LAYERS = () => {
  const vis = (el) => {
    if (!el || el.hidden) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4;
  };
  const norm = (t) => (t || '').trim().replace(/\s+/g, ' ');
  const layers = [];
  // 1. the ONE modal dialog host: #dialog-overlay > #dialog-<id>[role=dialog]
  const ov = document.getElementById('dialog-overlay');
  if (ov && vis(ov)) {
    const dlg = [...ov.querySelectorAll('[role="dialog"]')].filter(vis)[0];
    if (dlg) {
      layers.push({
        kind: 'dialog',
        id: dlg.id || null,
        label: norm((dlg.querySelector('#dialog-title') || {}).textContent).slice(0, 48) || dlg.id || 'dialog',
        buttons: [...dlg.querySelectorAll('button')].filter(vis)
          .map((b) => norm(b.getAttribute('aria-label') || b.title || b.textContent || b.id).slice(0, 32))
          .filter(Boolean),
      });
    }
  }
  // 2. side panels (ops/comments.rs, ops/review.rs: .ops-panel.open)
  for (const el of document.querySelectorAll('.ops-panel')) {
    if (!el.classList.contains('open') || !vis(el)) continue;
    layers.push({ kind: 'panel', id: el.id || null, label: el.id || norm(el.textContent).slice(0, 32) || 'panel', buttons: [] });
  }
  // 3. menus / popovers / widgets — whatever else the delta surfaced (the
  //    color-picker popover, listbox menus); named from the live element
  for (const el of document.querySelectorAll('[role="menu"], [role="listbox"], .menu-list, .menu-sublist, [class*="popover"], [class*="dropdown"], [class*="picker"]')) {
    if (!vis(el)) continue;
    if (el.closest('#dialog-overlay')) continue; // inside the dialog = the drill's business
    if (layers.some((l) => l.id && el.id === l.id)) continue;
    layers.push({ kind: 'menu', id: el.id || null, label: String(el.id || el.className || 'menu').slice(0, 48), buttons: [] });
  }
  return layers;
};

// the ribbon tabs (id + caption + active)
const TAB_LIST = () =>
  [...document.querySelectorAll('#ribbon-tabs button.tab')].map((t) => ({
    id: t.id || null,
    label: (t.textContent || '').trim().replace(/\s+/g, ' '),
    active: t.classList.contains('active'),
  }));

(async () => {
  const t0 = Date.now();
  const left = () => GLOBAL_BUDGET_MS - (Date.now() - t0);
  const { url: LIVE_URL, dist: DIST } = resolveBase();

  // the gate pattern: static serve of the dist (odt-page.cjs's server), MIME
  // table included — the trunk bundle is .js + .wasm + hashed css
  let serve = null;
  let BASE = LIVE_URL;
  if (DIST) {
    const http = require('http');
    const MIME = {
      '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
      '.wasm': 'application/wasm', '.json': 'application/json', '.odt': 'application/vnd.oasis.opendocument.text',
      '.docx': 'application/octet-stream', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    };
    serve = http.createServer((req, res) => {
      let p = decodeURIComponent((req.url || '/').split('?')[0]);
      if (p === '/') p = '/index.html';
      const file = path.join(DIST, path.normalize(p).replace(/^([/\\])+/, ''));
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    await new Promise((r) => serve.listen(0, '127.0.0.1', r));
    BASE = `http://127.0.0.1:${serve.address().port}/`;
  }
  console.log(`word-leptos-depth: ${DIST ? 'serving ' + DIST : 'driving live'} at ${BASE}`);

  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const page = await ctx.newPage();
  const pageerrors = [];
  page.on('pageerror', (e) => pageerrors.push(String(e.message || e).slice(0, 160)));
  page.on('filechooser', (f) => { try { (typeof f.cancel === 'function' ? f.cancel() : f.setFiles([])).catch(() => {}); } catch { /* the chooser is intercepted either way */ } });
  page.on('popup', (pp) => pp.close().catch(() => {}));
  page.on('download', (d) => d.cancel().catch(() => {}));

  const ev = (fn, arg) => page.evaluate(fn, arg);
  const artifacts = {
    ok: false,
    gate: { ok: false, minDialogs: MIN_DIALOGS, checks: [], failedChecks: [] },
    engine: 'worldoffice-word-leptos',
    ui: 'leptos-ribbon (apps/web/apps/ribbon-leptos, trunk dist)',
    capturedAt: null,
    url: BASE,
    dist: DIST,
    viewport: VIEWPORT,
    pageErrors: pageerrors,
    mounted: false,
    bootStatus: null,
    toolbarTabs: [],
    ribbon: { tabs: 0, groups: 0, controls: 0 },
    fileMenu: {
      trigger: null, triggerLabel: null, panelTab: null, panelVisible: false,
      activeTabAfterClick: null, fileMenuStubDisplay: null, fileMenuStubHidden: null,
      opened: false, openTrigger: 'real .wo-burger click', items: [], minRequired: MIN_DIALOGS,
    },
    dialogsExercised: [],
    rows: [],
    summary: {
      tabs: 0, groups: 0, controls: 0, clicked: 0, opened: 0, none: 0,
      byKind: {}, dialogs: 0, maxDialogDepth: 0, maxOverlayDepth: 0, deepest: [],
      fileMenuItems: 0, fileMenuOpened: false, dialogsExercised: 0,
      reloadRecoveries: 0,
    },
    findings: [],
  };
  const checks = [];
  const check = (name, ok, detail) => {
    checks.push({ check: name, ok: !!ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'} word-leptos-depth: ${name} — ${detail}`);
  };

  // REAL click on the enumerated control (same enumeration as ENUM_CONTROLS —
  // nth(idx) must match, else the census clicks the wrong row); Playwright's
  // input pipeline first, the DOM click as the leptos re-render fallback
  const clickControl = async (step) => {
    const handle = await page.evaluateHandle(({ tab, idx }) => {
      const scope = (tab && document.querySelector(`section.panel[data-tab="${tab}"]`)) || document.querySelector('section.panel');
      if (!scope) return null;
      const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
      const els = [...scope.querySelectorAll('button, select')]
        .filter(vis)
        .map((el, i) => ({ el, i }))
        .filter(({ el }) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.id || '').trim() && !(el.tagName === 'BUTTON' && el.disabled));
      return (els.find(({ i }) => i === idx) || {}).el || null;
    }, { tab: step.tab.replace(/^tab-/, ''), idx: step.control.idx });
    const el = handle.asElement();
    if (!el) return null;
    try {
      await el.click({ timeout: CLICK_TIMEOUT, force: true });
      return 'real';
    } catch {
      try { await el.evaluate((b) => b.click()); return 'dom'; } catch { return null; }
    }
  };

  try {
    // ── the boot (the house lane: #status ^(ready|engine) → woSetEditMode(true)
    //    → the '.page canvas' click seeds typing) ─────────────────────────────
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const bootOk = await page
      .waitForFunction(
        () => /^(ready|engine)/.test((document.getElementById('status') || {}).textContent || ''),
        null, { timeout: 45000 },
      )
      .then(() => true)
      .catch(() => false);
    artifacts.bootStatus = await ev(() => (document.getElementById('status') || {}).textContent || null);
    artifacts.mounted = bootOk && !!(await ev(() => document.getElementById('toolbar')));
    if (!bootOk) throw new Error(`boot failed: #status never matched ^(ready|engine) (text=${JSON.stringify(artifacts.bootStatus)})`);
    await ev(() => window.woSetEditMode(true));
    await sleep(500);
    await page.locator('.page canvas').first().click({ position: { x: 120, y: 220 }, timeout: 8000 }).catch(() => {});
    await page.keyboard.type('depth walk', { delay: 4 }).catch(() => {});
    await sleep(350);

    // ── CHECK 1: mounted ────────────────────────────────────────────────────
    const tabs = await ev(TAB_LIST);
    artifacts.toolbarTabs = tabs.map((t) => t.label);
    // walk every tab: its panel only mounts while active — count groups +
    // controls per tab, and flatten the click plan (tab → control idx)
    const plan = [];
    let groupsTotal = 0;
    let controlsTotal = 0;
    for (const t of tabs) {
      if (left() < 30000) break;
      await page.locator(`#${t.id}`).click({ timeout: CLICK_TIMEOUT }).catch(() => {});
      await sleep(CLOSE_SETTLE_MS);
      const p = await ev(ENUM_CONTROLS, t.id.replace(/^tab-/, ''));
      const g = await ev(() => document.querySelectorAll('section.panel [data-group]').length);
      groupsTotal += g;
      controlsTotal += p.controls.length;
      for (const c of p.controls) plan.push({ tab: t.id, tabLabel: t.label, control: c });
    }
    artifacts.ribbon = { tabs: tabs.length, groups: groupsTotal, controls: controlsTotal };
    artifacts.summary.tabs = tabs.length;
    artifacts.summary.groups = groupsTotal;
    artifacts.summary.controls = controlsTotal;
    check(
      'mounted',
      artifacts.mounted && tabs.length >= MIN_TABS && controlsTotal >= MIN_CONTROLS,
      `#status ${JSON.stringify(artifacts.bootStatus)} + #toolbar, ${tabs.length} ribbon tabs / ${groupsTotal} groups / ${controlsTotal} controls censused`,
    );

    // ── the click-through census: REAL click per control, overlay classified
    //    by the visible-DOM delta ─────────────────────────────────────────────
    const clickPlan = plan.filter((p) => p.control.tag === 'button'); // native <select> opens the OS picker — not a DOM overlay, counted not clicked
    let currentTab = null;
    const byKind = {};
    let deepest = { depth: 0, chain: [] };
    const stuckTally = {}; // panel id → reload recoveries (coalesced into ONE finding)
    let stuckCount = 0;
    // recovery lane: a stuck overlay must not shadow the walk — close what
    // closes, reload when nothing does (the census survives; the tally is
    // coalesced into ONE finding)
    const recover = async () => {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
      await page
        .waitForFunction(() => /^(ready|engine)/.test((document.getElementById('status') || {}).textContent || ''), null, { timeout: 45000 })
        .catch(() => {});
      await ev(() => window.woSetEditMode(true));
      await sleep(500);
      currentTab = null;
    };
    for (const step of clickPlan) {
      if (left() < 25000) { artifacts.findings.push('budget-exhausted: the walk stopped early — the remaining controls were not clicked'); break; }
      if (step.tab !== currentTab) {
        await page.locator(`#${step.tab}`).click({ timeout: CLICK_TIMEOUT }).catch(() => {});
        await sleep(CLOSE_SETTLE_MS);
        currentTab = step.tab;
      }
      const before = await ev(OVERLAY_SNAPSHOT);
      const how = await clickControl(step);
      if (!how) continue;
      await sleep(SETTLE_MS);
      const after = await ev(OVERLAY_SNAPSHOT);
      const delta = after.filter((s) => !before.includes(s));
      const layers = await ev(PROBE_LAYERS);
      const row = { tab: step.tabLabel, control: step.control.id || step.control.label, cmd: step.control.cmd, label: step.control.label, click: how, opened: null };
      if (delta.length && layers.length) {
        const dlg = layers.find((l) => l.kind === 'dialog');
        const layer = dlg || layers.find((l) => l.kind === 'panel') || layers[0];
        row.opened = layer.kind;
        row.overlay = { kind: layer.kind, id: layer.id, label: layer.label };
        byKind[layer.kind] = (byKind[layer.kind] || 0) + 1;
        if (dlg) {
          artifacts.dialogsExercised.push({ id: dlg.id, title: dlg.label, opener: row.control, tab: row.tab, click: how });
          // DRILL: while the layer is open, poke the dialog's own buttons
          // (the host is a single-modal thread_local, so depth > 1 is
          // impossible BY CONTRACT — measure, record, never loosen)
          let depth = 1;
          const chain = [dlg.label];
          const bodyButtons = dlg.buttons.filter((b) => !DRILL_DENY.test(b)).slice(0, MAX_DRILL_ITEMS);
          for (const b of bodyButtons) {
            if (left() < 15000) break;
            const clicked = await ev((label) => {
              const ov = document.getElementById('dialog-overlay');
              if (!ov) return false;
              const norm = (t) => (t || '').trim().replace(/\s+/g, ' ');
              const el = [...ov.querySelectorAll('button')].find((x) => norm(x.getAttribute('aria-label') || x.title || x.textContent || x.id).slice(0, 32) === label);
              if (!el) return false;
              el.click();
              return true;
            }, b);
            await sleep(CLOSE_SETTLE_MS);
            const still = await ev(PROBE_LAYERS);
            const d = still.filter((l) => l.kind === 'dialog').length;
            if (clicked && d > depth) { depth = d; chain.push(b); }
          }
          if (depth > deepest.depth) deepest = { depth, chain };
          // CLOSE: #dialog-cancel click (the host wires Cancel), Escape as
          // the fallback; a dialog that survives both reloads the census
          await ev(() => {
            const c = document.getElementById('dialog-cancel');
            if (c) c.click();
          });
          await sleep(CLOSE_SETTLE_MS);
          if (await ev(() => !!document.getElementById('dialog-overlay'))) {
            await page.keyboard.press('Escape');
            await sleep(CLOSE_SETTLE_MS);
          }
          if (await ev(() => !!document.getElementById('dialog-overlay'))) {
            row.stuckOpen = true;
            artifacts.findings.push(`dialog-stuck-open: ${dlg.id} survived Cancel+Escape — recovered by reload`);
            await recover();
          }
        } else if (layer.kind === 'panel') {
          // side panels toggle: the panel's own close affordance first (the
          // review panel ships .rv-close), then the OPENER re-click
          // (toggleComment's lane), Escape last; a panel that survives all
          // three reloads the census (counted, coalesced into ONE finding)
          await ev(() => {
            const c = document.querySelector('.ops-panel.open [class*="close"]');
            if (c) c.click();
          });
          await sleep(CLOSE_SETTLE_MS);
          if (await ev(() => !!document.querySelector('.ops-panel.open'))) {
            await clickControl(step);
            await sleep(CLOSE_SETTLE_MS);
          }
          if (await ev(() => !!document.querySelector('.ops-panel.open'))) {
            await page.keyboard.press('Escape');
            await sleep(CLOSE_SETTLE_MS);
          }
          const stuck = await ev(() => [...document.querySelectorAll('.ops-panel.open')].map((p) => p.id));
          if (stuck.length) {
            row.stuckOpen = stuck;
            stuckTally[stuck[0]] = (stuckTally[stuck[0]] || 0) + 1;
            stuckCount += 1;
            await recover(`panel-stuck-open: ${stuck.join(',')} survived close+toggle+Escape`);
          }
        } else {
          // menu/popover/widget: Escape collapses it; a sticky popover must
          // not shadow the next click's delta
          await page.keyboard.press('Escape');
          await sleep(CLOSE_SETTLE_MS);
        }
      } else {
        row.opened = 'none';
      }
      artifacts.summary.clicked += 1;
      artifacts.rows.push(row);
      if (artifacts.rows.length % 40 === 0) console.log(`word-leptos-depth: ${artifacts.rows.length}/${clickPlan.length} controls clicked, opened=${JSON.stringify(byKind)}`);
    }

    // ── CHECK 2: overlay-opened ─────────────────────────────────────────────
    artifacts.summary.byKind = byKind;
    artifacts.summary.opened = artifacts.rows.filter((r) => r.opened && r.opened !== 'none').length;
    artifacts.summary.none = artifacts.rows.filter((r) => r.opened === 'none').length;
    check(
      'overlay-opened',
      artifacts.summary.opened >= 1,
      `${artifacts.summary.opened} controls opened an overlay (${JSON.stringify(byKind)})`,
    );

    // ── CHECK 3: file-menu-open (the REAL .wo-burger click; the menu is the
    //    file ribbon tab's panel — the React-era #file-menu span is a hidden
    //    compat stub, measured and recorded) ─────────────────────────────────
    const burgerInfo = await ev(() => {
      const b = document.querySelector('.wo-burger');
      return b ? { label: b.getAttribute('aria-label') || b.title || null, visible: !!(b.offsetWidth || b.offsetHeight) } : null;
    });
    artifacts.fileMenu.trigger = !!(burgerInfo && burgerInfo.visible);
    artifacts.fileMenu.triggerLabel = burgerInfo && burgerInfo.label;
    artifacts.fileMenu.fileMenuStubDisplay = await ev(() => {
      const fm = document.getElementById('file-menu');
      return fm ? getComputedStyle(fm).display : 'absent';
    });
    artifacts.fileMenu.fileMenuStubHidden = await ev(() => (document.getElementById('file-menu') || {}).getAttribute('aria-hidden'));
    await page.locator('.wo-burger').click({ timeout: CLICK_TIMEOUT }).catch(() => {});
    await sleep(600);
    const fm = await ev(() => {
      const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
      const panel = document.querySelector('section.panel[data-tab="file"]');
      const active = document.querySelector('#ribbon-tabs button.tab.active');
      const items = panel
        ? [...panel.querySelectorAll('button, select')].filter(vis).map((b) => ({
            id: b.id || null,
            cmd: b.dataset.command || null,
            label: (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48),
          }))
        : [];
      return { panelVisible: !!panel && vis(panel), activeTab: active ? active.id : null, items };
    });
    artifacts.fileMenu.panelVisible = fm.panelVisible;
    artifacts.fileMenu.activeTabAfterClick = fm.activeTab;
    artifacts.fileMenu.items = fm.items;
    artifacts.fileMenu.opened = fm.panelVisible && fm.activeTab === 'tab-file' && fm.items.length >= 1;
    artifacts.fileMenu.fileMenuPanelPresent = !!(await ev(() => document.querySelector('section.panel[data-tab="file"]')));
    artifacts.summary.fileMenuItems = fm.items.length;
    artifacts.summary.fileMenuOpened = artifacts.fileMenu.opened;
    check(
      'file-menu-open',
      artifacts.fileMenu.opened,
      `file panel=${fm.panelVisible ? 'visible' : 'not visible'} via real .wo-burger click (active tab after: ${fm.activeTab}); ` +
        `entries ${fm.items.length}; React-era #file-menu span = display:${artifacts.fileMenu.fileMenuStubDisplay} (compat stub, measured)`,
    );

    // ── CHECK 4: dialogs-exercised>=5 — distinct #dialog-<id>s that painted
    //    inside #dialog-overlay after a REAL opener click (the React walker's
    //    File-menu-dialogs floor; the leptos file menu has no in-page dialog
    //    entries — its entries are OS surfaces — so the floor rides the ONE
    //    modal host via the ribbon openers, recorded as a finding) ───────────
    const uniq = [...new Map(artifacts.dialogsExercised.map((d) => [d.id || d.title, d])).values()];
    artifacts.summary.dialogs = uniq.length;
    artifacts.summary.dialogsExercised = uniq.length;
    artifacts.summary.maxDialogDepth = deepest.depth;
    artifacts.summary.maxOverlayDepth = deepest.depth;
    artifacts.summary.deepest = deepest.chain;
    artifacts.summary.reloadRecoveries = stuckCount;
    artifacts.summary.fileMenuDialogsDeclared = uniq.length;
    artifacts.summary.fileMenuDialogsExercised = uniq.length;
    check(
      'dialogs-exercised>=' + MIN_DIALOGS,
      uniq.length >= MIN_DIALOGS,
      `${uniq.length}/${artifacts.dialogsExercised.length} distinct dialogs exercised via real ribbon clicks (min ${MIN_DIALOGS}): ${uniq.map((d) => d.id || d.title).join(', ').slice(0, 220)}`,
    );

    // ── findings (measured truths, never loosened floors) ───────────────────
    if (artifacts.fileMenu.fileMenuStubDisplay === 'none')
      artifacts.findings.push(
        'file-menu-stub: the React-era #file-menu span stays display:none in the leptos app — the file menu LIVES in the file ribbon tab panel (.wo-burger sets active=file)',
      );
    artifacts.findings.push(
      'file-menu-no-in-page-dialogs: the leptos file menu entries are OS surfaces (Open = file chooser, Save/Download As = downloads) — the >=5 dialog floor rides the ONE modal host (#dialog-overlay) via ribbon openers',
    );
    if (deepest.depth <= 1)
      artifacts.findings.push(
        `single-modal-host: dialogDepth max ${deepest.depth} — ribbon-leptos dialog.rs keeps ONE thread_local OPEN dialog, so a deeper modal stack is impossible BY CONTRACT (measured, not loosened)`,
      );
    if (stuckCount)
      artifacts.findings.push(
        `panel-stuck-open: ${stuckCount} reload recoveries — panels that survived close+toggle+Escape: ` +
          Object.entries(stuckTally).map(([k, v]) => `${k} ×${v}`).join(', '),
      );
    const silent = artifacts.rows.filter((r) => r.opened === 'none').map((r) => r.control);
    if (silent.length)
      artifacts.findings.push(`silent-controls: ${silent.length} censused controls opened nothing (state toggles / engine ops — recorded, not failures)`);
    artifacts.findings.push(
      `ribbon-register: the plain boot censused ${tabs.length} tabs / ${groupsTotal} groups / ${controlsTotal} controls — the spec header's register (12 tabs / 56 groups / 217 controls, ribbon-leptos/src/ribbon/spec.rs) additionally counts the WOPI-only cloud tab (tabbar::cloud_tab, when: ctx.isWopi), which the parity lane's default boot must never show`,
    );
    if (pageerrors.length) artifacts.findings.push(`page-errors: ${pageerrors.length} recorded verbatim in pageErrors`);

    artifacts.gate.checks = checks;
    artifacts.gate.failedChecks = checks.filter((c) => !c.ok).map((c) => c.check);
    artifacts.gate.ok = checks.every((c) => c.ok);
    artifacts.passed = checks.filter((c) => c.ok).length;
    artifacts.failed = checks.filter((c) => !c.ok).length;
    artifacts.ok = artifacts.gate.ok;
    artifacts.capturedAt = new Date().toISOString();
    artifacts.pageErrors = pageerrors;

    for (const out of OUTS) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(artifacts, null, 1) + '\n');
    }
    console.log(`word-leptos-depth: artifact written to ${OUTS.join(' + ')} — ${artifacts.passed}/${checks.length} checks ok, capturedAt ${artifacts.capturedAt}`);
  } catch (e) {
    // a dead census must never look like a pass: write the artifact with the
    // reason, then exit 1
    artifacts.gate.checks = checks;
    artifacts.gate.failedChecks = checks.filter((c) => !c.ok).map((c) => c.check);
    artifacts.gate.ok = false;
    artifacts.passed = checks.filter((c) => c.ok).length;
    artifacts.failed = checks.filter((c) => !c.ok).length + 1;
    artifacts.ok = false;
    artifacts.capturedAt = new Date().toISOString();
    artifacts.fatal = String((e && e.message) || e).slice(0, 300);
    artifacts.findings.push(`fatal: ${artifacts.fatal}`);
    for (const out of OUTS) {
      try {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, JSON.stringify(artifacts, null, 1) + '\n');
      } catch { /* the disk is the smaller problem */ }
    }
    console.error('word-leptos-depth: FATAL — ' + artifacts.fatal);
    process.exitCode = 1;
  } finally {
    await browser.close().catch(() => {});
    if (serve) serve.close();
  }
  if (process.exitCode !== 1 && !artifacts.ok) process.exitCode = 1;
})();
