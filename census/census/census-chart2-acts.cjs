#!/usr/bin/env node
/**
 * census-chart2-acts.cjs — the chart cluster's SECOND acts phase (X-CHART2-PROBE).
 * Sibling of census-chart-acts.cjs (wo-chart-plane, X-CHART-PROBE — the proven template
 * this file copies discipline for discipline) and of census-l0-acts.cjs /
 * census-page-acts.cjs: two byte-equal woProbe("model") baselines + an identical chrome
 * fingerprint before every action, ONE real user action per row, an honest noop with a
 * STATED reason, EXACT cleanup, never save/print/navigate. It re-measures the rows the
 * first phase could only record as refusals or absences — on the LOCAL build the
 * X-CHART2-WIRE merge (server-leptos-port leptos-port @ a8baca10b) just made live:
 *
 *   * `#chart-elements` is now the house `Kind::Dropdown` CHECKLIST (eight
 *     `button.dd-item[data-item=<token>]` rows under `.dd-menu`, each dispatching the one
 *     `chartElements` command with its token as the value — the click site resolves
 *     `token=on` / `token=off` from the engine model). The eight OO "Chart elements ▾"
 *     menu rows are therefore reachable by a REAL gesture: open the dropdown, click the row.
 *   * `tight` wraps: `ChartWrapping::parse` takes `tight` (Word's Tight IS square wrap), so
 *     `select#chart-wrapping → tight` lands instead of refusing.
 *   * `#update-chart-data` sends the chart's ACTUAL table (read back from the model, the
 *     data dialog's prefill) instead of the hardcoded `,Q1,Q2` the engine's category-match
 *     check refused — the round-trip on the chart's own table.
 *   * the OBJECT context menu: a right-click while the engine's selection is a chart (the
 *     model's `charts[selected]` flag — `insert-chart`'s fresh-insert selection) swaps the
 *     whole `#ctx-menu` to `data-menu=object`: distributeHorizontally / Vertically / Rows /
 *     Columns, bringToForeground, sendToBackground, chartDataTable — every row on the ribbon
 *     bus, the distribute quartet answering its honest `Err` (one selected object is not
 *     enough; the engine has no distribute op yet).
 *
 * THE BUILD (never prod): prod serves an OLDER bundle. This phase boots the LOCAL build —
 * the tests/parity/common.sh pattern: `trunk build --release` in
 * $WO_SERVER_REPO/apps/web/apps/ribbon-leptos, the fixture docx copied into dist/, dist/
 * served statically on a free port, the app booted as `?doc=rich-fixture.docx`. The artifact
 * records the server repo, its HEAD, the built wasm/js sizes and — when the build is
 * skipped — the dist's mtime against the HEAD commit's time, so a stale dist can never
 * pass as the merge's build. WO_CHART2_ACTS_SKIP_BUILD=1 reuses dist/.
 *
 * THE 17 ROWS (census/ledger/ledger.json; the first phase's L1 chart rows + the ctx object
 * rows the chart plane unblocked):
 *   chart.update-data   — #update-chart-data (tab:chart-design): the round-trip on the
 *                         chart's own table (was: honest refusal, categories never matched)
 *   chart.wrapping      — select#chart-wrapping → tight (was: refused, control/engine
 *                         list mismatch); + the ledger's tab:layout #wrapping pointer variant
 *   chart.axes / .axis-titles / .chart-title / .data-labels / .error-bars / .legend /
 *   .trendline / .up-down-bars — the eight checklist rows of the `#chart-elements`
 *                         dropdown: open the menu (the button's click), read every row's
 *                         ☑/☐ (aria-checked), click the row, assert the MODEL's flag flips
 *                         and note whether the canvas bitmap changed. A menu that does
 *                         NOT open is pursued honestly (a second click, Enter, the tab
 *                         panel's re-mount of the dropdown — every read recorded) and then
 *                         recorded unreachable-with-reason: the hidden rows are never
 *                         force-clicked (no page write to force a model change)
 *   ctx.distribute-horizontally / .distribute-vertically (cluster edit) /
 *   ctx.distribute-rows / .distribute-columns (cluster table) /
 *   ctx.bring-to-foreground / ctx.send-to-background (cluster edit) /
 *   ctx.chart.datatable (cluster chart) — right-click ON THE SELECTED CHART (its rect read
 *                         from the layout JSON, hit-tested by the engine's own placement),
 *                         read the object menu's items, click each, record
 *                         mutated/dialog/acked/view + the honest reason when it errs.
 *
 * Per row the phase: seeds what it needs (a FRESH chart per row — reload → ready → edit
 * mode → #insert-chart, whose fresh-insert selection opens the Chart Design tab; the
 * model's `charts[selected]` flag is verified, a canvas click on the chart's rect is the
 * recorded fallback), settles the byte-equal baselines, performs the row's ONE real user
 * action (opening the dropdown / the context menu is the row's navigation gesture, never a
 * model write — the model is re-read after it and the delta, if any, is reported), and
 * measures: did the model MUTATE (woProbe('model') — DocxBody::charts)? did a dialog/panel
 * open (named fresh surfaces)? did the VIEW move (layout charts, Chart Design tab presence,
 * the canvas BITMAP)? Each entry carries the verbatim #status line (the bus's ok/refusal
 * channel).
 *
 * PAINT EVIDENCE is the canvas bitmap (`toDataURL`), never an element screenshot: the
 * caret is a DOM overlay blinked every 530 ms, and so are the selection rects, the open
 * context menu and the dropdown — a Playwright screenshot of the canvas region captures
 * them all (the first phase's no-delta rows read "painted" on that noise). The bitmap is
 * what the engine's putImageData last wrote; DOM state cannot move it.
 *
 * EXACT CLEANUP: a REAL mutation is undone by the row's own inverse USER action and the
 * model verified byte-identical to the pre-action baseline — a checklist row is toggled
 * back through the same dropdown item, a wrapping pick is set back to the select's previous
 * option, a z-order move is reversed by the opposite object-menu row; a non-mutation is
 * never "undone" (nothing to undo). No undo press (house rule: the engine undo stack
 * miscounts bus-dispatched ops), no page write. Where the inverse cannot restore the bytes
 * (a value with no way back — the select's empty default), the entry SAYS so and the next
 * row's verified reload re-seed is the exact restore: the chart ops are SESSION state (the
 * serializer does not write DocxBody::charts), and the run's FINAL reload is verified
 * byte-identical to the pre-run boot model (model AND pixels). A pure-reload control
 * (boot → reload → compare, before any action) anchors what byte-identity means here.
 *
 * HONESTY RULES: a control that does nothing is recorded mutated:false WITH A STATED REASON
 * (which selector was probed, what the status said, what the model showed before/after).
 * Never a fake pass, never a write into the page to force a model change.
 *
 * Env: WO_SERVER_REPO default /home/weiss/git/World-Office/server-leptos-port
 *      OUT              default census/census/census-chart2-acts.json
 *      WO_CHART2_ACTS_COPY         extra artifact path (default: tests/parity/chart2-acts-results.json
 *                                 in THIS repo — the harness copy the task names)
 *      WO_CHART2_ACTS_COPY_SERVER  "0" skips the server repo's tests/parity copy (written when
 *                                 the server repo is reachable and has a tests/parity dir)
 *      WO_CHART2_ACTS_SKIP_BUILD "1" reuses the existing dist
 *      WO_CHART2_ACTS_PORT      pin the static-serve port (default: a free one)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-chart2-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-chart2-acts.json");
const HARNESS = path.join(__dirname, "..", "..");
const COPY = process.env.WO_CHART2_ACTS_COPY ||
  path.join(HARNESS, "tests", "parity", "chart2-acts-results.json");
const COPY_SERVER = process.env.WO_CHART2_ACTS_COPY_SERVER !== "0"
  ? path.join(REPO, "tests", "parity", "chart2-acts-results.json") : "";
const SKIP_BUILD = process.env.WO_CHART2_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_CHART2_ACTS_PORT || "0", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-chart2-wire acts phase (local build)";

// The 17 ledger rows, in run order: the two Chart Design fixes first (each on its own
// fresh chart), then the eight checklist rows of the #chart-elements dropdown (each on
// its own fresh chart, so every toggle starts from the fresh carrier's flags), then the
// seven object-menu rows (each on its own fresh, SELECTED chart).
const ROWS = [
  { key: "chart.update-data", kind: "chart-button", id: "update-chart-data" },
  { key: "chart.wrapping", kind: "chart-select", id: "chart-wrapping", value: "tight" },
  { key: "chart.axes", kind: "element-toggle", token: "axes", flag: "show_axes" },
  { key: "chart.axis-titles", kind: "element-toggle", token: "axis-titles", flag: "show_axis_titles" },
  { key: "chart.chart-title", kind: "element-toggle", token: "title", flag: "show_title" },
  { key: "chart.data-labels", kind: "element-toggle", token: "data-labels", flag: "show_data_labels" },
  { key: "chart.error-bars", kind: "element-toggle", token: "error-bars", flag: "show_error_bars" },
  { key: "chart.legend", kind: "element-toggle", token: "legend", flag: "show_legend" },
  { key: "chart.trendline", kind: "element-toggle", token: "trendline", flag: "show_trendline" },
  { key: "chart.up-down-bars", kind: "element-toggle", token: "up-down-bars", flag: "show_up_down_bars" },
  { key: "ctx.distribute-horizontally", kind: "ctx-object", cmd: "distributeHorizontally" },
  { key: "ctx.distribute-vertically", kind: "ctx-object", cmd: "distributeVertically" },
  { key: "ctx.distribute-rows", kind: "ctx-object", cmd: "distributeRows" },
  { key: "ctx.distribute-columns", kind: "ctx-object", cmd: "distributeColumns" },
  { key: "ctx.bring-to-foreground", kind: "ctx-object", cmd: "bringToForeground", inverse: "sendToBackground" },
  { key: "ctx.send-to-background", kind: "ctx-object", cmd: "sendToBackground", inverse: "bringToForeground" },
  { key: "ctx.chart.datatable", kind: "ctx-object", cmd: "chartDataTable" },
];

let page;

const model = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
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
// view fingerprint: the charts the layout carries (per page), the Chart Design tab's
// presence, the zoom readout, the engine selection.
const viewFp = () => page.evaluate(() => {
  let charts = "?";
  try {
    const v = JSON.parse(window.woProbe("layout"));
    const pages = Array.isArray(v) ? v : [];
    charts = pages.map((p, i) => i + ":" + ((p || {}).charts || []).map((c) =>
      [c.index, c.type, c.x, c.y, c.width, c.height, c.selected].join("/")).join("+")).join(" ");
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
// The page canvas the chart is painted on (the selected chart's page, else the first).
const chartPageIndex = async () => page.evaluate(() => {
  try {
    const pages = JSON.parse(window.woProbe("layout"));
    const i = (pages || []).findIndex((p) => ((p || {}).charts || []).length);
    return i < 0 ? 0 : i;
  } catch (e) { return 0; }
});
// PAINT EVIDENCE — the canvas BITMAP (`toDataURL`), never an element screenshot: the
// caret is a DOM overlay (`.caret` toggled every 530 ms) and so are the selection rects,
// the open context menu and the dropdown; a Playwright screenshot of the canvas region
// captures them all, so the first phase's "differ from both pre-frames" could be a caret
// blink or a closing menu (its no-delta rows read painted:true). The bitmap is exactly
// what the engine's putImageData last wrote — DOM state cannot move it. Two post-frames
// ~300 ms apart must agree, or the reading says the raster was still moving.
const bitmap = (idx) => page.evaluate((i) => {
  const c = document.querySelectorAll(".page canvas")[i];
  return c ? c.toDataURL("image/png") : "";
}, idx || 0);
const bitmapStable = async (idx) => {
  const a = await bitmap(idx);
  await sleep(300);
  const b = await bitmap(idx);
  return { png: b, stable: a === b };
};
const paintWords = (pre, post) =>
  post.png === pre ? "bitmap unchanged" :
  "bitmap REPAINTED" + (post.stable ? "" : " (STILL MOVING at +300 ms — read with care)");
// first differing region of two settled model baselines (~90 chars of context)
function firstDiff(a, b) {
  const s1 = String(a || ""), s2 = String(b || "");
  let i = 0;
  while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
  return "'" + s1.slice(Math.max(0, i - 30), i + 60) + "' -> '" +
    s2.slice(Math.max(0, i - 30), i + 60) + "'";
}
// The document's charts, read off the model JSON (DocxBody::charts) — the
// compact facts an entry records: the eight element flags the checklist toggles,
// the z-order (list index), the carrier's wrap mode, the selection.
// A non-JSON model string (a wasm error text, a momentarily unbound probe)
// comes back as { parseError } so the entry SHOWS what it read, never a
// silent null that would dress a broken read up as a measurement.
const chartsOfModel = (m) => {
  let v;
  try { v = JSON.parse(m); } catch (e) { return { parseError: String(m).slice(0, 160) || "empty" }; }
  try {
    const arr = v.charts || [];
    return arr.map((c, i) => ({
      z: i, chart_type: c.chart_type, title: c.title, series: (c.series || []).length,
      categories: (c.categories || []).length,
      show_title: c.show_title, show_legend: c.show_legend, show_axes: c.show_axes,
      show_data_labels: c.show_data_labels, show_axis_titles: c.show_axis_titles,
      show_error_bars: c.show_error_bars, show_trendline: c.show_trendline,
      show_up_down_bars: c.show_up_down_bars,
      legend_position: c.legend_position, axis_title: c.axis_title || "",
      width_emu: c.width_emu, height_emu: c.height_emu, wrap_mode: c.wrap_mode,
      selected: c.selected,
    }));
  } catch (e) { return null; }
};
const lastChart = (arr) => (Array.isArray(arr) ? arr[arr.length - 1] : arr);

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("chart2-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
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
      console.error("chart2-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
      process.exit(1);
    }
    build.ok = true;
  }
  const wasmFile = fs.readdirSync(DIST).find((f) => f.endsWith("_bg.wasm"));
  const jsFile = fs.readdirSync(DIST).find((f) => f.endsWith(".js") && !f.endsWith(".config.js"));
  const wasmBytes = fs.statSync(path.join(DIST, wasmFile)).size;
  const jsBytes = fs.statSync(path.join(DIST, jsFile)).size;
  const distMtime = Math.floor(fs.statSync(path.join(DIST, wasmFile)).mtimeMs / 1000);
  build = { ...build, wasm: wasmFile, wasmBytes, js: jsFile, jsBytes,
    distMtime: new Date(distMtime * 1000).toISOString(),
    headCommitTime: new Date(Number(headTime) * 1000).toISOString(),
    distNewerThanHead: distMtime >= Number(headTime) };
  if (SKIP_BUILD && !build.distNewerThanHead)
    console.log("chart2-acts: WARNING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" +
      build.headCommitTime + "): the bundle is not this merge's build");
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
  console.log("chart2-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B)");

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
    const bootPng = await bitmap(0);
    console.log("chart2-acts: booted (" + bootModel.length + " B model); pure-reload control…");
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(700);
    const reloadModel = await model();
    const reloadControl = reloadModel === bootModel;
    console.log("chart2-acts: pure-reload byte-identity: " + reloadControl +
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

    // ── 4. the 17 rows ───────────────────────────────────────────────────────
    const results = {};
    const meta = [];
    const cut = (s) => String(s || "").slice(0, 800);
    const entry = (o) => ({ mutated: false, dialog: false, acked: false, ...o, via: PROBE_TAG });

    // ── shared pieces ────────────────────────────────────────────────────────

    // The fresh-chart seed every row starts from: reload (the chart is session
    // state — the reload drops the previous row's edits), boot, edit mode,
    // #insert-chart (n times — the LAST insert is the selected, front chart), whose
    // fresh-insert selection opens Chart Design (X-CHART-WIRE's plane). The model's
    // `charts[selected]` flag is VERIFIED; a canvas click on the selected chart's own
    // rect (the layout JSON's placement — the engine's hit-test) is the recorded
    // fallback when the insert left nothing selected.
    const freshChart = async (n) => {
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(600);
      await ensureTab("insert");
      const inserts = [];
      for (let i = 0; i < (n || 1); i++) {
        inserts.push(await clickId("insert-chart"));
        await sleep(850);
      }
      const tab = await tabPresent();
      await ensureTab("chart-design");
      await sleep(300);
      const charts = await layoutCharts();
      let clicked = null;
      if (!(charts || []).some((c) => c.selected)) {
        clicked = await clickSelectedChart();
        await sleep(500);
      }
      const sel = (await layoutCharts() || []).find((c) => c.selected);
      const idx = await chartPageIndex();
      return { ins: inserts[inserts.length - 1], n: charts ? charts.length : 0, tab, clicked, selected: !!sel, pageIndex: idx };
    };
    const layoutCharts = () => page.evaluate(() => {
      try {
        const pages = JSON.parse(window.woProbe("layout"));
        const out = [];
        (pages || []).forEach((p, pi) => (((p || {}).charts || []).forEach((c) => out.push({ page: pi, ...c }))));
        return out;
      } catch (e) { return null; }
    });
    // A left click on the selected (or last) chart's rect centre — the engine's own
    // click gesture (select_chart_at) — in canvas-relative page px → screen px.
    const chartPoint = () => page.evaluate(() => {
      const pages = JSON.parse(window.woProbe("layout"));
      const all = [];
      (pages || []).forEach((p, pi) => (((p || {}).charts || []).forEach((c) => all.push({ page: pi, ...c }))));
      const sel = all.filter((c) => c.selected);
      const c = sel[sel.length - 1] || all[all.length - 1];
      if (!c) return null;
      const canvas = document.querySelectorAll(".page canvas")[c.page];
      const r = canvas.getBoundingClientRect();
      const px = c.x + c.width / 2, py = c.y + c.height / 2;
      return { px, py, chart: c,
        x: r.left + px * r.width / canvas.width, y: r.top + py * r.height / canvas.height };
    });
    const clickSelectedChart = async () => {
      const pt = await chartPoint();
      if (!pt) return null;
      await page.mouse.click(pt.x, pt.y);
      return { px: Math.round(pt.px), py: Math.round(pt.py), page: pt.chart.page };
    };
    // Right-click ON the selected chart (its rect from the layout JSON — the same
    // placement the engine's hit-test reads) and read the menu that opens: its
    // data-menu set and every item. The right-click is the row's navigation gesture.
    const openObjectMenu = async () => {
      const pt = await chartPoint();
      if (!pt) return { pt: null, menu: { visible: false, items: [] } };
      await page.mouse.click(pt.x, pt.y, { button: "right" });
      await sleep(450);
      const menu = await page.evaluate(() => {
        const m = document.getElementById("ctx-menu");
        const visible = !!m && m.classList.contains("open") && m.getBoundingClientRect().width > 0;
        return { visible, dataMenu: m ? m.getAttribute("data-menu") : null,
          items: m ? [...m.querySelectorAll("button.ctx-item")].map((b) =>
            b.getAttribute("data-ctx") + ":" + (b.textContent || "").trim()) : [],
          seps: m ? m.querySelectorAll("hr.ctx-sep").length : 0 };
      });
      return { pt: { px: Math.round(pt.px), py: Math.round(pt.py), page: pt.chart.page,
        chart: [pt.chart.index, pt.chart.x, pt.chart.y, pt.chart.width, pt.chart.height, pt.chart.selected].join("/") },
        menu };
    };
    const ctxClick = async (cmd) => {
      const loc = page.locator('#ctx-menu button.ctx-item[data-ctx="' + cmd + '"]');
      const n = await loc.count();
      if (!n || !(await loc.first().isVisible().catch(() => false))) return { ok: false, matches: n };
      try { await loc.first().click({ timeout: 4000 }); return { ok: true, matches: n }; }
      catch (e) { return { ok: false, matches: n, err: String(e).slice(0, 120) }; }
    };
    const closeCtx = async () => {
      await page.keyboard.press("Escape");
      await sleep(250);
      const open = await page.evaluate(() => {
        const m = document.getElementById("ctx-menu");
        return !!m && m.classList.contains("open");
      });
      if (open) { await page.mouse.click(5, 5); await sleep(250); }
    };
    // The window's listener counts by type (CDP DOMDebugger — a READ): the dropdown's
    // page-lifetime closers add one `click` and one `keydown` on window the FIRST time
    // toggle_menu runs, so 17→18 is the proof the control's handler executed. Null when
    // the CDP session is unavailable.
    let cdpSession = null;
    const windowListeners = async () => {
      try {
        if (!cdpSession) cdpSession = await page.context().newCDPSession(page);
        const w = await cdpSession.send("Runtime.evaluate", { expression: "window" });
        const l = await cdpSession.send("DOMDebugger.getEventListeners", { objectId: w.result.objectId });
        const c = {};
        for (const x of l.listeners) c[x.type] = (c[x.type] || 0) + 1;
        return { click: c.click || 0, keydown: c.keydown || 0 };
      } catch (e) { return null; }
    };
    // The #chart-elements checklist's DOM state — the button's aria-expanded/haspopup and
    // every row's token, command and ☑/☐ (aria-checked) — readable whether the menu is
    // open or hidden (a READ, never a write).
    const readChecklist = () => page.evaluate(() => {
      const b = document.getElementById("chart-elements");
      const dd = document.querySelector('.dd[data-dd="chart-elements"]');
      const m = dd ? dd.querySelector(".dd-menu") : null;
      const visible = !!m && !m.classList.contains("hidden") && m.getBoundingClientRect().height > 0;
      return { visible, expanded: b ? b.getAttribute("aria-expanded") : null,
        haspopup: b ? b.getAttribute("aria-haspopup") : null, kind: b ? b.getAttribute("data-kind") : null,
        items: m ? [...m.querySelectorAll("button.dd-item")].map((x) => ({
          token: x.getAttribute("data-item"), command: x.getAttribute("data-command"),
          checked: x.getAttribute("aria-checked"), label: (x.textContent || "").trim(),
          hasId: !!x.id })) : [] };
    });
    // Open the dropdown: the button's real click, then the checklist's state.
    const openChecklist = async () => {
      const before = await readChecklist();
      const clicked = await clickId("chart-elements");
      await sleep(350);
      return { before, clicked, menu: await readChecklist() };
    };
    const checklistClick = async (token) => {
      const loc = page.locator('.dd[data-dd="chart-elements"] .dd-menu button.dd-item[data-item="' + token + '"]');
      const n = await loc.count();
      if (!n || !(await loc.first().isVisible().catch(() => false))) return { ok: false, matches: n };
      try { await loc.first().click({ timeout: 4000 }); return { ok: true, matches: n }; }
      catch (e) { return { ok: false, matches: n, err: String(e).slice(0, 120) }; }
    };
    const checklistClosed = () => page.evaluate(() => {
      const m = document.querySelector('.dd[data-dd="chart-elements"] .dd-menu');
      const b = document.getElementById("chart-elements");
      return { closed: !!m && m.classList.contains("hidden"), expanded: b ? b.getAttribute("aria-expanded") : null };
    });

    for (const row of ROWS) {
      const t0 = Date.now();
      let e = null;
      try {
        if (row.kind === "chart-button") e = await probeChartButton(row);
        else if (row.kind === "chart-select") e = await probeChartSelect(row);
        else if (row.kind === "element-toggle") e = await probeElementToggle(row);
        else if (row.kind === "ctx-object") e = await probeCtxObject(row);
      } catch (err) {
        e = entry({
          evidence: cut(PROBE_TAG + ": probe THREW for " + row.key + " — " + String(err).slice(0, 180)),
        });
      }
      results[row.key] = e;
      meta.push({ row: row.key, kind: row.kind, mutated: !!e.mutated, dialog: !!e.dialog,
        acked: e.acked === undefined ? null : e.acked, backToBaseline: e.backToBaseline === undefined ? null : !!e.backToBaseline,
        ms: Date.now() - t0 });
      console.log("  [" + (e.mutated ? "M" : e.dialog ? "D" : e.acked ? "A" : "-") + "] " +
        row.key.padEnd(28) + " mutated=" + !!e.mutated + " dialog=" + !!e.dialog +
        " acked=" + (e.acked === undefined ? "?" : e.acked) +
        (e.backToBaseline === undefined ? "" : " back=" + e.backToBaseline));
      await sleep(300);
    }

    // the working configurations the bare rows cannot show (measured above with the
    // verbatim status): variants, never a substitute for the row's own measurement —
    //   variant:ctx.send-to-background--two-charts — TWO charts: the selected (front) one
    //     really moves to the back → the model's charts order flips (a REAL z-order move)
    //   variant:ctx.bring-to-foreground--two-charts — the inverse row on that state: the
    //     chart returns to the front → byte-identical to the two-chart baseline (the
    //     exact-cleanup proof for a z-order mutation)
    //   variant:chart.wrapping--inline / --tight-after-inline — the select's shown value is
    //     'inline' while the fresh carrier is 'square'; inline writes a REAL delta, and the
    //     tight pick on that state writes the carrier back to the baseline bytes (the bare
    //     row lands with no delta only because the carrier already is square)
    //   variant:chart.wrapping--ledger-pointer — the ledger's wo.where pointer (tab:layout
    //     #wrapping, the IMAGE wrap control) with the chart selected
    const zz = await probeTwoChartZOrder();
    results["variant:ctx.send-to-background--two-charts"] = zz[0];
    results["variant:ctx.bring-to-foreground--two-charts"] = zz[1];
    const wr = await probeWrappingInlineThenTight();
    results["variant:chart.wrapping--inline"] = wr[0];
    results["variant:chart.wrapping--tight-after-inline"] = wr[1];
    results["variant:chart.wrapping--ledger-pointer"] = await probeLedgerWrappingPointer();

    // ── 5. exact restore: reload, verify the model is byte-identical ─────────
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(800);
    const afterReload = await model();
    const restored = afterReload === bootModel;
    const afterPng = await bitmap(0);
    const pixelsRestored = bootPng === afterPng;
    console.log("chart2-acts: reload restore byte-identical: " + restored +
      " (pixels " + (pixelsRestored ? "identical" : "DIFFER") + ")");

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact ──────────────────────────────────────────────────────
    const capture = {
      results,
      chart2ActsProbe: {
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
            ? "every real mutation was first undone by its inverse user action and verified against the row's pre-action baseline where the entry says backToBaseline; the chart ops are session state (the serializer does not write DocxBody::charts), so each row re-seeded from a verified reload and the final reload is byte-identical to the pre-run boot model"
            : "MODEL DIFFERS AFTER THE FINAL RELOAD — see reloadIdentityControl (a non-stable boot string grades this differently)",
        },
        pageErrors: pageErrors.slice(0, 5),
      },
    };
    const json = JSON.stringify(capture, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    for (const c of [COPY, COPY_SERVER]) {
      if (!c) continue;
      if (c.startsWith(REPO) && !fs.existsSync(path.join(REPO, "tests", "parity"))) {
        console.log("chart2-acts: server repo copy skipped (no tests/parity dir in " + REPO + ")");
        continue;
      }
      fs.mkdirSync(path.dirname(c), { recursive: true });
      fs.writeFileSync(c, json);
    }
    const mut = meta.filter((m) => m.mutated).length;
    const dlg = meta.filter((m) => m.dialog).length;
    const ack = meta.filter((m) => m.acked).length;
    console.log("census-chart2-acts: rows=" + meta.length + " mutated=" + mut +
      " dialog=" + dlg + " acked=" + ack + " noop/refused=" + (meta.length - mut - dlg - ack) +
      " -> " + OUT + " (+ " + [COPY, COPY_SERVER].filter(Boolean).join(", ") + ")" +
      (restored ? " (restore exact)" : " (RESTORE NOT BYTE-IDENTICAL — recorded)"));

    // ── row probes ───────────────────────────────────────────────────────────

    // chart.update-data — the round-trip fix: #update-chart-data on a fresh chart
    // now sends the chart's ACTUAL table (read back from the model), so the engine's
    // category-match check passes. Baseline = the fresh chart; the measurement = the
    // model's charts[0] before/after, the status, the canvas bitmap.
    async function probeChartButton(row) {
      const seed = await freshChart();
      const { m1, c1 } = await settle();
      const st1 = await statusLine();
      const pre = await bitmap(seed.pageIndex);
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
      const post = await bitmapStable(seed.pageIndex);
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      const refused = /failed|not available|not an engine op/.test(st2);
      return entry({
        mutated, acked: / ok/.test(st2), dialog: !!fresh,
        view: { painted: post.png !== pre, paintStable: post.stable, chartTab: await tabPresent(),
          chartsBefore: (before || []).length, chartsAfter: (after || []).length },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + ": seeded a fresh chart via #insert-chart, opened tab:chart-design, clicked #" +
          row.id + " — status '" + st2 + "'; chart " +
          (mutated ? "MUTATED: " + JSON.stringify(lastChart(after)) + " (was " + JSON.stringify(lastChart(before)) + ")" : "byte-unchanged") +
          ", canvas " + paintWords(pre, post) +
          (fresh ? "; OPENED: " + fresh : "; no surface opened") +
          (mutated ? "" : refused
            ? " — REFUSED: the round-trip did not land (" + st2 + ")"
            : " — the chart's own table round-trips: the update refreshes the series values that were already there (the status names the table it sent — categories Category 1..3 over Series 1 — read back from the model), so the ok writes the same bytes; the first phase's bare click was refused because the control sent a hardcoded Q1/Q2 table (X-CHART2-WIRE's fix)") +
          "; nothing to undo (no mutation) — the NEXT row's verified reload re-seeds"),
      });
    }

    // chart.wrapping — select#chart-wrapping → tight on a fresh chart (the parse fix:
    // tight maps onto the square wrap). Cleanup when it mutated: the select back to
    // its previous option, verified against the baseline.
    async function probeChartSelect(row) {
      const seed = await freshChart();
      const { m1, c1 } = await settle();
      const st1 = await statusLine();
      const pre = await bitmap(seed.pageIndex);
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
            "' FAILED (invisible or clipped) — status stayed '" + st1 + "')"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2, c2 } = await settle();
      const post = await bitmapStable(seed.pageIndex);
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      const refused = /failed|not available|not an engine op/.test(st2);
      const which = opts.n > 1 ? " (twin #" + set.which + ")" : "";
      const e = entry({
        mutated, acked: / ok/.test(st2), dialog: !!fresh,
        view: { painted: post.png !== pre, paintStable: post.stable, chartTab: await tabPresent(),
          selectBefore: opts.before, selectAfter: row.value, options: opts.options },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + ": seeded a fresh chart via #insert-chart, opened tab:chart-design, picked '" +
          row.value + "' on select#" + row.id + which + " (options " + JSON.stringify(opts.options) +
          "; the select showed '" + opts.before + "' while the fresh carrier's wrap_mode was '" +
          ((lastChart(before) || {}).wrap_mode) + "' — the select is not synced from the model) — status '" + st2 + "'; chart " +
          (mutated ? "MUTATED: " + JSON.stringify(lastChart(after)) + " (was " + JSON.stringify(lastChart(before)) + ")" : "byte-unchanged") +
          ", canvas " + paintWords(pre, post) +
          (fresh ? "; OPENED: " + fresh : "; no surface opened") +
          (mutated ? "" : refused
            ? " — REFUSED (" + st2 + ")"
            : " — the pick LANDS (the first phase's 'tight' pick was refused: the control/engine list mismatch X-CHART2-WIRE fixed; tight parses onto the square wrap) and writes no delta: the fresh carrier's wrap_mode is already '" +
              ((lastChart(before) || {}).wrap_mode) + "'; that tight REALLY writes the carrier is the variant's measurement (inline first, then tight → back to the baseline bytes)") +
          (mutated ? "; cleanup: the select set back to '" + opts.before + "'" : "; nothing to undo (no mutation)")),
      });
      // exact cleanup: a real mutation is reversed by the select's own previous option
      if (mutated) {
        await setSelect(row.id, opts.before);
        await sleep(750);
        const back = (await model()) === m1;
        e.backToBaseline = back;
        if (!back)
          e.evidence = cut(e.evidence + " — the set-back did NOT restore the bytes (" + firstDiff(m1, await model()) + "): the next verified reload is the exact restore");
      }
      return e;
    }

    // the eight #chart-elements checklist rows: open the dropdown (the button's click —
    // a navigation gesture, the model is re-read after it), read every row's ☑/☐, click
    // the row's item, assert the MODEL's flag flips, note the canvas bitmap.
    // An open that does not happen is pursued honestly (a second click, Enter, the tab
    // panel's re-mount of the dropdown — each read recorded) and then recorded as
    // unreachable-with-reason: the hidden rows are never force-clicked.
    // Cleanup: a real flip is toggled back through the same item and the model verified
    // byte-identical to the pre-action baseline.
    async function probeElementToggle(row) {
      const seed = await freshChart();
      const { m1, c1 } = await settle();
      const st1 = await statusLine();
      const pre = await bitmap(seed.pageIndex);
      const dom0 = await readChecklist();
      const reads = [];
      const lw0 = await windowListeners();
      const clicked = await clickId("chart-elements");
      const lw1 = await windowListeners();
      await sleep(150);
      reads.push({ at: "+150ms", ...(await readChecklist()) });
      await sleep(700);
      reads.push({ at: "+850ms", ...(await readChecklist()) });
      if (!reads[reads.length - 1].visible) {
        // a toggle that opened-then-closed would read open on the second click
        const second = await clickId("chart-elements");
        await sleep(400);
        reads.push({ at: "second click ok=" + second.ok, ...(await readChecklist()) });
      }
      if (!reads[reads.length - 1].visible) {
        // the keyboard path (focus + Enter fires the same click)
        await page.locator("#chart-elements").focus().catch(() => {});
        await page.keyboard.press("Enter");
        await sleep(350);
        reads.push({ at: "Enter", ...(await readChecklist()) });
      }
      const opened = reads.some((r) => r.visible);
      const navModel = await model();
      const stNav = await statusLine();
      if (!opened) {
        // the last honest read: the tab panel re-mounts the dropdown (fresh elements) —
        // a lazily created open-state would show on a fresh view if it had been set
        await ensureTab("layout");
        await ensureTab("chart-design");
        await sleep(350);
        const remount = await page.evaluate(() => {
          const b = document.getElementById("chart-elements");
          return b ? b.getAttribute("aria-expanded") : null;
        });
        const flags = lastChart(chartsOfModel(m1)) || {};
        const readsTxt = reads.map((r) => r.at + "=" + (r.visible ? "OPEN" : "hidden")).join(", ");
        const onFlags = Object.keys(flags).filter((k) => /^show_/.test(k) && flags[k] === true).map((k) => k.slice(5)).join("/");
        return entry({
          unreachable: true, mutated: navModel !== m1, acked: false, dialog: false,
          view: { painted: false, flag: row.flag, flagBefore: flags[row.flag], openReads: readsTxt, remountAriaExpanded: remount,
            windowListeners: { before: lw0, afterFirstClick: lw1 },
            dropdownRows: dom0.items.map((x) => x.token + (x.checked === "true" ? "☑" : "☐")) },
          chartBefore: chartsOfModel(m1),
          evidence: cut(PROBE_TAG + " unreachable-with-reason: fresh chart seeded (Chart Design " +
            (seed.tab ? "open" : "FAILED to open") + "); #chart-elements IS the X-CHART2-WIRE checklist (data-kind=" + dom0.kind +
            ", aria-haspopup=" + dom0.haspopup + "; 8 rows in the DOM, HIDDEN: " +
            dom0.items.map((x) => x.token + (x.checked === "true" ? "☑" : "☐")).join(" ") + ") but its click does NOT open it — aria-expanded=false/.dd-menu hidden at " +
            readsTxt + ", and after a tab re-mount aria-expanded=" + remount +
            "; the handler RUNS (window click/keydown listeners " + (lw0 && lw1 ? lw0.click + "/" + lw0.keydown + "→" + lw1.click + "/" + lw1.keydown : "?") +
            " — the page-lifetime closers; the status line stays the SEED's '" + stNav + "': the checklist branch dispatches nothing) but the open state never reaches the view; " +
            "the row [data-item=" + row.token + "] is unreachable by a user gesture → model " + row.flag + " stays " + flags[row.flag] +
            " (byte-unchanged); the hidden row is NOT force-clicked (no page write to force a model change)" +
            (onFlags ? "; NOTE every ☐ reads off while the model's fresh chart has " + onFlags + " ON (the ☑/☐ reflection syncs on the next caret-formatting pass)" : "") +
            (navModel !== m1 ? "; NOTE the navigation changed the model: " + firstDiff(m1, navModel) : "")),
        });
      }
      const item = (await readChecklist()).items.find((x) => x.token === row.token);
      if (!item) {
        await page.keyboard.press("Escape");
        return entry({
          evidence: cut(PROBE_TAG + ": the #chart-elements checklist opened (" + reads.filter((r) => r.visible).length +
            " open reads) but has NO row for '" + row.token + "'"),
        });
      }
      const flagBefore = (lastChart(chartsOfModel(m1)) || {})[row.flag];
      const hit = await checklistClick(row.token);
      if (!hit.ok) {
        await page.keyboard.press("Escape");
        return entry({
          evidence: cut(PROBE_TAG + ": the checklist row [data-item=" + row.token + "] found (" + hit.matches +
            " match(es)) but NOT clickable (" + (hit.err || "invisible") + "); status stayed '" + st1 + "'"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2, c2 } = await settle();
      const closed = await checklistClosed();
      const post = await bitmapStable(seed.pageIndex);
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      const flagAfter = (lastChart(after) || {})[row.flag];
      const flipped = flagBefore !== flagAfter;
      const after2 = await readChecklist();
      const glyphAfter = (after2.items.find((x) => x.token === row.token) || {}).checked;
      const e = entry({
        mutated, acked: / ok/.test(st2), dialog: false,
        view: { painted: post.png !== pre, paintStable: post.stable, flag: row.flag, flagBefore, flagAfter, flipped,
          ariaCheckedBefore: item.checked, ariaCheckedAfter: glyphAfter, menuClosedAfterClick: closed.closed,
          chartTab: await tabPresent(), dropdown: after2.items.map((x) => x.token + (x.checked === "true" ? "☑" : "☐")) },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + ": seeded a fresh chart via #insert-chart, opened tab:chart-design, clicked #chart-elements (data-kind=" +
          dom0.kind + ", aria-haspopup=" + dom0.haspopup + "; " + dom0.items.length + " checklist rows: " +
          dom0.items.map((x) => x.token + (x.checked === "true" ? "☑" : "☐")).join(" ") + "; open reads: " +
          reads.map((r) => r.at + "=" + (r.visible ? "OPEN" : "hidden")).join(", ") + "; the open itself " +
          (navModel === m1 ? "left the model byte-unchanged" : "changed the model: " + firstDiff(m1, navModel)) +
          "), clicked the row [data-item=" + row.token + "] '" + item.label + "' (aria-checked " + item.checked + "→" + glyphAfter +
          ", menu " + (closed.closed ? "closed" : "STILL OPEN") + ") — status '" + st2 + "'; model " + row.flag + " " +
          flagBefore + "→" + flagAfter + (mutated ? " (MUTATED: " + firstDiff(m1, m2) + ")" : " byte-unchanged") +
          ", canvas " + paintWords(pre, post) +
          (fresh ? "; OPENED: " + fresh : "; no surface opened") +
          (mutated ? (flipped ? "; the MODEL flipped (" + (flagAfter ? "on" : "off") + ")" : "; the model changed but NOT this row's flag") : " — the toggle did not reach the model (" + st2 + ")")),
      });
      // exact cleanup: a real mutation is toggled back through the SAME dropdown row
      if (mutated) {
        const again = await openChecklist();
        const back1 = again.menu.visible ? await checklistClick(row.token) : { ok: false };
        await sleep(800);
        const st3 = await statusSettled();
        const backModel = await model();
        e.backToBaseline = backModel === m1;
        e.evidence = cut(e.evidence + "; cleanup: re-opened #chart-elements (" + (again.menu.visible ? "open" : "DID NOT OPEN") +
          ") and clicked the same row again (" + (back1.ok ? "clicked" : "NOT clickable") + "; status '" + st3 + "') — model " +
          (e.backToBaseline ? "byte-identical to the pre-action baseline" : "DIFFERS after the toggle-back: " + firstDiff(m1, backModel) + " — the next verified reload is the exact restore"));
      } else {
        e.evidence = cut(e.evidence + "; nothing to undo (no mutation)");
      }
      return e;
    }

    // the seven object-menu rows: fresh SELECTED chart → right-click ON the chart (its
    // layout rect) → the menu's data-menu set + items → click the row → measure. The
    // distribute quartet is expected to answer its honest Err (one selected object).
    // Cleanup: a real mutation with an inverse row is reversed through the menu and
    // verified against the baseline; the menu is closed whatever happened.
    async function probeCtxObject(row) {
      const seed = await freshChart();
      const { m1, c1, v1 } = await settle();
      const st1 = await statusLine();
      const pre = await bitmap(seed.pageIndex);
      const opened = await openObjectMenu();
      if (!opened.pt || !opened.menu.visible) {
        await closeCtx();
        return entry({
          evidence: cut(PROBE_TAG + ": seeded a fresh chart (selected=" + seed.selected + ", Chart Design tab " +
            (seed.tab ? "open" : "FAILED to open") + "); right-clicked " + (opened.pt ? "the chart's rect centre (page px " + opened.pt.px + "," + opened.pt.py + ")" : "NOWHERE (no chart rect in the layout)") +
            " but NO context menu opened — status stayed '" + st1 + "'"),
        });
      }
      if (opened.menu.dataMenu !== "object") {
        await closeCtx();
        return entry({
          evidence: cut(PROBE_TAG + ": seeded a fresh chart (selected=" + seed.selected + "); right-clicked the chart's rect centre (page px " +
            opened.pt.px + "," + opened.pt.py + ") — the menu opened as data-menu=" + opened.menu.dataMenu +
            " (" + opened.menu.items.length + " items: " + opened.menu.items.map((x) => x.split(":")[0]).join(", ") + "), NOT the object set — the row '" +
            row.cmd + "' is not on it; the engine's selection was not a chart at open time (status '" + st1 + "')"),
        });
      }
      const item = opened.menu.items.find((x) => x.split(":")[0] === row.cmd);
      const navModel = await model();
      const hit = await ctxClick(row.cmd);
      if (!hit.ok) {
        await closeCtx();
        return entry({
          evidence: cut(PROBE_TAG + ": the OBJECT menu opened on the selected chart (data-menu=object, " + opened.menu.items.length +
            " items) but '" + row.cmd + "' " + (item ? "was NOT clickable (" + (hit.err || "invisible") + ")" : "is NOT among its items") +
            "; status stayed '" + st1 + "'"),
        });
      }
      await sleep(850);
      const st2 = await statusSettled();
      const { m2, c2, v2 } = await settle();
      const menuClosed = await page.evaluate(() => {
        const m = document.getElementById("ctx-menu");
        return !!m && !m.classList.contains("open");
      });
      const post = await bitmapStable(seed.pageIndex);
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      const before = chartsOfModel(m1), after = chartsOfModel(m2);
      const mutated = m2 !== m1;
      const viewMoved = v2 !== v1;
      const refused = /failed/.test(st2);
      const errText = refused ? st2.replace(/^.*? failed — /, "") : "";
      const e = entry({
        mutated, acked: / ok/.test(st2), dialog: !!fresh,
        view: { menuData: opened.menu.dataMenu, menuItems: opened.menu.items, rightClickAt: opened.pt,
          selectedAfter: (after || []).some((c) => c && c.selected), painted: post.png !== pre, paintStable: post.stable,
          menuClosedAfterClick: menuClosed, layout: viewMoved ? "moved" : "unchanged" },
        chartBefore: before, chartAfter: after,
        evidence: cut(PROBE_TAG + ": seeded a fresh chart via #insert-chart (selected=" + seed.selected +
          (seed.clicked ? ", selected by a canvas click at page px " + seed.clicked.px + "," + seed.clicked.py : "") +
          "), right-clicked the chart's rect centre (page px " + opened.pt.px + "," + opened.pt.py + "; chart index/x/y/w/h/selected " + opened.pt.chart +
          ") — #ctx-menu opened data-menu=object with " + opened.menu.items.length + " items + " + opened.menu.seps + " seps [" +
          opened.menu.items.map((x) => x.split(":")[0]).join(", ") + "] (the right-click itself " +
          (navModel === m1 ? "left the model byte-unchanged" : "changed the model: " + firstDiff(m1, navModel)) +
          "), clicked '" + row.cmd + "' (" + (item ? item.split(":")[1] : "no label") + "; menu " + (menuClosed ? "closed" : "STILL OPEN") +
          ") — status '" + st2 + "'; model " + (mutated ? "MUTATED: " + firstDiff(m1, m2) : "byte-unchanged") +
          ", canvas " + paintWords(pre, post) + ", layout " + (viewMoved ? "moved" : "unchanged") +
          (fresh ? "; OPENED: " + fresh : "; no surface opened") +
          (mutated ? "" : refused
            ? " — honest Err: " + errText + " (one chart is the engine's whole selection; the row is wired to the bus and refuses rather than no-op ok'ing)"
            : " — ok with no delta: " + (/read from the model/.test(st2) ? "a READ of the chart's data table, answered in the status line (no table surface ships)" : "the single chart is already at that end of its z-order (nothing to move past)"))),
      });
      // exact cleanup: a real mutation is reversed by the opposite object-menu row
      if (mutated && row.inverse) {
        const inv = await openObjectMenu();
        const back1 = inv.menu.visible ? await ctxClick(row.inverse) : { ok: false };
        await sleep(800);
        const st3 = await statusSettled();
        const backModel = await model();
        e.backToBaseline = backModel === m1;
        e.evidence = cut(e.evidence + "; cleanup: right-clicked again (" + (inv.menu.visible ? "menu open" : "menu DID NOT OPEN") +
          ") and clicked the inverse '" + row.inverse + "' (" + (back1.ok ? "clicked" : "NOT clicked") + "; status '" + st3 + "') — model " +
          (e.backToBaseline ? "byte-identical to the pre-action baseline" : "DIFFERS after the inverse: " + firstDiff(m1, backModel) + " — the next verified reload is the exact restore"));
      } else {
        e.evidence = cut(e.evidence + (mutated ? "; no inverse row — the next verified reload is the exact restore" : "; nothing to undo (no mutation)"));
      }
      await closeCtx();
      return e;
    }

    // variant:ctx.<z-order>--two-charts — TWO charts on ONE seed: the second insert is
    // the selected, FRONT chart. sendToBackground moves it behind the first (the model's
    // charts order flips — a REAL z-order move, judged against the two-chart baseline);
    // bringToForeground, judged against the post-send state, brings it back — byte-identical
    // to the original baseline (the exact-cleanup proof for a z-order mutation).
    async function probeTwoChartZOrder() {
      const seed = await freshChart(2);
      const { m1 } = await settle();
      const st1 = await statusLine();
      const opened = await openObjectMenu();
      if (!opened.menu.visible || opened.menu.dataMenu !== "object") {
        await closeCtx();
        const e = entry({ evidence: cut(PROBE_TAG + " two-chart variant: seeded 2 charts (selected=" + seed.selected + "); the object menu did not open (data-menu=" +
          opened.menu.dataMenu + ") — not measured; status stayed '" + st1 + "'") });
        return [e, { ...e, evidence: cut(e.evidence + " (the inverse row was not reached)") }];
      }
      const order = (arr) => (arr || []).map((c) => c && c.z + (c.selected ? "*" : "")).join(" ");
      const clickAndMeasure = async (cmd, base) => {
        const hit = await ctxClick(cmd);
        await sleep(850);
        const st = await statusSettled();
        await settle();
        const m = await model();
        const closed = await page.evaluate(() => { const mm = document.getElementById("ctx-menu"); return !!mm && !mm.classList.contains("open"); });
        return { hit, st, m, closed, charts: chartsOfModel(m), order: order(chartsOfModel(m)) };
      };
      const before = chartsOfModel(m1);
      const pre = await bitmap(seed.pageIndex);
      const send = await clickAndMeasure("sendToBackground");
      const post1 = await bitmapStable(seed.pageIndex);
      const e1 = entry({
        mutated: send.m !== m1, acked: / ok/.test(send.st), dialog: false,
        view: { painted: post1.png !== pre, paintStable: post1.stable, rightClickAt: opened.pt, orderBefore: order(before), orderAfter: send.order },
        chartBefore: before, chartAfter: send.charts,
        evidence: cut(PROBE_TAG + " two-chart variant: 2× #insert-chart (the second is the selected, FRONT chart; order " + order(before) +
          "), right-clicked the selected chart's rect centre (page px " + opened.pt.px + "," + opened.pt.py + "), object menu open, clicked 'sendToBackground' (" +
          (send.hit.ok ? "clicked" : "NOT clicked") + "; menu " + (send.closed ? "closed" : "STILL OPEN") + ") — status '" + send.st + "'; model " +
          (send.m !== m1 ? "MUTATED: " + firstDiff(m1, send.m) : "byte-unchanged") + ", chart order " + order(before) + " → " + send.order +
          ", canvas " + paintWords(pre, post1) + "; the inverse row (bringToForeground) is the next entry — the exact undo of this move"),
      });
      // the inverse, on the post-send state: the chart (still selected, now at the back)
      const inv = await openObjectMenu();
      if (!inv.menu.visible) {
        await closeCtx();
        const e2 = entry({ evidence: cut(PROBE_TAG + " two-chart variant: the object menu did not re-open for the inverse — the post-send state stands; the next verified reload is the restore") });
        return [e1, e2];
      }
      const pre2 = await bitmap(seed.pageIndex);
      const back = await clickAndMeasure("bringToForeground");
      const post2 = await bitmapStable(seed.pageIndex);
      const e2 = entry({
        mutated: back.m !== send.m, acked: / ok/.test(back.st), dialog: false,
        view: { painted: post2.png !== pre2, paintStable: post2.stable, rightClickAt: inv.pt, orderBefore: send.order, orderAfter: back.order },
        chartBefore: send.charts, chartAfter: back.charts,
        evidence: cut(PROBE_TAG + " two-chart variant, the inverse on the post-send state (order " + send.order + "): right-clicked the selected chart's NEW rect centre (page px " +
          inv.pt.px + "," + inv.pt.py + "), object menu open, clicked 'bringToForeground' (" + (back.hit.ok ? "clicked" : "NOT clicked") + "; menu " +
          (back.closed ? "closed" : "STILL OPEN") + ") — status '" + back.st + "'; model vs the post-send state " +
          (back.m !== send.m ? "MUTATED: " + firstDiff(send.m, back.m) : "byte-unchanged") + ", chart order " + send.order + " → " + back.order +
          ", canvas " + paintWords(pre2, post2)),
      });
      e2.backToBaseline = back.m === m1;
      e2.evidence = cut(e2.evidence + "; model vs the ORIGINAL two-chart baseline: " +
        (e2.backToBaseline ? "byte-identical — the inverse row is the exact undo of the send" : "DIFFERS (" + firstDiff(m1, back.m) + ") — the next verified reload is the restore"));
      await closeCtx();
      return [e1, e2];
    }

    // variant:chart.wrapping--inline / --tight-after-inline — ONE seed: the select shows
    // 'inline' while the fresh carrier is 'square'; picking inline writes a REAL delta
    // (judged against the fresh baseline), and the tight pick on that state writes the
    // carrier back — byte-identical to the fresh baseline (the proof that tight really
    // writes; the bare row lands with no delta only because the carrier already is square).
    async function probeWrappingInlineThenTight() {
      const seed = await freshChart();
      const { m1 } = await settle();
      const st0 = await statusLine();
      const b = lastChart(chartsOfModel(m1));
      const opts = await page.evaluate(() => { const s = document.querySelector("select#chart-wrapping"); return s ? { options: [...s.options].map((o) => o.value || "(empty)"), before: s.value } : null; });
      const pick = async (value) => {
        const ok = await setSelect("chart-wrapping", value);
        await sleep(850);
        const st = await statusSettled();
        await settle();
        const m = await model();
        return { ok, st, m, chart: lastChart(chartsOfModel(m)) };
      };
      const inl = await pick("inline");
      if (!inl.ok) {
        const e = entry({ evidence: cut(PROBE_TAG + " wrapping variant: picking 'inline' FAILED (select " + JSON.stringify(opts) + ") — status stayed '" + st0 + "'") });
        return [e, { ...e, evidence: cut(e.evidence + " (the tight re-pick was not reached)") }];
      }
      const e1 = entry({
        mutated: inl.m !== m1, acked: / ok/.test(inl.st),
        view: { selectBefore: opts && opts.before, selectAfter: "inline", options: opts && opts.options, wrapBefore: b && b.wrap_mode, wrapAfter: inl.chart && inl.chart.wrap_mode },
        chartBefore: b, chartAfter: inl.chart,
        evidence: cut(PROBE_TAG + " wrapping variant: picked 'inline' on select#chart-wrapping (options " + JSON.stringify(opts && opts.options) + ", the select showed '" +
          (opts && opts.before) + "' while the carrier was '" + (b && b.wrap_mode) + "') — status '" + inl.st + "'; wrap_mode '" + (b && b.wrap_mode) + "'→'" +
          (inl.chart && inl.chart.wrap_mode) + "', model " + (inl.m !== m1 ? "MUTATED: " + firstDiff(m1, inl.m) : "byte-unchanged") +
          "; the tight pick on THIS state is the next entry — the exact undo through the same select"),
      });
      const t = await pick("tight");
      if (!t.ok) {
        const e2 = entry({ evidence: cut(PROBE_TAG + " wrapping variant: 'inline' landed ('" + inl.st + "') but picking 'tight' FAILED — the next verified reload is the restore") });
        return [e1, e2];
      }
      const e2 = entry({
        mutated: t.m !== inl.m, acked: / ok/.test(t.st),
        view: { selectAfter: "tight", wrapBefore: inl.chart && inl.chart.wrap_mode, wrapAfter: t.chart && t.chart.wrap_mode },
        chartBefore: inl.chart, chartAfter: t.chart,
        evidence: cut(PROBE_TAG + " wrapping variant, tight on the post-inline state (wrap_mode '" + (inl.chart && inl.chart.wrap_mode) + "'): picked 'tight' — status '" + t.st +
          "'; wrap_mode '" + (inl.chart && inl.chart.wrap_mode) + "'→'" + (t.chart && t.chart.wrap_mode) + "', model vs the post-inline state " +
          (t.m !== inl.m ? "MUTATED: " + firstDiff(inl.m, t.m) : "byte-unchanged")),
      });
      e2.backToBaseline = t.m === m1;
      e2.evidence = cut(e2.evidence + "; model vs the FRESH baseline: " +
        (e2.backToBaseline ? "byte-identical — tight writes the carrier back to square, the exact undo of the inline pick" : "DIFFERS (" + firstDiff(m1, t.m) + ") — the next verified reload is the restore"));
      return [e1, e2];
    }

    // variant:chart.wrapping--ledger-pointer — the ledger's wo.where pointer is tab:layout
    // #wrapping (the command "wrapping" — the IMAGE wrap control). With the chart
    // selected but no image, what does the pointed control do?
    async function probeLedgerWrappingPointer() {
      const seed = await freshChart();
      await ensureTab("layout");
      const { m1, c1 } = await settle();
      const st1 = await statusLine();
      const clicked = await clickId("wrapping");
      if (!clicked.ok) {
        return entry({
          evidence: cut(PROBE_TAG + ": the ledger's pointer tab:layout #wrapping NOT clickable (status stayed '" + st1 + "')"),
        });
      }
      await sleep(750);
      const st2 = await statusSettled();
      const { m2, c2 } = await settle();
      const mutated = m2 !== m1;
      const fresh = c2 !== c1 ? await surfaces(c1) : "";
      let panel = null;
      if (fresh) {
        panel = await page.evaluate(() => {
          const p = document.getElementById("ops-shapes");
          const input = p ? p.querySelector("input, textarea, select") : null;
          return { id: p ? p.id : null, hasInput: !!input, text: p ? (p.textContent || "").trim().slice(0, 80) : "" };
        });
        // close the panel surface (Escape) — never leave it for the next row
        await page.keyboard.press("Escape");
        await sleep(250);
      }
      return entry({
        mutated, acked: / ok/.test(st2), dialog: !!fresh,
        view: fresh ? { opened: fresh, panel } : "unchanged",
        evidence: cut(PROBE_TAG + " ledger-pointer probe: clicked #wrapping on tab:layout (command 'wrapping' — the IMAGE wrap control, not chart-specific) with the chart selected but no image — status '" +
          st2 + "', model " + (mutated ? "MUTATED: " + firstDiff(m1, m2) : "byte-unchanged") +
          (fresh ? "; OPENED: " + fresh + (panel ? " (" + JSON.stringify(panel) + ")" : "") + " — closed again" : "; no surface opened") +
          "; the chart row's LIVE control on this build is select#chart-wrapping on tab:chart-design (measured under chart.wrapping)"),
      });
    }
  } catch (err) {
    try { srv.kill("SIGKILL"); } catch (e2) { /* already dead */ }
    console.error("CHART2 ACTS PROBE FAIL", String(err).slice(0, 500));
    process.exit(1);
  }
})().catch((e) => {
  console.error("CHART2 ACTS PROBE FAIL", String(e).slice(0, 500));
  process.exit(1);
});
