#!/usr/bin/env node
// census-react-slide.cjs — DIALOG-DEPTH census of the REACT presentation
// (slide) editor — what production ships at /slide/ (staging:
// http://192.168.42.42:8086/slide/). Slide twin of census-react-sheet.cjs:
// the structural census proves buttons exist, the interaction census
// classifies what a click opens; neither measures how DEEP the overlay stack
// goes. WO's editor-common renders every modal as a native `<dialog open>`
// portaled to document.body (components/Window.tsx), so a dialog-on-dialog
// stacks N `<dialog open>` elements at once — that number is the dialog depth:
//
//   click every visible control on every surface (REAL Playwright clicks —
//     a synthetic el.click() does NOT open the fluent Menu popovers)
//     → classify the overlay that appears (dialog | menu | panel | widget | none)
//     → dialogDepth  = simultaneous `<dialog open>` layers (modal stack)
//     → overlayDepth = all open overlay layers (dialog+menu+panel+widget)
//     → DRILL: while a layer is open and depth < 3, click the layer's own
//       buttons and re-measure, recording the chain that goes deepest.
//
// Measured truth against the staged slide build (192.168.42.42:8086/slide/):
//   - headless chromium is NOT a secure context, and this build calls
//     crypto.randomUUID() during boot (addSlide) — bare chromium dies with
//     "crypto.randomUUID is not a function" before painting anything. The
//     census polyfills it with an addInitScript so the editor mounts at all.
//   - the File menu is REACHABLE but only through a re-render side channel,
//     the slide twin of the sheet/word File-menu bug: the Viewport
//     (`prese-viewport`) renders `.prese-file-menu-panel` from
//     `presentationStore.isFileMenuOpen` WITHOUT being a mobx observer, so
//     the File-tab click flips the store yet paints nothing. Unlike the
//     sheet there is no grid to type into (typing into the slide's
//     contentEditable placeholder does not mark the doc modified), but the
//     App root IS an observer and reads `isPresenting` — so the census opens
//     the File menu with:
//       real File-tab click → (pick a menu entry) → F5 (start presentation)
//       → Escape (end presentation)
//     Each presentation toggle re-renders the App observer, which re-renders
//     the Viewport, which finally paints the panel (and the entry's pane).
//     Both keystrokes are REAL input, no synthetic store pokes.
//   - every dialog pane still mounts inside a display:none container
//     (`contentBoxBase` in the slide FileMenu), so panes ACTIVATE
//     (display:block) but never PAINT — only the ExportWizard portals a real
//     clickable `<dialog open>`. The census enumerates each pane's shipped
//     controls from the DOM it mounts and fires them with SYNTHETIC
//     domDrill clicks (recorded as `dom`, never as a user path).
//
// HONEST GATE (exit 1 as soon as the CENSUS cannot see the dialog surface —
// the artifact must never be committable with the File menu unread):
//   1. the editor must mount (`.prese-viewport` + a non-empty toolbar);
//   2. at least one control must open an overlay — if NOTHING opens, the
//      click-through/classifier is broken and the zeros are a census artifact;
//   3. the File menu must actually OPEN (`.prese-file-menu-panel` visible);
//   4. at least 5 File-menu dialogs must be EXERCISED: entry clicked with the
//      menu open, the entry's dialog surface reached (its pane went
//      display:block — and was NOT active on the no-entry open-check page —
//      or a real `<dialog open>` is up). Whether the surface PAINTS is
//      measured and reported separately;
//   5. the artifact must be written.
// The verdict is not just the exit code: the artifact carries a TOP-LEVEL
// `ok` field plus `gate.checks`, so a reader can tell a passing capture from
// a blind one without re-running the census. `ok === false` MUST never be
// committed — it means the numbers are a census artifact, not a measurement.
//
// Usage (defaults to the staged slide editor):
//     node census/census-react-slide.cjs
//     CENSUS_REACT_URL=http://192.168.42.42:8086/slide/ node census/census-react-slide.cjs
//     WO_SLIDE_DIST=/path/to/react-slide-dist node census/census-react-slide.cjs  (served statically)
// Output: census/census-slide-depth.json (next to this file — the ledger emit
// reader, complete-gate-emit.py depth("slide")) AND
// census/census/census-slide-depth.json (the campaign gate's reader), same
// bytes; captured with playwright chromium, viewport 1600×1000.
//
// BOUNDED (X14-BOUNDED — a vanished run is a bug, not a finding): the X11
// audit recorded this walker TIMEOUT — the emit lane closed its page at 240 s
// mid-walk (the full census measures ~370 s on the staged app, measured
// 2026-12-28) and the run wrote NOTHING, so the committed artifact silently
// stayed stale. Every page action now carries a timeout budget, a global
// watchdog fires at 180 s (well under the lane's 240 s), and a
// catch/finally path ALWAYS writes the artifact — pass, named fail, or
// partial with the truncation named. The census order is budget-shaped:
// gate-critical surfaces first (File menu on fresh pages, left-menu rail —
// the measured overlay-bearing surfaces), then the exhaustive toolbar census
// with whatever budget remains; a stopped walk records budget-exhausted as a
// FINDING, never silently.
const fs = require('fs');
const path = require('path');

// census/package.json pins playwright, but a fresh clone of this repo may not
// carry census/node_modules (gitignored); fall back to the global npm root so
// the gate runs verbatim anywhere.
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  const { execSync } = require('child_process');
  const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
  ({ chromium } = require(path.join(globalRoot, 'playwright')));
}

const URL_BASE = process.env.CENSUS_REACT_URL || 'http://192.168.42.42:8086/slide/';
// the app's dist: WO_SLIDE_DIST (the census's dist convention) points at a
// built react slide editor dist and is served statically below; with no dist
// the walker drives the staged editor the census has always driven (:8086)
const DIST = (() => {
  const d = process.env.WO_SLIDE_DIST;
  return d && fs.existsSync(path.join(d, 'index.html')) ? d : null;
})();
const HERE = __dirname;
const OUTS = [
  path.join(HERE, 'census-slide-depth.json'), // the ledger emit reader (complete-gate-emit.py depth("slide"))
  path.join(HERE, 'census', 'census-slide-depth.json'), // the campaign gate's reader
];
const VIEWPORT = { width: 1600, height: 1000 };
const MAX_DEPTH = 3; // overlay layers we are willing to stack
const MAX_DRILL_ITEMS = 6; // layer buttons probed per level
const MAX_TABS = 8;
const MIN_DIALOGS = 5; // gate: File-menu dialog surfaces that must be exercised
// ── X14-BOUNDED budgets (the X11 run died at the lane's 240 s page close) ──
const GLOBAL_BUDGET_MS = 180000; // whole-walk watchdog — fires 60 s before the lane's 240 s kill
const EV_TIMEOUT_MS = 10000; // every page.evaluate: a stuck page main thread must not hang the walk
const BOOT_TIMEOUT_MS = 30000; // goto / mount / toolbar-wait budget (per page)
const ENTRY_TIMEOUT_MS = 45000; // one fresh-page File-menu entry (boot + open + drills)
const STOP_RESERVE_MS = 15000; // do not START a step that cannot finish inside the budget
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// the slide build calls crypto.randomUUID() on boot (slide ids); headless
// chromium on an http origin is not a secure context, so the native impl is
// missing and the app crashes before mount. Polyfill BEFORE any app script.
const UUID_POLYFILL = () => {
  if (!window.crypto || !window.crypto.randomUUID) {
    const u = () =>
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
    try {
      Object.defineProperty(window.crypto, 'randomUUID', { value: () => u() });
    } catch {
      window.crypto = { ...window.crypto, randomUUID: () => u() };
    }
  }
};

// ── page-side probes (REAL functions: a string passed to page.evaluate is
//    parsed as an expression, not a function — it clicks nothing) ──────────
const PROBE_LAYERS = () => {
  const vis = (el) =>
    !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const label = (el) =>
    (el.getAttribute('aria-label') || el.getAttribute('data-hint') || el.textContent || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 48);
  const size = (el) => {
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height) };
  };
  const actionable = (root) =>
    [...root.querySelectorAll('button,[role="menuitem"]')]
      .filter(vis)
      .map((b) => label(b))
      .filter(Boolean);
  const layers = [];

  // 1. modal dialogs — editor-common Window.tsx portals `<dialog open>` to body
  for (const d of document.querySelectorAll('dialog[open]')) {
    layers.push({ kind: 'dialog', label: d.getAttribute('aria-label') || label(d) || 'dialog', ...size(d), buttons: actionable(d) });
  }
  // 2. menus / popovers — outermost only (fluent nests [role=menu] inside
  //    .fui-MenuPopover; counting both would double-report one popover)
  for (const el of document.querySelectorAll('.fui-MenuPopover, .wo-menu, [class*="dropdown-menu"], [role="menu"]')) {
    if (!vis(el) || el.closest('dialog')) continue;
    if (el.parentElement && el.parentElement.closest('.fui-MenuPopover, .wo-menu, [role="menu"]')) continue;
    layers.push({ kind: 'menu', label: label(el) || 'menu', ...size(el), buttons: actionable(el) });
  }
  // 3. full-screen / side panels
  for (const [sel, name] of [
    ['.prese-file-menu-panel', 'file-menu'],
    ['.prese-about-menu-panel', 'about'],
    // left-menu rail panels (WIRED-SLIDE-PDF-LEFTMENU mounts real panels per
    // toggle: search/comments/support/chat + the slides thumbnail deck)
    ['.prese-slide-thumbnails', 'slides-panel'],
    ['.prese-search-panel', 'search-panel'],
    ['.prese-comments-panel', 'comments-panel'],
    ['.prese-chat-panel', 'chat-panel'],
    ['.prese-support-panel', 'support-panel'],
  ]) {
    const el = document.querySelector(sel);
    if (el && vis(el)) {
      layers.push({
        kind: 'panel',
        label: name,
        ...size(el),
        buttons: [...el.querySelectorAll('button')].filter(vis).map((b) => label(b)).filter(Boolean),
      });
    }
  }
  // 4. inline widgets (Monaco find/replace carries role=dialog — NOT a modal)
  for (const el of document.querySelectorAll('.find-widget.visible')) {
    layers.push({ kind: 'widget', label: 'find-widget', ...size(el), buttons: actionable(el) });
  }
  return layers;
};

// enumerate a surface's visible interactive controls (buttons + selects)
const PROBE_CONTROLS = (sel) => {
  const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const scope = document.querySelector(sel);
  if (!scope) return [];
  return [...scope.querySelectorAll('button, select')]
    .filter(vis)
    .map((el, i) => {
      let label = (
        el.getAttribute('aria-label') ||
        el.getAttribute('data-hint') ||
        el.getAttribute('data-action') ||
        el.getAttribute('title') ||
        el.textContent ||
        ''
      )
        .trim()
        .replace(/\s+/g, ' ');
      // fui renders captions twice ("TransitionsTransitions") — halve a double
      if (label.length && label.length % 2 === 0 && label.slice(0, label.length / 2) === label.slice(label.length / 2)) {
        label = label.slice(0, label.length / 2);
      }
      return { idx: i, tag: el.tagName.toLowerCase(), id: el.id || null, label: label.slice(0, 40) || null };
    })
    .filter((c) => c.label);
};

const CONTROL_STATE = ([sel, idx]) => {
  const scope = document.querySelector(sel);
  if (!scope) return null;
  const els = [...scope.querySelectorAll('button, select')].filter(
    (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
  );
  const el = els[idx];
  if (!el) return null;
  return {
    expanded: el.getAttribute('aria-expanded'),
    pressed: el.getAttribute('aria-pressed'),
    active: el.classList.contains('active'),
  };
};

const FILE_MENU = () => {
  const p = document.querySelector('.prese-file-menu-panel');
  const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  // items IN THE DOM even while the panel is closed — an unopenable panel
  // still proves which dialog-bearing entries the build ships but never shows
  const items = p
    ? [...p.querySelectorAll('[role="menuitem"]')]
        .map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' '))
        .filter(Boolean)
    : [];
  return {
    present: !!p,
    display: p ? getComputedStyle(p).display : 'absent',
    visible: vis(p),
    items,
  };
};

// the File menu's dialog state: the portaled `<dialog open>` layers (dialog
// depth) plus the `.prese-file-menu-content-box` panes each menu entry
// activates. `panes` are enumerated from the DOM whether or not they paint —
// the build mounts every pane but keeps their container display:none, and the
// census still records the dialog the build ships (header + controls).
const FILE_MENU_DIALOGS = () => {
  const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const pane = (b) => {
    const r = b.getBoundingClientRect();
    const display = getComputedStyle(b).display;
    return {
      header: ((b.querySelector('.prese-file-menu-header') || {}).textContent || '').trim().slice(0, 40) || null,
      display,
      painted: display !== 'none' && vis(b),
      w: Math.round(r.width),
      h: Math.round(r.height),
      controls: [...b.querySelectorAll('button, select, input, textarea')].length,
      controlLabels: [...b.querySelectorAll('button, select')]
        .map((x) => (x.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24))
        .filter(Boolean)
        .slice(0, 10),
    };
  };
  const dlg = (d) => {
    const r = d.getBoundingClientRect();
    return {
      title: ((d.querySelector('h1,h2,h3') || {}).textContent || '').trim().slice(0, 40) || null,
      w: Math.round(r.width),
      h: Math.round(r.height),
      controls: [...d.querySelectorAll('button, select, input, textarea')].filter(vis).length,
      controlLabels: [...d.querySelectorAll('button, select')].filter(vis).map((b) => (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)).filter(Boolean).slice(0, 10),
    };
  };
  // the pane container (contentBoxBase) — display:none here starves every pane
  const panes = [...document.querySelectorAll('.prese-file-menu-panel .prese-file-menu-content-box')].map(pane);
  let container = 'absent';
  for (const b of document.querySelectorAll('.prese-file-menu-panel .prese-file-menu-content-box')) {
    if (b.parentElement) {
      container = getComputedStyle(b.parentElement).display;
      break;
    }
  }
  return {
    panel: (() => {
      const p = document.querySelector('.prese-file-menu-panel');
      if (!p) return 'absent';
      return vis(p) ? 'visible' : getComputedStyle(p).display;
    })(),
    paneContainerDisplay: container,
    // visible `<dialog open>` layers …
    dialogLayers: [...document.querySelectorAll('dialog[open]')].filter(vis).map(dlg),
    // … and every open one regardless of paint (a DOM click in a hidden pane
    // can still portal a dialog; it must not vanish from the count)
    dialogElementsOpen: document.querySelectorAll('dialog[open]').length,
    panes,
    activePane: panes.find((x) => x.display !== 'none') || null,
    activePanes: panes.filter((x) => x.display !== 'none'),
  };
};

// click a File-menu entry BY CAPTION. The entries live in the DOM while the
// panel is still unrendered (the Viewport has no mobx observer), so they are
// clicked there and the panel — plus the entry's own dialog pane — paints on
// the App-observer re-render the census triggers next (F5 presentation start).
const PICK_FILE_MENU_ITEM = (caption) => {
  const norm = (t) => (t || '').trim().replace(/\s+/g, ' ');
  const els = [...document.querySelectorAll('.prese-file-menu-panel [role="menuitem"]')];
  const el = els.find((e) => norm(e.textContent).indexOf(caption) >= 0);
  if (!el) return null;
  el.click();
  return norm(el.textContent);
};

// labels of the controls of whichever dialog surface is currently up
const DIALOG_SURFACE_CONTROLS = () => {
  const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const dlg = [...document.querySelectorAll('dialog[open]')].filter(vis)[0];
  if (dlg)
    return {
      where: 'dialog',
      labels: [...dlg.querySelectorAll('button')].filter(vis).map((b) => (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)).filter(Boolean),
    };
  const box = [...document.querySelectorAll('.prese-file-menu-panel .prese-file-menu-content-box')].filter(vis)[0];
  if (box)
    return {
      where: 'content-box',
      labels: [...box.querySelectorAll('button, select')].filter(vis).map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 24)).filter(Boolean),
    };
  return null;
};

const CLICK_DIALOG_SURFACE_CONTROL = (label) => {
  const vis = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const scopes = [...document.querySelectorAll('dialog[open], .prese-file-menu-panel .prese-file-menu-content-box')].filter(vis);
  for (const s of scopes) {
    const el = [...s.querySelectorAll('button')]
      .filter(vis)
      .find((b) => (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24) === label);
    if (el) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      el.click();
      return true;
    }
  }
  return false;
};

// captions of the ACTIVE pane's own buttons, visible or not — a pane inside a
// display:none container still mounts its controls, and the census enumerates
// them so the shipped surface is on record even when no pointer can reach it
const PANE_CONTROL_LABELS = () => {
  const norm = (s) => (s || '').trim().replace(/\s+/g, ' ');
  const boxes = [...document.querySelectorAll('.prese-file-menu-panel .prese-file-menu-content-box')].filter(
    (b) => getComputedStyle(b).display !== 'none',
  );
  const out = [];
  for (const b of boxes) {
    for (const el of b.querySelectorAll('button')) {
      const l = norm(el.textContent).slice(0, 24);
      if (l && !out.includes(l)) out.push(l);
    }
  }
  return out;
};

// SYNTHETIC DOM click on a control of the active (but unpainted) pane. This is
// NOT a user path — the pane lives in a display:none container, so no real
// pointer can reach it — but firing the handler is the only way to learn
// whether the pane's own controls portal a real `<dialog open>`. Every caller
// records the click as `dom`, never as `real`.
const DOM_CLICK_PANE_CONTROL = (label) => {
  const norm = (s) => (s || '').trim().replace(/\s+/g, ' ');
  const boxes = [...document.querySelectorAll('.prese-file-menu-panel .prese-file-menu-content-box')].filter(
    (b) => getComputedStyle(b).display !== 'none',
  );
  for (const b of boxes) {
    const el = [...b.querySelectorAll('button')].find((x) => norm(x.textContent).slice(0, 24) === label);
    if (el) {
      el.click();
      return true;
    }
  }
  return false;
};

const TAB_LIST = () =>
  [...document.querySelectorAll('.prese-viewport-toolbar button')]
    .filter((b) => b.classList.contains('prese-toolbar-tab') || b.classList.contains('fui-Tab'))
    .map((b) => {
      let t = (b.getAttribute('aria-label') || b.textContent || '').trim().replace(/\s+/g, ' ');
      // fui-Tab renders its caption twice ("TransitionsTransitions") — halve a perfect double
      if (t.length && t.length % 2 === 0 && t.slice(0, t.length / 2) === t.slice(t.length / 2)) {
        t = t.slice(0, t.length / 2);
      }
      return { cls: b.classList.contains('prese-toolbar-tab') ? 'prese-toolbar-tab' : 'fui-Tab', label: t };
    });

// tab buttons are enumerated by the toolbar scan but censused as `fileMenu`
const RIBBON_TAB_LABELS = ['File', 'Home', 'Transitions', 'Animation'];
const isRibbonTab = (c) => c.tag === 'button' && RIBBON_TAB_LABELS.includes(c.label);

// File-menu entries that leave the editor (navigate / close) — they are not
// dialog surfaces, and exercising them would kill the page mid-census
const SKIP_NAV_ITEMS = ['Go to Documents', 'Close Editor'];

(async () => {
  // a superseded evaluate (EV_TIMEOUT race lost) settles late and rejects —
  // that must never crash the walk before the artifact lands
  process.on('unhandledRejection', (e) =>
    console.log(`unhandledRejection (a superseded page action settled late): ${String((e && e.message) || e).slice(0, 120)}`),
  );

  const t0 = Date.now();
  const left = () => Math.max(0, GLOBAL_BUDGET_MS - (Date.now() - t0));
  const stamp = (label) => console.log(`[t=${((Date.now() - t0) / 1000).toFixed(1)}s] ${label}`);

  // ── walk state, hoisted so a fatal at ANY point still lands as a named
  //    partial artifact (the X11 run wrote NOTHING when the lane killed it) ──
  const rows = [];
  let dialogs = [];
  let tabs = [];
  let mounted = false;
  const pageerrors = [];
  const checks = [];
  const budget = { stoppedEarly: [] }; // named truncations, never silent
  let fileMenuBefore = { present: false, display: 'absent', visible: false, items: [] };
  let open = { steps: [], picked: null, rerender: 'not-run', state: { panel: 'absent' } };
  let fileMenuAfter = { panel: 'absent' };
  let fileMenuClosed = null;
  let paintsOnTabClick = false;
  let baselinePaneHeaders = [];
  let closing = false;
  let wrote = false;
  let browser = null;
  let serve = null;
  let base = URL_BASE; // the dist serve URL when WO_SLIDE_DIST is set, else the staged app

  const writeArtifact = (artifact) => {
    for (const out of OUTS) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const tmp = out + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(artifact, null, 1) + '\n');
      fs.renameSync(tmp, out); // atomic: a killed process never leaves a torn artifact
    }
    wrote = true;
  };

  // the artifact assembled from whatever the walk has measured SO FAR — the
  // success path passes its full summary/findings, an emergency passes a reason
  const assemble = (extra = {}) => {
    const byKind = {};
    for (const r of rows) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
    const maxOverlay = rows.reduce((m, r) => Math.max(m, r.overlayDepth), 0);
    const dialogsExercised = dialogs.filter((d) => d.exercised).length;
    const failed = checks.filter((c) => !c.ok).map((c) => c.check);
    const ok = checks.length > 0 && failed.length === 0 && !extra.partial;
    return {
      ok,
      gate: {
        ok,
        minDialogs: MIN_DIALOGS,
        checks: checks.map(({ check, ok: pass, detail }) => ({ check, ok: pass, detail })),
        failedChecks: failed,
      },
      engine: 'worldoffice-react-slide',
      capturedAt: new Date().toISOString(),
      url: base,
      dist: DIST,
      budget: { globalMs: GLOBAL_BUDGET_MS, evMs: EV_TIMEOUT_MS, entryMs: ENTRY_TIMEOUT_MS, stoppedEarly: budget.stoppedEarly },
      viewport: VIEWPORT,
      pageErrors: pageerrors,
      mounted,
      toolbarTabs: tabs.map((t) => t.label),
      fileMenu: {
        tab: tabs.some((t) => t.cls === 'prese-toolbar-tab'),
        panelPresent: fileMenuBefore.present,
        panelDisplay: { before: fileMenuBefore.display, after: fileMenuAfter.panel },
        panelVisible: fileMenuAfter.panel === 'visible',
        opened: open.state.panel === 'visible',
        openTrigger: open.steps.join(' > '),
        closedByBackClick: fileMenuClosed ? !fileMenuClosed.visible : null,
        baselinePanes: baselinePaneHeaders,
        items: fileMenuBefore.items,
        dialogs,
        dialogsExercised,
        dialogsPainted: dialogs.filter((d) => d.painted).length,
        minRequired: MIN_DIALOGS,
      },
      rows,
      summary: {
        surfaces: [...new Set(rows.map((r) => r.surface))],
        controls: rows.length,
        opened: rows.filter((r) => r.opened).length,
        byKind,
        maxOverlayDepth: maxOverlay,
        fileMenuItems: fileMenuBefore.items.length,
        fileMenuOpened: open.state.panel === 'visible',
        fileMenuDialogsExercised: dialogsExercised,
      },
      findings: [],
      ...extra,
    };
  };

  // the bounded writer of last resort: a vanished run is a bug, not a finding
  const emergencyWrite = (reason) => {
    if (wrote) return;
    try {
      writeArtifact(assemble({ partial: true, partialReason: reason, findings: [`partial: ${reason}`] }));
      console.log(`census-react-slide: PARTIAL artifact written (${reason}) — ${checks.length} gate checks evaluated so far, capturedAt ${new Date().toISOString()}`);
    } catch (e) {
      console.error(`census-react-slide: could not write the partial artifact: ${e.message}`);
    }
  };

  // the watchdog fires 60 s before the emit lane's 240 s page close — the lane
  // kill must never again be the thing that ends this walk
  const watchdog = setTimeout(() => {
    console.error(`census-react-slide: GLOBAL BUDGET ${GLOBAL_BUDGET_MS}ms exhausted — force-writing the partial artifact and exiting`);
    emergencyWrite(`global-budget-exhausted at ${GLOBAL_BUDGET_MS}ms (bound X14-BOUNDED; the emit lane kills at 240 s)`);
    closing = true;
    process.exit(1);
  }, GLOBAL_BUDGET_MS);

  const newPage = async () => {
    const ctx = await browser.newContext({ viewport: VIEWPORT });
    await ctx.addInitScript(UUID_POLYFILL);
    return ctx.newPage();
  };

  try {
    // the app's dist, served statically when WO_SLIDE_DIST points at one (the
    // census's dist convention); otherwise the staged editor the census has
    // always driven
    if (DIST) {
      const http = require('http');
      const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.map': 'application/json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
      serve = http.createServer((req, res) => {
        let p = decodeURIComponent((req.url || '/').split('?')[0]);
        if (p === '/') p = '/index.html';
        const file = path.join(DIST, path.normalize(p).replace(/^([/\\])+/, ''));
        fs.readFile(file, (err, data) => {
          if (err) { res.writeHead(404); res.end('not found'); return; }
          res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
          res.end(data);
        });
      });
      await new Promise((r) => serve.listen(0, '127.0.0.1', r));
    }
    const BASE = serve ? `http://127.0.0.1:${serve.address().port}/` : URL_BASE;
    base = BASE;
    if (serve) console.log(`census-react-slide: serving dist ${DIST} at ${BASE}`);

    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    const page = await newPage();
    page.on('pageerror', (e) => pageerrors.push(String(e.message).slice(0, 160)));
    // a renderer crash / browser disconnect mid-census looks exactly like a hang
    // from the outside — say which one it was instead of dying silently (the
    // deliberate close() at the end is NOT a disconnect)
    page.on('crash', () => console.log('!!! PAGE CRASH EVENT (renderer gone)'));
    browser.on('disconnected', () => { if (!closing) console.log('!!! BROWSER DISCONNECTED'); });

    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: BOOT_TIMEOUT_MS });
    mounted = await page
      .waitForSelector('.prese-viewport', { timeout: 25000 })
      .then(() => true)
      .catch(() => false);
    await page
      .waitForFunction(() => document.querySelectorAll('.prese-viewport-toolbar button').length > 3, {
        timeout: 25000,
      })
      .catch(() => {});
    await sleep(1200); // fluent ribbon + slide canvas settle

    const ev = (fn, arg) => Promise.race([
      page.evaluate(fn, arg),
      sleep(EV_TIMEOUT_MS).then(() => { throw new Error(`page.evaluate exceeded ${EV_TIMEOUT_MS}ms — the page main thread is stuck; step skipped, walk continues`); }),
    ]);
    // the same budget for the fresh-page legs (a stuck entry page hangs, not
    // the walk)
    const evOn = (p, fn, arg) => Promise.race([
      p.evaluate(fn, arg),
      sleep(EV_TIMEOUT_MS).then(() => { throw new Error(`page.evaluate exceeded ${EV_TIMEOUT_MS}ms — the page main thread is stuck; step skipped, walk continues`); }),
    ]);
  const layers = () => ev(PROBE_LAYERS);
  const dialogDepthOf = (ls) => ls.filter((l) => l.kind === 'dialog').length;
  // nth(idx) must match the enumeration (which filters invisible controls),
  // else a hidden button shifts the index and the census clicks the wrong row
  const controlLocator = (sel, idx) =>
    page.locator(`${sel} button:visible, ${sel} select:visible`).nth(idx);

  // real click (fluent popovers do not open from a synthetic el.click());
  // fall back to the DOM click only if the locator is not actionable
  const clickControl = async (sel, idx) => {
    try {
      await controlLocator(sel, idx).click({ timeout: 4000 });
      return 'real';
    } catch {
      return (await ev(([s, i]) => {
        const scope = document.querySelector(s);
        if (!scope) return false;
        const els = [...scope.querySelectorAll('button, select')].filter(
          (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
        );
        if (!els[i]) return false;
        els[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
        els[i].click();
        return true;
      }, [sel, idx])) || 'missing';
    }
  };

  // ── File menu: OPEN it (the slide twin of the census-react.cjs assertion) ─
  // The Viewport renders .prese-file-menu-panel from isFileMenuOpen without a
  // mobx observer, so the File-tab click alone paints nothing; F5 starts a
  // presentation (isPresenting flips), the App root observer re-renders, the
  // Viewport re-renders with it and the panel appears; Escape ends the
  // presentation (a SECOND re-render — the panel stays up). `entry`
  // (optional) picks a dialog-bearing File-menu entry while the panel is still
  // unrendered, so the SAME re-render paints the entry's dialog pane too.
  const openFileMenu = async (p, entry) => {
    const steps = [];
    const tab = await p
      .click('button.prese-toolbar-tab', { timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    steps.push(`file-tab-click:${tab ? 'ok' : 'miss'}`);
    let picked = null;
    if (tab && entry) {
      picked = await evOn(p, PICK_FILE_MENU_ITEM, entry).catch(() => null);
      steps.push(`entry-click:${picked || 'miss'}`);
    }
    // F5 → Escape: the presentation toggle re-renders the App observer
    let rerender = 'none';
    let state = await evOn(p, FILE_MENU_DIALOGS);
    for (let attempt = 0; attempt < 3 && state.panel !== 'visible'; attempt++) {
      await p.keyboard.press('F5').catch(() => {});
      await sleep(450);
      await p.keyboard.press('Escape').catch(() => {});
      await sleep(350);
      state = await evOn(p, FILE_MENU_DIALOGS);
      if (state.panel === 'visible') rerender = `present-toggle#${attempt + 1}`;
    }
    steps.push(`rerender:${rerender}`);
    return { steps, picked, rerender, state };
  };

  // The File-menu check runs on its OWN page (a fresh mount): once the panel
  // paints it covers the toolbar, and the Viewport's missing observer means no
  // re-render will ever paint it away — real Playwright clicks on the toolbar
  // would then time out behind it for the rest of the run. X14-BOUNDED moves
  // this leg BEFORE the exhaustive surface census (it is gate-critical and
  // measured at ~10 s, while the toolbar census measures ~350 s) so a bounded
  // walk always reaches it; the panel lives on the fresh page only, the main
  // page's toolbar is untouched either way.
  fileMenuBefore = await ev(FILE_MENU);
  const openFileMenuOnFreshPage = async () => {
    const fp = await newPage();
    fp.on('pageerror', (e) => pageerrors.push(`[file-menu] ${String(e.message).slice(0, 120)}`));
    await fp.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await fp.waitForSelector('.prese-viewport', { timeout: 25000 }).catch(() => {});
    await fp
      .waitForFunction(() => document.querySelectorAll('.prese-viewport-toolbar button').length > 3, {
        timeout: 25000,
      })
      .catch(() => {});
    await sleep(1000);
    // does a bare File-tab click paint the panel right away? (post-fix the
    // Viewport observes isFileMenuOpen, so this must be true; census findings
    // condition on it instead of assuming the old render bug)
    try {
      await fp.click('button.prese-toolbar-tab', { timeout: 5000 });
      await sleep(350);
      paintsOnTabClick = (await evOn(fp, FILE_MENU)).visible === true;
      if (paintsOnTabClick) {
        // close again so openFileMenu below measures the same path from scratch
        await fp.locator('.prese-file-menu-panel [role="menuitem"]', { hasText: 'Back' }).first().click({ timeout: 4000 }).catch(() => {});
        await sleep(300);
      }
    } catch { paintsOnTabClick = false; }
    const res = await openFileMenu(fp, null);
    const after = await evOn(fp, FILE_MENU_DIALOGS);
    let closed = null;
    if (res.state.panel === 'visible') {
      // a real click on the (now visible) Back entry must close it again
      await fp
        .locator('.prese-file-menu-panel [role="menuitem"]', { hasText: 'Back' })
        .first()
        .click({ timeout: 4000 })
        .catch(() => {});
      await sleep(300);
      closed = await evOn(fp, FILE_MENU);
    }
    await fp.close();
    return { res, after, closed };
  };

  // ── click-through with depth drill ─────────────────────────────────────
  const settle = async () => {
    // outside mousedown dismisses fluent popovers; Escape clears the rest
    await page.mouse.click(760, 520).catch(() => {});
    await page.keyboard.press('Escape').catch(() => {});
    await sleep(150);
  };

  const layerLocator = (kind) =>
    kind === 'dialog'
      ? page.locator('dialog[open]').last().locator('button,[role="menuitem"]')
      : page.locator('.fui-MenuPopover:visible, .wo-menu:visible, [role="menu"]:visible')
          .last()
          .locator('button,[role="menuitem"]');

  // click the buttons of the topmost `kind` layer; keep the deepest stack found
  const drill = async (row, level) => {
    for (let i = 0; i < MAX_DRILL_ITEMS && level < MAX_DEPTH; i++) {
      if (left() < 8000) { budget.stoppedEarly.push(`drill stopped at depth ${level} (${row.surface}/${row.control}) — global budget`); break; }
      let label = null;
      try {
        const loc = layerLocator(row.kind).nth(i);
        label = (await loc.getAttribute('title')) || (await loc.textContent());
        label = (label || '').trim().replace(/\s+/g, ' ').slice(0, 32) || `button#${i}`;
        await loc.click({ timeout: 2500 });
      } catch {
        break; // layer exhausted / not clickable
      }
      await sleep(450);
      const ls = await layers();
      if (ls.length > row.overlayDepth) {
        row.chain.push(label);
        row.overlayDepth = ls.length;
        row.dialogDepth = Math.max(row.dialogDepth, dialogDepthOf(ls));
        row.drilledTo = ls.map((l) => `${l.kind}:${l.label}`);
        await drill(row, level + 1);
        break; // one successful deepening per level is enough for the census
      }
    }
  };

  // one stuck control records its row and moves on — it must not kill the walk
  const censusControl = async (surface, sel, c) => {
    try {
      await settle();
      const before = await layers();
      const stateBefore = await ev(CONTROL_STATE, [sel, c.idx]);
      const clicked = await clickControl(sel, c.idx);
      await sleep(500);
      const after = await layers();
      const stateAfter = await ev(CONTROL_STATE, [sel, c.idx]);
      const fresh = after.filter((l) => !before.some((b) => b.kind === l.kind && b.label === l.label));
      const opened = fresh.length > 0 && after.length >= before.length;
      const row = {
        surface,
        control: c.label,
        tag: c.tag,
        clicked,
        opened,
        kind: opened ? fresh[0].kind : 'none',
        dialogDepth: opened ? dialogDepthOf(after) : 0,
        overlayDepth: opened ? after.length : 0,
        toggled: !opened && JSON.stringify(stateAfter) !== JSON.stringify(stateBefore),
        chain: [],
        layer: opened
          ? {
              kind: fresh[0].kind,
              label: fresh[0].label,
              w: fresh[0].w,
              h: fresh[0].h,
              buttons: fresh[0].buttons.length,
            }
          : null,
        note: clicked !== 'real' ? `click:${clicked}` : '',
      };
      if (opened && (row.kind === 'dialog' || row.kind === 'menu')) await drill(row, 1);
      // drill skipped for panel/widget rows BY CONSTRUCTION, not by policy:
      // layerLocator only targets `dialog[open]` buttons and menu popovers, so
      // a panel/widget row's drill can only ever miss — 6 × 2.5 s of measured
      // dead time per row (the committed 2026-10-17 census shows every one of
      // its 6 panel rows and its 1 menu row with chain=[] / overlayDepth=1,
      // and this build reproduces exactly that). The recorded row is
      // identical; only the wasted waits are gone.
      await settle();
      return row;
    } catch (e) {
      budget.stoppedEarly.push(`census-error at ${surface}/${c.label}: ${String((e && e.message) || e).slice(0, 120)}`);
      return { surface, control: c.label, tag: c.tag, clicked: 'missing', opened: false, kind: 'none', dialogDepth: 0, overlayDepth: 0, toggled: false, chain: [], layer: null, note: `census-error:${String((e && e.message) || e).slice(0, 80)}` };
    }
  };

  // ── X14-BOUNDED census order: the gate-critical File-menu legs run FIRST
  //    (measured ~10 s open check + ~15 s entry pool on the staged app) so a
  //    bounded walk always reaches them; the exhaustive surface census
  //    (~350 s measured on the staged app — the very reason the X11 run died
  //    at the emit lane's 240 s page close) runs LAST with whatever budget
  //    remains, and a census the budget stops is RECORDED, never silent. ──
  tabs = await ev(TAB_LIST);

  // ── File menu: OPEN it (the slide twin of the census-react.cjs assertion),
  //    on its own page so the panel cannot cover the census surface ──
  ({ res: open, after: fileMenuAfter, closed: fileMenuClosed } = await openFileMenuOnFreshPage());
  stamp(`file-menu open check (opened=${open.state.panel === 'visible'})`);
  // BASELINE: which panes (if any) the panel activates when it opens with NO
  // entry clicked. An entry only proves it reached its own dialog surface if
  // it activates a pane that was NOT already active here.
  baselinePaneHeaders = ((fileMenuAfter && fileMenuAfter.activePanes) || []).map((x) => x.header);

  // ── 3. File-menu dialogs — one FRESH page per entry (the pane only paints
  //       on the re-render that follows the entry click, so each entry needs
  //       its own mount), run through a small pool: the entries are
  //       independent and each needs its own editor instance ────────────────
  const fileMenuItems = [
    ...new Set(
      fileMenuBefore.items.filter((i) => !/^(←)?Back$/.test(i) && !SKIP_NAV_ITEMS.includes(i)),
    ),
  ];
  const censusFileMenuEntry = async (item) => {
    // per-entry budget: one stuck entry must not eat the walk's whole budget
    const deadline = Date.now() + ENTRY_TIMEOUT_MS;
    const entryLeft = () => Math.max(1000, deadline - Date.now());
    const p = await newPage();
    p.on('pageerror', (e) => pageerrors.push(`[${item}] ${String(e.message).slice(0, 120)}`));
    p.on('popup', (pp) => pp.close().catch(() => {})); // External Help opens a tab
    p.on('download', (d) => d.cancel().catch(() => {})); // export entries download
    await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: Math.min(BOOT_TIMEOUT_MS, entryLeft()) });
    await p.waitForSelector('.prese-viewport', { timeout: Math.min(25000, entryLeft()) }).catch(() => {});
    await p
      .waitForFunction(() => document.querySelectorAll('.prese-viewport-toolbar button').length > 3, {
        timeout: Math.min(25000, entryLeft()),
      })
      .catch(() => {});
    await sleep(700);

    const run = await openFileMenu(p, item);
    const st = run.state;
    const native = st.dialogLayers.length > 0;
    // panes THIS ENTRY activated: display:block panes that were not active on
    // the no-entry open-check page — proof the click mounted the surface, not
    // the panel's default pane
    const freshPanes = (st.activePanes || []).filter((x) => !baselinePaneHeaders.includes(x.header));
    const pane = freshPanes[0] || null;
    // EXERCISED: the census reached the entry's dialog surface — the entry
    // activated its own pane, or opened a real portaled <dialog>. PAINTED:
    // that surface is actually visible; this build keeps every pane inside a
    // display:none container, so only the ExportWizard dialog ever paints
    // (recorded as a finding, not a gate fail).
    const entry = {
      item,
      picked: run.picked,
      steps: run.steps,
      fileMenuOpen: st.panel === 'visible',
      paneHeader: pane ? pane.header : null,
      paneActivated: !!pane,
      exercised: st.panel === 'visible' && (native || !!pane),
      painted: st.panel === 'visible' && (native || !!(pane && pane.painted)),
      kind: native ? 'dialog' : pane ? 'pane' : 'none',
      dialogDepth: st.dialogLayers.length, // simultaneous `<dialog open>` layers
      paneContainerDisplay: st.paneContainerDisplay,
      surface: native
        ? { where: 'dialog', ...st.dialogLayers[0] }
        : pane
          ? { where: 'pane', ...pane }
          : null,
      drill: [],
      domDrill: [],
    };
    if (st.panel !== 'visible') {
      // non-dialog entry: the click closes the menu again
      entry.note = `file-menu-panel:${st.panel}`;
    } else if (!native && !pane) {
      entry.note = 'menu stayed open but the entry activated no pane and no <dialog> — a dialog-declaring entry whose pane this build never renders';
    } else if (pane && !pane.painted) {
      entry.note = `pane mounted (display:${pane.display}) but never paints — container is display:${st.paneContainerDisplay}; controls enumerated from the DOM`;
    }

    // exercise the surface: real-click its own buttons, re-measure the stack.
    // Only a painted surface is clickable — a mounted-but-hidden pane has no
    // user path, so its controls are enumerated, not clicked.
    if (entry.painted) {
      const controls = await evOn(p, DIALOG_SURFACE_CONTROLS).catch(() => null);
      for (const label of (controls ? controls.labels : []).slice(0, 3)) {
        const before = await evOn(p, FILE_MENU_DIALOGS);
        const clicked = await p
          .locator('dialog[open] button, .prese-file-menu-panel .prese-file-menu-content-box button', { hasText: label })
          .first()
          .click({ timeout: 2500 })
          .then(() => 'real')
          .catch(async () => (await evOn(p, CLICK_DIALOG_SURFACE_CONTROL, label).catch(() => false)) ? 'dom' : 'miss');
        await sleep(450);
        const after = await evOn(p, FILE_MENU_DIALOGS);
        const grew =
          after.dialogLayers.length > before.dialogLayers.length ||
          (after.activePane && before.activePane && after.activePane.header !== before.activePane.header);
        entry.drill.push({
          control: label,
          clicked,
          dialogDepth: after.dialogLayers.length,
          // Only the dialog itself counts: the file-menu panel behind it stays
          // open after a successful dismiss, so including `panel === 'visible'`
          // here misreported every working ✕ as a stuck dialog.
          stillOpen: after.dialogLayers.length > 0,
          deepened: grew,
        });
        entry.dialogDepth = Math.max(entry.dialogDepth, after.dialogLayers.length);
        if (after.dialogLayers.length === 0) break; // dismissed
      }
    }

    // hidden-pane DOM drill (SYNTHETIC, recorded as `domDrill`): the pane is
    // mounted inside a display:none container, so no real pointer can reach
    // it — but firing its buttons' handlers is the only way to learn whether
    // the pane's own controls portal a real `<dialog open>` (dialog depth).
    // Never counted as a user path, never as a `real` click.
    if (entry.exercised && !entry.painted && entry.paneHeader) {
      const labels = await evOn(p, PANE_CONTROL_LABELS).catch(() => null);
      for (const label of (labels || []).slice(0, 3)) {
        const before = await evOn(p, FILE_MENU_DIALOGS).catch(() => null);
        if (!before) break;
        const clicked = await evOn(p, DOM_CLICK_PANE_CONTROL, label).catch(() => false);
        await sleep(400);
        const after = await evOn(p, FILE_MENU_DIALOGS).catch(() => null);
        if (!after) break; // the click navigated / killed the page
        entry.domDrill.push({
          control: label,
          clicked: clicked ? 'dom' : 'miss',
          dialogLayers: after.dialogLayers.length,
          dialogElementsOpen: after.dialogElementsOpen,
          deepened: after.dialogElementsOpen > before.dialogElementsOpen,
        });
        entry.dialogDepth = Math.max(entry.dialogDepth, after.dialogLayers.length);
        if (after.dialogElementsOpen > 0) break; // a real dialog is up — stop
      }
    }
    await p.close();
    return entry;
  };

  // bounded pool over the entries (order preserved: results land at their
  // queue index, so `dialogs` mirrors the menu's own order). Each entry is
  // hard-raced against ENTRY_TIMEOUT_MS — a wedged entry returns a named
  // census-error row and the walk goes on (the entry's page, if wedged, is
  // reaped with the browser in the finally below).
  const POOL = 4;
  const runPool = async (items) => {
    const out = new Array(items.length).fill(null);
    const queue = items.map((_, i) => i);
    const workers = Array.from({ length: Math.min(POOL, queue.length) }, async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        // budget drain: entries that cannot START inside the budget are named,
        // never silently dropped
        if (left() < ENTRY_TIMEOUT_MS + 5000) {
          budget.stoppedEarly.push(`file-menu entries not run (global budget): ${[items[i], ...items.slice(i + 1)].join(', ')}`);
          for (let j = i; j < items.length; j++) {
            if (out[j]) continue;
            out[j] = { item: items[j], exercised: false, painted: false, kind: 'none', dialogDepth: 0, surface: null, drill: [], domDrill: [], note: 'not-run:global-budget' };
          }
          return;
        }
        try {
          out[i] = await Promise.race([
            censusFileMenuEntry(items[i]),
            sleep(ENTRY_TIMEOUT_MS + 5000).then(() => { throw new Error(`file-menu entry ${items[i]} exceeded its ${ENTRY_TIMEOUT_MS}ms budget`); }),
          ]);
        } catch (e) {
          out[i] = {
            item: items[i],
            exercised: false,
            painted: false,
            kind: 'none',
            dialogDepth: 0,
            surface: null,
            drill: [],
            domDrill: [],
            note: `census-error:${String(e.message).slice(0, 80)}`,
          };
        }
      }
    });
    await Promise.all(workers);
    return out;
  };
  dialogs.push(...(await runPool(fileMenuItems)));
  for (const entry of dialogs) {
    console.log(
      `  ${entry.exercised ? (entry.painted ? '+' : '~') : '-'} file-menu/${entry.item}: ${entry.kind}` +
        ` dialogDepth=${entry.dialogDepth}` +
        (entry.surface ? ` surface=${entry.surface.where}:${entry.surface.header || entry.surface.title} controls=${entry.surface.controls}` : '') +
        (entry.drill.length ? ` drill=[${entry.drill.map((d) => `${d.control}:${d.clicked}${d.deepened ? '+' : ''}`).join(', ')}]` : '') +
        (entry.domDrill.length ? ` domDrill=[${entry.domDrill.map((d) => `${d.control}:${d.clicked}${d.deepened ? '+' : ''}`).join(', ')}]` : '') +
        (entry.note ? ` (${entry.note})` : ''),
    );
  }

  stamp(`file-menu dialogs (${dialogs.filter((d) => d.exercised).length}/${fileMenuItems.length} exercised)`);

  // bounded retry, ONLY when the gate would otherwise fail AND the budget can
  // still carry it: an entry that reached no surface because the
  // presentation-toggle re-render never fired is flake, not a property of the
  // build, and the >=5 gate must not fail on it. One extra pass over the
  // unexercised entries; deterministic misses (entries that close the menu)
  // simply fail again and are reported as measured.
  if (dialogs.filter((d) => d.exercised).length < MIN_DIALOGS) {
    if (left() <= ENTRY_TIMEOUT_MS + 5000) {
      budget.stoppedEarly.push(`file-menu retry not run (global budget would be exceeded) — ${dialogs.filter((d) => !d.exercised).length} unexercised entries stay as first measured`);
    } else {
    const retryItems = dialogs.filter((d) => !d.exercised).map((d) => d.item);
    stamp(`retry: ${retryItems.length} entries reached no dialog surface (gate >=${MIN_DIALOGS})`);
    for (const entry of await runPool(retryItems)) {
      if (!entry) continue;
      const at = dialogs.findIndex((d) => d.item === entry.item && !d.exercised);
      if (at >= 0) {
        entry.retried = true;
        dialogs[at] = entry;
        console.log(
          `  ${entry.exercised ? (entry.painted ? '+' : '~') : '-'} retry/${entry.item}: ${entry.kind}` +
            ` dialogDepth=${entry.dialogDepth}` +
            (entry.note ? ` (${entry.note})` : ''),
        );
      }
    }
    }
  }

  // ── 1+2. the exhaustive surface census (moved AFTER the gate-critical
  //    File-menu legs — X14-BOUNDED budget order; the census the budget stops
  //    is recorded in budget.stoppedEarly, never silent). The left-menu rail
  //    and status bar run FIRST: they are the measured overlay-bearing
  //    surfaces (5/6 left-menu buttons open a panel) and the surfaces the
  //    ledger's L4 slide probe pairs against — so a bounded walk keeps them
  //    complete and spends its tail on the ~75 toolbar controls. ────────────
  // 2. left menu rail, status bar
  for (const [surface, sel] of [
    ['left-menu', '.prese-left-menu-btns'],
    ['statusbar', '.prese-viewport-statusbar'],
  ]) {
    if (left() < STOP_RESERVE_MS) { budget.stoppedEarly.push(`surface census stopped before ${surface} — global budget`); break; }
    for (const c of await ev(PROBE_CONTROLS, sel)) {
      if (left() < STOP_RESERVE_MS) { budget.stoppedEarly.push(`surface census stopped inside ${surface} at ${rows.length} controls, next control ${c.label} — global budget`); break; }
      rows.push(await censusControl(surface, sel, c));
    }
  }

  // 1. ribbon — one pass per tab, enumerating that tab's visible controls
  for (const t of tabs.filter((x) => x.cls === 'fui-Tab').slice(0, MAX_TABS)) {
    if (left() < STOP_RESERVE_MS) { budget.stoppedEarly.push(`toolbar census stopped before tab ${t.label} — global budget`); break; }
    await ev((label) => {
      const b = [...document.querySelectorAll('.prese-viewport-toolbar .fui-Tab')].find((x) => {
        const s = (x.textContent || '').trim();
        return s === label || s === label + label;
      });
      if (b) b.click();
    }, t.label);
    await sleep(450);
    const controls = (await ev(PROBE_CONTROLS, '.prese-viewport-toolbar')).filter((c) => !isRibbonTab(c));
    for (const c of controls) {
      if (left() < STOP_RESERVE_MS) { budget.stoppedEarly.push(`toolbar census stopped at ${rows.length} controls, tab ${t.label}, next control ${c.label} — global budget`); break; }
      rows.push(await censusControl(`toolbar:${t.label}`, '.prese-viewport-toolbar', c));
    }
    if (left() < STOP_RESERVE_MS) break;
  }

  stamp(`toolbar + surface census (${rows.length} controls, ${rows.filter((r) => r.opened).length} opened)`);

  // ── summary + artifact ─────────────────────────────────────────────────
  const byKind = {};
  for (const r of rows) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
  const domDialogs = await ev(() => document.querySelectorAll('dialog').length);
  const maxOverlay = rows.reduce((m, r) => Math.max(m, r.overlayDepth), 0);
  const dialogsExercised = dialogs.filter((d) => d.exercised).length;
  const dialogsPainted = dialogs.filter((d) => d.painted).length;
  const maxFileMenuDialogDepth = dialogs.reduce((m, d) => Math.max(m, d.dialogDepth), 0);
  const domDrillDeepened = dialogs.filter((d) => (d.domDrill || []).some((x) => x.deepened));
  const summary = {
    surfaces: [...new Set(rows.map((r) => r.surface))],
    controls: rows.length,
    opened: rows.filter((r) => r.opened).length,
    toggledOnly: rows.filter((r) => !r.opened && r.toggled).length,
    byKind,
    dialogs: rows.filter((r) => r.kind === 'dialog').length,
    domDialogElements: domDialogs,
    maxDialogDepth: Math.max(
      rows.reduce((m, r) => Math.max(m, r.dialogDepth), 0),
      maxFileMenuDialogDepth,
    ),
    maxOverlayDepth: maxOverlay,
    deepest: rows
      .filter((r) => r.overlayDepth === maxOverlay && maxOverlay > 0)
      .map((r) => `${r.surface}/${r.control} -> ${[r.kind, ...r.chain].join(' > ')}`),
    fileMenuItems: fileMenuItems.length,
    fileMenuOpened: open.state.panel === 'visible',
    fileMenuDialogsDeclared: fileMenuItems.filter((i) => i.endsWith('...')).length,
    fileMenuDialogsExercised: dialogsExercised,
    fileMenuDialogsPainted: dialogsPainted,
    fileMenuDialogsDomDrilled: domDrillDeepened.length,
    maxFileMenuDialogDepth,
  };

  const findings = [];
  if (fileMenuBefore.present && open.state.panel !== 'visible') {
    findings.push(
      `file-menu-unopenable: .prese-file-menu-panel ships ${fileMenuBefore.items.length} menu items in the DOM ` +
        `(${fileMenuBefore.items.slice(0, 5).join(', ')}…) but neither a real File-tab click nor the ` +
        `presentation-toggle re-render made it visible (panel:${open.state.panel}) — the whole dialog-bearing ` +
        `surface is unreachable and its dialog depth cannot be censused`,
    );
  } else if (fileMenuBefore.present && !paintsOnTabClick) {
    findings.push(
      `file-menu-render-bug: the File-tab click alone paints NOTHING (.prese-file-menu-panel stayed ` +
        `display:${fileMenuBefore.display}); the panel only renders on the next App-observer re-render, which ` +
        `this census triggers with a REAL F5 (start presentation) + Escape (end) — the App root observer reads ` +
        `presentationStore.isPresenting, the Viewport that owns the panel does not observe ` +
        `isFileMenuOpen/activeFileMenuPanel (slide twin of the documented word/sheet File-menu bug; typing into ` +
        `the slide's contentEditable placeholder does NOT mark the doc modified, so the sheet's keystroke trick ` +
        `has no slide equivalent). Every dialog pane below is censused through that side channel, one fresh ` +
        `page per entry, because the pane switch needs its own re-render`,
    );
  }
  if (open.state.panel === 'visible' && fileMenuClosed && fileMenuClosed.visible) {
    findings.push(
      `file-menu-no-close: a real click on the now-visible Back entry flips isFileMenuOpen in the store but ` +
        `the panel STAYS painted (${fileMenuClosed.display}) — the same missing-observer re-render that made ` +
        `the File-tab click paint nothing also makes the menu impossible to close for the user`,
    );
  }
  const deadEntries = dialogs.filter((d) => !d.exercised && d.item.endsWith('...'));
  if (deadEntries.length) {
    findings.push(
      `file-menu-dead-entries: ${deadEntries.length} dialog-declaring entries reach no dialog surface ` +
        `(${deadEntries.map((d) => `${d.item}[${d.note || 'no pane'}]`).join(', ')}) — they either close the ` +
        `menu (non-pane action) or declare a pane the build never renders`,
    );
  }
  const mountedNotPainted = dialogs.filter((d) => d.exercised && !d.painted);
  if (mountedNotPainted.length) {
    findings.push(
      `file-menu-panes-never-paint: ${mountedNotPainted.length} dialog panes ACTIVATE but never paint — ` +
        `their container is display:${mountedNotPainted[0].paneContainerDisplay} ` +
        `(contentBoxBase in the slide FileMenu), so the pane is w=0/h=0 and no real click can reach it: ` +
        `${mountedNotPainted.map((d) => `${d.item}→${d.surface ? d.surface.header : '?'}`).join(', ')}. ` +
        `The census enumerates each pane's shipped controls from the DOM it mounts and fires them with ` +
        `SYNTHETIC domDrill clicks (${domDrillDeepened.length ? `${domDrillDeepened.map((d) => d.item).join(', ')} portal a real <dialog>` : 'none portals a real <dialog>'}), ` +
        `but only the portaled ExportWizard <dialog> (${dialogsPainted} surface${dialogsPainted === 1 ? '' : 's'} painted) is ` +
        `actually clickable by a user`,
    );
  }
  const noDismiss = dialogs.filter((d) => d.drill.some((x) => x.control === '✕' && x.stillOpen));
  if (noDismiss.length) {
    findings.push(
      `file-menu-dialog-no-dismiss: ${noDismiss.map((d) => d.item).join(', ')} — the dialog's own ✕ flips ` +
        `activeFileMenuPanel in the store but the dialog stays open (same missing-observer re-render), so the ` +
        `modal cannot be closed by the user`,
    );
  }
  if (summary.dialogs === 0 && maxFileMenuDialogDepth === 0) {
    findings.push(
      `no-modal-dialogs: dialogDepth is 0 across all ${summary.controls} censused controls and all ` +
        `${dialogsExercised} File-menu dialogs — the slide React UI exposes no reachable modal <dialog>`,
    );
  }
  const toggledNoOverlay = rows.filter((r) => r.toggled);
  if (toggledNoOverlay.length) {
    findings.push(
      `toggle-without-overlay: ${toggledNoOverlay.length} controls flip their own active/pressed ` +
        `state but open nothing (${toggledNoOverlay.map((r) => `${r.surface}/${r.control}`).join(', ')})`,
    );
  }
  const noOverlay = rows.filter((r) => !r.opened && !r.toggled);
  if (noOverlay.length) {
    // no overlay + no exposed toggle state == direct-action from the DOM's point
    // of view; whether the command really mutates the slide is fx-wo.cjs's job
    findings.push(
      `${noOverlay.length}/${rows.length} controls open no overlay and expose no toggle state ` +
        `(direct-action or no-op — not decidable from the DOM): ` +
        noOverlay.map((r) => `${r.surface}/${r.control}`).slice(0, 12).join(', ') +
        (noOverlay.length > 12 ? ' …' : ''),
    );
  }
  // X14-BOUNDED: the census the budget stopped is a NAMED finding — a
  // truncated surface must never look like a complete one
  for (const s of budget.stoppedEarly) findings.push(`bounded-walk: ${s}`);

  // ── gate: the checks the artifact itself reports (`ok` + `gate.checks`) ──
  // Computed BEFORE the artifact is written so the committed JSON carries its
  // own verdict: a reader can tell a passing capture from a blind one without
  // re-running the census. `ok: false` must never be committed — it means the
  // numbers above are a census artifact, not a measurement.
  const fileMenuOpened = open.state.panel === 'visible';
  checks.push(
    {
      check: 'editor-mounted',
      ok: !!(mounted && summary.controls >= 1),
      detail: `.prese-viewport mounted + ${summary.controls} toolbar/surface controls censused`,
      fail: ['FAIL: slide editor never mounted (no .prese-viewport / no controls) — census is blind'],
    },
    {
      check: 'overlay-seen',
      ok: summary.opened >= 1,
      detail: `${summary.opened} controls opened an overlay (${JSON.stringify(byKind)})`,
      fail: ['FAIL: no control opened any overlay — the click-through/classifier measured nothing'],
    },
    {
      check: 'file-menu-open',
      ok: fileMenuOpened,
      detail: `panel=${fileMenuAfter.panel} via ${open.steps.join(' > ')}`,
      fail: [
        'FAIL: the File menu did not open (.prese-file-menu-panel never became visible).',
        `      trigger=${open.steps.join(' > ')} panel=${fileMenuAfter.panel}`,
        '      The dialog-bearing surface (ExportWizard + its panes) is invisible to the census.',
      ],
    },
    {
      check: `file-menu-dialogs>=${MIN_DIALOGS}`,
      ok: dialogsExercised >= MIN_DIALOGS,
      detail: `${dialogsExercised}/${fileMenuItems.length} entries reached their dialog surface (${dialogsPainted} painted)`,
      fail: [
        `FAIL: only ${dialogsExercised} File-menu dialogs were exercised (gate >=${MIN_DIALOGS}) — `,
        '      the dialog-depth numbers would be guesswork, not a census',
      ],
    },
  );
  const failedChecks = checks.filter((c) => !c.ok);
  const ok = failedChecks.length === 0;

  // the artifact: assemble() carries the shared shape; the full summary +
  // findings measured above override its reduced partial variants
  const artifact = assemble({ summary, findings, partial: false });
  writeArtifact(artifact);

  // ── report ─────────────────────────────────────────────────────────────
  console.log(
    `census-react-slide: mounted=${mounted} tabs=[${artifact.toolbarTabs.join(',')}] ` +
      `controls=${summary.controls} opened=${summary.opened} toggledOnly=${summary.toggledOnly} ` +
      `kinds=${JSON.stringify(byKind)} maxDialogDepth=${summary.maxDialogDepth} ` +
      `maxOverlayDepth=${summary.maxOverlayDepth}`,
  );
  console.log(
    `file-menu: opened=${artifact.fileMenu.opened} trigger=${artifact.fileMenu.openTrigger} ` +
      `items=${artifact.fileMenu.items.length} dialogsExercised=${dialogsExercised}/${fileMenuItems.length} ` +
      `dialogsPainted=${dialogsPainted} domDrilled=${summary.fileMenuDialogsDomDrilled} ` +
      `(gate >=${MIN_DIALOGS} exercised) maxDialogDepth=${maxFileMenuDialogDepth}`,
  );
  for (const r of rows.filter((x) => x.opened)) {
    console.log(
      `  + ${r.surface}/${r.control}: ${r.kind} depth=${r.overlayDepth} dialog=${r.dialogDepth}` +
        (r.chain.length ? ` chain=[${r.chain.join(' > ')}]` : ''),
    );
  }
  for (const f of findings) console.log(`FINDING ${f}`);
  for (const s of budget.stoppedEarly) console.log(`PARTIAL ${s}`);
  closing = true;

  let fail = 0;
  for (const c of failedChecks) {
    for (const line of c.fail) console.error(line);
    fail = 1;
  }
  if (budget.stoppedEarly.length && !fail) {
    console.error(`NOTE: the census completed its gate 4/4 but was bounded: ${budget.stoppedEarly.length} surface(s) not censused (named in budget.stoppedEarly)`);
  }
  // the write is the one check that cannot be evaluated before the artifact
  // exists; it still flips the exit code (and ok:false would never be written)
  let written = false;
  try {
    written = JSON.parse(fs.readFileSync(OUTS[0], 'utf8')).ok === ok;
  } catch {
    written = false;
  }
  if (!written) {
    console.error('FAIL: artifact not written / unreadable');
    fail = 1;
  }
  console.log(`artifact: ${OUTS.join(' + ')} ok=${ok} (${checks.length - failedChecks.length}/${checks.length} gate checks)`);
  clearTimeout(watchdog);
  process.exitCode = fail;
  } catch (e) {
    // a dead census must never look like a pass OR vanish: write the partial
    // artifact with the reason, then exit 1
    const fatal = String((e && e.message) || e).slice(0, 300);
    console.error(`census-react-slide: FATAL — ${fatal}`);
    emergencyWrite(`fatal: ${fatal}`);
    closing = true;
    process.exitCode = 1;
  } finally {
    clearTimeout(watchdog);
    closing = true;
    if (browser) await browser.close().catch(() => {});
    if (serve) { try { serve.close(); } catch { /* already gone */ } }
    if (!wrote) {
      // the one path that should be unreachable: say so, loudly
      console.error('census-react-slide: the walk ended without writing — emergency write now');
      emergencyWrite('no-artifact-after-walk: the finally path found nothing written');
      process.exitCode = 1;
    }
  }
})();
