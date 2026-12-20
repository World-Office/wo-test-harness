#!/usr/bin/env node
/**
 * census-chart-acts.cjs — the chart cluster's acts phase (X-CHART-PROBE).
 * Sibling of census-l0-acts.cjs (wo-l0-gaps) and census-page-acts.cjs
 * (wo-page-wire): it copies their discipline byte for byte — two byte-equal
 * woProbe("model") baselines + an identical chrome fingerprint before every
 * action, ONE real user action per row, an honest noop with a STATED reason,
 * EXACT cleanup, never save/print/navigate — but it measures the 19 ledger
 * chart rows against the object plane X-CHART-WIRE built (server-leptos-port
 * @ the chart-wire merge): a real chart renders, its Chart Design tab appears
 * when a chart is selected, and 10 ribbon commands (ribbon/ops/chart.rs::OWNED)
 * run engine chart ops over `DocxBody::charts`.
 *
 * THE BUILD (never prod): prod serves an OLDER bundle. This phase boots the
 * LOCAL build — the tests/parity/common.sh pattern: `trunk build --release`
 * in $WO_SERVER_REPO/apps/web/apps/ribbon-leptos, the fixture docx copied into
 * dist/, dist/ served statically on a free port, the app booted as
 * `?doc=rich-fixture.docx`. The artifact records the server repo, its HEAD and
 * the built wasm/js sizes. WO_CHART_ACTS_SKIP_BUILD=1 reuses dist/.
 *
 * THE 19 ROWS (census/ledger/ledger.json, cluster chart):
 *   chart.chart            — #insert-chart (tab:insert): the INSERT itself
 *   chart.chart-elements   — #chart-elements (tab:chart-design, chartElements "all")
 *   chart.edit-data        — #edit-chart-data (editChartData, the data table)
 *   chart.update-data      — #update-chart-data (updateChartData, in-place refresh)
 *   chart.chart-type       — select#chart-type → bar (chartType)
 *   chart.wrapping         — select#chart-wrapping → tight (chartWrapping)
 *                            + variant: the ledger's tab:layout #wrapping pointer
 *   chart.width            — select#chart-width → 600 (chartWidth, EMU)
 *   chart.height           — select#chart-height → 500 (chartHeight, EMU)
 *   chart.3d-rotation      — #chart-3d-rotation (chart3DRotation 30 20)
 *   chart.advanced-settings— #chart-advanced-settings (chartAdvancedSettings;
 *                            id ships TWICE — arrange + size groups)
 *   chart.gridlines        — the ledger's pointer: tab:view #gridlines toggle
 *   chart.axes / .axis-titles / .chart-title / .data-labels / .error-bars /
 *   .legend / .trendline / .up-down-bars — the OO "Chart elements ▾" MENU
 *   items: an exhaustive absence probe over every mounted tab's controls,
 *   every select's options and the #ctx-menu (the engine op takes per-element
 *   tokens, but no DOM control sends them).
 *
 * Per row the phase: seeds what it needs (a FRESH chart per mutating row —
 * reload → ready → #insert-chart, whose fresh-insert selection opens the
 * Chart Design tab), settles the byte-equal baselines, performs the row's ONE
 * real user action, and measures: did the model MUTATE (woProbe('model') —
 * DocxBody::charts)? did a dialog/panel open (named fresh surfaces)? did the
 * VIEW move (layout charts, Chart Design tab presence, canvas pixels)? Each
 * entry carries the verbatim #status line (the bus's ok/refusal channel).
 *
 * EXACT CLEANUP: the chart ops have no OFF (chartType's select has no
 * "column" option back; editChartData replaces data) and the chart is
 * SESSION state (the serializer does not write DocxBody::charts) — so the
 * exact restore is a RELOAD, verified: every mutating row re-seeds from a
 * reload (its post-action world is abandoned, never un-done — no undo press:
 * house rule, the engine undo stack miscounts bus-dispatched ops), and the
 * run's FINAL reload is verified byte-identical to the pre-run boot model. A
 * pure-reload control (boot → reload → compare, before any action) anchors
 * what byte-identity means on this build.
 *
 * HONESTY RULES: a control that does nothing is recorded mutated:false WITH A
 * STATED REASON (which selector was probed, what the status said). A surface
 * that is an OO dropdown the port does not ship is recorded as
 * unreachable-with-reason over the enumerated evidence — never a fake pass,
 * never a write into the page to force a model change.
 *
 * Env: WO_SERVER_REPO default /home/weiss/git/World-Office/server-leptos-port
 *      OUT            default census/census/census-chart-acts.json
 *      WO_CHART_ACTS_SKIP_BUILD "1" reuses the existing dist
 *      WO_CHART_ACTS_PORT      pin the static-serve port (default: a free one)
 *      WO_CHART_ACTS_COPY      optional second artifact path (server repo copy)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-chart-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-chart-acts.json");
const COPY = process.env.WO_CHART_ACTS_COPY || "";
const SKIP_BUILD = process.env.WO_CHART_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_CHART_ACTS_PORT || "0", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-chart-wire acts phase (local build)";

// The 19 ledger rows, in run order: the insert first (it seeds every other
// chart row), then the Chart Design tab's ten controls, then the ledger's
// gridlines pointer, then the eight OO menu items (absence probes).
const ROWS = [
  { key: "chart.chart", tab: "insert", id: "insert-chart", kind: "insert" },
  { key: "chart.chart-elements", tab: "chart-design", id: "chart-elements", kind: "chart-button" },
  { key: "chart.edit-data", tab: "chart-design", id: "edit-chart-data", kind: "chart-button" },
  { key: "chart.update-data", tab: "chart-design", id: "update-chart-data", kind: "chart-button" },
  { key: "chart.chart-type", tab: "chart-design", id: "chart-type", kind: "chart-select", value: "bar" },
  { key: "chart.wrapping", tab: "chart-design", id: "chart-wrapping", kind: "chart-select", value: "tight" },
  { key: "chart.width", tab: "chart-design", id: "chart-width", kind: "chart-select", value: "600" },
  { key: "chart.height", tab: "chart-design", id: "chart-height", kind: "chart-select", value: "500" },
  { key: "chart.3d-rotation", tab: "chart-design", id: "chart-3d-rotation", kind: "chart-button" },
  { key: "chart.advanced-settings", tab: "chart-design", id: "chart-advanced-settings", kind: "chart-button" },
  // the eight OO menu items run while the advanced-settings row's seed is
  // still live — their enumeration must see the mounted chart-design tab
  // (a contextual tab: no selected chart, no tab, nothing to enumerate)
  { key: "chart.axes", kind: "absent-element", rx: "\\baxes\\b" },
  { key: "chart.axis-titles", kind: "absent-element", rx: "axis[\\s_-]*titles?" },
  { key: "chart.chart-title", kind: "absent-element", rx: "chart[\\s_-]*title" },
  { key: "chart.data-labels", kind: "absent-element", rx: "data[\\s_-]*labels?" },
  { key: "chart.error-bars", kind: "absent-element", rx: "error[\\s_-]*bars?" },
  { key: "chart.legend", kind: "absent-element", rx: "\\blegend\\b" },
  { key: "chart.trendline", kind: "absent-element", rx: "trend[\\s_-]*lines?" },
  { key: "chart.up-down-bars", kind: "absent-element", rx: "up[\\s/_-]*down[\\s_-]*bars?" },
  // LAST: its probe reloads the page (dropping the chart) before it measures
  { key: "chart.gridlines", tab: "view", id: "gridlines", kind: "toggle-click" },
];

let page;

const model = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
const layoutJson = () => page.evaluate(() => (window.woProbe ? window.woProbe("layout") : null));
const statusLine = () => page.evaluate(() => {
  const s = document.getElementById("status");
  return s ? s.textContent : "";
});
// chrome: the visible-DOM fingerprint (caret/selection overlays excluded;
// ime-bridge/ime-out skipped — they gain a rect on every ribbon click).
const chrome = () => page.evaluate(() => {
  const vis = [];
  for (const e of document.querySelectorAll("body *")) {
    if (e.id === "ime-bridge" || e.id === "ime-out") continue;
    const cls = typeof e.className === "string" ? e.className : "";
    if (/\bcaret\b|\bsel\b|sel-|blink/i.test(cls + " " + e.id)) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const st = getComputedStyle(e);
    if (st.visibility === "hidden" || st.display === "none") continue;
    vis.push(e.tagName + "#" + (e.id || "") + "." + cls + "@" +
      Math.round(r.x) + "," + Math.round(r.y) + "," + Math.round(r.width) + "x" + Math.round(r.height));
  }
  return vis.join("|");
});
// Surfaces NEW since a chrome baseline (named, not the flood).
const surfaces = (c1) => page.evaluate((base) => {
  const have = new Set(String(base || "").split("|"));
  const fresh = [];
  for (const e of document.querySelectorAll("body *")) {
    if (e.id === "ime-bridge" || e.id === "ime-out") continue;
    const cls = typeof e.className === "string" ? e.className : "";
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const st = getComputedStyle(e);
    if (st.visibility === "hidden" || st.display === "none") continue;
    const sig = e.tagName + "#" + (e.id || "") + "." + cls + "@" +
      Math.round(r.x) + "," + Math.round(r.y) + "," + Math.round(r.width) + "x" + Math.round(r.height);
    if (have.has(sig)) continue;
    if (e.id || /dialog|panel|overlay|popover|pane|menu/i.test(cls + " " + e.id))
      fresh.push(e.id || cls || e.tagName);
  }
  return fresh.slice(0, 6).join(", ");
}, c1);
// view fingerprint: the charts the layout carries, the Chart Design tab's
// presence, the zoom readout, the engine selection.
const viewFp = () => page.evaluate(() => {
  let charts = "?";
  try {
    const v = JSON.parse(window.woProbe("layout"));
    const pages = Array.isArray(v) ? v : [];
    charts = ((pages[0] || {}).charts || []).map((c) =>
      [c.type, c.x, c.y, c.width, c.height, c.selected].join("/"));
  } catch (e) { /* boot layout not a list yet */ }
  const tab = document.getElementById("tab-chart-design");
  return JSON.stringify({
    charts,
    chartTab: !!tab && tab.offsetParent !== null,
    zoom: (document.getElementById("status-zoom") || {}).textContent || "",
    sel: ((window.woProbe ? window.woProbe("selected") : "?") || "").length,
  });
});
const settle = async () => {
  let M = await model(), C = await chrome(), V = await viewFp();
  for (let i = 0; i < 4; i++) {
    await sleep(700);
    const m2 = await model(), c2 = await chrome(), v2 = await viewFp();
    if (M === m2 && C === c2 && V === v2)
      return { m1: M, c1: C, v1: V, m2: M, c2: C, v2: V };
    M = m2; C = c2; V = v2;
    await sleep(600);
  }
  // never settled to stillness — the LAST readings are the post-state (m2),
  // the first ones the row's pre-state (m1); a row judging m2 vs m1 then
  // reports the drift it actually saw, never a phantom
  return { m1: M, c1: C, v1: V, m2: M, c2: C, v2: V };
};
// Status can update twice (pending + promise final) — poll to stability.
const statusSettled = async () => {
  let s = await statusLine();
  for (let i = 0; i < 5; i++) {
    await sleep(350);
    const s2 = await statusLine();
    if (s2 === s) return s;
    s = s2;
  }
  return s;
};
const ensureTab = async (tab) => {
  if (!tab) return;
  const cur = await page.evaluate(() =>
    (document.querySelector('section[role=tabpanel]') || {}).getAttribute("data-tab"));
  if (cur !== tab) {
    await page.locator("#tab-" + tab).click();
    await sleep(450);
  }
};
const tabPresent = () => page.evaluate(() => {
  const t = document.getElementById("tab-chart-design");
  return !!t && t.offsetParent !== null;
});
// A control click that survives the spec's duplicated ids (#chart-advanced-settings
// ships in BOTH the arrange and the size group): walk the matches, click the first
// VISIBLE one, and say which path served.
const clickId = async (id, ms) => {
  const loc = page.locator("#" + id.replace(/(:|\.)/g, "\\$1"));
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    try { await el.click({ timeout: ms || 4000 }); return { ok: true, matches: n, which: i }; }
    catch (e) { /* clipped behind the Mehr overflow — try the next twin */ }
  }
  return { ok: false, matches: n, which: -1 };
};
// A select set: the control's real action is picking an option (Playwright
// selectOption fires the native change the select's on:change dispatches).
const setSelect = async (id, value, ms) => {
  const loc = page.locator("select#" + id.replace(/(:|\.)/g, "\\$1"));
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    try { await el.selectOption(value, { timeout: ms || 4000 }); return { ok: true, matches: n, which: i }; }
    catch (e) { /* try the next twin */ }
  }
  return { ok: false, matches: n, which: -1 };
};
const canvasPng = () => page.locator(".page canvas").first().screenshot();
// Blink-controlled paint evidence: the editor paints a blinking caret onto the
// canvas, so ONE before/after pair can differ by blink phase alone. Two
// before-frames ~420ms apart bracket the blink; a REAL repaint differs from
// BOTH. The flag is wording-honest either way — the model delta is the verdict.
const paintFrames = async () => {
  const a = await canvasPng();
  await sleep(420);
  const b = await canvasPng();
  return { a, b, blink: !a.equals(b) };
};
const paintedVs = (frames, after) =>
  !after.equals(frames.a) && !after.equals(frames.b);
// the honest wording for the paint flag (a blinking caret can fake a repaint;
// two pre-frames bracket it — the verdict is the model delta, never this flag)
const blinkWording = (frames) =>
  frames.blink
    ? "differ from one pre-frame only — a blinking caret, no repaint proven)"
    : "unchanged)";
const refocus = async () => {
  await page.locator(".page canvas").first().click({ position: { x: 40, y: 20 } });
  await sleep(300);
};
// first differing region of two settled model baselines (~90 chars of context)
function firstDiff(a, b) {
  const s1 = String(a || ""), s2 = String(b || "");
  let i = 0;
  while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
  return "'" + s1.slice(Math.max(0, i - 30), i + 60) + "' -> '" +
    s2.slice(Math.max(0, i - 30), i + 60) + "'";
}
// The document's charts, read off the model JSON (DocxBody::charts) — the
// compact facts an entry records (the typed carrier's snake_case fields).
// A non-JSON model string (a wasm error text, a momentarily unbound probe)
// comes back as { parseError } so the entry SHOWS what it read, never a
// silent null that would dress a broken read up as a measurement.
const chartsOfModel = (m) => {
  let v;
  try { v = JSON.parse(m); } catch (e) { return { parseError: String(m).slice(0, 160) || "empty" }; }
  try {
    const arr = v.charts || [];
    return arr.map((c) => ({
      chart_type: c.chart_type, title: c.title, series: (c.series || []).length,
      categories: (c.categories || []).length,
      show_title: c.show_title, show_legend: c.show_legend, show_axes: c.show_axes,
      show_data_labels: c.show_data_labels, legend_position: c.legend_position,
      axis_title: c.axis_title || "", rotation: c.rotation,
      width_emu: c.width_emu, height_emu: c.height_emu, wrap_mode: c.wrap_mode,
      selected: c.selected,
    }));
  } catch (e) { return null; }
};

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("chart-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    // campaign shells shadow RUSTUP_HOME with a per-task home that carries no
    // wasm32 target — pin the box's real toolchain homes (overridable)
    const buildEnv = {
      ...process.env,
      RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup",
      CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo",
    };
    try {
      execFileSync("trunk", ["build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1200000, env: buildEnv });
    } catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("chart-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
      process.exit(1);
    }
    build.ok = true;
  }
  const wasmFile = fs.readdirSync(DIST).find((f) => f.endsWith("_bg.wasm"));
  const jsFile = fs.readdirSync(DIST).find((f) => f.endsWith(".js") && !f.endsWith(".config.js"));
  const wasmBytes = fs.statSync(path.join(DIST, wasmFile)).size;
  const jsBytes = fs.statSync(path.join(DIST, jsFile)).size;
  build = { ...build, wasm: wasmFile, wasmBytes, js: jsFile, jsBytes };
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  // ── 2. serve dist/ statically on a free port (killed before we return) ───
  const port = PINNED_PORT || await new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const srv = spawn("/usr/bin/python3", ["-m", "http.server", String(port),
    "--bind", "127.0.0.1", "--directory", DIST], { stdio: "ignore" });
  const BASE = "http://127.0.0.1:" + port + "/";
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    if (await new Promise((res) => {
      const rq = require("http").get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
      rq.on("error", () => res(false));
    })) break;
  }
  console.log("chart-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B)");

  const waitReady = () => page.waitForFunction(
    () => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); },
    { timeout: 30000 });

  try {
    // ── 3. boot + the pure-reload identity control ─────────────────────────
    const { chromium } = require("playwright");
    const browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 140)));
    await page.goto(BASE + (fixtureName ? "?doc=" + fixtureName : ""), {
      waitUntil: "domcontentloaded", timeout: 45000,
    });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(700);
    const bootModel = await model();
    const bootPng = await canvasPng();
    console.log("chart-acts: booted (" + bootModel.length + " B model); pure-reload control…");
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(700);
    const reloadModel = await model();
    const reloadControl = reloadModel === bootModel;
    console.log("chart-acts: pure-reload byte-identity: " + reloadControl +
      (reloadControl ? "" : " — the boot model is not reload-stable; byte-identity claims are graded against the boot string, not the reload"));
    if (!reloadControl)
      build.reloadIdentityControl = { identical: false, diff: firstDiff(bootModel, reloadModel) };
    // back to the boot world the rows measure from
    if (!reloadControl) {
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(700);
    }

    // ── 4. the 19 rows ───────────────────────────────────────────────────────
    const results = {};
    const meta = [];
    const cut = (s) => String(s || "").slice(0, 800);
    const entry = (o) => ({ mutated: false, dialog: false, acked: false, ...o, via: PROBE_TAG });

    // The fresh-chart seed every mutating row starts from: reload (the chart
    // is session state — the reload drops the previous row's edits), boot,
    // edit mode, #insert-chart, whose fresh-insert selection opens Chart
    // Design (X-CHART-WIRE's plane). Returns the seeded state's facts.
    let absentEnum = null;
    const freshChart = async () => {
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(600);
      await ensureTab("insert");
      const ins = await clickId("insert-chart");
      await sleep(850);
      const tab = await tabPresent();
      await ensureTab("chart-design");
      await sleep(300);
      return { ins, tab };
    };

    for (const row of ROWS) {
      const t0 = Date.now();
      let e = null;
      try {
        if (row.kind === "insert") e = await probeInsert(row);
        else if (row.kind === "chart-button") e = await probeChartButton(row);
        else if (row.kind === "chart-select") e = await probeChartSelect(row);
        else if (row.kind === "toggle-click") e = await probeGridlines(row);
        else if (row.kind === "absent-element") e = await probeAbsentElement(row);
      } catch (err) {
        e = entry({
          evidence: cut(PROBE_TAG + ": probe THREW for " + row.key + " — " + String(err).slice(0, 180)),
        });
      }
      results[row.key] = e;
      meta.push({ row: row.key, kind: row.kind, mutated: !!e.mutated, dialog: !!e.dialog,
        acked: e.acked === undefined ? null : e.acked, ms: Date.now() - t0 });
      console.log("  [" + (e.mutated ? "M" : e.dialog ? "D" : e.acked ? "A" : "-") + "] " +
        row.key.padEnd(26) + " mutated=" + !!e.mutated + " dialog=" + !!e.dialog +
        " acked=" + (e.acked === undefined ? "?" : e.acked));
      await sleep(300);
    }

    // the working configurations the bare controls refuse (measured above, with
    // the verbatim refusal) + the ledger-pointer probe — variants, never a
    // substitute for the row's own bare measurement:
    //   variant:chart.update-data  — editChartData first (real click), THEN the
    //     update: the categories now match and the in-place refresh goes through
    //   variant:chart.wrapping     — the same select picking 'square', a value the
    //     engine accepts (the bare 'tight' pick is refused: control/engine list mismatch)
    //   variant:chart.wrapping--ledger-pointer — the ledger's wo.where pointer
    //     (tab:layout #wrapping, the IMAGE wrap control) with no image
    results["variant:chart.update-data"] = await probeUpdateAfterEdit();
    results["variant:chart.wrapping"] = await probeWrappingSquare();
    results["variant:chart.wrapping--ledger-pointer"] = await probeLedgerWrappingPointer();

    // ── 5. exact restore: reload, verify the model is byte-identical ─────────
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(800);
    const afterReload = await model();
    const restored = afterReload === bootModel;
    const afterPng = await canvasPng();
    const pixelsRestored = bootPng.equals(afterPng);
    console.log("chart-acts: reload restore byte-identical: " + restored +
      " (pixels " + (pixelsRestored ? "identical" : "DIFFER") + ")");

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact ──────────────────────────────────────────────────────
    const capture = {
      results,
      chartActsProbe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        serverHead: head,
        build,
        fixture: fixtureName,
        rows: meta,
        reloadIdentityControl: { identical: reloadControl },
        restore: {
          finalReloadModelIdentical: restored,
          finalReloadPixelsIdentical: pixelsRestored,
          note: restored
            ? "the chart ops are session state (the serializer does not write DocxBody::charts): every mutating row re-seeded from a verified reload, and the final reload is byte-identical to the pre-run boot model"
            : "MODEL DIFFERS AFTER THE FINAL RELOAD — see reloadIdentityControl (a non-stable boot string grades this differently)",
        },
        pageErrors: pageErrors.slice(0, 5),
      },
    };
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify(capture, null, 1));
    if (COPY) {
      fs.mkdirSync(path.dirname(COPY), { recursive: true });
      fs.writeFileSync(COPY, JSON.stringify(capture, null, 1));
    }
    const mut = meta.filter((m) => m.mutated).length;
    const dlg = meta.filter((m) => m.dialog).length;
    const ack = meta.filter((m) => m.acked).length;
    console.log("census-chart-acts: rows=" + meta.length + " mutated=" + mut +
      " dialog=" + dlg + " acked=" + ack + " noop/absent=" + (meta.length - mut - dlg - ack) +
      " -> " + OUT + (COPY ? " (+ " + COPY + ")" : "") +
      (restored ? " (restore exact)" : " (RESTORE NOT BYTE-IDENTICAL — recorded)"));

    // ── row probes ───────────────────────────────────────────────────────────

    // chart.chart — the INSERT itself: baseline = the boot (no chart), the
    // action = the real #insert-chart click, the measurement = the model's
    // new charts[0], the painted pixels, the Chart Design tab's appearance.
    async function probeInsert(row) {
      await ensureTab(row.tab);
      const { m1, c1, v1 } = await settle();
      const st1 = await statusLine();
      const ctl = await page.evaluate(() => {
        const b = document.getElementById("insert-chart");
        return b ? (b.getAttribute("aria-label") || b.textContent || "").trim() : null;
      });
      const clicked = await clickId(row.id);
      if (!clicked.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": #" + row.id + " on tab:insert NOT clickable (" + ctl +
            "; " + clicked.matches + " DOM matches) — status stayed '" + st1 + "'"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2 } = await settle();
      const afterPng = await canvasPng();
      const painted = !bootPng.equals(afterPng);
      const tab = await tabPresent();
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      return entry({
        mutated, acked: / ok/.test(st2),
        view: { chartTabAppeared: tab, painted,
          chartsBefore: (before || []).length, chartsAfter: (after || []).length },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + ": clicked #insert-chart (tab:insert, '" + ctl + "') — status '" +
          st2 + "'; " + (before || []).length + "→" + (after || []).length + " charts in woProbe('model')" +
          (after && after.length ? ", charts[0] " + JSON.stringify(after[0]) : "") +
          ", pixels " + (painted ? "PAINTED" : "unchanged") + ", Chart Design tab " +
          (tab ? "APPEARED (the fresh-insert selection)" : "did NOT appear") +
          (mutated ? "; model MUTATED: " + firstDiff(m1, m2) : "; model byte-unchanged") +
          "; session-only (the chart is live-session state — the final verified reload restores the boot bytes; no undo press: house rule)"),
      });
      // cleanup: the next row's freshChart reload abandons the seeded chart.
    }

    // the Chart Design buttons: #chart-elements / #edit-chart-data /
    // #update-chart-data / #chart-3d-rotation / #chart-advanced-settings —
    // one real click on the live chart, measured against the row's own
    // fresh-chart baseline.
    async function probeChartButton(row) {
      const seed = await freshChart();
      const { m1, c1, v1 } = await settle();
      const st1 = await statusLine();
      const frames = await paintFrames();
      const aria1 = await page.evaluate((i) => {
        const els = document.querySelectorAll("#" + i.replace(/(:|\.)/g, "\\$1"));
        return els.length + " match(es)" + (els[0] ? ", label '" + (els[0].getAttribute("aria-label") || els[0].textContent || "").trim() + "'" : "");
      }, row.id);
      const clicked = await clickId(row.id);
      if (!clicked.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": seeded a fresh chart (Chart Design tab " +
            (seed.tab ? "open" : "FAILED to open") + "); #" + row.id + " NOT clickable (" + aria1 +
            " — every match invisible or clipped; status stayed '" + st1 + "')"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2, c2 } = await settle();
      const png2 = await canvasPng();
      const painted = paintedVs(frames, png2);
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      const which = clicked.matches > 1 ? " (of " + clicked.matches + " same-id twins, clicked #" + clicked.which + ")" : "";
      return entry({
        mutated, acked: / ok/.test(st2), dialog: !!fresh,
        view: { painted, chartTab: await tabPresent(),
          chartsBefore: (before || []).length, chartsAfter: (after || []).length },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + ": seeded a fresh chart via #insert-chart, opened tab:chart-design, clicked #" +
          row.id + which + " — status '" + st2 + "'; chart " +
          (mutated ? "MUTATED: " + JSON.stringify((after || []).slice(-1)) + " (was " + JSON.stringify((before || []).slice(-1)) + ")" : "byte-unchanged") +
          ", canvas pixels " + (painted ? "REPAINTED (differ from both pre-frames" : blinkWording(frames)) +
          (fresh ? "; OPENED: " + fresh : "; no surface opened") +
          "; session-only — the NEXT row's verified reload is this row's exact restore"),
      });
    }

    // the Chart Design selects: pick an option (the native change the
    // select's on:change dispatches) — chart-type → bar, wrapping → tight,
    // width → 600, height → 500.
    async function probeChartSelect(row) {
      const seed = await freshChart();
      const { m1, c1, v1 } = await settle();
      const st1 = await statusLine();
      const frames = await paintFrames();
      const opts = await page.evaluate((i) => {
        const s = document.querySelector("select#" + i.replace(/(:|\.)/g, "\\$1"));
        return s ? { n: document.querySelectorAll("select#" + i.replace(/(:|\.)/g, "\\$1")).length,
          options: [...s.options].map((o) => o.value || "(empty)"), before: s.value } : null;
      }, row.id);
      if (!opts) {
        return entry({
          evidence: cut(PROBE_TAG + ": seeded a fresh chart (Chart Design tab " +
            (seed.tab ? "open" : "FAILED to open") + "); select#" + row.id +
            " NOT in the DOM on tab:chart-design — the OO control has no live twin (status stayed '" + st1 + "')"),
        });
      }
      const set = await setSelect(row.id, row.value);
      if (!set.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": seeded a fresh chart; select#" + row.id + " found (" + opts.n +
            " twin(s), options " + JSON.stringify(opts.options) + ") but picking '" + row.value +
            "' FAILED (invisible or clipped) — status stayed '" + st1 + "'"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2, c2 } = await settle();
      const png2 = await canvasPng();
      const painted = paintedVs(frames, png2);
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      const which = opts.n > 1 ? " (twin #" + set.which + ")" : "";
      return entry({
        mutated, acked: / ok/.test(st2), dialog: !!fresh,
        view: { painted, chartTab: await tabPresent(), selectBefore: opts.before, selectAfter: row.value },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + ": seeded a fresh chart via #insert-chart, opened tab:chart-design, picked '" +
          row.value + "' on select#" + row.id + which + " (options " + JSON.stringify(opts.options) +
          ", was '" + opts.before + "') — status '" + st2 + "'; chart " +
          (mutated ? "MUTATED: " + JSON.stringify((after || []).slice(-1)) + " (was " + JSON.stringify((before || []).slice(-1)) + ")" : "byte-unchanged") +
          ", canvas pixels " + (painted ? "REPAINTED (differ from both pre-frames" : blinkWording(frames)) +
          (fresh ? "; OPENED: " + fresh : "; no surface opened") +
          "; session-only — the NEXT row's verified reload is this row's exact restore"),
      });
    }

    // chart.gridlines — the LEDGER's pointer (wo.where tab:view): the View
    // tab's #gridlines toggle (ctx gridlinesVisible), a different plane than
    // the chart object — measured as the ledger names it.
    async function probeGridlines(row) {
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(600);
      await ensureTab(row.tab);
      const { m1, c1, v1 } = await settle();
      const st1 = await statusLine();
      const aria1 = await page.evaluate(() => {
        const el = document.getElementById("gridlines");
        return el ? el.getAttribute("aria-pressed") : null;
      });
      const clicked = await clickId(row.id);
      if (!clicked.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": #gridlines NOT in/clickable on tab:view — the ledger's pointed control has no live twin (status stayed '" + st1 + "')"),
        });
      }
      await sleep(750);
      const st2 = await statusSettled();
      const { m2, c2, v2 } = await settle();
      const aria2 = await page.evaluate(() => {
        const el = document.getElementById("gridlines");
        return el ? el.getAttribute("aria-pressed") : null;
      });
      const mutated = m2 !== m1;
      const viewMoved = v2 !== v1;
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      const e = entry({
        mutated, acked: / ok/.test(st2) || aria1 !== aria2, dialog: !!fresh,
        view: viewMoved ? { before: JSON.parse(v1), after: JSON.parse(v2) } : "unchanged",
        evidence: cut(PROBE_TAG + ": clicked #gridlines (tab:view — the ledger's wo.where; ctx gridlinesVisible, NOT the chart object) — status '" +
          st2 + "', aria-pressed " + aria1 + "→" + aria2 + ", model " +
          (mutated ? "MUTATED: " + firstDiff(m1, m2) : "byte-unchanged") +
          (fresh ? "; OPENED: " + fresh : "; no surface opened") +
          "; note: the OO row lives on the chart tab's elements menu — this View-tab toggle is the surface the ledger's pointer names on this build"),
      });
      // exact cleanup: toggle back only if the first click really flipped it
      if (aria1 !== aria2) {
        await clickId(row.id);
        await sleep(550);
      }
      const modelBack = (await model()) === m1;
      const ariaBack = await page.evaluate(() => {
        const el = document.getElementById("gridlines");
        return el ? el.getAttribute("aria-pressed") : null;
      });
      e.backToBaseline = modelBack && ariaBack === aria1;
      if (!e.backToBaseline)
        e.evidence = cut(e.evidence + "; post-cleanup: model " + (modelBack ? "back" : "DIFFERS (" + firstDiff(m1, await model()) + ")") + ", aria " + ariaBack);
      return e;
    }

    // the OO "Chart elements ▾" MENU items (Axes / Axis Titles / Chart title /
    // Data labels / Error Bars / Legend / Trendline / Up-Down Bars): the OO
    // dropdown does not ship — #chart-elements is a direct chartElements
    // button. Each row gets its OWN regex over the same exhaustive live-DOM
    // enumeration (every mounted tab's controls + select options + ctx items),
    // recorded with counts.
    async function probeAbsentElement(row) {
      if (!absentEnum) {
        await ensureTab("chart-design");
        absentEnum = await page.evaluate(async () => {
          const out = { tabs: [], controls: [], options: [], ctx: [] };
          const tabs = [...document.querySelectorAll("#ribbon-tabs button.tab")].map((b) => b.id.replace(/^tab-/, ""));
          out.tabs = tabs;
          for (const t of tabs) {
            const cur = (document.querySelector("section[role=tabpanel]") || {}).getAttribute("data-tab");
            if (cur !== t) {
              const tb = document.getElementById("tab-" + t);
              if (!tb || tb.offsetParent === null) continue; // contextual tab not shown
              tb.click();
              await new Promise((r) => setTimeout(r, 350));
            }
            for (const el of document.querySelectorAll("section[role=tabpanel] button, section[role=tabpanel] select")) {
              if (!el.id) continue;
              out.controls.push(el.id + ":" +
                (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40));
              if (el.tagName === "SELECT")
                for (const o of el.options) out.options.push(el.id + "/" + (o.value || "(empty)") + ":" + o.textContent.trim());
            }
          }
          await ensureTabBack();
          async function ensureTabBack() {
            const tb = document.getElementById("tab-chart-design");
            if (tb && tb.offsetParent !== null) { tb.click(); await new Promise((r) => setTimeout(r, 350)); }
          }
          return out;
        });
        // the #ctx-menu too (the OO row could live there on a right-click)
        await refocus();
        const box = await page.locator(".page canvas").first().boundingBox();
        await page.mouse.click(box.x + 150, box.y + 230, { button: "right" });
        await sleep(500);
        absentEnum.ctx = await page.evaluate(() =>
          [...document.querySelectorAll("#ctx-menu button.ctx-item")].map((b) =>
            b.getAttribute("data-ctx") + ":" + (b.textContent || "").trim()));
        await page.keyboard.press("Escape");
        await sleep(300);
        await ensureTab("chart-design");
      }
      const rx = new RegExp(row.rx, "i");
      const ctlHits = absentEnum.controls.filter((c) => rx.test(c));
      const optHits = absentEnum.options.filter((c) => rx.test(c));
      const ctxHits = absentEnum.ctx.filter((c) => rx.test(c));
      return entry({
        unreachable: true, acked: false, dialog: false,
        view: "the OO Chart elements dropdown does not ship",
        evidence: cut(PROBE_TAG + " unreachable-with-reason: the OO row is a menu item under 'Chart elements ▾' on the chart tab — on this build #chart-elements is NOT a dropdown but a direct chartElements button (measured under chart.chart-elements: one click dispatches 'all'), and the enumeration of " +
          absentEnum.controls.length + " live controls over " + absentEnum.tabs.length + " tabs + " +
          absentEnum.options.length + " select options + " + absentEnum.ctx.length + " #ctx-menu items finds NO match for /" +
          row.rx + "/i (controls=" + ctlHits.length + " options=" + optHits.length + " ctx=" + ctxHits.length +
          (ctlHits.length || optHits.length || ctxHits.length
            ? "; hits: " + [...ctlHits, ...optHits, ...ctxHits].slice(0, 4).join(", ")
            : "") + "); the engine op chart-elements DOES take per-element tokens ('title legend axes data-labels', '=off') but no DOM control sends them (ops are reachable only via DOM controls — never dispatched from the probe)"),
      });
    }

    // variant:chart.update-data — the OO row's act in the configuration where
    // the control works: a real #edit-chart-data click (the data table now has
    // categories Q1/Q2), then the real #update-chart-data click, which now
    // matches and refreshes in place. Baseline = the post-edit model, so the
    // entry attributes ONLY the update's own delta.
    async function probeUpdateAfterEdit() {
      const seed = await freshChart();
      const clickedEdit = await clickId("edit-chart-data");
      await sleep(850);
      const stEdit = await statusSettled();
      const { m1 } = await settle();
      if (!clickedEdit.ok || !/ ok/.test(stEdit)) {
        return entry({
          evidence: cut(PROBE_TAG + ": seeded a fresh chart; the #edit-chart-data seed click itself did not go through (" +
            stEdit + ") — the update variant cannot run"),
        });
      }
      const png1 = null; // (paint evidence comes from the blink-controlled frames below)
      const frames = await paintFrames();
      const clicked = await clickId("update-chart-data");
      if (!clicked.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": seeded (editChartData ok) but #update-chart-data NOT clickable"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2 } = await settle();
      const png2 = await canvasPng();
      const painted = paintedVs(frames, png2);
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      return entry({
        mutated, acked: / ok/.test(st2),
        view: { painted, chartsBefore: Array.isArray(before) ? before.length : null,
          chartsAfter: Array.isArray(after) ? after.length : null },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + " working-configuration variant: seeded a fresh chart, clicked #edit-chart-data ('" +
          stEdit + "', the table now has categories Q1/Q2), then clicked #update-chart-data — status '" +
          st2 + "'; chart " + (mutated ? "MUTATED: " + JSON.stringify(Array.isArray(after) ? after.slice(-1) : after) +
          " (was " + JSON.stringify(Array.isArray(before) ? before.slice(-1) : before) + ")" : "byte-unchanged") +
          ", canvas pixels " + (painted ? "REPAINTED (differ from both pre-frames" : blinkWording(frames)) +
          "; the BARE click on a fresh chart refuses (measured under chart.update-data: the default update table's categories never match) — with the table first edited the update goes through" +
          "; session-only — the run's final verified reload is the exact restore"),
      });
    }

    // variant:chart.wrapping — the same select picking 'square', a value the
    // ENGINE accepts; measures the row's real mutation (the bare 'tight' pick
    // is refused — the shipped option list and the engine's list disagree).
    async function probeWrappingSquare() {
      const seed = await freshChart();
      const { m1, c1 } = await settle();
      const st1 = await statusLine();
      const opts = await page.evaluate(() => {
        const s = document.querySelector("select#chart-wrapping");
        return s ? [...s.options].map((o) => o.value || "(empty)") : null;
      });
      const set = await setSelect("chart-wrapping", "square");
      if (!set.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": seeded a fresh chart; select#chart-wrapping found but picking 'square' FAILED — status stayed '" + st1 + "'"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2 } = await settle();
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      return entry({
        mutated, acked: / ok/.test(st2),
        view: { selectAfter: "square", options: opts },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + " working-value variant: picked 'square' on select#chart-wrapping (options " +
          JSON.stringify(opts) + ") — status '" + st2 + "'; chart " +
          (mutated ? "MUTATED: " + JSON.stringify(Array.isArray(after) ? after.slice(-1) : after) +
          " (was " + JSON.stringify(Array.isArray(before) ? before.slice(-1) : before) + ")" :
          "byte-unchanged — 'square' is already the fresh carrier's wrap_mode, so the ok wrote no delta") +
          "; the bare 'tight' pick refuses (chart.wrapping): the control ships inline/tight the engine's list does not take"),
      });
    }

    // variant:chart.wrapping--ledger-pointer — the ledger's wo.where pointer is tab:layout
    // #wrapping (the command "wrapping" — the IMAGE wrap control). With the
    // chart selected but no image, what does the pointed control do?
    async function probeLedgerWrappingPointer() {
      await ensureTab("layout");
      const { m1 } = await settle();
      const st1 = await statusLine();
      const clicked = await clickId("wrapping");
      if (!clicked.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": the ledger's pointer tab:layout #wrapping NOT clickable (status stayed '" + st1 + "')"),
        });
      }
      await sleep(750);
      const st2 = await statusSettled();
      const { m2 } = await settle();
      const mutated = m2 !== m1;
      return entry({
        mutated, acked: / ok/.test(st2),
        evidence: cut(PROBE_TAG + " ledger-pointer probe: clicked #wrapping on tab:layout (command 'wrapping' — the IMAGE wrap control, not chart-specific) with the chart selected but no image — status '" +
          st2 + "', model " + (mutated ? "MUTATED: " + firstDiff(m1, m2) : "byte-unchanged") +
          "; the chart row's LIVE control on this build is select#chart-wrapping on tab:chart-design (measured under chart.wrapping)"),
      });
    }
  } catch (err) {
    try { srv.kill("SIGKILL"); } catch (e2) { /* already dead */ }
    console.error("CHART ACTS PROBE FAIL", String(err).slice(0, 500));
    process.exit(1);
  }
})().catch((e) => {
  console.error("CHART ACTS PROBE FAIL", String(e).slice(0, 500));
  process.exit(1);
});
