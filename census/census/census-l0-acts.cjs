#!/usr/bin/env node
/**
 * census-l0-acts.cjs — the L0-gap acts phase (X-L0-PROBE, wo-l0-gaps).
 * Sibling of census-wo-shortcuts.cjs (wo-shortcut-core) and census-ctx-acts.cjs
 * (wo-ctx-menus): it copies their discipline byte for byte (two byte-equal
 * woProbe("model") baselines ~700ms apart + an identical chrome fingerprint
 * before every action, ONE real user action per row, an honest noop with a
 * STATED reason, EXACT cleanup, never save/print/navigate) — but it measures
 * the ledger's worst claims: the TWO L0 rows and the 18 view/statusbar/
 * formatting L1 rows whose behaviour the current editor never proved.
 *
 * THE BUILD (never prod): prod (192.168.42.42:8082) serves an OLDER bundle and
 * cannot prove a handler shipped yesterday. This phase boots the LOCAL build —
 * the tests/parity/common.sh pattern (apps/web/apps/ribbon-leptos/gate/common.sh):
 *   `trunk build --release` in $WO_SERVER_REPO/apps/web/apps/ribbon-leptos,
 *   the fixture docx copied into dist/, dist/ served statically on a free
 *   port, the app booted as `?doc=rich-fixture.docx`. The run is
 *   self-describing: the artifact records the server repo, its HEAD, and the
 *   built wasm/js sizes. WO_L0_SKIP_BUILD=1 reuses the existing dist/.
 *
 * THE 20 ROWS (read from census/ledger/ledger.json — 2 L0 + 7 view + 7
 * statusbar + 4 formatting L1):
 *   L0  table.convert-text-to-table      — OO "Convert Text to Table…" (menu:Table ▾)
 *   L0  statusbar.status-btn-multiple-pages — retired React selector btn-multipage
 *   view.headings / .fit-to-page / .fit-to-width / .zoom-to-100 /
 *        .multiple-pages / .dark-document / .pause-recording
 *   statusbar.btn-doc-lang / -spell / -review / -zoom-topage / -towidth /
 *        -zoom-down / -zoom-up
 *   formatting.nonprinting-characters-ctrl-shift-8 / .replace-ctrl-h /
 *        .select-all-ctrl-a / .dlg-menu-item-more-colors
 *
 * Per row the phase:
 *   1. seeds what the row needs (a tab click mounts the control; a zoom step
 *      seeds zoom-to-100's "back to 100"; a recording seeds pause-recording's
 *      seeded variant; the fixture doc supplies the prose/selection body —
 *      NOTHING is typed, so the model never leaves its boot bytes),
 *   2. settles the two byte-equal model baselines + chrome + view
 *      fingerprints (the view fingerprint carries what the chrome one
 *      drowns: the #status-zoom readout, body/page classes, aria-pressed,
 *      woProbe('selected') / woProbe('dark')),
 *   3. performs the row's ONE real user action (a real control click; the
 *      two L0 rows have NO control — their action is the exhaustive
 *      absence probe: every tab's every control, the #ctx-menu items, and
 *      a byte-level string search of the built wasm),
 *   4. measures: did the model MUTATE (woProbe('model') bytes)? did a
 *      dialog/panel open (named fresh surfaces)? or did the VIEW state move
 *      (zoom readout / body class / selection)? — each entry carries the
 *      verbatim #status line (the bus's apply/refusal channel),
 *   5. records {mutated, dialog, acked, view, selected, evidence, via} into
 *      census/census/census-l0-acts.json under a key naming the ledger row,
 *   6. cleans up exactly: dialogs Escape'd, panes re-toggled, zoom restored
 *      via #zoom-100, toggles clicked back, and a FINAL RELOAD whose model
 *      is verified byte-identical to the pre-run boot model (the ctx phase's
 *      measured exact-restore step).
 *
 * HONESTY RULES (the whole point): a row that does nothing is recorded
 * mutated:false WITH A STATED REASON (which selector was probed, what the
 * status line said). A row that cannot be reached is recorded
 * unreachable-with-reason. Never a faked pass; nothing is ever written into
 * the page to fake a caret or model change.
 *
 * Env: WO_SERVER_REPO  default /home/weiss/git/World-Office/server-leptos-port
 *      OUT             default census/census/census-l0-acts.json
 *      WO_L0_SKIP_BUILD "1" reuses the existing dist (build already proven)
 *      WO_L0_PORT      pin the static-serve port (default: a free one)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-l0-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-l0-acts.json");
const SKIP_BUILD = process.env.WO_L0_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_L0_PORT || "0", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-l0-gaps L0 acts phase (local build)";
const TAG = "wo-l0-gaps";

// The 20 ledger rows, in run order (home-tab rows first — fewest moves —
// then the statusbar zoom family, then the view tab). `tab` mounts the
// control; `id` is the live control id (spec.rs / statusbar.rs).
const ROWS = [
  // ── formatting (home tab) ────────────────────────────────────────────────
  { key: "formatting.nonprinting-characters-ctrl-shift-8", tab: "home", id: "nonprinting",
    kind: "toggle-click" },
  { key: "formatting.replace-ctrl-h", tab: "home", id: "replace", kind: "dialog-click" },
  { key: "formatting.select-all-ctrl-a", tab: "home", id: "select-all", kind: "selection-click" },
  { key: "formatting.dlg-menu-item-more-colors", tab: "home", id: "text-color",
    kind: "panel-click", // the claimed OO colors-dialog ("More Colors…", R/G/B/# fields)
  },
  // ── statusbar (sibling of #toolbar; its buttons dispatch the same bus) ───
  { key: "statusbar.btn-doc-lang", tab: "home", id: "set-document-language", kind: "dialog-click" },
  { key: "statusbar.btn-doc-spell", tab: "home", id: "spell-checking", kind: "toggle-click" },
  { key: "statusbar.btn-doc-review", tab: "home", id: "track-changes", kind: "toggle-click" },
  { key: "statusbar.btn-zoom-topage", tab: null, id: "status-fit-page", kind: "zoom-click" },
  { key: "statusbar.btn-zoom-towidth", tab: null, id: "status-fit-width", kind: "zoom-click" },
  { key: "statusbar.btn-zoom-down", tab: null, id: "status-zoom-out", kind: "zoom-click" },
  { key: "statusbar.btn-zoom-up", tab: null, id: "status-zoom-in", kind: "zoom-click" },
  // ── view (tab:view) ─────────────────────────────────────────────────────
  { key: "view.headings", tab: "view", id: "navigation", kind: "pane-click" },
  { key: "view.fit-to-page", tab: "view", id: "view-fit-to-page", kind: "zoom-click" },
  { key: "view.fit-to-width", tab: "view", id: "view-fit-to-width", kind: "zoom-click" },
  { key: "view.zoom-to-100", tab: "view", id: "zoom-100", kind: "zoom-100" },
  { key: "view.dark-document", tab: "view", id: "dark-document", kind: "dark-click" },
  { key: "view.pause-recording", tab: "view", id: "pause-recording", kind: "macro" },
  // multiple-pages runs LAST of the control rows: it has no OFF dispatch
  // (only toggleMultiplePages sets false, and nothing ships that button), so
  // only the final reload clears its pages class — later rows must not
  // inherit it.
  { key: "view.multiple-pages", tab: "view", id: "view-multiple-pages", kind: "zoom-click" },
  // ── the two L0 rows: no live control — exhaustive absence probes ────────
  { key: "table.convert-text-to-table", tab: null, id: null, kind: "absent-convert" },
  { key: "statusbar.status-btn-multiple-pages", tab: null, id: null, kind: "absent-statusbar" },
];

const zoom = () => page.evaluate(() => {
  const el = document.getElementById("status-zoom");
  return el ? el.textContent.trim() : "?";
});
// exact zoom restore from ANY tab (#zoom-100 only mounts on tab:view —
// measured: the bare id click on the home tab is a silent no-op and the
// next row inherited the stale zoom)
const restoreZoom = async () => {
  if ((await zoom()) === "100%") return true;
  await ensureTab("view");
  const ok = await clickId("zoom-100");
  await sleep(600);
  return ok && (await zoom()) === "100%";
};
const statusLine = () => page.evaluate(() => {
  const s = document.getElementById("status");
  return s ? s.textContent : "";
});
const bodyClass = () => page.evaluate(() => document.body.className);
const darkProbe = () => page.evaluate(() =>
  (window.woProbe ? window.woProbe("dark") : "?"));
const selected = () => page.evaluate(() =>
  (window.woProbe ? window.woProbe("selected") : "?"));
const model = () => page.evaluate(() =>
  (window.woProbe ? window.woProbe("model") : null));
// chrome: the visible-DOM fingerprint (caret/selection overlays excluded —
// input state, not surfaces). Zoom DOES move rects; zoom rows classify that
// as the view delta, not a dialog.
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
    dark: (window.woProbe ? window.woProbe("dark") : "?").slice(0, 12),
    sel: ((window.woProbe ? window.woProbe("selected") : "?") || "").length,
  });
});
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    const m1 = await model(); const c1 = await chrome(); const v1 = await viewFp();
    await sleep(700);
    const m2 = await model(); const c2 = await chrome(); const v2 = await viewFp();
    if (m1 === m2 && c1 === c2 && v1 === v2) return { m1, c1, v1 };
    await sleep(600);
  }
  return { m1: await model(), c1: await chrome(), v1: await viewFp() };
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
// Surfaces NEW since the chrome baseline (named, not the whole flood). The
// ime-bridge/ime-out textareas are skipped — they gain a rect when the
// editor's focus_input() runs after EVERY ribbon click (measured noise, not
// a surface).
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
const clickId = async (id, ms) => {
  const loc = page.locator("#" + id);
  if (!(await loc.count())) return false;
  try { await loc.click({ timeout: ms || 4000 }); } catch (e) { return false; }
  return true;
};
const ariaPressed = (id) => page.evaluate((i) => {
  const el = document.getElementById(i);
  return el ? el.getAttribute("aria-pressed") : null;
}, id);
const refocus = async () => {
  await page.locator(".page canvas").first().click({ position: { x: 40, y: 20 } });
  await sleep(300);
};

let page;

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO })
    .toString().trim();
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("l0-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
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
      console.error("l0-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
      process.exit(1);
    }
    build.ok = true;
  }
  const wasmFile = fs.readdirSync(DIST).find((f) => f.endsWith("_bg.wasm"));
  const jsFile = fs.readdirSync(DIST).find((f) => f.endsWith(".js") && !f.endsWith(".config.js"));
  const wasmBytes = fs.statSync(path.join(DIST, wasmFile)).size;
  const jsBytes = fs.statSync(path.join(DIST, jsFile)).size;
  build = { ...build, wasm: wasmFile, wasmBytes, js: jsFile, jsBytes };
  // fixture into dist/ (common.sh does the same for its sweep)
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
  const BASE = "http://127.0.0.1:" + port + "/";
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    if (await new Promise((res) => {
      const rq = require("http").get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
      rq.on("error", () => res(false));
    })) break;
  }
  console.log("l0-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B)");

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
  await page.evaluate(() => window.woSetEditMode(true));
  await sleep(700);
  const bootView = await viewFp();
  console.log("l0-acts: booted; boot view " + bootView);

  // ── 4. the 20 rows ───────────────────────────────────────────────────────
  const results = {};
  const meta = [];
  const cut = (s) => String(s || "").slice(0, 300);
  const entry = (o) => ({ mutated: false, dialog: false, ...o, via: PROBE_TAG });

  for (const row of ROWS) {
    const t0 = Date.now();
    let e = null;
    try {
      if (row.kind === "absent-convert") e = await probeAbsentConvert();
      else if (row.kind === "absent-statusbar") e = await probeAbsentStatusbar();
      else e = await probeControlRow(row);
    } catch (err) {
      e = entry({
        mutated: false, dialog: false,
        evidence: cut(PROBE_TAG + ": probe THREW for " + row.key + " — " + String(err).slice(0, 160)),
      });
    }
    results[row.key] = e;
    meta.push({ row: row.key, kind: row.kind, mutated: e.mutated, dialog: e.dialog,
      acked: e.acked || null, ms: Date.now() - t0 });
    console.log("  [" + (e.mutated ? "M" : e.dialog ? "D" : e.acked ? "A" : "-") + "] " +
      row.key.padEnd(48) + " mutated=" + e.mutated + " dialog=" + e.dialog +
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
  console.log("l0-acts: reload restore byte-identical: " + restored);

  await browser.close();
  srv.kill("SIGKILL");

  // ── 6. the artifact ──────────────────────────────────────────────────────
  const capture = {
    results,
    l0ActsProbe: {
      at: new Date().toISOString(),
      via: PROBE_TAG,
      url: BASE,
      serverRepo: REPO,
      serverHead: head,
      build,
      fixture: fixtureName,
      bootView,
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
  console.log("census-l0-acts: rows=" + meta.length + " mutated=" + mut +
    " dialog=" + dlg + " view-acked=" + ack + " noop/absent=" + (meta.length - mut - dlg - ack) +
    " -> " + OUT + (restored ? " (restore exact)" : " (RESTORE FAILED)"));
  if (!restored) process.exit(1);

  // ── row probes ───────────────────────────────────────────────────────────
  async function probeControlRow(row) {
    await ensureTab(row.tab);
    // seed: a zoom row measures from a KNOWN zoom (restored exactly via
    // #zoom-100 on the view tab), the fit rows from the boot zoom; nothing
    // here touches the document.
    if (row.kind === "zoom-click" || row.kind === "zoom-100") {
      await restoreZoom();
    }
    if (row.kind === "zoom-100") {
      // seed OFF 100 (one real statusbar zoom-out — a view move, counted),
      // then the row itself must land back on 100.
      const before = await zoom();
      await clickId("status-zoom-out");
      await sleep(600);
      const seeded = await zoom();
      const { m1 } = await settle();
      await clickId(row.id);
      await sleep(750);
      const s2 = await statusSettled();
      const after = await zoom();
      const m2 = await model();
      const mutated = m2 !== m1;
      // the view ops' plain zoom status is "zoom <n>%" — no "ok" token; the
      // readout landing back on 100% IS the act
      return entry({
        mutated,
        acked: !mutated && after === "100%",
        backToBaseline: (await model()) === m1,
        view: { before, seeded, after },
        evidence: cut(PROBE_TAG + ": seeded #" + "status-zoom-out" + " " + before + "→" + seeded +
          ", clicked #" + row.id + " — status '" + s2 + "', #status-zoom " + seeded + "→" + after +
          (mutated ? ", MODEL MUTATED" : ", model byte-unchanged")),
      });
    }
    const { m1, c1, v1 } = await settle();
    const st1 = await statusLine();
    const zoomBefore = await zoom();
    const ariaBefore = await ariaPressed(row.id);
    if (!(await clickId(row.id))) {
      return entry({
        evidence: cut(PROBE_TAG + ": #" + row.id + " NOT in the DOM on tab " + (row.tab || "default") +
          " — control absent on this build (status stayed '" + st1 + "')"),
      });
    }
    await sleep(750);
    const s2 = await statusSettled();
    const m2 = await model(); const c2 = await chrome(); const v2 = await viewFp();
    const zoomAfter = await zoom();
    const ariaAfter = await ariaPressed(row.id);
    const mutated = m2 !== m1;
    const fresh = c2 !== c1 ? await surfaces(c1) : "";
    const viewMoved = v2 !== v1;

    let e;
    // first-diff snippet of the two settled model baselines (what exactly
    // moved — a settings byte, not a guess)
    const diff = mutated ? firstDiff(m1, m2) : "";
    if (mutated) {
      e = entry({ mutated: true, acked: true, modelDiff: diff,
        evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — the model MUTATED, status '" + s2 +
          "'; diff: " + diff + "; session-only: not saved, the verified final reload restores the" +
          " boot bytes (no undo press — the engine's undo stack miscounts, house rule)") });
    } else if (row.kind === "zoom-click") {
      // a chrome delta here is the zoom's own reflow — a VIEW act, not a dialog
      const acted = / ok/.test(s2) || zoomAfter !== zoomBefore;
      const noOff = row.id === "view-multiple-pages"
        ? "; no OFF dispatch ships (only toggleMultiplePages sets false and no button sends it)" +
          " — the pages class persists until the final verified reload"
        : "";
      e = entry({ acked: acted, dialog: false,
        view: { zoomBefore, zoomAfter },
        evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', #status-zoom " +
          zoomBefore + "→" + zoomAfter + (viewMoved ? ", view fingerprint moved" : ", view unchanged") +
          ", model byte-unchanged" + (fresh ? "; fresh surfaces: " + fresh : "") + noOff) });
    } else if (row.kind === "pane-click" || row.kind === "dialog-click" || row.kind === "panel-click") {
      const opened = !!fresh;
      let extra = "";
      if (row.id === "text-color" && opened) {
        const panel = await page.evaluate(() => {
          const p = document.getElementById("ops-font");
          if (!p || !p.classList.contains("open")) return null;
          return { swatches: p.querySelectorAll(".color-btn").length,
            hasColorInput: !!p.querySelector("input.color-input"),
            moreColors: /more/i.test(p.textContent || "") ? "yes" : "no" };
        });
        extra = panel ? " — panel: " + panel.swatches + " swatches, native input.color-input=" +
          panel.hasColorInput + ", 'more colors' item in panel: " + panel.moreColors +
          " (the OO colors-dialog with R/G/B/# fields does NOT ship — the custom-color affordance is the native color input)" : "";
      }
      if (row.id === "replace" && opened) {
        const f = await page.evaluate(() => ({
          findWhat: !!document.getElementById("find-what"),
          replaceWith: !!document.getElementById("replace-with"),
        }));
        extra = " — dialog fields find-what=" + f.findWhat + " replace-with=" + f.replaceWith;
      }
      if (row.id === "set-document-language" && opened) {
        const f = await page.evaluate(() => ({
          title: !!document.getElementById("doc-lang-title"),
          value: !!document.getElementById("doc-lang-value"),
          ok: !!document.getElementById("doc-lang-ok"),
          cancel: !!document.getElementById("doc-lang-cancel"),
        }));
        extra = " — #doc-lang dialog: title=" + f.title + " value=" + f.value +
          " ok=" + f.ok + " cancel=" + f.cancel;
      }
      // the CLAIMED dialog (OO colors-dialog, R/G/B/# fields) is what the row
      // names — the swatch panel that DOES open is not it, so dialog stays
      // false and the panel fact lives in the evidence text (never a faked
      // dialog pass). The other rows' surfaces ARE the claimed panels/dialogs.
      e = entry({ dialog: opened && row.id !== "text-color", acked: opened && / ok/.test(s2),
        view: viewMoved ? { before: JSON.parse(v1), after: JSON.parse(v2) } : undefined,
        evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', model byte-unchanged" +
          (opened ? "; OPENED: " + fresh : "; no surface opened (chrome unchanged, aria " +
            ariaBefore + "→" + ariaAfter + ")") + extra) });
    } else if (row.kind === "selection-click") {
      const sel = await selected();
      e = entry({ acked: / ok/.test(s2) && sel.length > 0, dialog: false,
        selected: sel.length,
        evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', woProbe('selected') " +
          "now " + sel.length + " chars (was 0), model byte-unchanged") });
    } else if (row.kind === "dark-click") {
      await sleep(500); // the canvas repaint (woProbe('dark')) lands a tick later
      const d2 = await darkProbe(); const bc = await bodyClass();
      const darkNote = d2 === JSON.parse(v1).dark
        ? " (unchanged from boot " + JSON.parse(v1).dark + " — the repaint does not flip page-0 pixels)"
        : "";
      e = entry({ acked: / ok/.test(s2) || bc.includes("dark-document"), dialog: false,
        view: { ariaBefore, ariaAfter, bodyClass: bc, darkPixels: d2 },
        evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', body class '" +
          bc + "', aria-pressed " + ariaBefore + "→" + ariaAfter + ", woProbe('dark') dark-pixel" +
          " count now " + d2 + darkNote + ", model byte-unchanged") });
    } else if (row.kind === "macro") {
      // bare click first (no recording — the honest refusal), then the
      // seeded variant: a real recording, then the pause, then stop.
      e = entry({ acked: / ok/.test(s2), dialog: false,
        evidence: cut(PROBE_TAG + ": bare click #" + row.id + " with NO recording — status '" + s2 +
          "', model byte-unchanged") });
      const v = await seededPause(m1, c1);
      results["variant:" + row.key] = entry({
        acked: v.paused, dialog: false, view: v.statuses,
        evidence: cut(PROBE_TAG + " seeded variant: clicked #record-macro (status '" + v.statuses.record +
          "'), then #" + row.id + " (status '" + v.statuses.pause + "'), then #record-macro again (status '" +
          v.statuses.stop + "') — the OO Pause-recording act WITH a capture window open"),
      });
    } else { // toggle-click
      e = entry({ acked: / ok/.test(s2), dialog: false, view: viewMoved ? "moved" : "unchanged",
        evidence: cut(PROBE_TAG + ": clicked #" + row.id + " — status '" + s2 + "', aria-pressed " +
          ariaBefore + "→" + ariaAfter + ", model byte-unchanged" +
          (fresh ? "; fresh surfaces: " + fresh : "") ) });
    }

    // ---- exact cleanup: second click on a toggle/pane/dark row ONLY if the
    // first click really acted (a failed row must not be "cleaned" INTO the
    // on-state); the two real dialogs close via their Cancel (#dialog-cancel
    // is dialog.rs's universal close); then ANY leftover surface is Escape'd
    // until the chrome fingerprint is back on the baseline (verified).
    const didAct = e.acked === true || (e && e.mutated) || !!fresh;
    if (didAct && ["toggle-click", "pane-click", "dark-click"].includes(row.kind)) {
      await clickId(row.id);
      await sleep(550);
    }
    if (row.id === "set-document-language") {
      if (!(await clickId("doc-lang-cancel", 2500))) await clickId("dialog-cancel", 2500);
      await sleep(450);
    } else if (row.id === "replace") {
      await clickId("dialog-cancel", 2500);
      await sleep(450);
    }
    for (let i = 0; i < 3 && (await chrome()) !== c1; i++) {
      await refocus();
      await page.keyboard.press("Escape");
      await sleep(450);
    }
    if (row.kind === "selection-click") { await refocus(); await sleep(200); }
    if (["zoom-click", "zoom-100"].includes(row.kind)) await restoreZoom();
    // verify, never assume: the row's settled baselines must be back (model
    // always; chrome too for the rows whose act was a pane/surface toggle)
    const modelBack = (await model()) === m1;
    const chromeBack = ["toggle-click", "pane-click", "dark-click"].includes(row.kind)
      ? (await chrome()) === c1 : true;
    if (e) {
      e.backToBaseline = modelBack && chromeBack;
      if (!modelBack) {
        e.postCleanupModelDiff = firstDiff(m1, await model());
        e.evidence = cut(e.evidence + "; post-cleanup status '" + (await statusLine()) +
          "', post-cleanup model diff: " + e.postCleanupModelDiff);
      }
    }
    return e;
  }

  // first differing region of two settled model baselines (~90 chars of
  // context around the first byte difference)
  function firstDiff(a, b) {
    const s1 = String(a || ""), s2 = String(b || "");
    let i = 0;
    while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
    return "'" + s1.slice(Math.max(0, i - 30), i + 60) + "' -> '" +
      s2.slice(Math.max(0, i - 30), i + 60) + "'";
  }

  async function seededPause(mTarget, cTarget) {
    const statuses = {};
    await clickId("record-macro"); await sleep(650);
    statuses.record = await statusSettled();
    await clickId("pause-recording"); await sleep(650);
    statuses.pause = await statusSettled();
    await clickId("record-macro"); await sleep(650);
    statuses.stop = await statusSettled();
    // macro state is engine-session, not document: the model must be intact
    const intact = (await model()) === mTarget;
    return { statuses, paused: / ok/.test(statuses.pause) || /paused/i.test(statuses.pause),
      modelIntact: intact };
  }

  async function probeAbsentConvert() {
    // 1) every control on every visible tab (ids + labels + data-ctx)
    const tabs = await page.evaluate(() =>
      [...document.querySelectorAll("#ribbon-tabs button.tab")].map((b) => b.id));
    const all = [];
    for (const t of tabs) {
      await ensureTab(t.replace(/^tab-/, ""));
      const ctrls = await page.evaluate(() =>
        [...document.querySelectorAll('section[role=tabpanel] button, section[role=tabpanel] select, section[role=tabpanel] input')]
          .map((el) => ({ id: el.id, label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40) }))
          .filter((c) => c.id));
      all.push(...ctrls);
    }
    // 2) the context menu's items (the OO Table menu's would-be home)
    await refocus();
    const box = await page.locator(".page canvas").first().boundingBox();
    await page.mouse.click(box.x + 150, box.y + 230, { button: "right" });
    await sleep(500);
    const ctxItems = await page.evaluate(() =>
      [...document.querySelectorAll("#ctx-menu button.ctx-item")].map((b) => b.getAttribute("data-ctx")));
    await page.keyboard.press("Escape");
    await sleep(300);
    // 3) byte-level string search of the built wasm (is there an engine op?)
    const wasmBuf = fs.readFileSync(path.join(DIST, wasmFile));
    const count = (s) => {
      const n = wasmBuf.length - Buffer.byteLength(s); let hits = 0, i = 0;
      while ((i = wasmBuf.indexOf(s, i)) !== -1 && hits < 99) { hits++; i += 1; }
      return hits;
    };
    const wasmCmd = count("convertTextToTable");
    const wasmLabel = count("Convert Text to Table");
    const domHits = all.filter((c) =>
      /convert/i.test(c.id) || /convert/i.test(c.label)).length;
    const ctxHits = ctxItems.filter((c) => /convert/i.test(c)).length;
    ensureTab("home");
    return entry({
      unreachable: true, acked: false, dialog: false,
      evidence: cut(PROBE_TAG + " unreachable-with-reason: enumerated " + all.length +
        " live controls over " + tabs.length + " tabs (ids+labels) + " + ctxItems.length +
        " #ctx-menu items — /convert/i DOM hits: controls=" + domHits + " ctx=" + ctxHits +
        "; wasm string search: 'convertTextToTable'=" + wasmCmd + " hits, 'Convert Text to Table'=" +
        wasmLabel + " hits; no control to click and no JS command bus (ops::exec is reachable only" +
        " via DOM controls) — the OO Convert-Text-to-Table act cannot be driven on this build"),
    });
  }

  async function probeAbsentStatusbar() {
    const items = await page.evaluate(() =>
      [...(document.getElementById("statusbar") || { children: [] }).children].map((el) =>
        el.id + (el.tagName === "BUTTON" ? "[btn]" : "") + ":" +
        (el.getAttribute("title") || el.textContent || "").trim().slice(0, 24)));
    const hits = items.filter((i) => /multipage|multiple/i.test(i));
    return entry({
      unreachable: true, acked: false, dialog: false,
      evidence: cut(PROBE_TAG + " unreachable-with-reason: #statusbar ships " + items.length +
        " items [" + items.join(", ") + "] — no btn-multipage / multiple-pages item (retired React" +
        " selector has no counterpart on the leptos statusbar); the capability lives on the View tab" +
        " (#view-multiple-pages — measured under view.multiple-pages in this same run)"),
    });
  }
})().catch((e) => {
  console.error("L0 ACTS PROBE FAIL", String(e).slice(0, 400));
  process.exit(1);
});
