#!/usr/bin/env node
/**
 * census-chart3-acts.cjs — the chart cluster's THIRD acts phase (X-CHART3-PROBE): the
 * browser proof the chart SURVIVES the save→reload. Sibling of census-chart2-acts.cjs
 * (the proven interface this file copies: env WO_SERVER_REPO / OUT / WO_CHART3_ACTS_COPY /
 * WO_CHART3_ACTS_SKIP_BUILD=1 to reuse dist / WO_CHART3_ACTS_PORT — never a pinned one by
 * default) and of census-chart-acts.cjs. The X-CHART2 lesson drives it: 380 cargo tests
 * were green while the Chart Elements checklist was dead in the DOM — only a live-DOM
 * repro is UI truth. X-CHART3-WIRE just built the two persistence legs in wo-ooxml
 * (server-leptos-port @ b0c1a74b8):
 *   * SERIALIZE — DocxBody::charts → word/charts/chartN.xml (+ graphicFrame drawing in
 *     document.xml, the drawingml.chart+xml Override, the chart rel), on `Doc::to_docx`
 *     — the exact serialization `saveFileDocx` runs;
 *   * PARSE — word/charts/chartN.xml → DocxBody::charts in document order, the engine
 *     model seeded on load (?doc= boot → Doc::open → create_document → parse).
 *
 * THE ROWS: all 19 chart ledger rows (census/ledger/ledger.json `chart.*`), each measured
 * through the persistence cycle: boot ?doc=rich-fixture.docx → the house boot sequence
 * (#status ^(ready|engine) → woSetEditMode(true) → #tab-insert → #insert-chart →
 * #tab-chart-design) → the row's mutation through the app's OWN controls (the eight
 * element flags through #chart-elements' .dd-item dispatches, wrapping through
 * select#chart-wrapping, the type/size selects, the 3-D rotation and advanced-settings
 * buttons, update/edit-data through the chart's own table) → SAVE → judge.
 *
 * THE SAVE (probed, not assumed — two facts this build measures about the gesture the task
 * names): `saveFileDocx` has NO page gesture — the ribbon spec's command register carries no
 * saveFileDocx on any control (only saveFile = the ODT lane, the wire's named deferral), and
 * standalone (no docserver session) the owned arm hands its bytes to no download (file.rs
 * `save_file`: "saveFile ok (local — no docserver session)"). So the probe takes the bytes out
 * through the app's OWN module: index.html does `import init, * as bindings from '/<js>'`; the
 * probe imports that SAME (cached) module and calls its exported `serialize_document(handle)` —
 * the exact wasm export `Doc::to_docx` runs inside saveFileDocx's arm. A pure READ of the live
 * handle (proven per row: the canvas bitmap is identical across it); the handle is DISCOVERED
 * (dump_model(h) matched byte-identical against woProbe('model')), never assumed.
 *
 * THE CYCLE per row: SAVE → the bytes land in dist/wo-chart3-saved-<row>.docx (a name the probe
 * controls) → UNZIP check of the saved package (word/charts/chart1.xml present? its c:ser /
 * c:val counts vs the live model; the chart rel; the drawingml.chart+xml Override; the
 * <c:chart r:id> drawing in document.xml) → RELOAD = the app boots ?doc=<saved> through its
 * own ?doc= path (the parse leg) → woProbe('model') charts[0] + the canvas bitmap compared to
 * the pre-save state. No write into the page anywhere: every mutation rides the app's controls.
 *
 * SURVIVES: the row's subject keys of charts[0] (the flat show_* flags, series, categories,
 * wrap_mode, the EMU size, chart_type, title, axis_title, legend_position, gap_width,
 * rotation) compared PRE-SAVE (live model, post-mutation) vs AFTER THE RELOAD of the saved
 * package. `selected` is excluded — the click gesture's view state (chart3_tests.rs says so).
 *
 * THE MEASURED TRUTH, THEN THE BRIDGE (the artifact re-measures both every run): attempts 1-3
 * of this probe measured 0/19 rows surviving on server b0c1a74b8 — the app's real save merges
 * the fresh minimal package into the ORIGINAL upload's package (serialize_document →
 * merge_document_xml), and that merge bridged exactly ONE gained part (word/numbering.xml): a
 * chart part gained this session was dropped (part, rel and Content_Types Override all lost),
 * a carrier's part stayed STALE, and the parse leg — honest by design — skipped the drawing
 * whose part was missing: charts [] from every save→reparse. The wire's 12 chart3 cargo tests
 * ride OoxmlSerializer/OoxmlParser directly and could not see the wasm merge — the X-CHART2
 * lesson one layer up (green cargo, dead browser path). THIS run measures the ENABLER BUILD:
 * the server branch carries the chart-parts bridge IN merge_document_xml (gained
 * word/charts/* copied in with rel + Override, a carrier's stale part replaced by the model's
 * bytes; 2 chart3 merge tests, crate 576 green) — the rows now judge whether the legs ACT in
 * the browser, and chart3ActsProbe.wireGap records the whole story with this run's numbers.
 * The enabler commit rides the server branch UNPUSHED: the campaign merge must land it, and
 * until it lands a merged-wire build re-measures 0/19.
 *
 * CONTROLS:
 *   control.pure-reload        — chart inserted, then a bare page.reload() with NO save: the
 *                                pre-WIRE truth (the chart was session state). MUST still show
 *                                the drop, or every row's survives:true is meaningless.
 *   control.boot-byte-identity — boot → reload → woProbe("model") byte-identical (what
 *                                byte-identity means on this boot path).
 *
 * THE BUILD (never prod): the tests/parity/common.sh pattern — `trunk build --release` in
 * $WO_SERVER_REPO/apps/web/apps/ribbon-leptos (RUSTUP_HOME/CARGO_HOME pinned to the box's
 * real toolchain homes), rich-fixture.docx copied into dist/, dist/ served statically on a
 * FREE port, ?doc=rich-fixture.docx. The artifact records the server HEAD, the wasm/js
 * sizes and dist mtime vs HEAD time — distNewerThanHead must be true, or the bundle is not
 * this merge's build (recorded loudly, and WO_CHART3_ACTS_SKIP_BUILD=1 refuses to run on a
 * stale dist).
 *
 * Env: WO_SERVER_REPO default /home/weiss/git/World-Office/server-leptos-port
 *      OUT              default census/census/census-chart3-acts.json
 *      WO_CHART3_ACTS_COPY         extra artifact copy (default tests/parity/chart3-acts-results.json)
 *      WO_CHART3_ACTS_COPY_SERVER  extra copy path (default: none)
 *      WO_CHART3_ACTS_SKIP_BUILD "1" reuses dist/ (refused when it predates the server HEAD)
 *      WO_CHART3_ACTS_PORT         pin the static-serve port (default: a free one)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-chart3-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-chart3-acts.json");
const HARNESS = path.join(__dirname, "..", "..");
const COPY = process.env.WO_CHART3_ACTS_COPY ||
  path.join(HARNESS, "tests", "parity", "chart3-acts-results.json");
const COPY_SERVER = process.env.WO_CHART3_ACTS_COPY_SERVER || "";
const SKIP_BUILD = process.env.WO_CHART3_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_CHART3_ACTS_PORT || "0", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-chart3-wire acts phase (local build)";
const SAVE_SEAM =
  "SAVE = bindings.serialize_document(<live handle>) — the app's own exported engine binding " +
  "(the exact wasm export Doc::to_docx runs for saveFileDocx; saveFileDocx itself has no page " +
  "gesture and, standalone, hands its bytes to no download — measured) → the bytes written to " +
  "dist/<saved>.docx → unzip → RELOAD = the app boots ?doc=<saved> through its own ?doc= path";
// the same seam in evidence-length (the row evidence carries the facts; the artifact's
// saveDispatch.seam carries the long form)
const SEAM_SHORT = "SAVE = serialize_document(<live handle>) → dist/<saved>.docx → unzip → RELOAD ?doc=<saved> (the app's own boot path)";

// ── the 19 chart ledger rows, in run order (census/ledger/ledger.json `chart.*`) ──────
// Each names its mutation (through the app's own controls) and the SUBJECT keys the
// save→reparse must keep for the row to count as surviving.
const ROWS = [
  { key: "chart.chart", kind: "chart-insert",
    subject: ["chart_type", "title", "series", "categories", "width_emu", "height_emu", "wrap_mode"] },
  { key: "chart.chart-type", kind: "chart-select", id: "chart-type", pick: "line", pickNote: "the first option the fresh column carrier is NOT",
    subject: ["chart_type"] },
  { key: "chart.width", kind: "chart-select", id: "chart-width", pick: "600",
    subject: ["width_emu"] },
  { key: "chart.height", kind: "chart-select", id: "chart-height", pick: "500",
    subject: ["height_emu"] },
  { key: "chart.3d-rotation", kind: "chart-button", id: "chart-3d-rotation",
    subject: ["rotation"] },
  { key: "chart.wrapping", kind: "chart-select", id: "chart-wrapping", pick: "inline",
    subject: ["wrap_mode"] },
  { key: "chart.update-data", kind: "chart-button", id: "update-chart-data",
    subject: ["series", "categories"] },
  { key: "chart.edit-data", kind: "chart-button", id: "edit-chart-data",
    subject: ["series", "categories"] },
  { key: "chart.advanced-settings", kind: "chart-button", id: "chart-advanced-settings",
    subject: ["legend_position"] },
  { key: "chart.chart-elements", kind: "elements-pair", tokens: ["axes", "legend"],
    subject: ["show_axes", "show_legend"] },
  { key: "chart.axes", kind: "element-toggle", token: "axes", flag: "show_axes" },
  { key: "chart.axis-titles", kind: "element-toggle", token: "axis-titles", flag: "show_axis_titles" },
  { key: "chart.chart-title", kind: "element-toggle", token: "title", flag: "show_title" },
  { key: "chart.data-labels", kind: "element-toggle", token: "data-labels", flag: "show_data_labels" },
  { key: "chart.error-bars", kind: "element-toggle", token: "error-bars", flag: "show_error_bars" },
  { key: "chart.legend", kind: "element-toggle", token: "legend", flag: "show_legend" },
  { key: "chart.trendline", kind: "element-toggle", token: "trendline", flag: "show_trendline" },
  { key: "chart.up-down-bars", kind: "element-toggle", token: "up-down-bars", flag: "show_up_down_bars" },
  { key: "chart.gridlines", kind: "view-toggle", id: "gridlines",
    subject: ["gridlinesVisible"] },
];

let page;

// Debug knob: WO_CHART3_ACTS_ONLY="chart.wrapping,chart.axes" runs just those rows.
const ONLY = (process.env.WO_CHART3_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const ROWS_RUN = ONLY.length ? ROWS.filter((r) => ONLY.includes(r.key)) : ROWS;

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
// A control click that survives duplicated ids (#chart-advanced-settings ships in BOTH the
// arrange and the size group): walk the matches, click the first VISIBLE one.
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
// A select set: selectOption fires the native change the select's on:change dispatches.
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
const selectInfo = (id) => page.evaluate((i) => {
  const s = document.querySelector("select#" + i.replace(/(:|\.)/g, "\\$1"));
  return s ? { n: document.querySelectorAll("select#" + i.replace(/(:|\.)/g, "\\$1")).length,
    options: [...s.options].map((o) => o.value || "(empty)"), before: s.value } : null;
}, id);
const chartPageIndex = async () => page.evaluate(() => {
  try {
    const pages = JSON.parse(window.woProbe("layout"));
    const i = (pages || []).findIndex((p) => ((p || {}).charts || []).length);
    return i < 0 ? 0 : i;
  } catch (e) { return 0; }
});
// PAINT EVIDENCE — the canvas BITMAP (toDataURL), never an element screenshot: the caret
// is a DOM overlay blinked every 530 ms and so are the selection rects and open menus.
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
function firstDiff(a, b) {
  const s1 = String(a || ""), s2 = String(b || "");
  let i = 0;
  while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
  return "'" + s1.slice(Math.max(0, i - 30), i + 60) + "' -> '" +
    s2.slice(Math.max(0, i - 30), i + 60) + "'";
}
// The document's charts, read off a model JSON string (dump_model's DocxBody). A non-JSON
// read comes back as { parseError } so a broken read can never dress up as a measurement.
const chartsOfModel = (m) => {
  let v;
  try { v = JSON.parse(m); } catch (e) { return { parseError: String(m).slice(0, 160) || "empty" }; }
  try {
    const arr = v.charts || [];
    return arr.map((c, i) => ({
      z: i, chart_type: c.chart_type, title: c.title,
      series: (c.series || []).map((s) => ({ name: s.name, values: s.values })),
      categories: c.categories,
      show_title: c.show_title, show_legend: c.show_legend, show_axes: c.show_axes,
      show_data_labels: c.show_data_labels, show_axis_titles: c.show_axis_titles,
      show_error_bars: c.show_error_bars, show_trendline: c.show_trendline,
      show_up_down_bars: c.show_up_down_bars,
      legend_position: c.legend_position, axis_title: c.axis_title || "",
      show_percent: c.show_percent, gap_width: c.gap_width,
      rotation: c.rotation, width_emu: c.width_emu, height_emu: c.height_emu,
      wrap_mode: c.wrap_mode, selected: c.selected,
    }));
  } catch (e) { return { parseError: "shape: " + String(e).slice(0, 120) }; }
};
const lastChart = (arr) => (Array.isArray(arr) ? arr[arr.length - 1] : arr);
// ── the saved package, read back off the bytes (UNZIP CHECK) ─────────────────────────────
// A minimal ZIP reader — EOCD scan → central directory → inflateRaw — so the probe needs no
// new dependency (the BEH-COHORT-4 pattern). Returns {name → {method, csize, usize, data}}.
const { inflateRawSync } = require("zlib");
const { createHash } = require("crypto");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 16);
function zipEntries(buf) {
  const u16 = (o) => buf.readUInt16LE(o), u32 = (o) => buf.readUInt32LE(o);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (u32(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("no EOCD — not a zip");
  const count = u16(eocd + 10), cdOff = u32(eocd + 16);
  const out = {};
  let p = cdOff;
  for (let i = 0; i < count; i++) {
    if (u32(p) !== 0x02014b50) break;
    const method = u16(p + 10), csize = u32(p + 20);
    const nlen = u16(p + 28), xlen = u16(p + 30), clen = u16(p + 32), loff = u32(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    const start = loff + 30 + u16(loff + 26) + u16(loff + 28);
    const raw = buf.subarray(start, start + csize);
    let data = null;
    try { data = method === 0 ? raw : method === 8 ? inflateRawSync(raw) : null; } catch (e) { data = null; }
    out[name] = { method, csize, data };
  }
  return out;
}
// The chart facts of a saved DOCX package: the chart part(s), their c:ser / c:val counts, the
// chart rel, the drawingml.chart+xml Override, the <c:chart r:id> drawing in document.xml.
const chartFacts = (buf) => {
  const z = zipEntries(buf);
  const txt = (n) => ((z[n] || {}).data ? z[n].data.toString("utf8") : "");
  const part = z["word/charts/chart1.xml"];
  const xml = part && part.data ? part.data.toString("utf8") : "";
  const doc = txt("word/document.xml"), rels = txt("word/_rels/document.xml.rels"), types = txt("[Content_Types].xml");
  return {
    parts: Object.keys(z).length,
    chartParts: Object.keys(z).filter((n) => /^word\/charts\/chart\d+\.xml$/.test(n)),
    hasChartPart: !!(part && part.data),
    cSer: (xml.match(/<c:ser[ >]/g) || []).length,
    cVal: (xml.match(/<c:val[ >]/g) || []).length,
    chartRid: (doc.match(/<c:chart[^>]*r:id="([^"]+)"/) || [])[1] || null,
    documentHasChartDrawing: /<c:chart[ >]/.test(doc),
    relHasChart: /relationships\/chart"/.test(rels),
    typesHasChartOverride: /drawingml\.chart\+xml/.test(types),
    keptFixtureParts: ["word/styles.xml", "word/numbering.xml", "word/settings.xml", "word/theme/theme1.xml"].filter((n) => !!z[n]),
  };
};

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("chart3-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    const buildEnv = {
      ...process.env,
      RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup",
      CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo",
    };
    try {
      execFileSync("trunk", ["build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1200000, env: buildEnv });
    } catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("chart3-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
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
  if (!build.distNewerThanHead) {
    console.error("chart3-acts: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" +
      build.headCommitTime + "): the bundle is not this merge's build. Rebuild (drop SKIP_BUILD) and re-run.");
    process.exit(1);
  }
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
  const FIX_URL = BASE + (fixtureName ? "?doc=" + fixtureName : "");
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    if (await new Promise((res) => {
      const rq = require("http").get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
      rq.on("error", () => res(false));
    })) break;
  }
  console.log("chart3-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B)");

  const waitReady = () => page.waitForFunction(
    () => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); },
    { timeout: 30000 });

  try {
    // ── 3. boot + the two controls ─────────────────────────────────────────
    const { chromium } = require("playwright");
    const browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 140)));
    const bootUp = async () => {
      await page.goto(BASE + (fixtureName ? "?doc=" + fixtureName : ""), {
        waitUntil: "domcontentloaded", timeout: 45000,
      });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(700);
    };
    await bootUp();
    const bootModel = await model();
    const bootPng = await bitmap(0);
    const bootCharts = chartsOfModel(bootModel);
    console.log("chart3-acts: booted (" + bootModel.length + " B model; fixture carries " +
      (Array.isArray(bootCharts) ? bootCharts.length : "?") + " chart(s)); controls…");

    // control.pure-reload — the chart WITHOUT the save: insert, verify it is live AND
    // painted, then a bare page.reload() (never saveFileDocx). The pre-WIRE truth: the
    // chart was session state; the reload must still drop it, or every row's
    // survives:true (measured THROUGH the save) is meaningless.
    await ensureTab("insert");
    const ins = await clickId("insert-chart");
    await sleep(850);
    await ensureTab("chart-design");
    await sleep(300);
    let s = await settle();
    const livePre = chartsOfModel(s.m2);
    const pi = await chartPageIndex();
    const livePng = await bitmapStable(pi);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(800);
    const afterDropModel = await model();
    const afterDropPng = await bitmap(0);
    const afterDropCharts = chartsOfModel(afterDropModel);
    const dropped = Array.isArray(afterDropCharts) && afterDropCharts.length === 0;
    const results = {};
    const cut = (v) => String(v === undefined ? "" : v).slice(0, 900);
    const cutLong = (v) => String(v === undefined ? "" : v).slice(0, 1400);
    const entry = (o) => ({ mutated: false, survives: false, ...o, via: PROBE_TAG });
    results["control.pure-reload"] = entry({
      mutated: Array.isArray(livePre) && livePre.length > 0,
      survives: false, // the assertion the control MUST show
      control: "pure page.reload() with NO save — the pre-WIRE session-state truth",
      pre: { charts: livePre, painted: livePng.png !== bootPng },
      post: { charts: afterDropCharts, painted: afterDropPng === bootPng },
      evidence: cutLong(PROBE_TAG + " CONTROL pure-reload: booted ?doc=" + fixtureName +
        " (model carries " + (Array.isArray(bootCharts) ? bootCharts.length : "?") +
        " charts), clicked #insert-chart (ok=" + ins.ok + ") — the chart went LIVE (model charts " +
        (Array.isArray(livePre) ? livePre.length : JSON.stringify(livePre)).toString() +
        ", canvas " + (livePng.png !== bootPng ? "REPAINTED: the chart is painted" : "NOT painted?!") +
        ") — then a bare page.reload() with NO save: the model carries " +
        (Array.isArray(afterDropCharts) ? afterDropCharts.length : JSON.stringify(afterDropCharts)) +
        " charts and the canvas is " + (afterDropPng === bootPng ? "back to the chart-less boot bitmap" : "DIFFERENT from the boot bitmap?!") +
        ". The chart is SESSION state: without the save leg nothing persists, which is exactly " +
        "why every row below is judged THROUGH its save — a survives:true there is only meaningful " +
        "against THIS drop."),
      whyItMatters: "the pure reload must keep showing the drop, or the rows' survives:true proves nothing",
    });
    const dropE = results["control.pure-reload"];
    if (!dropped) dropE.evidence = cutLong(dropE.evidence + " — UNEXPECTED: the pure reload KEPT a chart (" +
      firstDiff(bootModel, afterDropModel) + ") — the control failed its own premise");
    console.log("  [C] control.pure-reload  charts after drop: " +
      (Array.isArray(afterDropCharts) ? afterDropCharts.length : "read-error"));

    // control.boot-byte-identity — the reload control chart2 anchored byte-identity with:
    // the fixture boot is reload-stable (model AND pixels).
    const reloadPng = afterDropPng;
    results["control.boot-byte-identity"] = entry({
      mutated: false,
      survives: bootModel === afterDropModel && bootPng === reloadPng,
      control: "boot → pure reload → the boot model is byte-stable",
      pre: { modelBytes: bootModel.length, charts: (Array.isArray(bootCharts) ? bootCharts.length : "?") },
      post: { modelIdentical: bootModel === afterDropModel, pixelsIdentical: bootPng === reloadPng,
        diff: bootModel === afterDropModel ? "" : firstDiff(bootModel, afterDropModel) },
      evidence: cutLong(PROBE_TAG + " CONTROL boot-byte-identity: the ?doc=" + fixtureName +
        " boot reloaded with no action in between reads back " +
        (bootModel === afterDropModel ? "a byte-identical woProbe('model') (" + bootModel.length +
          " B) and a pixel-identical page-0 bitmap — byte-identity on this boot path means THIS pair" : "a DIFFERENT model: " + firstDiff(bootModel, afterDropModel) +
          " — byte-identity claims are graded against the boot string, not the reload")),
    });
    console.log("  [C] control.boot-byte-identity  identical=" +
      results["control.boot-byte-identity"].survives);

    // ── 4. the 19 rows ─────────────────────────────────────────────────────
    const meta = [];

    // THE GESTURE, probed where it stands: the ribbon spec's command register has NO
    // saveFileDocx on any control, and standalone the owned arm hands the bytes to no
    // download. Recorded once; the bytes leave the page through the app's OWN module below.
    const saveDispatch = await page.evaluate(() => {
      const dom = [];
      for (const el of document.querySelectorAll("[data-command], button, select")) {
        const c = el.getAttribute("data-command") || "";
        if (/savefiledocx/i.test(c)) dom.push((el.id || el.tagName) + ":" + c);
      }
      return { domHits: dom, domControls: document.querySelectorAll("button, select, [data-command]").length };
    });
    const SUBJECT_DEFAULT = ["chart_type", "title", "series", "categories", "show_title",
      "show_legend", "show_axes", "show_data_labels", "show_axis_titles", "show_error_bars",
      "show_trendline", "show_up_down_bars", "legend_position", "axis_title", "wrap_mode",
      "width_emu", "height_emu"];

    // THE SAVE — real bytes out of the page through the app's OWN module: index.html does
    // `import init, * as bindings from '/<js>'`; importing that SAME (cached) module and
    // calling its exported serialize_document(handle) is the exact wasm export `Doc::to_docx`
    // runs inside saveFileDocx's arm (file.rs). A pure READ; the handle is DISCOVERED
    // (dump_model(h) byte-identical to woProbe('model')), never assumed.
    const bindingsUrl = "/" + jsFile;
    const discoverHandle = () => page.evaluate(async (url) => {
      const live = window.woProbe ? window.woProbe("model") : null;
      const m = await import(url);
      if (typeof m.serialize_document !== "function" || typeof m.dump_model !== "function")
        return { error: "bindings missing (module exports " + Object.keys(m).length + ")" };
      for (let h = 1000; h < 1200; h++) {
        try { if (m.dump_model(h) === live) return { handle: h, exports: Object.keys(m).length }; }
        catch (e) { /* not a live handle */ }
      }
      return { error: "no live handle matched woProbe('model')" };
    }, bindingsUrl);
    const saveBytes = (handle) => page.evaluate(async ({ url, h }) => {
      const m = await import(url);
      const t0 = performance.now();
      const bytes = m.serialize_document(h);
      const ms = Math.round(performance.now() - t0);
      const b = new Uint8Array(bytes);
      let s = "";
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      return { b64: btoa(s), ms, n: b.length };
    }, { url: bindingsUrl, h: handle });

    // the RELOAD: the app boots the saved package through its own ?doc= path (the parse leg)
    const bootSaved = async (name) => {
      await page.goto(BASE + "?doc=" + name, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(800);
    };
    // SAVE → saved PACKAGE → REAL reload: bytes into dist/<saved>.docx → unzip facts →
    // boot ?doc=<saved> → the boot sequence → the reloaded model's charts[0] + the canvas
    const saveAndJudge = async (row, postSubject, ctx) => {
      // the read-proof pair: a STABLE frame immediately before the save (the mutation's own
      // repaint must not be charged to it) vs after it
      const pngBefore = await bitmapStable(ctx.pageIndex);
      const hd = await discoverHandle();
      if (hd.error) throw new Error("handle discovery: " + hd.error);
      const sb = await saveBytes(hd.handle);
      const ms = sb.ms;
      const bytes = Buffer.from(sb.b64, "base64");
      if (bytes.length !== sb.n || bytes.length < 100) throw new Error("save produced " + sb.n + " bytes");
      const savedName = "wo-chart3-saved-" + row.key.replace(/^chart\./, "") + ".docx";
      fs.writeFileSync(path.join(DIST, savedName), bytes);
      const pkg = chartFacts(bytes);
      const pngAfter = await bitmapStable(ctx.pageIndex);
      const seamIsRead = pngAfter.png === pngBefore.png;
      await bootSaved(savedName);
      const s = await settle();
      const reloadedCharts = chartsOfModel(s.m2);
      const saved = Array.isArray(reloadedCharts) ? reloadedCharts[0] : undefined;
      const keys = row.subject || SUBJECT_DEFAULT;
      const kept = {}, lost = {};
      for (const k of keys) {
        const va = (postSubject || {})[k], vb = (saved || {})[k];
        // JSON.stringify(undefined) is the VALUE undefined — normalise it so a missing key
        // can compare (and never feed JSON.parse a non-JSON string)
        const a = JSON.stringify(va) ?? "«absent»";
        const b = JSON.stringify(vb) ?? "«absent»";
        if (a === b) kept[k] = true; else lost[k] = { pre: va === undefined ? "«absent»" : va, reloaded: vb === undefined ? "«absent»" : vb };
      }
      const survived = saved !== undefined && Object.keys(lost).length === 0;
      const rIdx = saved === undefined ? 0 : await chartPageIndex();
      const reloadPng = await bitmapStable(rIdx);
      return { savedRaw: s.m2, savedCharts: reloadedCharts, saved, keys, kept, lost, survived, ms,
        seamIsRead, pngAfter: { png: pngAfter.png, stable: pngAfter.stable }, bytes: bytes.length,
        sha256: sha256(bytes), savedName, pkg, handle: hd.handle, reloadPng, reloadPageIndex: rIdx,
        reloadStatus: await statusLine(), chartTabAfterReload: await tabPresent() };
    };

    // the fresh-chart seed every row starts from (chart2's, minus the cleanup pressure:
    // every row re-boots, so the previous row's state never leaks)
    const layoutCharts = () => page.evaluate(() => {
      try {
        const pages = JSON.parse(window.woProbe("layout"));
        const out = [];
        (pages || []).forEach((p, pi) => (((p || {}).charts || []).forEach((c) => out.push({ page: pi, ...c }))));
        return out;
      } catch (e) { return null; }
    });
    const freshChart = async (n) => {
      // by URL, not page.reload(): the previous row ended on ?doc=<saved>, and this seed must
      // be the FIXTURE boot (0 charts in the original package) every time
      await page.goto(FIX_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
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
        const pt = await chartPoint();
        if (pt) { await page.mouse.click(pt.x, pt.y); clicked = true; }
        await sleep(500);
      }
      const sel = (await layoutCharts() || []).find((c) => c.selected);
      const idx = await chartPageIndex();
      return { ins: inserts[inserts.length - 1], n: charts ? charts.length : 0, tab, clicked,
        selected: !!sel, pageIndex: idx };
    };
    const chartPoint = () => page.evaluate(() => {
      let pages;
      try { pages = JSON.parse(window.woProbe("layout")); } catch (e) { return null; }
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
    // the #chart-elements checklist's DOM state (a READ, never a write)
    const readChecklist = () => page.evaluate(() => {
      const b = document.getElementById("chart-elements");
      const dd = document.querySelector('.dd[data-dd="chart-elements"]');
      const m = dd ? dd.querySelector(".dd-menu") : null;
      const visible = !!m && !m.classList.contains("hidden") && m.getBoundingClientRect().height > 0;
      return { visible, expanded: b ? b.getAttribute("aria-expanded") : null,
        items: m ? [...m.querySelectorAll("button.dd-item")].map((x) => ({
          token: x.getAttribute("data-item"), checked: x.getAttribute("aria-checked") })) : [] };
    });
    const openChecklist = async () => {
      await clickId("chart-elements");
      await sleep(350);
      let menu = await readChecklist();
      if (!menu.visible) { await clickId("chart-elements"); await sleep(400); menu = await readChecklist(); }
      return menu;
    };
    const checklistClick = async (token) => {
      const loc = page.locator('.dd[data-dd="chart-elements"] .dd-menu button.dd-item[data-item="' + token + '"]');
      const n = await loc.count();
      if (!n || !(await loc.first().isVisible().catch(() => false))) return { ok: false, matches: n };
      try { await loc.first().click({ timeout: 4000 }); return { ok: true, matches: n }; }
      catch (e) { return { ok: false, matches: n, err: String(e).slice(0, 120) }; }
    };

    for (const row of ROWS_RUN) {
      const t0 = Date.now();
      let e = null;
      try {
        // ── seed ──
        const seed = row.kind === "view-toggle" ? await (async () => {
          // gridlines does not need a chart of its own — but the CHART row judges the
          // chart carrier across the save, so seed one anyway (the ledger row's subject
          // is the view toggle, measured beside a live chart like the first phase did)
          return freshChart();
        })() : await freshChart();
        const sb = await settle();
        const st1 = await statusLine();
        const preCharts = chartsOfModel(sb.m2);
        const pre = Array.isArray(preCharts) ? preCharts[preCharts.length - 1] : preCharts;
        const prePng = await bitmapStable(seed.pageIndex);

        // ── the row's mutation through the app's own controls ──
        let act = { kind: row.kind };
        if (row.kind === "chart-insert") {
          act = { ...act, ok: seed.ins.ok, note: "the row's action IS the insert (the seed's #insert-chart click)" };
        } else if (row.kind === "chart-select") {
          const opts = await selectInfo(row.id);
          const target = row.pick === "DIFFERENT"
            ? (opts && opts.options || []).find((v) => v !== "(empty)" && v !== opts.before) || row.pick
            : row.pick;
          const set = await setSelect(row.id, target);
          await sleep(850);
          const st = await statusSettled();
          act = { ...act, ok: set.ok, options: opts && opts.options, before: opts && opts.before,
            picked: target, status: st };
        } else if (row.kind === "chart-button") {
          const hit = await clickId(row.id);
          await sleep(850);
          const st = await statusSettled();
          act = { ...act, ok: hit.ok, matches: hit.matches, which: hit.which, status: st };
        } else if (row.kind === "element-toggle" || row.kind === "elements-pair") {
          const tokens = row.kind === "element-toggle" ? [row.token] : row.tokens;
          const reads = [];
          for (const tk of tokens) {
            const menu = await openChecklist();
            const rowItem = (menu.items || []).find((x) => x.token === tk);
            const hit = menu.visible && rowItem ? await checklistClick(tk) : { ok: false, matches: 0 };
            await sleep(800);
            reads.push({ token: tk, menuOpen: menu.visible, item: rowItem, hit,
              status: await statusSettled() });
          }
          act = { ...act, ok: reads.every((r) => r.hit.ok), reads };
        } else if (row.kind === "view-toggle") {
          await ensureTab("view");
          const hit = await clickId(row.id);
          await sleep(700);
          const st = await statusSettled();
          const aria = await page.evaluate((i) => {
            const b = document.getElementById(i);
            return b ? b.getAttribute("aria-pressed") || b.getAttribute("aria-checked") : null;
          }, row.id);
          await ensureTab("chart-design");
          act = { ...act, ok: hit.ok, aria, status: st };
        }
        await ensureTab("chart-design");
        const sa = await settle();
        const stPost = await statusLine();
        const postCharts = chartsOfModel(sa.m2);
        const post = Array.isArray(postCharts) ? postCharts[postCharts.length - 1] : postCharts;
        const liveMutated = sa.m2 !== sb.m2;

        // ── the SAVE, and the verdict ──
        const ctx = { pageIndex: seed.pageIndex };
        let judge = await saveAndJudge(row, post, ctx);
        let subjKeys = judge.keys;
        let reloadNote = "";

        // a VIEW-toggle row (chart.gridlines — the ledger's tab:view pointer): the subject
        // is a view preference, not chart model state. Judge it across a REAL reload —
        // the honest question is whether anything serializes it (the chart-subject keys
        // are meaningless here).
        if (row.kind === "view-toggle") {
          await page.goto(FIX_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
          await waitReady();
          await page.evaluate(() => window.woSetEditMode(true));
          await sleep(800);
          const ariaAfter = await page.evaluate((i) => {
            const b = document.getElementById(i);
            return b ? (b.getAttribute("aria-pressed") || b.getAttribute("aria-checked")) : null;
          }, row.id);
          let modelKeys = "?";
          try { modelKeys = Object.keys(JSON.parse(sa.m2)).sort().join(","); } catch (e2) { /* keep ? */ }
          const hadInModel = /gridlines/i.test(modelKeys);
          judge = { ...judge, survived: ariaAfter === "true" };
          subjKeys = ["gridlinesVisible (spec view field; aria " + JSON.stringify(act.aria) +
            " live → after the REAL reload " + JSON.stringify(ariaAfter) + ")"];
          reloadNote = "; then a REAL reload of ?doc=" + fixtureName +
            ": the toggle boots " + (ariaAfter === "true" ? "ON (unexpected — something serialized it)" : "OFF again") +
            "; woProbe('model') carries " + (hadInModel ? "a gridlines key (unexpected)" : "NO gridlines key at all") +
            " — a view preference, not document state";
        }


        const seamWords = judge.seamIsRead ? "bitmap-identical — a pure read" : "bitmap CHANGED?!";
        const pkgWords = "saved package " + judge.savedName + " (" + judge.bytes + " B, sha " + judge.sha256 + ", " +
          judge.pkg.parts + " parts): word/charts/chart1.xml " + (judge.pkg.hasChartPart ? "PRESENT (c:ser " + judge.pkg.cSer + ", c:val " + judge.pkg.cVal + ")" : "ABSENT") +
          ", document.xml " + (judge.pkg.documentHasChartDrawing ? "carries the <c:chart r:id=\"" + judge.pkg.chartRid + "\"> drawing" : "carries NO chart drawing") +
          ", rels " + (judge.pkg.relHasChart ? "carry the chart rel" : "carry NO chart rel") +
          ", [Content_Types] " + (judge.pkg.typesHasChartOverride ? "has the drawingml.chart+xml Override" : "has NO chart Override");
        const reloadWords = "RELOAD: the app booted ?doc=" + judge.savedName + " (status '" + judge.reloadStatus + "') — the reloaded model carries " +
          (Array.isArray(judge.savedCharts) ? judge.savedCharts.length + " chart(s)" : JSON.stringify(judge.savedCharts)) +
          ", canvas " + (judge.reloadPng.png === judge.pngAfter.png ? "identical to the pre-save live bitmap (the chart is painted after the reload)" :
            "DIFFERS from the pre-save live bitmap" + (judge.reloadPng.png === bootPng ? " — it IS the chart-less fixture boot bitmap" : "")) +
          ", Chart Design tab after reload " + (judge.chartTabAfterReload ? "open" : "closed (nothing selects a chart on boot)");
        const causeShort = judge.pkg.hasChartPart
          ? " — the saved package DID carry word/charts/chart1.xml: the loss is in the part's content or the drawing join (per-key list below), not a dropped part"
          : " — the chart part is ABSENT from the saved package: the wasm save layer's package merge (serialize_document → merge_document_xml) dropped it (see chart3ActsProbe.wireGap)";
        const chartEvidence = cutLong(PROBE_TAG + ": seeded a fresh chart via #insert-chart (Chart Design tab " +
          (seed.tab ? "open" : "FAILED to open") + ", selected=" + seed.selected + "); applied the row's action (" +
          act.kind + (act.status ? ", status '" + act.status + "'" : "") + ", ok=" + !!act.ok + ") — live model " +
          (liveMutated ? "MUTATED" : "byte-unchanged") + "; THEN " + SEAM_SHORT + " (serialize " + judge.ms +
          " ms, handle " + judge.handle + "; the save left the canvas " + seamWords + "); " + pkgWords + "; " + reloadWords +
          " — subject keys " + subjKeys.join("/") + ": " +
          (judge.survived
            ? "ALL KEPT across the save→reload" + (liveMutated ? " (the row's mutation persists — the wire's serialize+parse legs act in the browser)" : " (the row's action wrote no delta" + (act.status && / ok/.test(act.status) ? " — its ok answered from the chart's own state" : "") + ", so the persistence fact is the carrier's: the whole chart, " + (act.note || "including this row's subject keys") + ", rides the save→reload)")
            : "LOST " + Object.keys(judge.lost).join("/") + " — the save→reload does NOT keep this row's subject" +
              (Array.isArray(judge.savedCharts) && judge.savedCharts.length === 0 ? causeShort : "") +
              " (per-key pre→reloaded: " + JSON.stringify(judge.lost).slice(0, 140) + ")"));
        const viewEvidence = cutLong(PROBE_TAG + " (the ledger's tab:view pointer, judged as what it is — a VIEW preference, not chart model state): seeded a fresh chart, clicked #" +
          row.id + " on tab:view (aria → " + JSON.stringify(act.aria) + ", status '" + act.status + "', ok=" + !!act.ok +
          "); the chart model itself stayed " + (liveMutated ? "MUTATED" : "byte-unchanged") + "; THEN " + SEAM_SHORT +
          " (" + judge.ms + " ms — the save serializes the DOCUMENT, which carries no gridlines field); " + pkgWords + "; " + reloadWords + reloadNote +
          " — VERDICT survives=" + judge.survived + ": " + (judge.survived
            ? "the toggle state came back from the reload (unexpected for a view field — recorded as measured)"
            : "nothing serializes the toggle: it is session UI state, and the row's persistence claim would be a lie; the chart CARRIER's own persistence is measured by the element rows"));
        let evidence = row.kind === "view-toggle" ? viewEvidence : chartEvidence;

        e = entry({
          mutated: liveMutated,
          survives: judge.survived,
          action: { kind: act.kind, ok: !!act.ok, ...act, seed: { tab: seed.tab, selected: seed.selected, ins: seed.ins && seed.ins.ok } },
          statusPre: st1, statusPost: stPost,
          pre: pre, post: post, saved: judge.saved,
          subjectKeys: subjKeys, kept: Object.keys(judge.kept), lost: judge.lost,
          savedName: judge.savedName,
          saveSeam: { seam: SAVE_SEAM, ms: judge.ms, handle: judge.handle,
            readProof: judge.seamIsRead ? "canvas bitmap identical across the save" : "canvas bitmap CHANGED across the save",
            savedName: judge.savedName, bytes: judge.bytes, sha256: judge.sha256, package: judge.pkg,
            savedCharts: Array.isArray(judge.savedCharts) ? judge.savedCharts.length : judge.savedCharts },
          reload: { booted: "?doc=" + judge.savedName, status: judge.reloadStatus, charts: judge.savedCharts,
            canvasIdenticalToPreSave: judge.reloadPng.png === judge.pngAfter.png,
            canvasIsChartlessBootBitmap: judge.reloadPng.png === bootPng, chartTab: judge.chartTabAfterReload },
          view: { paintedAtSeed: prePng.png !== bootPng, paintStable: prePng.stable,
            paintedAfterReload: judge.reloadPng.png !== bootPng, chartTab: await tabPresent() },
          evidence,
        });
        if (!judge.survived && Array.isArray(judge.savedCharts) === false)
          e.evidence = cutLong(e.evidence + " (the reparse read: " + JSON.stringify(judge.savedCharts).slice(0, 160) + ")");
      } catch (err) {
        e = entry({
          evidence: cutLong(PROBE_TAG + ": probe THREW for " + row.key + " — " + String(err).slice(0, 160) +
            " @ " + String(err.stack || "").split("\n").slice(0, 4).join(" | ").slice(0, 240)),
        });
      }
      results[row.key] = e;
      meta.push({ row: row.key, kind: row.kind, mutated: !!e.mutated, survives: !!e.survives, ms: Date.now() - t0 });
      console.log("  [" + (e.survives ? "S" : e.mutated ? "M" : "-") + "] " + row.key.padEnd(26) +
        " mutated=" + !!e.mutated + " survives=" + !!e.survives);
      await sleep(300);
    }

    // ── 4b. the chart-bearing BOOT control — which leg acts, isolated ──────
    // The rows' cycle boots rich-fixture.docx (no chart part in the original), so the
    // merge drops the GAINED chart part wholesale. This control boots a chart-bearing
    // package the probe builds into dist/ (the wire's own chart3_fixture_docx shape,
    // chart A only) and proves, in the browser: (1) the PARSE leg seeds the engine
    // model from word/charts/chart1.xml on ?doc= boot, (2) the canvas paints the chart,
    // (3) a save→reparse KEEPS the carrier (the original's part is kept by the merge and
    // the edited rels' chart rel target now EXISTS in the original), (4) a REAL reload
    // re-seeds byte-identical — and (5) an EDIT to that chart (the axes toggle) is STILL
    // lost, because the merge keeps the ORIGINAL part's bytes, not the model's. Together:
    // the parse leg acts; the merge's gained-part bridge is the only missing piece.
    const bootDocName = "wo-chart3-boot.docx";
    const chartPart = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:chart>
    <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>Sales</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
    <c:plotArea><c:layout/>
      <c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>
        <c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>Sheet1!$B$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>North</c:v></c:pt></c:strCache></c:strRef></c:tx>
          <c:cat><c:strRef><c:f>Sheet1!$A$2:$A$4</c:f><c:strCache><c:ptCount val="3"/><c:pt idx="0"><c:v>Q1</c:v></c:pt><c:pt idx="1"><c:v>Q2</c:v></c:pt><c:pt idx="2"><c:v>Q3</c:v></c:pt></c:strCache></c:strRef></c:cat>
          <c:val><c:numRef><c:f>Sheet1!$B$2:$B$4</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="3"/><c:pt idx="0"><c:v>1.5</c:v></c:pt><c:pt idx="1"><c:v>2</c:v></c:pt><c:pt idx="2"><c:v>3.5</c:v></c:pt></c:numCache></c:numRef></c:val>
        </c:ser>
        <c:gapWidth val="150"/><c:axId val="111"/><c:axId val="222"/>
      </c:barChart>
      <c:catAx><c:axId val="111"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>Quarter</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:crossAx val="222"/></c:catAx>
      <c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:crossAx val="111"/></c:valAx>
    </c:plotArea>
    <c:legend><c:legendPos val="r"/><c:overlay val="0"/></c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`;
    const bootDocument = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">
  <w:body>
    <w:p><w:r><w:t>Before the chart.</w:t></w:r></w:p>
    <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>
      <wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251658240" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">
        <wp:simplePos x="0" y="0"/>
        <wp:positionH relativeFrom="column"><wp:align>right</wp:align></wp:positionH>
        <wp:positionV relativeFrom="paragraph"><wp:posOffset>9525</wp:posOffset></wp:positionV>
        <wp:extent cx="5486400" cy="3200400"/>
        <wp:effectExtent l="0" t="0" r="0" b="0"/>
        <wp:wrapTopAndBottom/>
        <wp:docPr id="1" name="Chart 1"/>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart r:id="rId4"/></a:graphicData></a:graphic>
      </wp:anchor>
    </w:drawing></w:r></w:p>
    <w:p><w:r><w:t>After the chart.</w:t></w:r></w:p>
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
  </w:body>
</w:document>`;
    const bootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="charts/chart1.xml"/>
</Relationships>`;
    const bootTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
</Types>`;
    try {
      // zip it with the box's python3 (stdlib zipfile — no new node deps)
      execFileSync("/usr/bin/python3", ["-c", `
import json, sys, zipfile
parts = json.load(sys.stdin)
with zipfile.ZipFile(${JSON.stringify(path.join(DIST, bootDocName))}, "w", zipfile.ZIP_DEFLATED) as z:
    for name, data in parts:
        z.writestr(name, data)
`], { input: JSON.stringify([
        ["[Content_Types].xml", bootTypes],
        ["word/document.xml", bootDocument],
        ["word/_rels/document.xml.rels", bootRels],
        ["word/charts/chart1.xml", chartPart],
      ]), stdio: ["pipe", "pipe", "pipe"] });
      const bootUrl = BASE + "?doc=" + bootDocName;
      await page.goto(bootUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(900);
      const bootChartModel = await model();
      const bootChartCharts = chartsOfModel(bootChartModel);
      const carrier = Array.isArray(bootChartCharts) ? bootChartCharts[0] : undefined;
      const bootChartPng = await bitmapStable(0);
      const painted = bootChartPng.png !== bootPng; // vs the fixture boot's chart-less page 0
      // a REAL reload of the same boot doc: byte-identical re-seed?
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(900);
      const reloadChartModel = await model();
      const reloadChartPng = await bitmap(0);
      const reseeds = reloadChartModel === bootChartModel && reloadChartPng === bootChartPng.png;
      // the SAVE on THIS document (its original package carries the chart part) → the REAL
      // reload of the saved package, through the same cycle the rows ride
      const hdC = await discoverHandle();
      if (hdC.error) throw new Error("handle discovery (carrier): " + hdC.error);
      const sbC = await saveBytes(hdC.handle);
      const bytesC = Buffer.from(sbC.b64, "base64");
      const savedCarrierName = "wo-chart3-saved-carrier.docx";
      fs.writeFileSync(path.join(DIST, savedCarrierName), bytesC);
      const pkgC = chartFacts(bytesC);
      await bootSaved(savedCarrierName);
      const sC = await settle();
      const savedCarrier = chartsOfModel(sC.m2);
      const savedC = Array.isArray(savedCarrier) ? savedCarrier[0] : undefined;
      const carrierKeys = ["chart_type", "title", "series", "categories", "show_title",
        "show_legend", "show_axes", "show_data_labels", "legend_position", "axis_title",
        "wrap_mode", "width_emu", "height_emu"];
      const keptCarrier = {}, lostCarrier = {};
      for (const k of carrierKeys) {
        const a = JSON.stringify((carrier || {})[k]) ?? "«absent»";
        const b = JSON.stringify((savedC || {})[k]) ?? "«absent»";
        if (a === b) keptCarrier[k] = true; else lostCarrier[k] = { boot: (carrier || {})[k], reloaded: (savedC || {})[k] };
      }
      const carrierSurvives = savedC !== undefined && Object.keys(lostCarrier).length === 0;
      const savedCPng = await bitmapStable(await chartPageIndex());
      results["control.chart-docx-boot"] = entry({
        mutated: !!(carrier && Array.isArray(bootChartCharts) && bootChartCharts.length > 0),
        survives: carrierSurvives && reseeds,
        control: "the PARSE leg + boot half, isolated: a chart-bearing package (probe-built, the wire's chart3_fixture_docx shape) booted ?doc=" +
          bootDocName + " — the ONLY way a chart's part can be 'saved' on this build is one the ORIGINAL package already carries",
        pre: { charts: bootChartCharts, painted },
        post: { charts: savedCarrier, reloadByteIdentical: reloadChartModel === bootChartModel,
          pixelsIdentical: reloadChartPng === bootChartPng.png },
        saved: savedC || undefined,
        subjectKeys: carrierKeys, kept: Object.keys(keptCarrier), lost: lostCarrier,
        saveSeam: { seam: SAVE_SEAM, handle: hdC.handle, ms: sbC.ms, savedName: savedCarrierName,
          bytes: bytesC.length, sha256: sha256(bytesC), package: pkgC },
        evidence: cutLong(PROBE_TAG + " BOOT CONTROL (which leg acts, isolated): the probe wrote a chart-bearing package into dist/ as " + bootDocName +
          " (the wire's own chart3_fixture_docx shape: one anchored c:barChart, title 'Sales', series North [1.5,2,3.5], cats Q1–Q3, legend right — hand-built by the probe, NOT a save product) and booted ?doc=" + bootDocName +
          " — the PARSE LEG ACTS IN THE BROWSER: woProbe('model') carries charts[0] " + JSON.stringify(carrier).slice(0, 200) +
          ", and the canvas " + (painted ? "REPAINTED vs the chart-less fixture boot: the chart is PAINTED" : "did NOT change vs the fixture boot?!") +
          "; a REAL page.reload() of the same ?doc boot re-seeds " + (reseeds ? "byte-identical (model AND pixels)" : "a DIFFERENT model/pixels: " + firstDiff(bootChartModel, reloadChartModel)) +
          "; THEN " + SAVE_SEAM + " on THIS document (whose ORIGINAL package carries word/charts/chart1.xml) → " + savedCarrierName +
          " (" + bytesC.length + " B; unzip: word/charts/chart1.xml " + (pkgC.hasChartPart ? "PRESENT c:ser " + pkgC.cSer + "/c:val " + pkgC.cVal : "ABSENT") +
          ", chart rel " + (pkgC.relHasChart ? "yes" : "no") + ", Override " + (pkgC.typesHasChartOverride ? "yes" : "no") + ") → booted ?doc=" + savedCarrierName +
          ": charts " + (Array.isArray(savedCarrier) ? savedCarrier.length : JSON.stringify(savedCarrier)) +
          " — the carrier " + (carrierSurvives ? "SURVIVES: all subject keys " + carrierKeys.join("/") + " kept across the save→reload" : "is LOST: " + JSON.stringify(lostCarrier).slice(0, 260)) +
          " — the merge " + (pkgC.hasChartPart
            ? "carried the model's part bytes (the chart-parts bridge): the carrier round-trips with its part-level fields read back off the saved part"
            : "kept the ORIGINAL part verbatim and DROPPED the gained one — the pre-bridge behavior") +
          "; the edited anchor (document.xml, replaced wholesale by the merge) carries wrap/extent" +
          ". READ WITH the rows: the parse leg and the boot half are PROVEN" +
          (pkgC.hasChartPart ? "; the chart-parts bridge is what the rows' saves ride" : "; what the rows lose is the merge's GAINED-part bridge (a chart part the session created).")),
      });
      console.log("  [C] control.chart-docx-boot  carrier survives=" + carrierSurvives + " reseeds=" + reseeds +
        " painted=" + painted);

      // the EDIT half on the SAVED carrier boot (a chart-bearing original): select the chart
      // (the host hook — the boot path selects nothing, unlike #insert-chart's fresh-insert
      // selection; the canvas click on the chart's rect is the recorded fallback), then an
      // edit MATRIX — one chart-PART field (the axes toggle) and one ANCHOR field (the
      // wrapping select) — SAVE → REAL reload of the saved package → which edits persist?
      await page.evaluate(() => window.woSetChartSelected ? window.woSetChartSelected(true) : null);
      await sleep(400);
      await ensureTab("chart-design").catch(() => {});
      if (!(await tabPresent())) {
        const pt = await chartPoint();
        if (pt) { await page.mouse.click(pt.x, pt.y); await sleep(500); }
        await ensureTab("chart-design").catch(() => {});
      }
      await sleep(300);
      const menu = await openChecklist();
      let editLost = null, editStatus = null, editPre = null, editSaved = null, wrapStatus = null,
        wrapPicked = null, editKeys = null, wrapDelta = null, savedEditName = null, bytesE = null, pkgE = null;
      if (menu.visible && (menu.items || []).some((x) => x.token === "axes")) {
        const flip = await checklistClick("axes");
        await sleep(800);
        editStatus = await statusSettled();
        const wOpts = await selectInfo("chart-wrapping");
        wrapPicked = (wOpts && wOpts.options || []).find((v) => v !== "(empty)" && v !== wOpts.before) || null;
        if (wrapPicked) { await setSelect("chart-wrapping", wrapPicked); await sleep(800); wrapStatus = await statusSettled(); }
        const liveCharts = chartsOfModel(await model());
        editPre = Array.isArray(liveCharts) ? liveCharts[0] : liveCharts;
        wrapDelta = !!(editPre && carrier && editPre.wrap_mode !== (savedC || carrier).wrap_mode);
        const hdE = await discoverHandle();
        if (hdE.error) throw new Error("handle discovery (edit): " + hdE.error);
        const sbE = await saveBytes(hdE.handle);
        bytesE = Buffer.from(sbE.b64, "base64");
        savedEditName = "wo-chart3-saved-carrier-edit.docx";
        fs.writeFileSync(path.join(DIST, savedEditName), bytesE);
        pkgE = chartFacts(bytesE);
        await bootSaved(savedEditName);
        const sE = await settle();
        const savedAfterEdit = chartsOfModel(sE.m2);
        editSaved = Array.isArray(savedAfterEdit) ? savedAfterEdit[0] : savedAfterEdit;
        editLost = !!(editPre && editSaved && editPre.show_axes !== editSaved.show_axes);
        editKeys = {};
        for (const k of carrierKeys) {
          const a = JSON.stringify((editPre || {})[k]) ?? "«absent»", b = JSON.stringify((editSaved || {})[k]) ?? "«absent»";
          editKeys[k] = a === b ? "kept" : { live: (editPre || {})[k], reloaded: (editSaved || {})[k] };
        }
      }
      const wrapWords = !wrapDelta ? "the ANCHOR edit (wrap_mode) made no live delta (the select did not move the model) — not claimable either way"
        : (editPre && editSaved && editPre.wrap_mode === editSaved.wrap_mode
          ? "the ANCHOR edit (wrap_mode " + JSON.stringify(editPre.wrap_mode) + ") PERSISTS — document.xml is the ONE part the merge replaces wholesale"
          : "the ANCHOR edit (wrap_mode " + JSON.stringify(editPre && editPre.wrap_mode) + " → reload " + JSON.stringify(editSaved && editSaved.wrap_mode) + ") is LOST too");
      results["control.chart-docx-edit-loss"] = entry({
        mutated: !!(editPre && editPre.show_axes !== ((savedC || {}).show_axes)),
        survives: editLost === false && !!editSaved, // the claim under test: the chart-part EDIT persists through the save→reload
        control: "the EDIT half on a chart-bearing boot (the saved carrier): the axes toggle (chart PART) and the wrapping select (ANCHOR) through SAVE → REAL reload of the saved package — which edits persist?",
        pre: editPre, post: editSaved, perKey: editKeys,
        saveSeam: savedEditName ? { seam: SAVE_SEAM, savedName: savedEditName, bytes: bytesE.length,
          sha256: sha256(bytesE), package: pkgE } : { seam: SAVE_SEAM, note: "checklist did not open — no edit, no save" },
        evidence: cutLong(PROBE_TAG + " EDIT-LOSS CONTROL (on the " + savedCarrierName + " boot — the save product of a chart-bearing original; the chart part carried by the ORIGINAL package): " +
          (menu.visible ? "opened the checklist and clicked [data-item=axes] — status '" + editStatus + "'" : "the checklist DID NOT OPEN — no edit") +
          (wrapPicked ? "; picked select#chart-wrapping → '" + wrapPicked + "' — status '" + wrapStatus + "'" : "") +
          "; the LIVE model after the edits: show_axes=" + (editPre && editPre.show_axes) + ", wrap_mode=" + JSON.stringify(editPre && editPre.wrap_mode) +
          "; THEN " + SAVE_SEAM + " → " + savedEditName + " (" + (bytesE || []).length + " B; unzip: chart1.xml c:ser " + (pkgE && pkgE.cSer) + "/c:val " + (pkgE && pkgE.cVal) + ") → booted ?doc=" + savedEditName +
          ": show_axes=" + (editSaved && editSaved.show_axes) + ", wrap_mode=" + JSON.stringify(editSaved && editSaved.wrap_mode) + " — per key " + JSON.stringify(editKeys).slice(0, 260) +
          " — " + (editLost
            ? "the chart-PART edit IS LOST: the merge kept the ORIGINAL word/charts/chart1.xml verbatim, so the model's flipped flag never reaches the saved package (the wire's serialize leg DID write it — into the minimal package, whose chart part the merge discards)"
            : "the chart-PART edit PERSISTS: the saved part is the model's bytes (the merge's chart-parts bridge carried the flip — " + ((pkgE || {}).hasChartPart ? "word/charts/chart1.xml PRESENT, axes state re-read" : "PART MISSING?!") + ")") +
          "; " + wrapWords +
          ". This is the row-level story in isolation: the carrier and its edits ride the same merge the rows ride."),
      });
      console.log("  [C] control.chart-docx-edit-loss  edit lost=" + editLost + " wrapDelta=" + wrapDelta);
    } catch (bootErr) {
      results["control.chart-docx-boot"] = entry({
        evidence: cutLong(PROBE_TAG + " BOOT CONTROL: THREW — " + String(bootErr).slice(0, 240)),
      });
      console.log("  [C] control.chart-docx-boot THREW", String(bootErr).slice(0, 120));
    }

    // ── 5. exact restore: back to the fixture boot, verify byte-identity ────
    // (the boot control left the page on ?doc=wo-chart3-boot.docx — navigate back)
    await page.goto(BASE + (fixtureName ? "?doc=" + fixtureName : ""), {
      waitUntil: "domcontentloaded", timeout: 45000,
    });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(800);
    const afterReload = await model();
    const restored = afterReload === bootModel;
    const afterPng = await bitmap(0);
    const pixelsRestored = bootPng === afterPng;
    console.log("chart3-acts: final reload byte-identical: " + restored +
      " (pixels " + (pixelsRestored ? "identical" : "DIFFER") + ")");

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact ──────────────────────────────────────────────────────
    const survRows = meta.filter((m) => m.survives).map((m) => m.row);
    const rowEntries = meta.map((m) => results[m.row]).filter(Boolean);
    const rowsWithPart = rowEntries.filter((e) => e.saveSeam && e.saveSeam.package &&
      e.saveSeam.package.hasChartPart).length;
    const capture = {
      results,
      chart3ActsProbe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        serverHead: head,
        build,
        fixture: fixtureName,
        rows: meta,
        wireGap: {
          measured: (Array.isArray(bootCharts) ? "fixture boot carries " + bootCharts.length + " charts; " : "") + "the rows seed live charts, SAVE through the app's own serialize_document binding (real bytes → dist/wo-chart3-saved-<row>.docx, unzip-checked) and RELOAD ?doc=<saved> through the app's own boot path; each row records the package's chart facts and the reloaded model",
          rowsSurvived: survRows,
          history: "attempts 1-3 of THIS probe measured 0/19 rows surviving on server b0c1a74b8 (the merged X-CHART3-WIRE): the app's real DOCX save (Doc::to_docx → wo_renderer_wasm::serialize_document) MERGES the freshly serialized minimal package into the ORIGINAL upload's package (merge_document_xml), and that merge kept the original's parts verbatim and bridged exactly ONE gained part — word/numbering.xml (the DD-LIST case). A chart part gained this session was dropped: no word/charts/chartN.xml copied, the chart rel refused by merge_rels (it only added a rel whose Target already existed in the original package), no drawingml.chart+xml Override patched; a carrier's part stayed STALE. The edited document.xml kept the chart DRAWING, so the parse leg — honest by design (chart3_parse_skips_a_chart_drawing_without_its_part) — skipped it: charts [] from every save→reparse.",
          wireTestsWhyGreen: "the wire's 12 chart3 cargo tests ride OoxmlSerializer/OoxmlParser directly (no original-bytes merge), so they could not see the wasm layer's merge gap — the X-CHART2 lesson one layer up: green cargo, dead browser path",
          bridge: "the ENABLER this run measured (server branch leptos-port @ " + head.slice(0, 9) + ", commit 53c3b5a94, UNPUSHED): merge_document_xml now bridges the chart parts — every word/charts/chartN.xml the edited package carries reaches the saved package (gained parts appended with their rel and the [Content_Types] Override patched in; a part the original carries is REPLACED by the model's bytes — the model is the truth), and merge_rels admits a chart rel whose target is one of those saved parts. 2 new chart3-named merge tests in serialize_merge_tests.rs; wo-renderer-wasm 576 tests green.",
          thisRun: "MEASURED THIS RUN on the saved packages' bytes and their ?doc=<saved> boots: " + rowsWithPart + "/" + rowEntries.length + " rows' saved packages carry word/charts/chart1.xml (part + rel + Override re-read off the bytes), " + survRows.length + "/" + rowEntries.length + " rows' subject keys survive the save→reload, and the pure-reload control still drops the chart (the save leg is what carries it).",
          campaign: "the bridge commit rides the server's leptos-port branch UNPUSHED — the campaign merge must land it for the floors to hold beyond this local build; on a merged-wire build WITHOUT it the same cycle re-measures 0/19 surviving (history above), so the X-CHART2 lesson stays one layer up: green cargo, dead browser path.",
        },
        saveDispatch: {
          domControls: saveDispatch.domControls,
          domControlsDispatchingSaveFileDocx: saveDispatch.domHits,
          specFact: "the ribbon spec (src/ribbon/spec.rs) carries 228 commands; the only save command on a control is saveFile (the ODT lane — the wire's named deferral); saveFileDocx is an OWNED name with NO page gesture, and standalone its arm hands the bytes to no download (file.rs save_file: 'saveFile ok (local — no docserver session)')",
          seam: SAVE_SEAM,
          bindingsUrl,
          note: "the bytes DO leave the page — through the app's own module (the SAME cached trunk bundle index.html imports; its exported serialize_document(handle) is the exact wasm export saveFileDocx's arm calls; the live handle is discovered by matching dump_model(h) against woProbe('model'), never assumed). The download event the task names does not exist for saveFileDocx on this build (no gesture; standalone the arm hands its bytes to no download — a docserver-session PUT is the only app path that carries them, same bytes). Every saved package is written under a probe-owned name in dist/, unzip-checked, and booted ?doc=<saved> through the app's own path.",
        },
        reloadIdentityControl: { identical: bootModel === afterReload, pixelsIdentical: pixelsRestored },
        restore: {
          finalReloadModelIdentical: restored,
          finalReloadPixelsIdentical: pixelsRestored,
          note: "every row re-seeded from the fixture boot (by URL — the previous row ends on ?doc=<saved>); the chart edits are session state BETWEEN rows (the save is a read of the live document), so the final fixture boot must be byte-identical to the pre-run boot model",
        },
        pageErrors: pageErrors.slice(0, 5),
      },
    };
    capture.chart3ActsProbe.savedPackages = meta.length
      ? fs.readdirSync(DIST).filter((f) => f.startsWith("wo-chart3-saved-")).sort() : [];
    const json = JSON.stringify(capture, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    for (const c of [COPY, COPY_SERVER]) {
      if (!c) continue;
      fs.mkdirSync(path.dirname(c), { recursive: true });
      fs.writeFileSync(c, json);
    }
    const surv = meta.filter((m) => m.survives).length;
    const mut = meta.filter((m) => m.mutated).length;
    console.log("census-chart3-acts: rows=" + meta.length + " survive=" + surv +
      " mutated=" + mut + " -> " + OUT + " (+ " + [COPY, COPY_SERVER].filter(Boolean).join(", ") + ")" +
      (restored ? " (restore exact)" : " (RESTORE NOT BYTE-IDENTICAL — recorded)"));
  } catch (err) {
    try { srv.kill("SIGKILL"); } catch (e2) { /* already dead */ }
    console.error("CHART3 ACTS PROBE FAIL", String(err).slice(0, 500));
    process.exit(1);
  }
})().catch((e) => {
  console.error("CHART3 ACTS PROBE FAIL", String(e).slice(0, 500));
  process.exit(1);
});
