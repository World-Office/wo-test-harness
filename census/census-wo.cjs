#!/usr/bin/env node
// census-wo.cjs — mechanical census of every World-Office control, same
// schema as census-oo.cjs so the parity diff is a JSON join.
// Per ribbon tab: activate, enumerate every visible control in the active
// ribbon page (button id/label/enabled/geometry, selects, color pickers).
// Also: the file menu surface, statusbar.
//
// Output: $CENSUS_OUT/census-wo.json (default census/ next to this file —
// the COMMITTED data dir; pass CENSUS_OUT=/tmp/... for throwaway captures).
// Usage: NODE_PATH=$(npm root -g) node census/census-wo.cjs
//
// CENSUS_WO_URL mode (no docker, no rig, no bridge): point at an already
// running server-mode editor page, e.g. the live prod editor
// (CENSUS_WO_URL=https://editor.cloud.graphwiz.ai/word/) or a docserver
// spawned by reconcile.py: CENSUS_WO_URL=http://127.0.0.1:8000/editor/new-...
// With CENSUS_WO_URL set the compose mint/bridge/docker bootstrap below is
// skipped unconditionally — a local-server run never touches compose.
//
// Selectors are the Leptos editor's (the retired React editor rendered
// different classes and is gone): ribbon tabs are [role=tab] elements
// (class="tab", id="tab-<slug>", aria-selected), and the active ribbon page
// is section.ribbon-page.active or the single #toolbar section.panel the
// prod build swaps in per tab — the same ladder the leptos-port oosurface
// capture (apps/web/apps/ribbon-leptos/gate/oosurface/wo-local-capture.cjs)
// uses: filter controls by offsetParent and by the active page box, take the
// label from aria-label || title || textContent.
const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const OUT = process.env.CENSUS_OUT || path.join(__dirname, 'census');
// reconcile.py sets CENSUS_OUT to keep the fresh capture out of the committed
// data dir in --check mode; normal runs default to census/ next to this file.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clearLocks = () => {
  if (process.env.CENSUS_WO_URL) return; // server-mode run (local or remote): nothing to unlock
  try { execSync(`docker compose -f ${ROOT}/docker-compose.yml exec -T mariadb sh -c 'mariadb -u root -p"$MYSQL_ROOT_PASSWORD" nextcloud -e "DELETE FROM oc_files_lock; DELETE FROM oc_file_locks;"'`, { cwd: ROOT, stdio: 'pipe' }); } catch {}
};
clearLocks();

(async () => {
  const { chromium } = require('playwright');
  let LAUNCH;
  let br;
  if (process.env.CENSUS_WO_URL) {
    // Server-mode run against an already-running editor (local docserver or
    // live prod). The compose bootstrap in the else-branch is unreachable here.
    LAUNCH = process.env.CENSUS_WO_URL;
  } else {
    // Full-stack compose mode: mint a fixture file + WOPI bridge. Requires the
    // compose tree (this script's original home) — not used with CENSUS_WO_URL.
    let MINT;
    try {
      MINT = execSync(`node ${ROOT}/compose/worldoffice/mint.mjs fixture`, { cwd: ROOT, encoding: 'utf8' });
    } catch (e) {
      throw new Error(`compose mint bootstrap failed (${String(e.message).split('\n')[0]}) — for an already-running editor set CENSUS_WO_URL=<editor url>`);
    }
    const g = k => (MINT.match(new RegExp(`${k}=(\\S+)`)) || [])[1];
    const fileId = g('fileId'), token = g('token');
    br = spawn('node', [`${ROOT}/compose/worldoffice/bridge.mjs`],
      { env: { ...process.env, BRIDGE_TOKEN: token, BRIDGE_FILE: fileId, PORT: '8891' }, detached: true, stdio: 'ignore' });
    await sleep(1500);
    LAUNCH = `http://worldoffice.test:8080/editor?access_token=${token}&WOPISrc=192.168.42.42%3A8891%2Fwopi%2Ffiles%2F${fileId}`;
  }
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(LAUNCH, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#toolbar', { timeout: 30000 });
  await page.waitForSelector('[role=tab]', { timeout: 30000 });
  await page.waitForTimeout(4000);

  const census = { engine: 'worldoffice', capturedAt: new Date().toISOString(), viewport: '1440x900', tabs: {}, surfaces: {} };

  // Active ribbon page + visible-control enumeration. Shared dialect with the
  // leptos-port oosurface capture: find section.ribbon-page.active (dev builds
  // keep one section per tab) or #toolbar section.panel (prod swaps a single
  // section per tab), then keep controls that are offset-rendered and inside
  // the page box; label = aria-label || title || textContent.
  const ENUM = () => {
    const section = document.querySelector('section.ribbon-page.active') || document.querySelector('#toolbar section.panel');
    const pb = section ? section.getBoundingClientRect() : { top: 0, bottom: 0, left: 0, right: 0 };
    const inPage = (r) => r.y >= pb.top - 1 && r.y < pb.bottom && r.x >= pb.left - 1 && r.x < pb.right;
    const label = (e) => ((e.getAttribute('aria-label') || e.title || e.textContent || '').trim() || undefined);
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const els = section ? [...section.querySelectorAll('button, select, input')] : [];
    return {
      buttons: els.filter(e => e.tagName === 'BUTTON' && e.offsetParent !== null && inPage(e.getBoundingClientRect())).map(b => ({
        id: b.id || null,
        stub: b.dataset.stub || undefined,
        cmd: b.dataset.cmd || undefined,
        label: label(b),
        enabled: !b.disabled,
        ...box(b),
      })),
      combos: [
        // selects on the active page (visible ones)
        ...els.filter(e => e.tagName === 'SELECT' && e.offsetParent !== null).map(c => ({
          id: c.id || null, label: (c.getAttribute('aria-label') || undefined), w: Math.round(c.getBoundingClientRect().width),
        })),
        // Color pickers are real surfaces too (text/highlight/shading); capture
        // them even when hidden (the shading picker lives off the toolbar).
        ...els.filter(e => e.tagName === 'INPUT' && e.type === 'color').map(c => ({
          id: c.id || null, label: (c.getAttribute('aria-label') || undefined), w: Math.round(c.getBoundingClientRect().width),
        })),
      ],
    };
  };
  // honesty check: any non-color input on the active page is a control this
  // census schema has no slot for — say so instead of silently dropping it.
  const strayInputs = () => page.evaluate(() => {
    const section = document.querySelector('section.ribbon-page.active') || document.querySelector('#toolbar section.panel');
    return section ? [...section.querySelectorAll('input')].filter(i => i.type !== 'color').map(i => i.id || i.type) : [];
  });

  // ribbon tabs: [role=tab] (id="tab-<slug>", aria-selected). Leptos renders
  // class="tab"; contextual tabs are absent from the DOM entirely when their
  // condition is false, so there is nothing to skip — recorded below.
  const dedupeTabText = (t) => { t = t.trim(); return t.length >= 2 && t.length % 2 === 0 && t.slice(0, t.length / 2) === t.slice(t.length / 2) ? t.slice(0, t.length / 2) : t; };
  const tabs = await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].map(t => ({
    id: t.id || null,
    slug: (t.id || '').replace(/^tab-/, '') || null,
    label: (t.textContent || '').trim(),
    selected: t.getAttribute('aria-selected') === 'true',
    visible: !!t.offsetParent,
  })));
  for (const t of tabs) {
    if (!t.id || !t.visible) { console.log(`skipped tab ${t.slug || t.label}: not rendered (contextual)`); continue; }
    await page.evaluate(id => document.getElementById(id).click(), t.id);
    await sleep(350);
    census.tabs[t.slug] = { label: dedupeTabText(t.label), ...(await page.evaluate(ENUM)) };
    console.log(`censused ${t.slug}: ${census.tabs[t.slug].buttons.length} buttons + ${census.tabs[t.slug].combos.length} combos`);
    const strays = await strayInputs();
    if (strays.length) console.log(`  note ${t.slug}: non-color inputs on page not in schema: ${strays.join(', ')}`);
  }

  // Contextual tabs (Leptos ribbon spec: chart-design carries
  // visible: (ctx) => ctx.chartSelected) are legitimately absent on a blank
  // document — record absent-with-reason, not as missing.
  const CTX_TABS = { 'chart-design': 'when ctx.chartSelected — needs a chart selection; blank document' };
  for (const [slug, reason] of Object.entries(CTX_TABS)) {
    if (!census.tabs[slug]) console.log(`contextual tab ${slug} absent-with-reason: ${reason}`);
  }

  // file menu — the Leptos editor exposes the file surface as the File tab
  // (#tab-file): activating it swaps the ribbon page for the backstage panel
  // (export formats etc.). The old #file-menu span is an empty hidden
  // placeholder in this build. Toggle via CLICK.
  await page.evaluate(() => { const t = document.getElementById('tab-file'); if (t) t.click(); });
  await sleep(600);
  census.surfaces['menu-file'] = await page.evaluate(() => {
    const section = document.querySelector('section.ribbon-page.active') || document.querySelector('#toolbar section.panel');
    const buttons = section ? [...section.querySelectorAll('button')].filter(b => b.offsetParent !== null) : [];
    return {
      buttons: buttons.map(b => ({
        id: b.id || null, label: ((b.getAttribute('aria-label') || b.title || b.textContent || '').trim() || undefined),
        enabled: !b.disabled && !((b.className + '').includes('disabled')),
      })),
    };
  });
  await page.keyboard.press('Escape');
  await page.evaluate(() => { const t = document.getElementById('tab-home'); if (t && t.offsetParent !== null) t.click(); });
  await sleep(400);
  console.log(`censused menu-file: ${census.surfaces['menu-file'].buttons.length} rows`);

  // statusbar + zoom controls (#statusbar carries the word count and zoom
  // strip; #status inside it is the ready/doc-state text)
  census.surfaces['statusbar'] = await page.evaluate(() => ({
    buttons: [...document.querySelectorAll('#statusbar button, .statusbar button')]
      .filter(b => b.offsetParent !== null).map(b => {
        const r = b.getBoundingClientRect();
        return { id: b.id || null, label: ((b.getAttribute('aria-label') || b.textContent || '').trim() || undefined), enabled: !b.disabled, x: Math.round(r.x) };
      }),
    combos: [],
  }));

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/census-wo.json`, JSON.stringify(census, null, 1));
  const tb = Object.values(census.tabs).reduce((n, t) => n + t.buttons.length, 0);
  const tc = Object.values(census.tabs).reduce((n, t) => n + t.combos.length, 0);
  const sb = Object.values(census.surfaces).reduce((n, s) => n + s.buttons.length, 0);
  console.log(`census-wo.json: ${Object.keys(census.tabs).length} tabs (${tb} buttons + ${tc} combos) + ${sb} surface controls -> ${OUT}`);
  await browser.close();
  try { if (br) process.kill(-br.pid); } catch {}
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
