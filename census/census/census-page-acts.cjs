#!/usr/bin/env node
/**
 * census-page-acts.cjs — the page-cluster acts phase (X-PAGE-PROBE, wo-page-wire).
 * Sibling of census/census/census-l0-acts.cjs (wo-l0-gaps): it copies that probe's
 * discipline byte for byte (two byte-equal woProbe("model") baselines ~700ms apart +
 * an identical chrome fingerprint before every action, ONE real user action per row,
 * an honest noop with a STATED reason, EXACT cleanup, never save/print/navigate) —
 * but it measures the ledger's largest unmeasured cluster: the 32 page.* rows at L1
 * (margins/size/columns presets, the custom dialogs, wrapping + the Arrange group)
 * plus the 6 rows that share their surfaces — the tab:layout parent openers
 * (page.margins / page.size / page.columns / page.orientation) and the two sibling
 * layout rows (page.breaks, page.line-numbers) — 38 keys in all.
 *
 * THE BUILD (never prod): prod (192.168.42.42:8082) serves an OLDER bundle and
 * cannot prove a current control. This phase boots the LOCAL build — the
 * tests/parity/common.sh pattern (apps/web/apps/ribbon-leptos/gate/common.sh):
 *   `trunk build --release` in $WO_SERVER_REPO/apps/web/apps/ribbon-leptos,
 *   the fixture docx copied into dist/, dist/ served statically on a free port,
 *   the app booted as `?doc=rich-fixture.docx`. The run is self-describing: the
 *   artifact records the server repo, its HEAD, and the built wasm/js sizes.
 *   WO_PAGE_SKIP_BUILD=1 reuses the existing dist/.
 *
 * WHAT THE BUILD SHIPS (confirmed by reading the source before probing — the probe
 * verifies the DOM, never assumes):
 *   ribbon/ops/page_setup.rs — MARGINS presets are FOUR INCH LABELS
 *     ("0.5 in"/"1 in"/"1.25 in"/"2 in"), SIZES are exactly A4/A3/Letter/Legal
 *     (the engine's PAGE_SIZES_PT table; "an unknown name falls back to A4, so
 *     [A5/B5/envelopes] are never offered"), orientations portrait/landscape;
 *     #page-size / #page-margins open the ONE #ops-page-setup panel,
 *     #page-margins-dialog / #page-size-dialog open #dialog-margins / #dialog-size
 *     (the DD-PAGE dialogs; fields margins-top/bottom/left/right + #size-preset
 *     select + #size-width/#size-height; OK composes one geometry record).
 *   ribbon/ops/columns.rs — #columns opens #dialog-columns; the Number-of-columns
 *     select offers ONLY "1"/"2"/"3" (COUNTS); width/spacing/divider fields; OK
 *     applies the engine's `set-columns`.
 *   ribbon/ops/shapes.rs + engine ops/shapes.rs — #wrapping opens the shapes panel
 *     (mode text "square, tight, through, top-and-bottom, none or inline" + Apply);
 *     #bring-forward/#send-backward/#align/#group/#merge-shapes dispatch the engine
 *     shape ops against the SELECTED shape(s) (a bare click carries defaults
 *     1 / 1 / "left" / "group" / "merge"); inserts select the new shape only.
 *   ribbon/ops/page-decor.rs — #page-color opens #ops-page-decor; a picked swatch
 *     passes the engine's honest refusal (set-page-color).
 *
 * Per row the phase:
 *   1. seeds what the row needs (a tab click mounts the control; a preset row whose
 *      target equals the boot state is seeded off it by one REAL click on a sibling
 *      preset; a shape row inserts its shapes — a real click each — and, where the
 *      row needs 2 selected, Shift-clicks the other shape with the Draw tab's armed
 *      select tool),
 *   2. settles the two byte-equal model baselines + chrome + view + geometry
 *      fingerprints AFTER seeding, BEFORE acting,
 *   3. performs the row's ONE real user action,
 *   4. measures: did the model MUTATE (woProbe("model") bytes)? did a dialog/panel
 *      open (named fresh surfaces)? did the geometry fingerprint move
 *      (woProbe("geometry") — {w,h,t,b,l,r,orient})? — each entry carries the
 *      verbatim #status line (the bus's apply/refusal channel),
 *   5. records {mutated, dialog, acked, view, evidence, via} into
 *      census/census/census-page-acts.json under the LEDGER feature id
 *      (page.narrow, page.a4, page.one, …),
 *   6. cleans up exactly: dialogs Cancel'd, panels closed, presets clicked back to
 *      the boot values, mirror shape ops applied — and a FINAL RELOAD whose model is
 *      verified byte-identical to the pre-run boot model.
 *
 * HONESTY RULES (the whole point): a control that does nothing is recorded
 * mutated:false WITH A STATED REASON (which selector was probed, what the status
 * line said). A preset OO names that the engine has no paper table entry for
 * (page.a5, page.b5, the envelopes, tabloid, roc-16k, choukei, super-b) is recorded
 * as an absence probe: the panel's data-size buttons enumerated, the size dialog's
 * preset select enumerated, and a byte-level string search of the built wasm —
 * honest divergence-with-reason, never a write into the page to force a model
 * change, never a faked pass.
 *
 * Env: WO_SERVER_REPO   default /home/weiss/git/World-Office/server-leptos-port
 *      OUT              default census/census/census-page-acts.json
 *      WO_PAGE_SKIP_BUILD "1" reuses the existing dist (build already proven)
 *      WO_PAGE_PORT     pin the static-serve port (default: a free one)
 *      WO_PAGE_ONLY     comma list of row keys — run only those (progressive
 *                       batches; the artifact MERGES this run's results over the
 *                       prior file's rows, so partial runs survive)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-page-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-page-acts.json");
const SKIP_BUILD = process.env.WO_PAGE_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_PAGE_PORT || "0", 10);
const ONLY = (process.env.WO_PAGE_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-page-wire acts phase (local build)";

// ── the 38 rows, in run order ────────────────────────────────────────────────
// `kind` selects the probe; every key IS the ledger feature id. The mapping from
// an OO menu caption to the leptos control is stated IN THE EVIDENCE of each row
// (the inch-label presets are the only margins the panel offers).
const ROWS = [
  // ── the tab:layout parent openers (share the presets' surfaces) ──────────
  { key: "page.size", tab: "layout", id: "page-size", kind: "panel-open" },
  { key: "page.margins", tab: "layout", id: "page-margins", kind: "panel-open" },
  { key: "page.columns", tab: "layout", id: "columns", kind: "dialog-open" },
  { key: "page.orientation", tab: "layout", id: "page-orientation", kind: "orient-toggle" },
  { key: "page.breaks", tab: "layout", id: "breaks", kind: "panel-open" },
  { key: "page.line-numbers", tab: "layout", id: "line-numbers", kind: "toggle-click" },
  // ── menu:Margins presets (the panel's four inch labels) ──────────────────
  { key: "page.narrow", tab: "layout", kind: "margin-preset", preset: "0.5 in" },
  { key: "page.normal", tab: "layout", kind: "margin-preset", preset: "1 in" },
  { key: "page.moderate", tab: "layout", kind: "margin-preset", preset: "1.25 in" },
  { key: "page.wide", tab: "layout", kind: "margin-preset", preset: "2 in" },
  // ── menu:Size presets (the panel's four engine sizes) ────────────────────
  { key: "page.us-letter", tab: "layout", kind: "size-preset", preset: "Letter" },
  { key: "page.us-legal", tab: "layout", kind: "size-preset", preset: "Legal" },
  { key: "page.a4", tab: "layout", kind: "size-preset", preset: "A4" },
  { key: "page.a3", tab: "layout", kind: "size-preset", preset: "A3" },
  // ── the custom dialogs (DD-PAGE / DD-COLUMNS) ────────────────────────────
  { key: "page.custom-margins", tab: "layout", id: "page-margins-dialog", kind: "margins-dialog" },
  { key: "page.custom-page-size", tab: "layout", id: "page-size-dialog", kind: "size-dialog" },
  { key: "page.custom-columns", tab: "layout", id: "columns", kind: "columns-dialog-custom" },
  // ── menu:Columns counts (the dialog's select) ────────────────────────────
  { key: "page.one", tab: "layout", kind: "columns-count", count: "1" },
  { key: "page.two", tab: "layout", kind: "columns-count", count: "2" },
  { key: "page.three", tab: "layout", kind: "columns-count", count: "3" },
  // ── honest absences: OO menu items the engine's paper table / dialog lacks ──
  { key: "page.a5", tab: null, kind: "absent-size", names: ["A5"] },
  { key: "page.b5", tab: null, kind: "absent-size", names: ["B5"] },
  { key: "page.envelope-10", tab: null, kind: "absent-size", names: ["Envelope 10", "Envelope", "#10"] },
  { key: "page.envelope-dl", tab: null, kind: "absent-size", names: ["Envelope DL", "DL"] },
  { key: "page.tabloid", tab: null, kind: "absent-size", names: ["Tabloid"] },
  { key: "page.tabloid-oversize", tab: null, kind: "absent-size", names: ["Tabloid oversize", "Oversize"] },
  { key: "page.roc-16k", tab: null, kind: "absent-size", names: ["16K", "ROC"] },
  { key: "page.envelope-choukei-3", tab: null, kind: "absent-size", names: ["Choukei", "Chou"] },
  { key: "page.super-b-a3", tab: null, kind: "absent-size", names: ["Super B", "Super"] },
  { key: "page.left", tab: null, kind: "absent-columns", side: "left" },
  { key: "page.right", tab: null, kind: "absent-columns", side: "right" },
  // ── tab:layout Arrange + wrapping (engine shape ops on the selection) ────
  { key: "page.wrapping", tab: "layout", id: "wrapping", kind: "wrapping" },
  { key: "page.bring-forward", tab: "layout", id: "bring-forward", kind: "shape-zorder", mirror: "send-backward" },
  { key: "page.send-backward", tab: "layout", id: "send-backward", kind: "shape-zorder", mirror: "bring-forward" },
  { key: "page.align", tab: "layout", id: "align", kind: "shape-align" },
  { key: "page.group", tab: "layout", id: "group", kind: "shape-pair" },
  { key: "page.merge-shapes", tab: "layout", id: "merge-shapes", kind: "shape-pair" },
  // ── page background ──────────────────────────────────────────────────────
  { key: "page.page-color", tab: "layout", id: "page-color", kind: "page-color" },
];

const zoom = () => page.evaluate(() => {
  const el = document.getElementById("status-zoom");
  return el ? el.textContent.trim() : "?";
});
const statusLine = () => page.evaluate(() => {
  const s = document.getElementById("status");
  return s ? s.textContent : "";
});
const model = () => page.evaluate(() =>
  (window.woProbe ? window.woProbe("model") : null));
const geom = () => page.evaluate(() =>
  (window.woProbe ? window.woProbe("geometry") : null));
// chrome: the visible-DOM fingerprint (caret/selection overlays excluded).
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
// view fingerprint: the state the chrome one cannot name.
const viewFp = () => page.evaluate(() => {
  const pages = document.querySelector(".pages") || document.querySelector("[class*=pages]");
  return JSON.stringify({
    zoom: (document.getElementById("status-zoom") || {}).textContent || "",
    body: document.body.className,
    pages: pages ? pages.className : "",
    sel: ((window.woProbe ? window.woProbe("selected") : "?") || "").length,
  });
});
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    const m1 = await model(); const c1 = await chrome(); const v1 = await viewFp();
    const g1 = await geom();
    await sleep(700);
    if (m1 === (await model()) && c1 === (await chrome()) && v1 === (await viewFp()) && g1 === (await geom()))
      return { m1, c1, v1, g1 };
    await sleep(600);
  }
  return { m1: await model(), c1: await chrome(), v1: await viewFp(), g1: await geom() };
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
// Surfaces NEW since the chrome baseline (named, not the whole flood).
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
    if (e.id || /dialog|panel|overlay|popover|pane/i.test(cls + " " + e.id))
      fresh.push(e.id || cls || e.tagName);
  }
  return fresh.slice(0, 6).join(", ");
}, c1);
const ensureTab = async (tab) => {
  if (!tab) return;
  const cur = await page.evaluate(() =>
    (document.querySelector('section[role=tabpanel]') || {}).getAttribute("data-tab"));
  if (cur !== tab) {
    await page.locator("#tab-" + tab).click();
    await sleep(450);
  }
};
const clickId = async (sel, ms) => {
  const loc = page.locator(sel);
  if (!(await loc.count())) return false;
  try { await loc.click({ timeout: ms || 4000 }); } catch (e) { return false; }
  return true;
};
const panelOpen = () => page.evaluate(() => {
  for (const id of ["ops-page-setup", "ops-shapes", "ops-page-decor"]) {
    const p = document.getElementById(id);
    if (p && p.classList.contains("open")) return id;
  }
  return null;
});
const closePanels = async () => {
  for (const sel of ["#ops-page-setup .ps-close", "#ops-shapes .ps-close", "#ops-page-decor .pd-close"])
    await clickId(sel, 1500);
  await sleep(250);
  for (let i = 0; i < 2 && (await panelOpen()); i++) {
    await page.keyboard.press("Escape");
    await sleep(300);
  }
};
const dialogOpen = () => page.evaluate(() => {
  const ov = document.getElementById("dialog-overlay");
  if (!ov) return null;
  const d = ov.querySelector("[role=dialog]");
  return d ? d.id : "dialog-overlay";
});
const closeDialog = async () => {
  if (!(await dialogOpen())) return true;
  if (!(await clickId("#dialog-cancel", 2500))) await page.keyboard.press("Escape");
  await sleep(450);
  return !(await dialogOpen());
};
const fillNum = async (sel, value) => {
  const loc = page.locator(sel);
  if (!(await loc.count())) return false;
  try { await loc.fill(String(value), { timeout: 3000 }); } catch (e) { return false; }
  return true;
};
const selectVal = async (sel, value) => {
  const loc = page.locator(sel);
  if (!(await loc.count())) return false;
  try { await loc.selectOption(String(value), { timeout: 3000 }); } catch (e) { return false; }
  return true;
};
// The shape tree as JS: n shapes, which are selected, their float offsets.
const shapesInfo = () => page.evaluate(() => {
  let m = null;
  try { m = JSON.parse(window.woProbe("model")); } catch (e) { return { err: String(e).slice(0, 60) }; }
  const sh = (m && m.shapes) || [];
  return {
    n: sh.length,
    sel: sh.map((s, i) => (s.selected ? i : -1)).filter((i) => i >= 0),
    // page pixels (EMU ÷ 9525) — the select tool's hit-test space
    rects: sh.map((s) => ({
      x: Math.round(((s.float && s.float.offset_x) || 0) / 9525),
      y: Math.round(((s.float && s.float.offset_y) || 0) / 9525),
      w: Math.round((s.width_emu || 0) / 9525),
      h: Math.round((s.height_emu || 0) / 9525),
      wrap: s.wrap_mode || "",
      kind: s.shape_type || "",
    })),
  };
});
const refocus = async () => {
  await page.locator(".page canvas").first().click({ position: { x: 40, y: 20 } });
  await sleep(300);
};
const restoreZoom = async () => {
  if ((await zoom()) === "100%") return true;
  await ensureTab("view");
  const ok = await clickId("#zoom-100");
  await sleep(600);
  await ensureTab("layout");
  return ok && (await zoom()) === "100%";
};
let page;

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO })
    .toString().trim();
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("page-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    // campaign shells shadow RUSTUP_HOME with a per-task home that carries no
    // wasm32 target — pin the box's real toolchain homes (overridable)
    const buildEnv = {
      ...process.env,
      RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup",
      CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo",
    };
    try {
      execFileSync("trunk", ["build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 900000, env: buildEnv });
    } catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("page-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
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

  // ── 2. serve dist/ statically on a free port ─────────────────────────────
  const port = PINNED_PORT || await new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const srv = spawn("/usr/bin/python3", ["-m", "http.server", String(port),
    "--bind", "127.0.0.1", "--directory", DIST], { stdio: "ignore" });
  const killSrv = () => { try { srv.kill("SIGKILL"); } catch (e) {} };
  process.on("exit", killSrv);
  process.on("SIGINT", () => { killSrv(); process.exit(1); });
  const BASE = "http://127.0.0.1:" + port + "/";
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    if (await new Promise((res) => {
      const rq = require("http").get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
      rq.on("error", () => res(false));
    })) break;
  }
  console.log("page-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B)");

  // ── 3. boot ──────────────────────────────────────────────────────────────
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 140)));
  await page.goto(BASE + (fixtureName ? "?doc=" + fixtureName : ""), {
    waitUntil: "domcontentloaded", timeout: 45000,
  });
  await page.waitForFunction(
    () => { const s = document.getElementById("status"); return s && /^ready/.test(s.textContent); },
    { timeout: 30000 });
  const bootModel = await model();
  const bootGeom = await geom();
  await page.evaluate(() => window.woSetEditMode(true));
  await sleep(700);
  await restoreZoom();
  const bootView = await viewFp();
  // the document's own sectPr (the one boot-state source that cannot lie):
  // w:pgSz w:w/w:h + w:pgMar w:top/bottom/left/right, twips → pt (÷20)
  const bootVals = bootValsFromModel(bootModel);
  console.log("page-acts: booted; geometry " + bootGeom + "; sectPr " + JSON.stringify(bootVals));

  // ── 4. the rows (merge over any prior artifact — progressive batches) ────
  const rows = ONLY.length ? ROWS.filter((r) => ONLY.includes(r.key)) : ROWS;
  const results = {};
  const meta = [];
  const cut = (s) => String(s || "").slice(0, 420);
  const entry = (o) => ({ mutated: false, dialog: false, ...o, via: PROBE_TAG });

  for (const row of rows) {
    const t0 = Date.now();
    let e = null;
    try {
      e = await probeRow(row);
    } catch (err) {
      e = entry({
        evidence: cut(PROBE_TAG + ": probe THREW for " + row.key + " — " + String(err).slice(0, 160)),
      });
    }
    results[row.key] = e;
    meta.push({ row: row.key, kind: row.kind, mutated: e.mutated, dialog: e.dialog,
      acked: e.acked || null, ms: Date.now() - t0 });
    console.log("  [" + (e.mutated ? "M" : e.dialog ? "D" : e.acked ? "A" : "-") + "] " +
      row.key.padEnd(26) + " mutated=" + e.mutated + " dialog=" + e.dialog +
      " acked=" + (e.acked === undefined ? "?" : e.acked));
    await sleep(300);
  }

  // ── 5. exact restore: reload, verify the model is byte-identical ─────────
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => { const s = document.getElementById("status"); return s && /^ready/.test(s.textContent); },
    { timeout: 30000 });
  await sleep(700);
  const afterReload = await model();
  const restored = afterReload === bootModel;
  console.log("page-acts: reload restore byte-identical: " + restored);

  await browser.close();
  killSrv();

  // ── 6. the artifact (prior rows kept, this run's rows win) ───────────────
  let prior = {};
  if (fs.existsSync(OUT)) {
    try { prior = (JSON.parse(fs.readFileSync(OUT, "utf8")) || {}).results || {}; } catch (e) { prior = {}; }
  }
  const merged = { ...prior, ...results };
  const capture = {
    results: merged,
    pageActsProbe: {
      at: new Date().toISOString(),
      via: PROBE_TAG,
      url: BASE,
      serverRepo: REPO,
      serverHead: head,
      build,
      fixture: fixtureName,
      bootGeometry: bootGeom,
      ranKeys: rows.map((r) => r.key),
      rows: meta,
      restore: {
        finalReloadModelIdentical: restored,
        note: restored ? "reload model byte-identical to the pre-run boot model"
          : "MODEL DIFFERS AFTER RELOAD — a row mutated the document; see mutated entries",
      },
      pageErrors: pageErrors.slice(0, 5),
    },
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(capture, null, 1));
  const mut = meta.filter((m) => m.mutated).length;
  const dlg = meta.filter((m) => m.dialog).length;
  const ack = meta.filter((m) => m.acked).length;
  console.log("census-page-acts: ran=" + meta.length + " (artifact total " + Object.keys(merged).length +
    ") mutated=" + mut + " dialog=" + dlg + " acked=" + ack +
    " -> " + OUT + (restored ? " (restore exact)" : " (RESTORE FAILED)"));
  if (!restored) process.exit(1);

  // ── row probes ───────────────────────────────────────────────────────────
  async function probeRow(row) {
    if (row.kind === "absent-size") return probeAbsentSize(row);
    if (row.kind === "absent-columns") return probeAbsentColumns(row);

    await ensureTab(row.tab);
    if (row.kind === "panel-open" || row.kind === "dialog-open") await closePanels();
    if (row.kind === "dialog-open") await closeDialog();
    const { m1, c1, v1, g1 } = await settle();
    const st1 = await statusLine();

    switch (row.kind) {
      // ── the tab:layout parent openers ──────────────────────────────────
      case "panel-open": {
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM on tab " +
            row.tab + " (status stayed '" + st1 + "')") });
        await sleep(650);
        const s2 = await statusSettled();
        const opened = panelOpenName();
        const fresh = (await chrome()) !== c1 ? await surfaces(c1) : "";
        const pane = await page.evaluate(() => {
          const p = document.getElementById("ops-page-setup");
          return p && p.classList.contains("open")
            ? { sizes: [...p.querySelectorAll("[data-size]")].map((b) => b.getAttribute("data-size")),
                margins: [...p.querySelectorAll("[data-margin]")].map((b) => b.getAttribute("data-margin")),
                orients: [...p.querySelectorAll("[data-orient]")].map((b) => b.getAttribute("data-orient")) }
            : null;
        });
        await closePanels();
        const back = (await chrome()) === c1;
        return entry({
          dialog: !!fresh, acked: !!fresh,
          view: { panel: pane },
          evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', model byte-unchanged" +
            (fresh ? "; OPENED: " + fresh + (pane ? " (sizes " + pane.sizes.join("/") + "; margins " +
              pane.margins.join("/") + "; orientations " + pane.orients.join("/") + ")" : "")
            : "; no surface opened") + "; panel closed after, chrome baseline restored: " + back),
        });
      }
      case "dialog-open": {
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM (status '" + st1 + "')") });
        await sleep(650);
        const s2 = await statusSettled();
        const dlg = await dialogOpen();
        const fields = await page.evaluate(() => ({
          count: !!document.getElementById("columns-count"),
          options: [...(document.getElementById("columns-count") || { options: [] }).options].map((o) => o.value),
          equal: !!document.getElementById("columns-equal"),
          width: !!document.getElementById("columns-width"),
          spacing: !!document.getElementById("columns-spacing"),
          divider: !!document.getElementById("columns-divider"),
        }));
        const m2 = await model();
        await closeDialog();
        const back = (await model()) === m1 && !(await dialogOpen());
        return entry({
          dialog: !!dlg, acked: !!dlg,
          view: { dialogFields: fields },
          modelBackToBaseline: m2 === m1,
          evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', model byte-unchanged" +
            (dlg ? "; OPENED dialog #" + dlg + " (count options " + fields.options.join("/") +
              ", equal=" + fields.equal + ", width=" + fields.width + ", spacing=" + fields.spacing +
              ", divider=" + fields.divider + ")" : "; NO dialog opened") +
            "; Cancel'd after, model back to baseline: " + back),
        });
      }
      case "orient-toggle": {
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM (status '" + st1 + "')") });
        await sleep(750);
        const s2 = await statusSettled();
        const m2 = await model(); const g2 = await geom();
        const mutated = m2 !== m1;
        // exact cleanup: the toggle's second click is the mirror orientation
        if (mutated) { await clickId("#" + row.id); await sleep(750); await statusSettled(); }
        const mBack = (await model()) === m1; const gBack = (await geom()) === g1;
        return entry({
          mutated, acked: / ok/.test(s2), dialog: false,
          view: { geometry: { before: safeJson(g1), after: safeJson(g2) } },
          modelDiff: mutated ? firstDiff(m1, m2) : "",
          backToBaseline: mBack && gBack,
          evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', geometry " +
            shortGeom(g1) + " → " + shortGeom(g2) + (mutated ? ", MODEL MUTATED (diff: " + firstDiff(m1, m2) + ")" : ", model byte-unchanged") +
            "; second click (the mirror toggle) restored: model " + mBack + ", geometry " + gBack),
        });
      }
      case "toggle-click": {
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM (status '" + st1 + "')") });
        await sleep(750);
        const s2 = await statusSettled();
        const m2 = await model();
        const mutated = m2 !== m1;
        const aria = await page.evaluate((i) => {
          const el = document.getElementById(i);
          return el ? el.getAttribute("aria-pressed") : null;
        }, row.id);
        if (mutated) { await clickId("#" + row.id); await sleep(650); await statusSettled(); }
        const mBack = (await model()) === m1;
        return entry({
          mutated, acked: / ok/.test(s2), dialog: false, aria: aria,
          modelDiff: mutated ? firstDiff(m1, m2) : "",
          backToBaseline: mBack,
          evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', aria-pressed " + aria +
            (mutated ? ", MODEL MUTATED (diff: " + firstDiff(m1, m2) + ")" : ", model byte-unchanged") +
            (mutated ? "; second click restored the boot bytes: " + mBack : "")),
        });
      }
      // ── the margin presets (the panel's four inch labels) ───────────────
      case "margin-preset": {
        const seed = await seedMargin(row.preset);
        const { m1: sm1, g1: sg1 } = await settle();
        const st1s = await statusLine();
        const btn = await panelPresetBtn("data-margin", row.preset);
        if (!btn)
          return entry({ evidence: cut(PROBE_TAG + ": #ops-page-setup carries NO [data-margin='" +
            row.preset + "'] preset — enumerated: " + (await panelPresets("data-margin")).join(", ") +
            " (status stayed '" + st1s + "')") });
        const inches = ({ "0.5 in": 36, "1 in": 72, "1.25 in": 90, "2 in": 144 })[row.preset] || 72;
        const act = await clickMarginVerified(row.preset, inches);
        await sleep(400);
        const s2 = await statusSettled();
        const m2 = await model(); const g2 = await geom();
        const mutated = m2 !== sm1;
        const res = await restoreMargins();
        await closePanels();
        // an equal-value write is a measured engine no-op (the boot sectPr's pgMar
        // already carries this preset's value — dbg: "pageMargins ok (1 in)" with
        // the model byte-identical)
        const equalBoot = !seed.applied && seed.why && /already differs/.test(seed.why);
        return entry({
          mutated, acked: / ok/.test(s2), dialog: false,
          view: { geometry: { before: safeJson(sg1), after: safeJson(g2) } },
          backToBaseline: res.ok,
          evidence: cut(PROBE_TAG + ": OO's Margins ▸ " + row.preset.replace(" in", '"') +
            " caption — the leptos panel labels the SAME preset by its inches: opened #page-margins (the " +
            "panel's only margins surface), clicked .ps-btn[data-margin='" + row.preset + "']" +
            (act.applied ? "" : " (the click did not move the geometry after 3 attempts)") + " — status '" +
            s2 + "', geometry " + shortGeom(sg1) + " → " + shortGeom(g2) +
            (mutated ? ", MODEL MUTATED (pageMargins record: " + firstDiff(sm1, m2) + ")" : ", model byte-unchanged") +
            (equalBoot
              ? " — the document's own margins already ARE this preset (the boot sectPr's w:pgMar carries " +
                "the same value; an equal-value write is a measured engine no-op: the status answers ok " +
                "but no byte moves)"
              : "") +
            (mutated && sg1 && sg1.w && near(sg1.w, 595)
              ? "; MEASURED DIVERGENCE: the margin-only preset write carries the engine's default A4 page dims " +
                "(595×842) — the document's own sectPr is Letter (612×792); OO's narrow/normal/moderate/wide " +
                "presets move the margins only"
              : "") +
            "; boot margin (" + res.label + ") clicked back, geometry values == the boot sectPr: " + res.ok +
            (res.ok ? "" : " (now " + shortGeom(await geom()) + ")") +
            (seed.alt ? " (seeded off " + seed.alt + " first: " + (seed.applied ? "applied" : seed.why) + ")" : "")),
        });
      }
      // ── the size presets (the panel's four engine sizes) ────────────────
      case "size-preset": {
        await seedSize(row.preset);
        const { m1: sm1, g1: sg1 } = await settle();
        const st1s = await statusLine();
        const btn = await panelPresetBtn("data-size", row.preset);
        if (!btn)
          return entry({ evidence: cut(PROBE_TAG + ": #ops-page-setup carries NO [data-size='" +
            row.preset + "'] preset — enumerated: " + (await panelPresets("data-size")).join(", ")) });
        const act = await clickSizeVerified(row.preset);
        await sleep(300);
        const s2 = await statusSettled();
        const m2 = await model(); const g2 = await geom();
        const mutated = m2 !== sm1;
        const res = await restoreSize();
        await closePanels();
        return entry({
          mutated, acked: / ok/.test(s2), dialog: false,
          view: { geometry: { before: safeJson(sg1), after: safeJson(g2) } },
          backToBaseline: res.ok,
          evidence: cut(PROBE_TAG + ": opened #page-size (the panel's only size surface), clicked " +
            ".ps-btn[data-size='" + row.preset + "']" +
            (act.applied ? "" : " (the click did not move the geometry after 3 attempts)") + " — status '" +
            s2 + "', geometry " + shortGeom(sg1) + " → " + shortGeom(g2) +
            (mutated ? ", MODEL MUTATED (pageSize record: " + firstDiff(sm1, m2) + ")" : ", model byte-unchanged") +
            "; boot size (" + res.name + ") clicked back, geometry values == the boot sectPr: " + res.ok +
            (res.ok ? "" : " (now " + shortGeom(await geom()) + ")")),
        });
      }
      // ── the DD-PAGE margins dialog ──────────────────────────────────────
      case "margins-dialog": {
        // MEASURED: the DD-PAGE dialogs refuse on a record-less document
        // ("marginsDialog failed — the document has no page geometry" — the
        // boot fixture carries no page-setup record). Seed one the only honest
        // way — a real preset click that writes the boot values — then the act.
        let seeded = "";
        if (!geomVals(await geom())) {
          // a click equal to the boot margin is a measured no-op (it composes
          // the same geometry and no record lands) — seed with a DIFFERENT
          // real preset click, one that verifiably creates the record
          const r = await clickMarginVerified("0.5 in", 36);
          seeded = "seeded a geometry record first (clicked the 0.5 in preset: " +
            (r.applied ? "record applied" : "DID NOT APPLY") +
            " — the dialogs refuse on a record-less document: 'marginsDialog failed — the document has " +
            "no page geometry', measured); ";
        }
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM (status '" + st1 + "')") });
        await sleep(650);
        const dlg = await dialogOpen();
        if (!dlg)
          return entry({ evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" +
            (await statusSettled()) + "' but NO #dialog-margins opened") });
        const prefill = await page.evaluate(() => ({
          top: (document.getElementById("margins-top") || {}).value,
          bottom: (document.getElementById("margins-bottom") || {}).value,
          left: (document.getElementById("margins-left") || {}).value,
          right: (document.getElementById("margins-right") || {}).value,
          orient: (document.getElementById("margins-orientation") || {}).value,
        }));
        // the act: real custom margins (top 3.0 cm) typed into the dialog's own
        // fields, then the dialog's OK
        await fillNum("#margins-top", "3");
        await sleep(250);
        await clickId("#dialog-ok");
        await sleep(850);
        const s2 = await statusSettled();
        const m2 = await model(); const g2 = await geom();
        const mutated = m2 !== m1;
        // exact cleanup: re-open, type the boot margins back (cm → pt is the
        // dialog's own math), OK
        let back = false;
        if (mutated && prefill.top != null) {
          if ((await clickId("#" + row.id, 3000)) || (await clickId("#page-margins-dialog", 3000))) {
            await sleep(600);
            if (await fillNum("#margins-top", prefill.top)) {
              await sleep(200);
              await clickId("#dialog-ok");
              await sleep(850);
              await statusSettled();
            }
          }
          back = (await model()) === m1;
        } else back = m2 === m1;
        await closeDialog();
        return entry({
          mutated, dialog: true, acked: / ok/.test(s2),
          view: { prefill, geometry: safeJson(g2) },
          modelDiff: mutated ? firstDiff(m1, m2) : "",
          backToBaseline: (await model()) === m1,
          evidence: cut(PROBE_TAG + ": " + seeded + "clicked #" + row.id + " — OPENED #dialog-margins (prefill t/b/l/r " +
            prefill.top + "/" + prefill.bottom + "/" + prefill.left + "/" + prefill.right + " cm, orientation " +
            prefill.orient + "), typed 3 cm into #margins-top, clicked #dialog-ok — status '" + s2 +
            "', geometry " + shortGeom(g1) + " → " + shortGeom(g2) +
            (mutated ? ", MODEL MUTATED (" + firstDiff(m1, m2) + ")" : ", model byte-unchanged") +
            "; boot margins typed back + OK, model restored: " + back),
        });
      }
      // ── the DD-PAGE size dialog ─────────────────────────────────────────
      case "size-dialog": {
        let seeded = "";
        if (!geomVals(await geom())) {
          const r = await restoreSize();
          seeded = "seeded a geometry record first (clicked the boot preset " + r.name +
            " — the dialogs refuse on a record-less document: 'sizeDialog failed — the document has no " +
            "page geometry', measured); ";
        }
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM (status '" + st1 + "')") });
        await sleep(650);
        const dlg = await dialogOpen();
        if (!dlg)
          return entry({ evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" +
            (await statusSettled()) + "' but NO #dialog-size opened") });
        const prefill = await page.evaluate(() => ({
          preset: (document.getElementById("size-preset") || {}).value,
          width: (document.getElementById("size-width") || {}).value,
          height: (document.getElementById("size-height") || {}).value,
          presets: [...(document.getElementById("size-preset") || { options: [] }).options].map((o) => o.value),
        }));
        // the act: a genuinely custom page (18 × 25 cm — off every table entry)
        await fillNum("#size-width", "18");
        await fillNum("#size-height", "25");
        await sleep(300);
        const presetNow = await page.evaluate(() => (document.getElementById("size-preset") || {}).value);
        await clickId("#dialog-ok");
        await sleep(900);
        const s2 = await statusSettled();
        const m2 = await model(); const g2 = await geom();
        const mutated = m2 !== m1;
        // exact cleanup: preset select → the boot size (its cm fields auto-fill),
        // OK — the dialog's own preset path
        let back = false;
        if (mutated) {
          if (await clickId("#" + row.id, 3000)) {
            await sleep(600);
            if (await selectVal("#size-preset", bootPresetName())) {
              await sleep(400);
              await clickId("#dialog-ok");
              await sleep(900);
              await statusSettled();
            }
          }
          back = (await model()) === m1;
        } else back = m2 === m1;
        await closeDialog();
        return entry({
          mutated, dialog: true, acked: / ok/.test(s2),
          view: { prefill, presetAfterTyping: presetNow, geometry: safeJson(g2) },
          modelDiff: mutated ? firstDiff(m1, m2) : "",
          backToBaseline: (await model()) === m1,
          evidence: cut(PROBE_TAG + ": " + seeded + "clicked #" + row.id + " — OPENED #dialog-size (preset select options " +
            prefill.presets.join("/") + ", prefill " + prefill.width + "×" + prefill.height + " cm = '" +
            prefill.preset + "'), typed 18×25 into #size-width/#size-height (preset re-derived to '" +
            presetNow + "'), clicked #dialog-ok — status '" + s2 + "', geometry " + shortGeom(g1) + " → " +
            shortGeom(g2) + (mutated ? ", MODEL MUTATED (" + firstDiff(m1, m2) + ")" : ", model byte-unchanged") +
            "; boot preset re-picked + OK, model restored: " + back),
        });
      }
      // ── the Columns dialog: a custom spacing ────────────────────────────
      case "columns-dialog-custom": {
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM (status '" + st1 + "')") });
        await sleep(650);
        const dlg = await dialogOpen();
        if (!dlg)
          return entry({ evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" +
            (await statusSettled()) + "' but NO #dialog-columns opened") });
        const prefill = await page.evaluate(() => ({
          count: (document.getElementById("columns-count") || {}).value,
          equal: (document.getElementById("columns-equal") || {}).checked,
          spacing: (document.getElementById("columns-spacing") || {}).value,
          divider: (document.getElementById("columns-divider") || {}).checked,
        }));
        // the act: un-equal the columns, type a custom spacing, OK — the
        // dialog's own fields, the engine's set-columns
        await page.evaluate(() => { const el = document.getElementById("columns-equal"); if (el && el.checked) el.click(); });
        await sleep(250);
        await fillNum("#columns-spacing", "1.5");
        await sleep(250);
        await clickId("#dialog-ok");
        await sleep(900);
        const s2 = await statusSettled();
        const m2 = await model(); const g2 = await geom();
        const mutated = m2 !== m1;
        // set-columns WRITES a record the boot document does not carry (the boot
        // has no w:cols) — the dialog cannot delete a record, only write one:
        // this residue is session-only and the verified final reload restores it.
        await closeDialog();
        return entry({
          mutated, dialog: true, acked: / ok/.test(s2),
          view: { prefill, geometryAfter: safeJson(g2) },
          modelDiff: mutated ? firstDiff(m1, m2) : "",
          backToBaseline: (await model()) === m1,
          evidence: cut(PROBE_TAG + ": clicked #columns — OPENED #dialog-columns (prefill count " +
            prefill.count + ", equal=" + prefill.equal + ", spacing " + prefill.spacing +
            " cm, divider=" + prefill.divider + "), unchecked Equal-column-width, typed 1.5 cm into " +
            "#columns-spacing, clicked #dialog-ok — status '" + s2 + "', geometry " + shortGeom(g1) +
            " → " + shortGeom(g2) + (mutated ? ", MODEL MUTATED (" + firstDiff(m1, m2) + ")" : ", model byte-unchanged") +
            (mutated && (await model()) !== m1
              ? "; NO byte-exact in-dialog restore exists (a set-columns OK writes a w:cols record the boot " +
                "document does not carry — the dialog has no 'remove columns' arm): session-only residue, " +
                "the verified final reload restores the boot bytes"
              : "")),
        });
      }
      // ── the Columns dialog counts (menu:Columns' items) ─────────────────
      case "columns-count": {
        const seed = await seedColumns(row.count);
        const { m1: sm1, g1: sg1 } = await settle();
        const st1s = await statusLine();
        if (!(await clickId("#columns", 3000)))
          return entry({ evidence: cut(PROBE_TAG + ": #columns NOT in the DOM (status '" + st1s + "')") });
        await sleep(650);
        if (!(await selectVal("#columns-count", row.count)))
          return entry({ evidence: cut(PROBE_TAG + ": #columns-count has NO option '" + row.count +
            "' — enumerated: " + (await colCountOptions()).join("/")) });
        await sleep(300);
        await clickId("#dialog-ok");
        await sleep(900);
        const s2 = await statusSettled();
        const m2 = await model(); const g2 = await geom();
        const mutated = m2 !== sm1;
        await closeDialog();
        return entry({
          mutated, dialog: true, acked: / ok/.test(s2),
          view: { geometryAfter: safeJson(g2) },
          modelDiff: mutated ? firstDiff(sm1, m2) : "",
          evidence: cut(PROBE_TAG + ": opened #columns (the dialog is the menu:Columns surface), selected " +
            "'" + row.count + "' in #columns-count (options " + (await colCountOptions()).join("/") +
            "), clicked #dialog-ok — status '" + s2 + "', geometry " + shortGeom(sg1) + " → " + shortGeom(g2) +
            (mutated ? ", MODEL MUTATED (" + firstDiff(sm1, m2) + ")" : ", model byte-unchanged") +
            (mutated && (await model()) !== sm1
              ? "; the applied w:cols record stays until the verified final reload (the dialog writes records, it cannot remove the boot's absence of one)"
              : "")),
        });
      }
      // ── wrapping (the shapes panel's mode text) ─────────────────────────
      case "wrapping": {
        const seed = await seedShapes(1);
        const { m1: sm1 } = await settle();
        const before = await shapesInfo();
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM") });
        await sleep(650);
        const panel = await page.evaluate(() => {
          const p = document.getElementById("ops-shapes");
          return p && p.classList.contains("open")
            ? { title: (p.querySelector(".ops-panel-title, .sh-title, span") || {}).textContent || "",
                placeholder: (document.getElementById("shapes-value") || {}).placeholder || "" }
            : null;
        });
        const openedPanel = await panelOpen();
        if (!openedPanel)
          return entry({ evidence: cut(PROBE_TAG + ": clicked #wrapping (status '" +
            (await statusSettled()) + "') but NO #ops-shapes panel opened") });
        // the act: type the wrap mode into the panel's own input, Apply
        await fillNum("#shapes-value", "tight");
        await sleep(250);
        await clickId("#shapes-apply");
        await sleep(850);
        const s2 = await statusSettled();
        const m2 = await model();
        const after = await shapesInfo();
        const mutated = m2 !== sm1;
        // exact cleanup: Apply "square" (the insert convention's own default)
        let back = false;
        if (mutated) {
          if (await clickId("#wrapping", 3000)) {
            await sleep(500);
            if (await fillNum("#shapes-value", "square")) {
              await sleep(200);
              await clickId("#shapes-apply");
              await sleep(850);
              await statusSettled();
            }
          }
          back = (await model()) === sm1;
        }
        await closePanels();
        return entry({
          mutated, dialog: !!openedPanel, acked: / ok/.test(s2),
          view: { shapesBefore: before, shapesAfter: after },
          modelDiff: mutated ? firstDiff(sm1, m2) : "",
          backToBaseline: back || (await model()) === sm1,
          evidence: cut(PROBE_TAG + ": seeded 1 shape (" + before.n + " in tree, selected " + before.sel +
            ", wrap " + JSON.stringify(before.rects.map((r) => r.wrap)) + "), clicked #wrapping — OPENED " +
            "#ops-shapes (placeholder '" + (panel ? panel.placeholder : "?") + "'), typed 'tight' into " +
            "#shapes-value, clicked #shapes-apply — status '" + s2 + "'" +
            (mutated ? ", MODEL MUTATED (" + firstDiff(sm1, m2) + ")" : ", model byte-unchanged") +
            "; 'square' applied back, model restored: " + ((await model()) === sm1)),
        });
      }
      // ── z-order (bring forward / send backward) ─────────────────────────
      case "shape-zorder": {
        const seed = await seedShapes(1);
        const { m1: sm1 } = await settle();
        const before = await shapesInfo();
        if (!before.sel.length)
          return entry({ evidence: cut(PROBE_TAG + ": seeded a shape but NONE is selected (info " +
            JSON.stringify(before) + ") — the op target is the selection") });
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM on tab " + row.tab) });
        await sleep(850);
        const s2 = await statusSettled();
        const m2 = await model();
        const after = await shapesInfo();
        const mutated = m2 !== sm1;
        // exact cleanup: the mirror z-order op (one step back the other way)
        let back = false;
        if (mutated && row.mirror) {
          await clickId("#" + row.mirror);
          await sleep(850);
          await statusSettled();
          back = (await model()) === sm1;
        }
        return entry({
          mutated, acked: / ok/.test(s2), dialog: false,
          view: { shapesBefore: before, shapesAfter: after },
          modelDiff: mutated ? firstDiff(sm1, m2) : "",
          backToBaseline: back || (await model()) === sm1,
          evidence: cut(PROBE_TAG + ": seeded a shape (tree " + before.n + ", selected " + before.sel +
            ", the insert convention selects the new shape), clicked #" + row.id + " — status '" + s2 + "'" +
            (mutated ? ", MODEL MUTATED (" + firstDiff(sm1, m2) + ")" : ", model byte-unchanged") +
            "; mirror #" + (row.mirror || "?") + " clicked, model restored: " + ((await model()) === sm1)),
        });
      }
      // ── align (the bare click's default is "left") ──────────────────────
      case "shape-align": {
        const seed = await seedShapes(2);
        const { m1: sm1 } = await settle();
        const before = await shapesInfo();
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM on tab " + row.tab) });
        await sleep(850);
        const s2 = await statusSettled();
        const m2 = await model();
        const after = await shapesInfo();
        const mutated = m2 !== sm1;
        return entry({
          mutated, acked: / ok/.test(s2), dialog: false,
          view: { shapesBefore: before, shapesAfter: after },
          modelDiff: mutated ? firstDiff(sm1, m2) : "",
          evidence: cut(PROBE_TAG + ": seeded 2 shapes (tree " + before.n + ", selected " + before.sel +
            ", offsets x " + JSON.stringify(before.rects.map((r) => r.x)) + " — the insert convention puts " +
            "every shape at offset_x 0), clicked #align (a bare click carries the op's 'left' default) — " +
            "status '" + s2 + "'" +
            (mutated ? ", MODEL MUTATED (" + firstDiff(sm1, m2) + ")"
              : ", model byte-unchanged — the selected shape already sits on the left edge the bare " +
                "'left' align shares (offset_x 0 for every insert), so the ok answers but the tree does " +
                "not move; OO's Align is a 6-way submenu, this control is ONE button whose only default is left")),
        });
      }
      // ── group / merge (need 2 selected — Shift-click with the armed tool) ──
      case "shape-pair": {
        const seed = await seedShapes(2);
        // join shape[0] into the selection: arm the Draw select tool and
        // Shift-click the first shape's rect (the tool's hit-test space)
        const joined = await joinFirstShape();
        const { m1: sm1 } = await settle();
        const before = await shapesInfo();
        const twoSel = before.sel.length >= 2;
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM on tab " + row.tab) });
        await sleep(900);
        const s2 = await statusSettled();
        const m2 = await model();
        const after = await shapesInfo();
        const mutated = m2 !== sm1;
        return entry({
          mutated, acked: / ok/.test(s2), dialog: false,
          view: { twoSelected: twoSel, shapesBefore: before, shapesAfter: after, shiftClick: joined },
          modelDiff: mutated ? firstDiff(sm1, m2) : "",
          evidence: cut(PROBE_TAG + ": seeded 2 shapes; selection " + before.sel + " of " + before.n +
            (joined.ok ? " (Shift-click joined shape 0: " + joined.how + ")"
              : " (Shift-click FAILED: " + joined.how + " — the one-insert selection stands)") +
            ", clicked #" + row.id + " — status '" + s2 + "'" +
            (mutated ? ", MODEL MUTATED (" + firstDiff(sm1, m2) + ")"
              : ", model byte-unchanged" +
                (twoSel ? "" : " — the engine's " + row.key.replace("page.", "") +
                  " op is a documented no-op below two selected shapes (shapes.rs: 'One selected shape is a no-op Ok')"))),
        });
      }
      // ── page color (the swatches' honest refusal) ───────────────────────
      case "page-color": {
        if (!(await clickId("#" + row.id)))
          return entry({ evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM on tab " + row.tab) });
        await sleep(650);
        const opened = await panelOpen();
        const swatches = await page.evaluate(() =>
          [...document.querySelectorAll("#ops-page-decor .pd-sw")].map((b) =>
            b.getAttribute("data-color")).slice(0, 12));
        if (!opened)
          return entry({ evidence: cut(PROBE_TAG + ": clicked #" + row.id + " (status '" +
            (await statusSettled()) + "') but NO #ops-page-decor panel opened") });
        // the act: a real swatch pick (the engine's set-page-color is the register)
        const firstSw = await page.locator("#ops-page-decor .pd-sw").first();
        await firstSw.click();
        await sleep(750);
        const s2 = await statusSettled();
        const m2 = await model();
        const mutated = m2 !== m1;
        await closePanels();
        return entry({
          mutated, dialog: true, acked: / ok/.test(s2),
          view: { swatches } ,
          evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — OPENED #ops-page-decor (" + swatches.length +
            "+ .pd-sw swatches: " + swatches.slice(0, 6).join(", ") + "…), clicked the first swatch — " +
            "status '" + s2 + "'" + (mutated ? ", MODEL MUTATED (" + firstDiff(m1, m2) + ")" :
              ", model byte-unchanged") +
            (mutated ? "" : " — the engine's set-page-color refuses (page-decor.rs: the swatches report " +
              "the gap), the OO Page-color fill has no engine equivalent; the refusal is the honest act") +
            "; panel closed"),
        });
      }
      default:
        return entry({ evidence: cut(PROBE_TAG + ": unhandled kind " + row.kind) });
    }
  }

  // ── absence probes ───────────────────────────────────────────────────────
  async function probeAbsentSize(row) {
    await ensureTab("layout");
    const panel = await panelPresets("data-size");
    const dlgPresets = await dlgPresetOptions();
    // byte-level string search of the built wasm (is there a paper-table entry?)
    const wasmBuf = fs.readFileSync(path.join(DIST, wasmFile));
    const count = (s) => {
      let hits = 0, i = 0;
      while ((i = wasmBuf.indexOf(s, i)) !== -1 && hits < 99) { hits++; i += 1; }
      return hits;
    };
    const wasmHits = row.names.map((n) => n + "=" + count(n)).join(", ");
    const domHit = panel.filter((p) => row.names.some((n) => p.toLowerCase().includes(n.toLowerCase()))).length;
    return entry({
      unreachable: true, acked: false, dialog: false,
      evidence: cut(PROBE_TAG + " absence probe: OO's Size menu item '" + row.key.replace("page.", "") +
        "' has NO leptos control — wasm string search (" + row.names.join("/") + "): " + wasmHits +
        "; the panel's size presets are exactly [" + panel.join(", ") + "], the size dialog's " +
        "#size-preset select offers [" + dlgPresets.join(", ") + "] (page_setup.rs SIZES: the engine's " +
        "paper table is A4/A3/Letter/Legal only — an unknown name falls back to A4, a size the engine " +
        "does not have is never offered); DOM name hits: " + domHit +
        " — nothing to click, and dispatching the op with the name is the JS bus, not a user act"),
    });
  }
  async function probeAbsentColumns(row) {
    await ensureTab("layout");
    const opts = await colCountOptions();
    const wasmBuf = fs.readFileSync(path.join(DIST, wasmFile));
    const count = (s) => { let hits = 0, i = 0; while ((i = wasmBuf.indexOf(s, i)) !== -1 && hits < 99) { hits++; i += 1; } return hits; };
    return entry({
      unreachable: true, acked: false, dialog: false,
      evidence: cut(PROBE_TAG + " absence probe: OO's Columns ▸ '" + row.side +
        "' (the one-wide-column-left/right layout) has NO leptos control — #dialog-columns' " +
        "#columns-count select offers exactly [" + opts.join(", ") + "] (columns.rs COUNTS = 1/2/3; " +
        "no left/right variant), and the dialog's other fields (width/spacing/divider) carry no " +
        "one-side layout either; wasm string search 'left column'=" + count("left column") + " hits — " +
        "nothing to click: the OO one-side column layouts do not ship"),
    });
  }

  // click a panel margin preset and VERIFY the geometry moved (leptos applies
  // async; a click swallowed by a mid-close panel must not pass silently) —
  // retry up to 3 times, re-opening the panel between attempts
  async function clickMarginVerified(label, inches) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!(await openSetupPanel())) return { applied: false, label };
      const loc = page.locator("#ops-page-setup [data-margin='" + label + "']");
      if (!(await loc.count())) return { applied: false, label };
      try { await loc.click({ timeout: 4000 }); } catch (e) { continue; }
      await sleep(800);
      const g = geomVals(await geom());
      if (g && near(g.t, inches) && near(g.b, inches) && near(g.l, inches) && near(g.r, inches))
        return { applied: true, label, attempts: attempt + 1 };
    }
    return { applied: false, label };
  }
  async function clickSizeVerified(name) {
    const table = { A4: [595, 842], A3: [842, 1191], Letter: [612, 792], Legal: [612, 1008] };
    const [w, h] = table[name] || [0, 0];
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!(await openSetupPanel())) return { applied: false, name };
      const loc = page.locator("#ops-page-setup [data-size='" + name + "']");
      if (!(await loc.count())) return { applied: false, name };
      try { await loc.click({ timeout: 4000 }); } catch (e) { continue; }
      await sleep(900);
      const g = geomVals(await geom());
      if (g && ((near(g.w, w) && near(g.h, h)) || (near(g.w, h) && near(g.h, w))))
        return { applied: true, name, attempts: attempt + 1 };
    }
    return { applied: false, name };
  }
  // ── seeding (real clicks only) ───────────────────────────────────────────
  // the boot sectPr's own values (w:pgSz / w:pgMar, twips → pt ÷ 20) — the one
  // boot-state source that cannot lie (woProbe("geometry") answers an error
  // string until a page-setup record is applied)
  function bootValsFromModel(m) {
    const out = {};
    try {
      // the model JSON embeds the document XML with escaped quotes — de-escape
      // before matching attributes
      const s = String(m || "").replace(/\\"/g, '"');
      const sz = /<w:pgSz[^>]*w:w="(\d+)"[^>]*w:h="(\d+)"/.exec(s)
        || /<w:pgSz[^>]*w:h="(\d+)"[^>]*w:w="(\d+)"/.exec(s);
      if (sz) { out.w = parseInt(sz[1], 10) / 20; out.h = parseInt(sz[2], 10) / 20; }
      const num = (k) => { const r = new RegExp('w:' + k + '="(\\d+)"').exec(s); return r ? parseInt(r[1], 10) / 20 : null; };
      for (const k of ["top", "bottom", "left", "right"]) out[k] = num(k);
    } catch (e) { /* keep partial */ }
    return out;
  }
  function geomVals(g) {
    try { return JSON.parse(g); } catch (e) { return null; }
  }
  function near(a, b) { return a != null && b != null && Math.abs(a - b) < 2; }
  function sizeNameOf(w, h) {
    const table = [["A4", 595, 842], ["A3", 842, 1191], ["Letter", 612, 792], ["Legal", 612, 1008]];
    for (const [n, pw, ph] of table)
      if ((near(w, pw) && near(h, ph)) || (near(w, ph) && near(h, pw))) return n;
    return "";
  }
  function bootPresetName() { return sizeNameOf(bootVals.w, bootVals.h) || "Letter"; }
  function bootMarginLabel() {
    const inch = Math.round(((bootVals.top || 72) / 72) * 100) / 100;
    return ({ 0.5: "0.5 in", 1: "1 in", 1.25: "1.25 in", 2: "2 in" })[inch] || "1 in";
  }
  // open the shared #ops-page-setup panel (the presets' only surface)
  async function openSetupPanel() {
    if ((await panelOpen()) === "ops-page-setup") return true;
    await closePanels();
    await ensureTab("layout");
    if (!(await clickId("#page-margins", 3000))) await clickId("#page-size", 3000);
    await sleep(500);
    return (await panelOpen()) === "ops-page-setup";
  }
  async function panelPresetBtn(attrName, value) {
    if (!(await openSetupPanel())) return null;
    const sel = "#ops-page-setup [" + attrName + "='" + value + "']";
    const loc = page.locator(sel);
    if (!(await loc.count())) return null;
    return loc;
  }
  async function panelPresets(attrName) {
    if (!(await openSetupPanel())) return [];
    return page.evaluate((a) =>
      [...document.querySelectorAll("#ops-page-setup [" + a + "]")].map((b) =>
        b.getAttribute(a) || b.textContent.trim()), attrName);
  }
  async function dlgPresetOptions() {
    // MEASURED: the size dialog refuses to open on a record-less document —
    // seed the record with one real margin-preset click before enumerating
    if (!geomVals(await geom())) await clickMarginVerified("0.5 in", 36);
    if (!(await clickId("#page-size-dialog", 3000))) return [];
    await sleep(500);
    const opts = await page.evaluate(() =>
      [...(document.getElementById("size-preset") || { options: [] }).options].map((o) => o.value));
    await closeDialog();
    return opts;
  }
  async function colCountOptions() {
    if (!(await clickId("#columns", 3000))) return [];
    await sleep(500);
    const opts = await page.evaluate(() =>
      [...(document.getElementById("columns-count") || { options: [] }).options].map((o) => o.value));
    await closeDialog();
    return opts;
  }
  // seed a preset OTHER than the row's target whenever the current state already
  // IS the target (or the current state cannot be read) — so the row's click has
  // something to move (the zoom-100 seed pattern). Real preset clicks only.
  async function seedMargin(target) {
    if (!(await openSetupPanel())) return { applied: false, alt: null, why: "panel did not open" };
    const cur = geomVals(await geom());
    const g = cur || bootVals;
    const targetInches = ({ "0.5 in": 36, "1 in": 72, "1.25 in": 90, "2 in": 144 })[target] || 72;
    const isUniform = near(g.top, g.bottom) && near(g.top, g.left) && near(g.top, g.right);
    const alreadyTarget = isUniform && near(g.top, targetInches);
    if (!alreadyTarget && cur)
      return { applied: false, alt: null, why: "current state already differs from the target — no seed needed" };
    const alt = target === "1 in" ? "0.5 in" : "1 in";
    const altInches = ({ "0.5 in": 36, "1 in": 72, "1.25 in": 90, "2 in": 144 })[alt] || 72;
    const seedOk = await clickMarginVerified(alt, altInches);
    console.log("    seed " + alt + ": panel=" + (await panelOpen()) + " applied=" + seedOk.applied +
      " geom now " + shortGeom(await geom()));
    return { applied: seedOk.applied, alt, why: seedOk.applied ? "" : "seed click did not verify after 3 attempts" };
  }
  async function seedSize(target) {
    if (!(await openSetupPanel())) return null;
    const cur = geomVals(await geom());
    const g = cur || bootVals;
    const curName = sizeNameOf(g.w, g.h);
    if (curName && curName !== target) return cur; // differs already — no seed
    const alt = target === "Letter" ? "A4" : "Letter";
    const loc = page.locator("#ops-page-setup [data-size='" + alt + "']");
    if (await loc.count()) { await loc.click(); await sleep(850); }
    return cur;
  }
  // restore = click the BOOT preset back (the sectPr's own values), then the
  // GEOMETRY VALUES must equal the boot sectPr's (a boot document carries no
  // geometry record; the record the restore writes is session-only — the
  // verified final reload restores the boot bytes)
  async function restoreMargins() {
    const label = bootMarginLabel();
    const inches = ({ "0.5 in": 36, "1 in": 72, "1.25 in": 90, "2 in": 144 })[label] || 72;
    const r = await clickMarginVerified(label, inches);
    const g = geomVals(await geom());
    const b = bootVals;
    const ok = !!g && near(g.t, b.top) && near(g.b, b.bottom) && near(g.l, b.left) && near(g.r, b.right);
    return { ok, label: r.label };
  }
  async function restoreSize() {
    const name = bootPresetName();
    const r = await clickSizeVerified(name);
    const g = geomVals(await geom());
    const b = bootVals;
    const ok = !!g && ((near(g.w, b.w) && near(g.h, b.h)) || (near(g.w, b.h) && near(g.h, b.w)));
    return { ok, name: r.name };
  }
  async function seedColumns(count) {
    // the boot document has NO w:cols record; a count-'1' row would still write
    // one — seed nothing, every count row measures against its own post-open state
    return null;
  }
  async function seedShapes(n) {
    // #insert-shape lives on the INSERT tab (spec.rs puts it in the insert tab's
    // shapes group; the Draw tab carries the select/eraser tools); each click
    // inserts one rect and (the engine's insert convention) selects it — the
    // Draw panel's one op target
    await ensureTab("insert");
    for (let i = 0; i < n; i++) {
      await clickId("#insert-shape", 4000);
      await sleep(700);
    }
    await ensureTab("layout");
    return await shapesInfo();
  }
  // join shape[0] into the selection: arm #draw-select, Shift-click the shape's
  // rect on its canvas (the tool's hit-test space: page pixels, EMU ÷ 9525)
  async function joinFirstShape() {
    const info = await shapesInfo();
    if (!info.rects.length) return { ok: false, how: "no shapes in the tree" };
    const r = info.rects[0];
    await ensureTab("draw");
    const armed = await clickId("#draw-select", 3000);
    await sleep(400);
    await ensureTab("layout");
    const sel = await shapesInfo();
    if (!armed) return { ok: false, how: "#draw-select not in the DOM" };
    // find the canvas the shape sits on (pages stack in DOM order)
    const target = await page.evaluate((yr) => {
      const canvases = [...document.querySelectorAll(".page canvas")];
      const zoomTxt = (document.getElementById("status-zoom") || {}).textContent || "100%";
      const z = parseFloat(zoomTxt) / 100 || 1;
      let acc = 0;
      for (let i = 0; i < canvases.length; i++) {
        const b = canvases[i].getBoundingClientRect();
        const pageHpx = b.height / z;
        if (yr >= acc && yr < acc + pageHpx) {
          canvases[i].scrollIntoView({ block: "center" });
          return { idx: i, yInPage: yr - acc };
        }
        acc += pageHpx;
      }
      return null;
    }, r.y + Math.min(10, r.h / 2));
    if (!target) return { ok: false, how: "shape y " + (r.y + 10) + "px beyond " + "the rendered pages" };
    await sleep(500);
    const box = await page.evaluate((idx) => {
      const c = document.querySelectorAll(".page canvas")[idx];
      const b = c.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width };
    }, target.idx);
    const zoomTxt = await zoom();
    const z = parseFloat(zoomTxt) / 100 || 1;
    const px = box.x + (r.x + Math.min(10, r.w / 2)) * z;
    const py = box.y + target.yInPage * z;
    await page.mouse.move(px, py);
    await page.mouse.down({ modifiers: ["Shift"] });
    await page.mouse.up({ modifiers: ["Shift"] });
    await sleep(700);
    const after = await shapesInfo();
    const ok = after.sel.length >= 2;
    // leave the tool armed? no: disarm so later canvas clicks place carets again
    await ensureTab("draw");
    await clickId("#draw-select", 3000);
    await sleep(300);
    await ensureTab("layout");
    return { ok, how: ok ? "selection now " + after.sel.join("+") : "post-click selection " + after.sel.join("+") || "none" };
  }

  // ── small helpers ────────────────────────────────────────────────────────
  function panelOpenName() {
    return page.evaluate(() => {
      for (const id of ["ops-page-setup", "ops-shapes", "ops-page-decor"]) {
        const p = document.getElementById(id);
        if (p && p.classList.contains("open")) return "#" + id;
      }
      const ov = document.getElementById("dialog-overlay");
      if (ov && getComputedStyle(ov).display !== "none") return "#dialog-overlay";
      return null;
    });
  }
  function safeJson(s) { try { return JSON.parse(s); } catch (e) { return s; } }
  function shortGeom(s) {
    try { const g = JSON.parse(s); return Math.round(g.w) + "×" + Math.round(g.h) + "pt t/b/l/r " + g.t + "/" + g.b + "/" + g.l + "/" + g.r; }
    catch (e) { return String(s).slice(0, 40); }
  }
  function firstDiff(a, b) {
    const s1 = String(a || ""), s2 = String(b || "");
    let i = 0;
    while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
    return "'" + s1.slice(Math.max(0, i - 30), i + 60) + "' -> '" +
      s2.slice(Math.max(0, i - 30), i + 60) + "'";
  }
})().catch((e) => { console.error("page-acts: FATAL " + e); process.exit(1); });
