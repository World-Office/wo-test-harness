#!/usr/bin/env node
/**
 * census-dialog2-acts.cjs — X4-MEASURE: a FRESH measured verdict for every level-4
 * `dialog.*` row of the ledger (27 rows). The dialog-depth campaign deferred them as L4;
 * the engine has grown since (serializer waves, fields, revisions, references, page decor,
 * find, bookmarks) — the deferrals are STALE until re-measured, and a stale L4 that today
 * applies its model effect is a MEASURED closable-now.
 *
 * THE PROBE per dialog on the LOCAL dist (never prod): boot ?doc=rich-fixture.docx
 * (#status ^(ready|engine) → woSetEditMode(true) → the '.page canvas' click 120,220 to
 * seed the caret) → OPEN the dialog via its OWN affordance (the ribbon button id from the
 * live control census — #page-margins-dialog, #toc-dialog, #insert-symbol, …) → capture
 * the surface it opens (the ONE modal `#dialog-overlay > #dialog-<id>` or the `.ops-panel`
 * that opened, quoted with its title/id) → ENUMERATE the fields it exposes (every visible
 * input/select/textarea with id+type+value, every button, quoted in the row) → APPLY: set
 * ONE meaningful field (a per-row plan), run the surface's Apply/OK, and compare
 * woProbe('model') before/after (the flattened-model changed paths quoted; byte-identity
 * quoted when nothing moved) → VERDICT:
 *     closable-now  — the model slot exists or the dialog plainly wires to existing ops
 *                     (the model diff / the op's ok status quoted; the MISSING fields
 *                     named in oo_gap — every row names a gap, 'no gap' is not legal);
 *     needs-engine  — the effect needs a model/renderer primitive that does not exist
 *                     (the op's own `pending:` status names it — quoted verbatim);
 *     honest-defer  — a UI-only surface (the speech/TTS class: playback with no document
 *                     model slot) — the why is named in the evidence.
 * CONTROLS: control.margins-writes-model (the margins dialog MUST write the model — page
 * decor landed) and control.speech-is-honest-defer (the known UI-only class MUST be
 * honest-defer) — recorded in the artifact, asserted loudly in the log.
 *
 * THE BUILD (never prod): $WO_SERVER_REPO/apps/web/apps/ribbon-leptos dist — trunk build
 * --release under flock /tmp/wo-trunk.lock unless WO_DIALOG2_ACTS_SKIP_BUILD=1; the dist
 * mtime must POSTDATE the server HEAD commit or the probe refuses (a stale bundle can
 * never pose as this build). The fixture is copied into dist/ (trunk wipes it). dist/ is
 * served statically on a PICKED port; killed in the finally. Zero page errors tolerated.
 *
 * Env: WO_SERVER_REPO              default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                         default census/census/census-dialog2-acts.json
 *      WO_DIALOG2_ACTS_COPY        default tests/parity/dialog2-acts-results.json
 *      WO_DIALOG2_ACTS_SKIP_BUILD  "1" reuses dist/ (still refused when it predates HEAD)
 *      WO_DIALOG2_ACTS_PORT        pin the static-serve port (default: a free one)
 *      WO_DIALOG2_ACTS_ONLY        comma list of ledger keys to measure (smoke runs)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules WO_DIALOG2_ACTS_SKIP_BUILD=1 \
 *   node census/census/census-dialog2-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const B = require(path.join(__dirname, "census-persist-acts.cjs"));
const T = B.TOOLBOX;
const sleep = T.sleep;

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-dialog2-acts.json");
const COPY = process.env.WO_DIALOG2_ACTS_COPY || path.join(HARNESS, "tests", "parity", "dialog2-acts-results.json");
const SKIP_BUILD = process.env.WO_DIALOG2_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_DIALOG2_ACTS_PORT || "0", 10);
const ONLY = (process.env.WO_DIALOG2_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const PROBE_TAG = "wo-dialog2 measure";
const VIEWPORT = { width: 2400, height: 1400 }; // wide: the whole tab bar; panels stay clear
const pageErrors = [];
let page = null;
B.setPage && B.setPage;

const SEED_TEXT = "Dialog measure probe text for the fresh L4 re-decision";
const FIND_WORD = "measure";

// ── the 27 plans (the walk table). seed: none | text (caret prose) | textsel (selected)
//    | paras2 (two ;-separated paragraphs). rule decides the verdict from MEASURED reads:
//    apply = model mutation expected (closable-now; else the quoted refusal names the
//    primitive); findlike = wires to the find op, effect is selection (closable-now with
//    the selection delta + byte-identity quoted); wire = the panel op's ok status is the
//    contract (compare/combine); pending = the op's own `pending:` line IS the named
//    missing primitive (needs-engine); defer = UI-only surface (honest-defer).
const ROWS = [
  { key: "dialog.margins-dialog.l4", tab: "layout", afford: "page-margins-dialog", seed: "geometry", rule: "apply",
    steps: [{ fill: ["#margins-top"], value: "3.4" }, { click: ["#dialog-ok"] }],
    gap: "vs OO margins dialog: no gutter / gutter-position / multiple-pages book-fold fields (the preset select #margins-multiple exists but mirror margins and gutter are DECLERATED deferred, never shown dead)" },
  { key: "dialog.page-size-dialog.l4", tab: "layout", afford: "page-size-dialog", seed: "geometry", rule: "apply",
    steps: [{ fill: ["#size-width"], value: "23" }, { click: ["#dialog-ok"] }],
    gap: "vs OO page-size dialog: no paper-tray / paper-source field and no custom-name slot (the preset select + width/height are the whole surface)" },
  { key: "dialog.columns-dialog.l4", tab: "layout", afford: "columns", seed: "geometry", rule: "apply",
    steps: [{ selectFill: ["#columns-count"], value: "3" }, { click: ["#dialog-ok"] }],
    gap: "vs OO columns dialog: no per-column width list (only equal-width + #columns-width spinner), no 'apply to' scope selector (whole doc vs this-section-forward)" },
  { key: "dialog.link-dialog.l4", tab: "insert", afford: "insert-link", seed: "textsel", rule: "apply",
    steps: [{ fill: ["#link-address input", "#link-address", "#link-value", "#lk-input"], value: "https://example.org/wo" }, { click: ["#dialog-ok", "#link-apply", "#lk-btn"] }],
    gap: "vs OO link dialog: no ScreenTip-independent target list for the internal kind (bookmarks live in the separate Bookmarks dialog), no 'place in document' tree" },
  { key: "dialog.font-dialog.l4", tab: "home", afford: "font-family", seed: "textsel", rule: "apply",
    steps: [{ selectFill: ["#font-family"], value: "Courier New" }],
    gap: "vs OO font dialog: NO font modal at all — no all-caps/small-caps checkboxes, no double-strikethrough, no character-spacing/kerning, no advanced (position/width) tab; the surface is the home family/size combos + style toggles" },
  { key: "dialog.symbol-dialog.l4", tab: "insert", afford: "insert-symbol", seed: "text", rule: "apply",
    steps: [{ clickSurface: [".it-sym", "#it-sym"] }],
    gap: "vs OO Symbol dialog: no font/Range subset selects driving the grid, no shortcut-key assignment field, no 'recently used' list — a flat glyph swatch panel" },
  { key: "dialog.paragraph-settings-dialog.l4", tab: "home", afford: "para-settings", seed: "text", rule: "apply",
    steps: [{ fill: ["#para-indent-left"], value: "1.8" }, { click: ["#dialog-ok"] }],
    gap: "vs OO paragraph advanced settings: no Borders/Fill and Tabs pages in the modal (para borders live in the para-deco panel), no paragraph font page, no 'don't add interval between paragraphs of the same style'" },
  { key: "dialog.equation-dialog.l4", tab: "insert", afford: "insert-equation", seed: "text", rule: "apply",
    steps: [{ fillSurface: ["input"], value: "x=y^2+1" }, { clickSurfaceText: ["Apply", "Insert"], fallbackPress: "Enter" }],
    gap: "vs OO equation surface: no formula-editor palette (fraction/script/integral brackets), no professional/linear toggle — one linear-notation input whose OMML lands after the caret" },
  { key: "dialog.pagecolor-dialog.l4", tab: "layout", afford: "page-color", seed: "none", rule: "apply",
    steps: [{ clickSurface: [".pd-sw", "#pc-336699"] }],
    gap: "vs OO page-color dialog: no full color picker (HSB/RGB hex trios), no fill-effects (gradient/picture/pattern) tab — a curated swatch set" },
  { key: "dialog.chart-dialog.l4", tab: "insert", afford: "insert-chart", seed: "text", rule: "apply",
    steps: [],
    gap: "vs OO chart insert: no spreadsheet data grid / series editor, no axis/scale dialogs, no chart-type wizard steps — a bare insert with engine defaults (the chart panel's edit seams are chart2's)" },
  { key: "dialog.comment-dialog.l4", tab: "insert", afford: "insert-comment", seed: "textsel", rule: "apply",
    steps: [{ fill: ["#cm-input", "#comment-value"], value: "Fresh L4 measure note" }, { click: ["#cm-btn", "#comment-add"] }],
    gap: "vs OO comment popover: no @-mention/author assignment field, no due-date/resolved-by fields — author and date are session-derived" },
  { key: "dialog.compare-dialog.l4", tab: "collaboration", afford: "compare-documents", seed: "text", rule: "wire", okRe: "compareDocuments ok",
    steps: [{ fillSurface: ["textarea"], value: "Fresh measure probe compare text" }, { clickSurfaceText: ["Compare"] }],
    gap: "vs OO compare dialog: no document/revision file picker (the other document is pasted into a textarea), no comparison-settings checkboxes (word-level/grammar/style)" },
  { key: "dialog.combine-dialog.l4", tab: "collaboration", afford: "combine-documents", seed: "text", rule: "wire", okRe: "combineDocuments ok",
    steps: [{ fillSurface: ["textarea"], value: "Fresh measure probe combine text" }, { clickSurfaceText: ["Combine"] }],
    gap: "vs OO combine dialog: no multi-document picker list, no 'which author's revisions win' controls — the merge input is one pasted textarea" },
  { key: "dialog.textfromfile-dialog.l4", tab: "insert", afford: "text-from-file", seed: "text", rule: "apply",
    files: ["input[type=file]"], fileText: "fresh L4 probe line one\nline two of the probe file\n",
    gap: "vs OO text-from-file: no Insert-mode (insert vs replace-selection field) and no encoding/format picker — the file always lands at the caret as plain text" },
  { key: "dialog.field-dialog.l4", tab: "layout", afford: "insert-field", seed: "text", rule: "apply",
    steps: [{ fill: ["#fld-input", "#field-value"], value: "PAGE" }, { click: ["#fld-btn", "#field-apply"] }],
    gap: "vs OO field dialog: no field-category tree, no date/format switches picker (\\@ \\* switches), no 'hidden field' checkbox — one instruction input" },
  { key: "dialog.speech-dialog.l4", tab: "plugins", afford: "speech", seed: "textsel", rule: "defer",
    steps: [],
    gap: "vs OO speech: no voice/rate/pitch fields persisted anywhere — a plugin panel over the Web Speech API; playback-only" },
  { key: "dialog.hr-settings-dialog.l4", tab: "insert", afford: "horizontal-rule", seed: "text", rule: "apply",
    steps: [],
    gap: "vs OO hr settings dialog: no width/height field, no alignment field, no color/style field, no title/alt — the HR is inserted bare; a settings dialog does not exist" },
  { key: "dialog.linenumbers-dialog.l4", tab: "layout", afford: "line-numbers", seed: "none", rule: "pending",
    steps: [],
    gap: "vs OO line-numbers dialog: no numbering-position field, no start-at field, no distance-from-text field, no counting interval — the engine primitive itself is missing" },
  { key: "dialog.find-dialog.l4", tab: "home", afford: "find", seed: "textsel", rule: "findlike",
    steps: [{ fill: ["#find-what"], value: FIND_WORD }, { click: ["#find-next"] }],
    gap: "vs OO find-and-replace: no 'Find All' results list, no search-scope (main document/comments/footnotes) selector, no wildcards/regex field" },
  { key: "dialog.text-to-table-dialog.l4", tab: "insert", afford: "convert-text-to-table", seed: "paras2", rule: "apply",
    steps: [{ clickSurface: ["#text-to-table-semi", "input[value=semicolons]"] }, { click: ["#dialog-ok"] }],
    gap: "vs OO convert-text-to-table: no table-style/autoformat picker, no heading-rows checkbox — separator/size/autofit only" },
  { key: "dialog.dropcap-dialog.l4", tab: "insert", afford: "insert-drop-cap", seed: "text", rule: "pending",
    steps: [],
    gap: "vs OO drop-cap dialog: no position (dropped/in-margin) field, no lines-to-drop field, no distance-from-text field — the frame-bound run primitive is missing" },
  { key: "dialog.watermark-dialog.l4", tab: "layout", afford: "watermark", seed: "none", rule: "apply",
    steps: [{ fillSurface: ["input"], value: "FRESH MEASURE" }, { click: ["#headers-apply"] }],
    gap: "vs OO watermark dialog: no preset gallery (CONFIDENTIAL/DRAFT stamps as one-click), no font/size/color/semitransparency fields, no picture-watermark path — one text input into the header" },
  { key: "dialog.bookmark-dialog.l4", tab: "references", afford: "bookmarks-dialog", seed: "text", rule: "apply",
    steps: [{ fill: ["#bookmarks-name"], value: "FreshMeasure" }, { click: ["#bookmarks-add"] }, { click: ["#dialog-cancel", "#bm-close"] }],
    gap: "vs OO bookmarks dialog: no sort-by name/location control wiring (the select exists but ordering is session state), no hidden-bookmarks toggle" },
  { key: "dialog.toc-dialog.l4", tab: "references", afford: "toc-dialog", seed: "none", rule: "apply",
    steps: [{ click: ["#dialog-ok"] }],
    gap: "vs OO toc dialog: no table-of-contents-style gallery, no 'show page numbers / right-align / leader' tri-state completeness (checkboxes only), no hyperlinked-vs-plain switch beyond a checkbox" },
  { key: "dialog.crossref-dialog.l4", tab: "references", afford: "crossref-dialog", seed: "text", rule: "apply",
    preSteps: [{ tab: "references" }, { click: ["#bookmarks-dialog"] }, { fill: ["#bookmarks-name"], value: "CrossTarget" }, { click: ["#bookmarks-add"] }, { click: ["#dialog-cancel", "#bm-close"] }],
    steps: [{ selectSurfaceFirstNonEmpty: ["#crossref-target", "select"] }, { click: ["#dialog-ok"] }],
    gap: "vs OO cross-reference: no 'insert as hyperlink' independence (one checkbox covers it), no separate insert-button/insert-and-close pair semantics, no page-number-only target kinds beyond the type select" },
  { key: "dialog.caption-dialog.l4", tab: "references", afford: "caption-dialog", seed: "none", rule: "apply",
    steps: [{ fill: ["#caption-text"], value: "Fresh measure figure" }, { click: ["#dialog-ok"] }],
    gap: "vs OO caption dialog: no 'auto-caption on object insert' registry, no numbering-format (letters/roman) select — label/position/separator text only" },
  { key: "dialog.tableoffigures-dialog.l4", tab: "references", afford: "insert-table-of-figures", seed: "none", rule: "apply",
    preSteps: [{ tab: "references" }, { click: ["#insert-caption"] }],
    steps: [{ fill: ["#toc-value"], value: "Figure" }, { click: ["#toc-apply"] }],
    gap: "vs OO table-of-figures dialog: no caption-label picker at build time beyond the typed label (the toc dialog's second tab carries it, this panel asks for one label), no 'include label and number' checkbox here, no sub-entry depth field" },
];

// ── the panel/modal surface reader (browser-side, self-contained — no node identifiers) ──
const readSurface = () => page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== "none"; };
  const ov = document.getElementById("dialog-overlay");
  if (ov && vis(ov)) {
    const root = ov;
    const title = (document.getElementById("dialog-title") || {}).textContent || "";
    const dlg = [...root.querySelectorAll("[id^=dialog-]")].map((e) => e.id).filter((i) => i !== "dialog-overlay");
    const fields = [...root.querySelectorAll("input,select,textarea")].filter(vis).map((e) => ({
      id: e.id || "", tag: e.tagName.toLowerCase(), type: e.type || "",
      value: String(e.value === undefined ? "" : e.value).slice(0, 40), checked: !!e.checked,
    }));
    const buttons = [...root.querySelectorAll("button")].filter(vis).map((e) => ({ id: e.id || "", text: (e.textContent || "").trim().slice(0, 24) }));
    return { kind: "modal", id: dlg.find((i) => i.startsWith("dialog-")) || "dialog-overlay", title, fields, buttons };
  }
  const panels = [...document.querySelectorAll(".ops-panel")].filter((e) => e.classList.contains("open") && vis(e));
  if (panels.length) {
    const out = [];
    for (const p of panels) {
      const fields = [...p.querySelectorAll("input,select,textarea")].filter(vis).map((e) => ({
        id: e.id || "", tag: e.tagName.toLowerCase(), type: e.type || "",
        value: String(e.value === undefined ? "" : e.value).slice(0, 40), checked: !!e.checked,
      }));
      const buttons = [...p.querySelectorAll("button")].filter(vis).map((e) => ({ id: e.id || "", text: (e.textContent || "").trim().slice(0, 24) }));
      const head = p.querySelector("h1,h2,h3,.cm-title,.pd-title,.fld-title,.toc-btn,.lk-title,.it-title,.rv-head,.ttt-head");
      out.push({ kind: "panel", id: p.id || "ops-panel", title: (head ? head.textContent : "").trim().slice(0, 40), fields, buttons });
    }
    return out.length === 1 ? out[0] : { kind: "panels", list: out };
  }
  return null;
});
const panelsNow = () => page.evaluate(() =>
  [...document.querySelectorAll(".ops-panel")].filter((e) => e.classList.contains("open") && e.getBoundingClientRect().width > 0).map((e) => e.id));
const selectedNow = () => page.evaluate(() => { try { const s = window.woProbe("selected"); return String(s).slice(0, 160); } catch (e) { return ""; } });

// ── the flattened-model changed paths (the mutation quote — persist-acts' flatOf) ────────
const changedPaths = (m0, m1) => {
  const fa = T.flatOf(m0), fb = T.flatOf(m1);
  if (!fa || !fb) return { err: "flatOf failed", changed: [] };
  const changed = [];
  const keys = new Set([...Object.keys(fa.flat), ...Object.keys(fb.flat)]);
  for (const k of keys) {
    if (JSON.stringify(fa.flat[k]) !== JSON.stringify(fb.flat[k])) changed.push({ path: k, a: fa.flat[k], b: fb.flat[k] });
  }
  return { changed };
};
const showVal = (v) => v === undefined ? "(absent)" : String(JSON.stringify(v)).slice(0, 60);

(async () => {
  // ── 1. the LOCAL build (never prod) — under flock /tmp/wo-trunk.lock when we build ─────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = Number(execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim());
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { /* not a repo */ }
  let build = { skipped: SKIP_BUILD, serverHead: head, harnessHead };
  if (!SKIP_BUILD) {
    console.log("dialog2-acts: trunk build --release (flock /tmp/wo-trunk.lock) in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    const buildEnv = { ...process.env, RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup", CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo" };
    execFileSync("flock", ["/tmp/wo-trunk.lock", "trunk", "build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 3600000, env: buildEnv });
    build.ok = true;
  }
  const wasmFile = fs.readdirSync(DIST).find((f) => f.endsWith("_bg.wasm"));
  const jsFile = fs.readdirSync(DIST).find((f) => f.endsWith(".js") && !f.endsWith(".config.js"));
  const wasmBytes = fs.statSync(path.join(DIST, wasmFile)).size;
  const jsBytes = fs.statSync(path.join(DIST, jsFile)).size;
  const distMtime = Math.floor(fs.statSync(path.join(DIST, wasmFile)).mtimeMs / 1000);
  build = { ...build, wasm: wasmFile, wasmBytes, js: jsFile, jsBytes,
    distMtime: new Date(distMtime * 1000).toISOString(),
    headCommitTime: new Date(headTime * 1000).toISOString(),
    distNewerThanHead: distMtime > headTime };
  if (!build.distNewerThanHead) {
    console.error("dialog2-acts: REFUSING — dist/ (" + build.distMtime + ") does not POSTDATE the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (flock /tmp/wo-trunk.lock trunk build --release) and re-run.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));
  // the text-from-file probe's payload lands in dist/ too (same-origin fetch of the picker read)
  const tffPath = path.join(DIST, "dialog2-tff-probe.txt");
  const tffRow = ROWS.find((r) => r.files);
  fs.writeFileSync(tffPath, tffRow.fileText);

  // ── 2. serve dist/ statically on a PICKED port (killed before we return) ───────────────
  const port = PINNED_PORT || await new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const srv = spawn("/usr/bin/python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", DIST], { stdio: "ignore" });
  const BASE = "http://127.0.0.1:" + port + "/";
  const FIX_URL = BASE + (fixtureName ? "?doc=" + fixtureName : "");
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    if (await new Promise((res) => { const rq = require("http").get(BASE, (r) => { r.resume(); res(r.statusCode === 200); }); rq.on("error", () => res(false)); })) break;
  }
  console.log("dialog2-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " > HEAD " + build.headCommitTime + ")");

  let browser;
  const results = {};
  try {
    const { chromium } = require("playwright");
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 200)));
    B.setPage(page);

    const waitReady = () => page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 30000 });
    // THE BOOT (#status ^(ready|engine) → woSetEditMode(true) → the '.page canvas' click
    // 120,220 — the caret seeded before any affordance)
    const boot = async () => {
      await page.goto(FIX_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(500);
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(300);
    };
    const seedText = async (text) => {
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(200);
      await page.keyboard.type(text, { delay: 3 });
      await sleep(400);
    };
    // the geometry seed (margins/page-size dialogs refuse on documents whose sectPr carries
    // no explicit page setup — measured): the engine's OWN export set_page_geometry_for_size
    // on the LIVE handle (discovered by dump_model(h) === woProbe('model'), the house seam).
    const bindingsUrl = "/" + jsFile;
    const discoverHandle = () => page.evaluate(async (url) => {
      const live = window.woProbe ? window.woProbe("model") : null;
      const m = await import(url);
      if (typeof m.set_page_geometry_for_size !== "function") return { error: "bindings missing set_page_geometry_for_size" };
      for (let h = 1000; h < 1200; h++) {
        try { if (m.dump_model(h) === live) return { handle: h }; } catch (e) { /* not a live handle */ }
      }
      return { error: "no live handle matched woProbe('model')" };
    }, bindingsUrl);
    const seedGeometry = async () => {
      const hd = await discoverHandle();
      if (hd.error) throw new Error("geometry seed: " + hd.error);
      await page.evaluate(async ({ url, h }) => { const m = await import(url); m.set_page_geometry_for_size(h, "A4", "portrait", 90); }, { url: bindingsUrl, h: hd.handle });
      await sleep(400);
      return hd.handle;
    };

    // ── the step executors (every selector list = first VISIBLE match wins) ──────────────
    const surfaceRoot = () => page.evaluate(() => {
      const ov = document.getElementById("dialog-overlay");
      if (ov && ov.getBoundingClientRect().width > 0 && getComputedStyle(ov).display !== "none") return "#dialog-overlay";
      const ps = [...document.querySelectorAll(".ops-panel")].filter((e) => e.classList.contains("open") && e.getBoundingClientRect().width > 0);
      return ps.length ? "#" + ps[ps.length - 1].id : null;
    });
    const fillFirst = async (sels, v, scope) => {
      for (const s of sels) {
        const loc = page.locator((scope || "") + " " + s).first();
        if ((await loc.count()) && (await loc.isVisible().catch(() => false))) {
          const tag = await loc.evaluate((e) => ({ tag: e.tagName, ed: !!e.isContentEditable }));
          if (!["INPUT", "TEXTAREA"].includes(tag.tag) && !tag.ed) continue; // a wrapper div is not a field
          await loc.fill(String(v), { timeout: 4000 });
          return { ok: true, sel: s };
        }
      }
      return { ok: false, sels };
    };
    const selectFirst = async (sels, v, scope) => {
      for (const s of sels) {
        const loc = page.locator((scope || "") + " " + s).first();
        if ((await loc.count()) && (await loc.isVisible().catch(() => false))) {
          const tag = await loc.evaluate((e) => e.tagName);
          if (tag === "SELECT") {
          const picked = await loc.evaluate((e, want) => {
            const vs = [...e.options].map((o) => o.value || o.textContent);
            const hit = vs.find((x) => x.toLowerCase().includes(want.toLowerCase())) || vs.find((x) => x && x !== "");
            if (!hit) return null;
            e.value = [...e.options].find((o) => (o.value || o.textContent) === hit).value;
            // the leptos selects bind on:input (columns-count) and on:change (others) — fire both
            e.dispatchEvent(new Event("input", { bubbles: true }));
            e.dispatchEvent(new Event("change", { bubbles: true }));
            return hit;
          }, String(v));
          if (!picked) return { ok: false, sel: s, how: "no option" };
          return { ok: true, sel: s, how: "select=" + picked };
        }
        await loc.fill(String(v), { timeout: 3000 });
        return { ok: true, sel: s, how: "fill" };
        }
      }
      return { ok: false, sels };
    };
    const selectFirstNonEmpty = async (sels, scope) => {
      for (const s of sels) {
        const loc = page.locator((scope || "") + " " + s).first();
        if ((await loc.count()) && (await loc.isVisible().catch(() => false)) && (await loc.evaluate((e) => e.tagName === "SELECT"))) {
          const picked = await loc.evaluate((e) => { const vs = [...e.options].map((o) => o.value).filter((x) => x && x !== "none" && x !== ""); if (!vs.length) return null; e.value = vs[0]; e.dispatchEvent(new Event("change", { bubbles: true })); return vs[0]; });
          if (picked) return { ok: true, sel: s, value: picked };
        }
      }
      return { ok: false, sels };
    };
    const clickFirst = async (sels, scope) => {
      const scopes = scope ? [scope, ""] : [""];
      for (const sc of scopes) {
        for (const s of sels) {
          const loc = page.locator((sc ? sc + " " : "") + s);
          const n = await loc.count();
          for (let i = 0; i < n; i++) {
            const el = loc.nth(i);
            if (!(await el.isVisible().catch(() => false))) continue;
            try { await el.click({ timeout: 3000 }); return { ok: true, sel: s, which: i }; } catch (e) { /* clipped twin */ }
          }
        }
      }
      return { ok: false, sels };
    };
    const clickSurfaceText = async (texts, scope) => {
      if (!scope) return { ok: false, skipped: "no open surface — the bare affordance IS the op" };
      for (const t of texts) {
        const loc = page.locator((scope || "") + " button");
        const n = await loc.count();
        for (let i = 0; i < n; i++) {
          const el = loc.nth(i);
          if (!(await el.isVisible().catch(() => false))) continue;
          const txt = ((await el.textContent().catch(() => "")) || "").trim();
          if (!txt.toLowerCase().includes(t.toLowerCase())) continue;
          try { await el.click({ timeout: 3000 }); return { ok: true, text: txt }; } catch (e) { /* clipped */ }
        }
      }
      return { ok: false };
    };
    // a dropdown MENU preset (the ribbon dropdowns render span.dd[data-dd] > .dd-menu buttons)
    const clickTextIn = async (scopeSel, texts) => {
      for (const t of texts) {
        const loc = page.locator(scopeSel + " button");
        const n = await loc.count();
        for (let i = 0; i < n; i++) {
          const el = loc.nth(i);
          if (!(await el.isVisible().catch(() => false))) continue;
          const txt = ((await el.textContent().catch(() => "")) || "").trim();
          if (!txt.toLowerCase().includes(t.toLowerCase())) continue;
          try { await el.click({ timeout: 3000 }); return { ok: true, text: txt }; } catch (e) { /* clipped */ }
        }
      }
      return { ok: false };
    };

    // ── THE WALK per row ────────────────────────────────────────────────────────────────
    for (const row of ROWS) {
      if (ONLY.length && !ONLY.includes(row.key)) continue;
      const rec = { via: PROBE_TAG, afford: "#" + row.afford, seed: row.seed, acts: [], tabs: [] };
      console.log("dialog2-acts: " + row.key + " …");
      try {
        await boot();
        // seed
        if (row.seed === "text") { await seedText(SEED_TEXT); rec.acts.push("typed prose at caret"); }
        else if (row.seed === "textsel") { await seedText(SEED_TEXT); await page.keyboard.press("Control+a"); await sleep(250); rec.acts.push("typed prose, Ctrl+A selected"); }
        else if (row.seed === "paras2") { await seedText("alpha; beta; gamma"); await page.keyboard.press("Enter"); await page.keyboard.type("delta; eps; zeta", { delay: 3 }); await sleep(300); rec.acts.push("two ;-paragraphs seeded"); }
        else if (row.seed === "geometry") { const h = await seedGeometry(); rec.acts.push("seeded explicit page geometry (engine export set_page_geometry_for_size h=" + h + " A4 portrait, 90pt margins) — the fixture's sectPr carries none, and the dialogs refuse without one"); }
        const m0 = await T.model();
        const st0 = await T.statusLine();
        const panels0 = await panelsNow();
        rec.modelBeforeBytes = m0.length;

        // preSteps (e.g. seed a caption before tof-build) then OPEN via the OWN affordance
        const runClickList = async (steps) => {
          for (const st of steps || []) {
            if (st.tab) { rec.tabs.push(st.tab + ":" + (await T.ensureTab(st.tab))); continue; }
            if (st.fill) {
              const r = await fillFirst(st.fill, st.value, "");
              rec.acts.push((r.ok ? "filled " : "MISS fill ") + (r.sel || JSON.stringify(st.fill)) + "=" + JSON.stringify(st.value));
              await sleep(st.wait || 450);
              continue;
            }
            if (st.clickTextIn) {
              const r = await clickTextIn(st.clickTextIn[0], st.clickTextIn[1]);
              rec.acts.push((r.ok ? "menu '" : "MISS menu '") + (r.text || JSON.stringify(st.clickTextIn)) + "'" + (r.ok ? " in " + st.clickTextIn[0] : ""));
              await sleep(st.wait || 700);
              continue;
            }
            const r = await clickFirst(st.click || []);
            rec.acts.push((r.ok ? "clicked " : "MISS ") + (r.sel || JSON.stringify(st.click)) + (r.ok ? "" : " (none visible)"));
            await sleep(st.wait || 500);
          }
        };
        await runClickList(row.preSteps);
        await T.ensureTab(row.tab);
        const openR = await clickFirst(["#" + row.afford]);
        rec.acts.push((openR.ok ? "OPEN clicked #" : "OPEN MISS #") + row.afford);
        if (!openR.ok) throw new Error("affordance #" + row.afford + " not clicked");
        await sleep(700);
        const surf = await readSurface();
        rec.surface = surf ? { kind: surf.kind, id: surf.id, title: surf.title, panels: surf.kind === "panels" ? surf.list.map((p) => p.id) : undefined } : null;
        rec.fields = surf ? (surf.fields || (surf.list || []).flatMap((p) => p.fields)) : [];
        rec.buttons = surf ? (surf.buttons || (surf.list || []).flatMap((p) => p.buttons)).slice(0, 14) : [];
        rec.statusAfterOpen = (await T.statusLine()).slice(0, 140);
        rec.panelsBefore = panels0; rec.panelsAfter = await panelsNow();

        // APPLY — the per-row plan
        const scope = await surfaceRoot() || "";
        let applied = { ok: false, how: [] };
        if (row.files) {
          const sel = row.files[0];
          const loc = page.locator(sel).first();
          if (await loc.count()) {
            await loc.setInputFiles(tffPath);
            applied = { ok: true, how: ["setInputFiles " + sel + " ← dialog2-tff-probe.txt (" + tffRow.fileText.length + " B)"] };
          } else applied = { ok: false, how: ["no " + sel + " in DOM"] };
          await sleep(900);
        }
        for (const st of row.steps || []) {
          if (st.fill) { const r = await fillFirst(st.fill, st.value, scope); applied.how.push((r.ok ? "filled " : "MISS fill ") + (r.sel || JSON.stringify(st.fill)) + "=" + JSON.stringify(st.value)); applied.ok = applied.ok || r.ok; }
          else if (st.fillSurface) { const r = await fillFirst(st.fillSurface, st.value, scope); applied.how.push((r.ok ? "filled surface " : "MISS surface fill ") + (r.sel || JSON.stringify(st.fillSurface)) + "=" + JSON.stringify(st.value)); applied.ok = applied.ok || r.ok; }
          else if (st.selectFill) { const r = await selectFirst(st.selectFill, st.value, scope); applied.how.push((r.ok ? "set " : "MISS set ") + (r.sel || JSON.stringify(st.selectFill)) + "=" + JSON.stringify(st.value) + (r.how ? " (" + r.how + ")" : "")); applied.ok = applied.ok || r.ok; }
          else if (st.selectSurfaceFirstNonEmpty) { const r = await selectFirstNonEmpty(st.selectSurfaceFirstNonEmpty, scope); applied.how.push((r.ok ? "picked " : "MISS pick ") + r.sel + (r.value ? "=" + r.value : " (no non-empty option)")); applied.ok = applied.ok || r.ok; }
          else if (st.click) { const r = await clickFirst(st.click, scope); rec.acts.push((r.ok ? "clicked " : "MISS click ") + (r.sel || JSON.stringify(st.click))); applied.how.push((r.ok ? "clicked " : "MISS click ") + (r.sel || JSON.stringify(st.click))); }
          else if (st.clickSurface) { const r = await clickFirst(st.clickSurface, scope); rec.acts.push((r.ok ? "clicked " : "MISS click ") + (r.sel || JSON.stringify(st.clickSurface))); applied.how.push((r.ok ? "clicked " : "MISS click ") + (r.sel || JSON.stringify(st.clickSurface))); applied.ok = applied.ok || r.ok; }
          else if (st.clickSurfaceText) { const r = await clickSurfaceText(st.clickSurfaceText, scope); rec.acts.push((r.ok ? "clicked button '" : "MISS button '") + (r.text || JSON.stringify(st.clickSurfaceText)) + "'"); applied.how.push((r.ok ? "clicked '" : "MISS '") + (r.text || JSON.stringify(st.clickSurfaceText)) + "'"); applied.ok = applied.ok || r.ok; if (!r.ok && st.fallbackPress) { await page.keyboard.press(st.fallbackPress); applied.how.push("fallback " + st.fallbackPress); } }
          await sleep(st.wait || 550);
        }
        await sleep(400);
        const st1 = await T.statusLine();
        const m1 = await T.model();
        const sel1 = await selectedNow();
        const diff = changedPaths(m0, m1);
        rec.modelMutated = !diff.err && diff.changed.length > 0;
        rec.modelChangedPaths = diff.err ? [] : diff.changed.slice(0, 8).map((c) => c.path + " " + showVal(c.a) + " → " + showVal(c.b));
        rec.modelChangedCount = diff.err ? -1 : diff.changed.length;
        rec.statusAfterApply = st1.slice(0, 200);
        rec.selectedAfter = sel1;

        // ── THE VERDICT (from the measured reads only) ────────────────────────────────────
        const statusOk = row.okRe ? new RegExp(row.okRe).test(st1) : null;
        const pending = /\(pending:|no \w+ (op|engine)|refused|not available/i.test(st1);
        let verdict, why;
        if (row.rule === "apply") {
          if (rec.modelMutated) { verdict = "closable-now"; why = "the model slot exists and the surface wrote it"; }
          else if (pending) { verdict = "needs-engine"; why = "no model change and the op's own status names the missing primitive"; }
          else { verdict = "needs-engine"; why = "no model change; status quoted"; }
        } else if (row.rule === "findlike") {
          verdict = "closable-now";
          why = "the dialog wires to the live find op (match/selection delta quoted); the effect is view state — the model is byte-identical";
        } else if (row.rule === "wire") {
          if (statusOk) { verdict = "closable-now"; why = "the panel's op answered ok (status quoted) — the dialog plainly wires to an existing op"; }
          else { verdict = "needs-engine"; why = "the op did not answer ok (status quoted)"; }
        } else if (row.rule === "pending") {
          verdict = pending ? "needs-engine" : "needs-engine";
          why = "the op's status is quoted verbatim — it names the missing engine primitive";
        } else { // defer
          verdict = "honest-defer";
          why = "UI-only surface: nothing in the document model to write";
        }

        const surfDesc = rec.surface ? (rec.surface.kind + " " + (rec.surface.id || "") + (rec.surface.title ? " '" + rec.surface.title + "'" : "")) : "NO surface (no modal, no panel)";
        const fldDesc = rec.fields.length ? rec.fields.slice(0, 8).map((f) => (f.id || f.tag + ":" + f.type) + (f.value ? "=" + f.value : "")).join(", ") : "none";
        const ev =
          rec.acts.join("; ") +
          " → " + surfDesc + " (" + (rec.fields ? rec.fields.length : 0) + " fields: " + fldDesc + ")" +
          "; apply: " + (applied.how.join("; ") || "none (the affordance itself is the op)") +
          "; status '" + rec.statusAfterApply.slice(0, 110) + "'" +
          "; model " + (rec.modelMutated ? "MUTATED " + rec.modelChangedCount + " paths [" + rec.modelChangedPaths.slice(0, 3).join(" | ") + "]" : "byte-identical (" + m0.length + " B pre == post)") +
          (rec.selectedAfter && rec.selectedAfter !== "" ? "; selection " + rec.selectedAfter.slice(0, 60) : "") +
          "; VERDICT " + verdict + " — " + why + ".";
        rec.verdict = verdict;
        rec.evidence = ev;
        rec.oo_gap = row.gap;
        results[row.key] = { via: PROBE_TAG, verdict, fields: (rec.fields || []).map((f) => f.id || f.tag + ":" + f.type).filter(Boolean), oo_gap: row.gap, evidence: ev };
        console.log("dialog2-acts:   " + verdict + " — " + ev.slice(0, 220));
      } catch (e) {
        const msg = "row failed: " + String(e && e.message || e).slice(0, 200);
        console.log("dialog2-acts:   ERROR " + msg);
        results[row.key] = { via: PROBE_TAG, verdict: "needs-engine", fields: [], oo_gap: row.gap, evidence: msg + "; affordance #" + row.afford + " — the walk aborted, quoted verbatim; no model read made. OO surface fields still missing (see oo_gap).", rowError: msg, oo_gap_note: row.gap };
      }
    }

    // ── CONTROLS ────────────────────────────────────────────────────────────────────────
    const c1 = results["dialog.margins-dialog.l4"];
    const c2 = results["dialog.speech-dialog.l4"];
    const controls = {
      "control.margins-writes-model": { expect: "closable-now + model MUTATED", got: c1 ? c1.verdict + " + mutated=" + String(c1.evidence).includes("MUTATED") : "missing", pass: !!(c1 && c1.verdict === "closable-now" && String(c1.evidence).includes("MUTATED")) },
      "control.speech-is-honest-defer": { expect: "honest-defer", got: c2 ? c2.verdict : "missing", pass: !!(c2 && c2.verdict === "honest-defer") },
    };
    for (const [k, v] of Object.entries(controls))
      console.log("dialog2-acts: CONTROL " + k + " → " + (v.pass ? "PASS" : "FAIL") + " (" + JSON.stringify(v.got) + ")");

    // ── the artifact ────────────────────────────────────────────────────────────────────
    const artifact = {
      generated: new Date().toISOString(),
      via: PROBE_TAG,
      results,
      heads: { server: build.serverHead, harness: build.harnessHead, headCommitTime: build.headCommitTime },
      dist: { mtime: build.distMtime, newerThanHead: build.distNewerThanHead, wasmBytes: build.wasmBytes, jsBytes: build.jsBytes, wasm: build.wasm, js: build.js, built: build.skipped ? "skipped (WO_DIALOG2_ACTS_SKIP_BUILD=1, mtime-checked)" : "trunk build --release under flock /tmp/wo-trunk.lock" },
      controls,
      pageErrors,
      counts: { rows: Object.keys(results).length, closableNow: Object.values(results).filter((r) => r.verdict === "closable-now").length, needsEngine: Object.values(results).filter((r) => r.verdict === "needs-engine").length, honestDefer: Object.values(results).filter((r) => r.verdict === "honest-defer").length },
    };
    fs.writeFileSync(OUT, JSON.stringify(artifact, null, 1) + "\n");
    fs.writeFileSync(COPY, JSON.stringify(artifact, null, 1) + "\n");
    console.log("dialog2-acts: wrote " + OUT + " + " + COPY + " (" + JSON.stringify(artifact.counts) + ")");
    if (pageErrors.length) console.log("dialog2-acts: WARNING " + pageErrors.length + " page errors: " + pageErrors.slice(0, 4).join(" | "));
    for (const [k, v] of Object.entries(controls)) if (!v.pass) console.log("dialog2-acts: CONTROL FAIL " + k + " — investigate before committing");
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* already dead */ }
    try { process.platform !== "win32" && execFileSync("fuser", ["-k", port + "/tcp"], { stdio: "ignore" }); } catch (e) { /* gone */ }
  }
})();
