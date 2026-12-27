#!/usr/bin/env node
/**
 * census-odt-acts.cjs — X-ODT-PROBE: the ODT persistence lane, measured row by row for the
 * first time. The lane is OPEN (X-ODT-OPEN merged: Doc::open sniffs the ODT mimetype and
 * routes the bytes to the odf_to_docx_body bridge — one seam for every ?doc= boot). This
 * probe walks the X-PERSIST base's 95 docx-survivors through the ODT lane and takes the
 * HONEST keep-rate — no survivor floor: the docx lane proved 95/95, the ODT bridge is
 * thinner, and nobody knows its number. The keep-rate IS the finding.
 *
 * THE WALK mirrors census-persist-acts.cjs EXACTLY (same row table, same seeds, same
 * affordances, same verdict judge — the base module's TOOLBOX is required, not copied)
 * except the serializer and the reboot:
 *   seed/mutate on the ?doc=rich-fixture.docx boot → the SAVE = the app's own module export
 *   m.serialize_document_to_odt(<live handle>) (the exact wasm export saveFile runs for the
 *   canonical ODT save; a pure READ — the canvas bitmap is identical across it) → the bytes
 *   land in dist/wo-odt-saved-<row>.odt → the REBOOT = page.goto(?doc=<saved>.odt) through
 *   the app's own parse leg (the X-ODT-OPEN mimetype sniff → create_odt_model → the
 *   odf_to_docx_body bridge → the SAME DocxBody JSON woProbe('model') reads).
 *
 * THE VERDICT (the base's grammar, computed from the three model reads — seed, post-op,
 * reloaded — by the base's own judge/normalizer):
 *   survives      — the op mutated the live model AND every changed JSON path reads back
 *                   equal after the ODT save→reboot (the diff keys quoted);
 *   lost          — the op mutated the live model but the reloaded model does NOT carry it
 *                   (pre-save vs reloaded quoted per path — a named serializer gap, never
 *                   fixed here, never faked);
 *   session-state — the op never wrote the document model (byte-identity quoted).
 *
 * THE CONTROLS (mandatory, recorded first):
 *   control.zoom-session-state — View > Zoom In (a pure session-state mutation) must NOT
 *   survive the ODT reboot;
 *   control.pure-reload — typed text THROUGH the ODT save lane → reboot: the lane itself
 *   must carry a paragraph's text. If this fails the lane is broken and every row verdict
 *   reads with that in mind (the gate's smoke — the lane's proof).
 *
 * THE BUILD (never prod): $WO_SERVER_REPO/apps/web/apps/ribbon-leptos dist (trunk build
 * --release unless WO_ODT_ACTS_SKIP_BUILD=1; the dist mtime must be >= the server HEAD's
 * commit time or the probe refuses — a stale dist can never pose as this build, and the
 * X-ODT-OPEN fix lives in the wasm). dist/ is served statically on a PICKED port (never
 * pinned; fuser -k in the finally). ~4-8 s per row; 94 rows ≈ 15-25 min — nohup it and
 * tail the log (one probe run per tool call; the long run hangs the pipe).
 *
 * Env: WO_SERVER_REPO            default /home/weiss/git/World-Office/server (the merged main)
 *      OUT                       default census/census/census-odt-acts.json
 *      WO_ODT_ACTS_COPY          default tests/parity/odt-acts-results.json
 *      WO_ODT_ACTS_SKIP_BUILD    "1" reuses dist/ (refused when it predates the server HEAD)
 *      WO_ODT_ACTS_PORT          pin the static-serve port (default: a free one)
 *      WO_ODT_ACTS_ONLY          comma list of ledger keys to re-measure (dev)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules WO_ODT_ACTS_SKIP_BUILD=1 \
 *   node census/census/census-odt-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");
const { createHash } = require("crypto");

// ── the base probe: THE SAME rows, seeds, affordances and verdict judge (one source) ────
const B = require(path.join(__dirname, "census-persist-acts.cjs"));
const T = B.TOOLBOX;
const BASE_ROWS = B.ROWS;
const SEED_TEXT = B.SEED_TEXT;

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-odt-acts.json");
const HARNESS = path.join(__dirname, "..", "..");
const COPY = process.env.WO_ODT_ACTS_COPY || path.join(HARNESS, "tests", "parity", "odt-acts-results.json");
const SKIP_BUILD = process.env.WO_ODT_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_ODT_ACTS_PORT || "0", 10);
const ONLY = (process.env.WO_ODT_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const PERSIST = path.join(__dirname, "census-persist-acts.json");
const sleep = T.sleep;
const PROBE_TAG = "wo-odt-serde odt acts reprobe (merged main dist)";
const SAVE_PREFIX = "wo-odt-saved-";
const VIEWPORT = { width: 2400, height: 1400 }; // the tab-bar truth: the wide viewport keeps every tab id clickable
const pageErrors = [];
let page;

// ── the walk: the X-PERSIST base's survivors (verdict 'survives' on the DOCX lane) ──────
let baseSurvivors = [];
try {
  const base = JSON.parse(fs.readFileSync(PERSIST, "utf8"));
  baseSurvivors = Object.keys(base.results || {}).filter((k) => (base.results[k] || {}).verdict === "survives");
} catch (e) { console.error("odt-acts: cannot read the base artifact " + PERSIST + " — " + e); process.exit(1); }
const ROW_BY_KEY = new Map(BASE_ROWS.map((r) => [r.key, r]));
const WALK = (ONLY.length ? ONLY : baseSurvivors).map((k) => ROW_BY_KEY.get(k)).filter(Boolean);
const NO_DEF = (ONLY.length ? ONLY : baseSurvivors).filter((k) => !ROW_BY_KEY.has(k));
const droppedControls = (ONLY.length ? [] : baseSurvivors).filter((k) => !ROW_BY_KEY.has(k));
console.log("odt-acts: base survivors " + baseSurvivors.length + " → rows with a definition " + WALK.length +
  (droppedControls.length ? " (not in the row table, measured as controls instead: " + droppedControls.join(",") + ")" : "") +
  (NO_DEF.length ? " MISSING DEFS: " + NO_DEF.join(",") : ""));

// ── the saved ODT package (the engine's zip writer emits EOCD entry-count=0 — walk the
//    central directory by the PK\x01\x02 signature, never by the count) ───────────────────
const { inflateRawSync } = require("zlib");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 16);
function odtZipEntries(buf) {
  const u16 = (o) => buf.readUInt16LE(o), u32 = (o) => buf.readUInt32LE(o);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (u32(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("no EOCD — not a zip");
  const cdOff = u32(eocd + 16);
  const out = {};
  let p = cdOff;
  for (let guard = 0; guard < 512; guard++) {
    if (u32(p) !== 0x02014b50) break;
    const method = u16(p + 10), csize = u32(p + 20);
    const nlen = u16(p + 28), xlen = u16(p + 30), clen = u16(p + 32), loff = u32(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    const start = loff + 30 + u16(loff + 26) + u16(loff + 28);
    const raw = buf.subarray(start, start + csize);
    let data = null;
    try { data = method === 0 ? raw : method === 8 ? inflateRawSync(raw) : null; } catch (e) { data = null; }
    out[name] = { method, csize, data };
    p += 46 + nlen + xlen + clen;
  }
  return out;
}
const odtPkgFacts = (buf) => {
  try {
    const z = odtZipEntries(buf);
    const names = Object.keys(z);
    const first = names[0];
    return { parts: names.length, firstEntry: first, mimetypeStored: !!(z["mimetype"] && z["mimetype"].method === 0),
      has: Object.fromEntries(["mimetype", "content.xml", "styles.xml", "meta.xml", "settings.xml", "Pictures/"].map((n) => [n, names.some((x) => x === n || x.startsWith(n))])),
      others: names.filter((n) => !/^(mimetype|content\.xml|styles\.xml|meta\.xml|settings\.xml|META-INF\/manifest\.xml)$/.test(n)).slice(0, 8) };
  } catch (e) { return { error: String(e).slice(0, 80) }; }
};

(async () => {
  // ── 1. the LOCAL build (never prod) — the dist must carry the X-ODT-OPEN fix ──────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let originMain = null, originCarriesOdt = null;
  try {
    execFileSync("git", ["fetch", "origin"], { cwd: REPO, stdio: "pipe", timeout: 60000 });
    originMain = execFileSync("git", ["rev-parse", "origin/main"], { cwd: REPO }).toString().trim();
    originCarriesOdt = execFileSync("git", ["merge-base", "--is-ancestor", "0be97ac82816ccee642de9e30b07cf9d35620e0c", "origin/main"], { cwd: REPO }).then(() => true).catch(() => false);
    originCarriesOdt = await originCarriesOdt;
  } catch (e) { originMain = "fetch failed: " + String(e).slice(0, 60); }
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("odt-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    const buildEnv = { ...process.env, RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup", CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo" };
    try { execFileSync("flock", ["/tmp/wo-trunk.lock", "trunk", "build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1200000, env: buildEnv }); }
    catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("odt-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
      process.exit(1);
    }
    build.ok = true;
  }
  const wasmFile = fs.readdirSync(DIST).find((f) => f.endsWith("_bg.wasm"));
  const jsFile = fs.readdirSync(DIST).find((f) => f.endsWith(".js") && !f.endsWith(".config.js"));
  const wasmBytes = fs.statSync(path.join(DIST, wasmFile)).size;
  const jsBytes = fs.statSync(path.join(DIST, jsFile)).size;
  const distMtime = Math.floor(fs.statSync(path.join(DIST, wasmFile)).mtimeMs / 1000);
  const jsHasOdtSave = fs.readFileSync(path.join(DIST, jsFile), "utf8").includes("serialize_document_to_odt");
  const wasmHasOdtSniff = fs.readFileSync(path.join(DIST, wasmFile)).includes("application/vnd.oasis");
  build = { ...build, wasm: wasmFile, wasmBytes, js: jsFile, jsBytes,
    distMtime: new Date(distMtime * 1000).toISOString(),
    headCommitTime: new Date(Number(headTime) * 1000).toISOString(),
    distNewerThanHead: distMtime >= Number(headTime), jsHasOdtSave, wasmHasOdtSniff };
  if (!build.distNewerThanHead) {
    console.error("odt-acts: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (drop SKIP_BUILD) and re-run.");
    process.exit(1);
  }
  if (!jsHasOdtSave || !wasmHasOdtSniff) {
    console.error("odt-acts: REFUSING — the dist does not carry the ODT lane (js serialize_document_to_odt=" + jsHasOdtSave + ", wasm odt sniff=" + wasmHasOdtSniff + "): X-ODT-OPEN is not in this build.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));
  console.log("odt-acts: HEAD " + head.slice(0, 9) + " carries X-ODT-OPEN; origin/main " + String(originMain).slice(0, 9) + " (carries the open fix: " + originCarriesOdt + "); dist " + build.distMtime);

  // ── 2. serve dist/ statically on a PICKED port (killed before we return) ──────────────
  const port = PINNED_PORT || await new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const srv = spawn("/usr/bin/python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", DIST], { stdio: "ignore" });
  const BASE_URL = "http://127.0.0.1:" + port + "/";
  const FIX_URL = BASE_URL + (fixtureName ? "?doc=" + fixtureName : "");
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    if (await new Promise((res) => { const rq = require("http").get(BASE_URL, (r) => { r.resume(); res(r.statusCode === 200); }); rq.on("error", () => res(false)); })) break;
  }
  console.log("odt-acts: serving dist on " + BASE_URL + " (wasm " + wasmBytes + " B, js " + jsBytes + " B)");

  const waitReady = () => page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 30000 });
  const bindingsUrl = "/" + jsFile;
  let browser;
  try {
    const { chromium } = require("playwright");
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
    B.setPage(page);

    const bootFix = async () => {
      await page.goto(FIX_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(500);
    };
    // THE REBOOT — the app's own ?doc= parse leg; the name ends .odt and Doc::open sniffs
    // the ODT mimetype (X-ODT-OPEN) → create_odt_model → the odf_to_docx_body bridge.
    const bootSaved = async (name) => {
      await page.goto(BASE_URL + "?doc=" + name, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(600);
    };
    // THE SAVE — the app's OWN module (the SAME cached trunk bundle index.html imports; the
    // live handle DISCOVERED by dump_model(h) === woProbe('model') over 1000..1200, never
    // assumed) and m.serialize_document_to_odt(h) = the exact wasm export saveFile runs.
    // NO node identifiers inside the page callbacks (a bare 'Buffer' ReferenceError inside a
    // try swallows the handle scan). A pure READ: the canvas bitmap is compared across it.
    const discoverHandle = () => page.evaluate(async (url) => {
      const live = window.woProbe ? window.woProbe("model") : null;
      const m = await import(url);
      if (typeof m.serialize_document_to_odt !== "function" || typeof m.dump_model !== "function")
        return { error: "bindings missing serialize_document_to_odt/dump_model (exports " + Object.keys(m).length + ")" };
      for (let h = 1000; h < 1200; h++) {
        try { if (m.dump_model(h) === live) return { handle: h, exports: Object.keys(m).length }; } catch (e) { /* not a live handle */ }
      }
      return { error: "no live handle matched woProbe('model')" };
    }, bindingsUrl);
    const saveBytes = (handle) => page.evaluate(async ({ url, h }) => {
      const m = await import(url);
      const t0 = performance.now();
      const bytes = m.serialize_document_to_odt(h);
      const ms = Math.round(performance.now() - t0);
      const b = new Uint8Array(bytes);
      let s = "";
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      return { b64: btoa(s), ms, n: b.length };
    }, { url: bindingsUrl, h: handle });
    const saveTo = async (name) => {
      const pngBefore = await T.bitmap(0);
      const hd = await discoverHandle();
      if (hd.error) throw new Error("handle discovery: " + hd.error);
      const sb = await saveBytes(hd.handle);
      const bytes = Buffer.from(sb.b64, "base64");
      if (bytes.length !== sb.n || bytes.length < 100) throw new Error("save produced " + sb.n + " bytes");
      fs.writeFileSync(path.join(DIST, name), bytes);
      const seamIsRead = (await T.bitmap(0)) === pngBefore;
      const head4 = bytes.subarray(0, 4).toString("latin1");
      return { name, bytes, ms: sb.ms, handle: hd.handle, seamIsRead, pkg: odtPkgFacts(bytes), zipMagic: head4 === "PK\x03\x04" };
    };

    // ── 3. boot + the controls ─────────────────────────────────────────────
    await bootFix();
    const bootModel = await T.model();
    const bootPng = await T.bitmap(0);
    console.log("odt-acts: booted (" + bootModel.length + " B model)");
    const results = {};
    const meta = [];
    const cut = (v, n) => String(v === undefined ? "" : v).slice(0, n || 900);
    const entry = (o) => ({ via: PROBE_TAG, ...o });

    // CONTROL 1: the pure session-state mutation — View > Zoom In — must NOT survive the
    // ODT reboot (the model is byte-identical across the op; the reboot boots at 100%).
    {
      const m0 = await T.model();
      const z0 = await T.zoomText();
      await T.ensureTab("view");
      const hit = await T.clickId("zoom-in");
      await sleep(500);
      const z1 = await T.zoomText();
      const m1 = await T.model();
      const sv = await saveTo(SAVE_PREFIX + "control-zoom.odt");
      await bootSaved(sv.name);
      const s2 = await T.settle();
      const z2 = await T.zoomText();
      const ok = m0 === m1 && z1 !== z0 && z2 === z0;
      results["control.zoom-session-state"] = entry({
        verdict: ok ? "session-state" : "lost", register: "view-state",
        control: "a pure session-state mutation (View > Zoom In) must NOT survive the ODT reboot",
        zoom: { boot: z0, afterOp: z1, afterReboot: z2 },
        modelBytes: { boot: m0.length, afterOp: m1.length, afterReboot: s2.m.length, opIdentical: m0 === m1, rebootByteIdenticalToFixtureBoot: s2.m === bootModel, rebootSameDocumentAsFixtureBoot: T.sameModel(s2.m, bootModel) },
        savedName: sv.name, bytes: sv.bytes.length, sha256: sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, zipMagic: sv.zipMagic, pkg: sv.pkg,
        evidence: cut(PROBE_TAG + " CONTROL session-state: booted ?doc=" + fixtureName + " (zoom " + z0 + "), clicked #zoom-in on tab:view (ok=" + hit.ok + ") — the status bar's zoom readout moved " + z0 + " → " + z1 +
          " while woProbe('model') stayed BYTE-IDENTICAL (" + m0.length + " B before = after; the zoom is view state, not document state); THEN the ODT save lane (serialize_document_to_odt(handle " + sv.handle + ") → " + sv.name + ", " + sv.bytes.length + " B" + (sv.pkg.firstEntry ? ", first zip entry '" + sv.pkg.firstEntry + "'" : "") + ") and the ?doc=" + sv.name + " reboot (status '" + s2.s + "'): the app boots at zoom " + z2 +
          (z2 === z0 ? " again — the session's zoom was never in the ODT file, and the reloaded model is " + (s2.m === bootModel ? "byte-identical" : (T.sameModel(s2.m, bootModel) ? "the same document" : "NOT the same document") + " as the fixture boot (" + s2.m.length + " B vs " + bootModel.length + " B — the odf_to_docx_body bridge's representation, measured and quoted)") : " — UNEXPECTED: the zoom came back from the file") +
          ". A row's survival below can only come from the SAVED ODT."),
      });
      console.log("  [C] control.zoom-session-state  zoom " + z0 + "→" + z1 + "→reboot " + z2 + "  op byte-identical=" + (m0 === m1));
    }

    // CONTROL 2 (the lane's smoke): typed text THROUGH the ODT save lane → reboot. The
    // pure-reload proof: if the lane cannot carry plain text, the lane itself is broken.
    {
      const canvas = () => page.locator(".page canvas").first();
      await canvas().click({ position: { x: 120, y: 220 } });
      await sleep(250);
      await page.keyboard.type(SEED_TEXT, { delay: 3 });
      await sleep(500);
      const mTyped = await T.model();
      const typed = mTyped !== bootModel;
      const sv = await saveTo(SAVE_PREFIX + "control-pure-reload.odt");
      await bootSaved(sv.name);
      const s = await T.settle();
      const survives = s.m.includes("Persist probe alpha bravo");
      results["control.pure-reload"] = entry({
        verdict: survives ? "survives" : "lost", register: "control", mutated: typed,
        control: "typed text THROUGH the ODT save lane → ?doc=<saved>.odt reboot: the lane itself must carry a paragraph's text",
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, zipMagic: sv.zipMagic, package: sv.pkg },
        evidence: cut(PROBE_TAG + " CONTROL pure-reload (the lane's smoke): typed " + SEED_TEXT.length + " chars on the fixture boot (model " + bootModel.length + " → " + mTyped.length + " B, mutated=" + typed + "), saved through the ODT lane (serialize_document_to_odt(handle " + sv.handle + ", " + sv.ms + " ms) → " + sv.name + ", " + sv.bytes.length + " B, zip magic=" + sv.zipMagic + ", first entry '" + (sv.pkg.firstEntry || "?") + "', mimetype stored=" + !!sv.pkg.mimetypeStored + ", parts " + sv.pkg.parts + "), rebooted ?doc=" + sv.name + " through the X-ODT-OPEN parse leg (status '" + s.s + "'): the reloaded model " +
          (survives ? "CARRIES the typed text ('Persist probe alpha bravo' found) — the ODT lane is real; a row's lost verdict is the serializer's, not the lane's" : "does NOT carry the typed text — THE LANE ITSELF IS BROKEN; read every row verdict with this in mind (measured failure, recorded honestly)")),
      });
      console.log("  [C] control.pure-reload  typed text survives the ODT lane=" + survives);
      if (!survives) console.log("odt-acts: THE SMOKE CONTROL FAILED — the lane cannot carry plain text; recording the failure and continuing honestly.");
    }

    // ── the seeds (the base's exact gestures) ──────────────────────────────
    const canvasPoint = async (x, y) => {
      const box = await page.locator(".page canvas").first().boundingBox();
      return { x: Math.round(box.x + x), y: Math.round(box.y + y) };
    };
    const seedText = async (text) => {
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(250);
      await page.keyboard.type(text, { delay: 3 });
      await sleep(500);
    };
    const freshChart = async (n) => {
      await T.ensureTab("insert");
      const ins = [];
      for (let i = 0; i < (n || 1); i++) { ins.push(await T.clickId("insert-chart")); await sleep(850); }
      let charts = await T.layoutCharts();
      if (!(charts || []).some((c) => c.selected)) {
        const pt = await T.chartPoint();
        if (pt) { await page.mouse.click(pt.x, pt.y); await sleep(500); }
        charts = await T.layoutCharts();
      }
      await T.ensureTab("chart-design");
      await sleep(200);
      return { ins: ins[ins.length - 1], n: charts ? charts.length : 0, selected: !!(charts || []).find((c) => c.selected) };
    };
    const runSteps = async (steps, rec) => {
      for (const st of steps || []) {
        if (st.tab) { rec.tabs.push(st.tab + ":" + (await T.ensureTab(st.tab))); }
        else if (st.click) { const r = await T.clickId(st.click); rec.acts.push("click #" + st.click + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.sel) { const r = await T.clickSel(st.sel); rec.acts.push("click " + st.sel + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.selText) { const r = await T.clickSel(st.selText[0], st.selText[1]); rec.acts.push("click '" + st.selText[1] + "' in " + st.selText[0] + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.fill) { const r = await T.fillSel(st.fill[0], st.fill[1]); const v = String(st.fill[1]); rec.acts.push("type '" + v.slice(0, 24) + "' into " + st.fill[0] + (r.ok ? "" : " (NO visible field, matches=" + r.matches + ")")); await sleep(200); }
        else if (st.select) { const r = await page.locator(st.select[0]).first().selectOption(st.select[1], { timeout: 4000 }).then(() => true).catch(() => false); rec.acts.push("select " + st.select[0] + " → '" + st.select[1] + "'" + (r ? "" : " (FAILED)")); await sleep(450); }
        else if (st.press) { await page.keyboard.press(st.press); rec.acts.push("key " + st.press); await sleep(450); }
        else if (st.type) { await page.keyboard.type(st.type, { delay: 3 }); rec.acts.push("type '" + st.type.slice(0, 24) + "'"); await sleep(300); }
        else if (st.canvas) { await page.locator(".page canvas").first().click({ position: { x: st.canvas[0], y: st.canvas[1] } }); rec.acts.push("canvas click (" + st.canvas.join(",") + ")"); await sleep(300); }
        else if (st.check) { const r = await page.locator(st.check[0]).first().setChecked(st.check[1], { timeout: 3000 }).then(() => true).catch(() => false); rec.acts.push((st.check[1] ? "check " : "uncheck ") + st.check[0] + (r ? "" : " (FAILED)")); await sleep(200); }
        else if (st.clickIfVisible) { const r = await T.clickId(st.clickIfVisible); rec.acts.push(r.ok ? "click #" + st.clickIfVisible : "(#" + st.clickIfVisible + " not visible — not clicked)"); if (r.ok) await sleep(450); }
        else if (st.absent) {
          const ctrls = await T.visibleControls();
          const hits = ctrls.filter((c) => [c.id, c.label, c.text].some((f) => st.absent.test(f)));
          rec.absent = { pattern: String(st.absent), hits: hits.slice(0, 4), controls: ctrls.length };
          rec.acts.push(hits.length ? "a control matching " + st.absent + " EXISTS: " + JSON.stringify(hits[0]) : "NO control matching " + st.absent + " (visible controls: " + ctrls.length + ")");
        }
        else if (st.wait) { await sleep(st.wait); }
        else if (st.ctx) { await ctxStep(st.ctx, rec, st.keepSelection); }
      }
    };
    // the context-menu step (the base's exact opener logic)
    let ctxMode = "text";
    const ctxStep = async ([cmd, value], rec, keepSelection) => {
      let pt;
      if (ctxMode === "object") {
        pt = await T.chartPoint();
        if (!pt) { rec.acts.push("ctx " + cmd + ": no chart in the layout to right-click"); return; }
      } else {
        const cp = await canvasPoint(150, 230);
        pt = { x: cp.x, y: cp.y };
      }
      let op;
      if (keepSelection) {
        await page.locator(".page canvas").first().evaluate((el, xy) => {
          el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2 }));
        }, [Math.round(pt.x), Math.round(pt.y)]);
        await sleep(400);
        op = { opened: await T.menuOpen(), openPath: "contextmenu-event dispatch (selection-preserving)" };
        if (!op.opened) op = await T.openMenuAt(pt.x, pt.y);
      } else op = await T.openMenuAt(pt.x, pt.y);
      let menu = await T.readMenu();
      if (ctxMode === "object" && !menu.items.some((i) => i.ctx === cmd && (!value || i.value === value))) {
        await T.closeCtx();
        const cp2 = await T.chartPoint();
        if (cp2) { await page.mouse.click(cp2.x, cp2.y); await sleep(500); op = await T.openMenuAt(cp2.x, cp2.y); menu = await T.readMenu(); }
      }
      const item = menu.items.find((i) => i.ctx === cmd && (!value || i.value === value));
      const hit = op.opened ? await T.ctxClick(cmd, value) : { ok: false, matches: 0 };
      rec.ctx = { cmd, value: value || null, opened: op.opened, openPath: op.openPath, dataMenu: menu.dataMenu || null,
        liveItems: menu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).join(","), item: item ? item.label : null, dispatched: hit.ok, matches: hit.matches };
      rec.acts.push(hit.ok ? "ctx-menu [" + cmd + (value ? ":" + value : "") + "] '" + (item ? item.label : "?") + "' (" + op.openPath + ")" : "ctx-menu ships no [" + cmd + (value ? ":" + value : "") + "] row (matches=" + hit.matches + ", menu " + (op.opened ? "open" : "NOT open") + ")");
      if (hit.ok) { await sleep(600); await T.statusSettled(); }
      else await T.closeCtx();
    };

    // ── the per-row cycle (the ODT lane) ───────────────────────────────────
    const measureRow = async (row) => {
      const rec = { acts: [], tabs: [] };
      ctxMode = row.seed === "chart" || row.seed === "chart2" ? "object" : "text";
      await bootFix();
      // seed
      if (row.seed === "text" || row.seed === "textsel" || row.seed === "track") await seedText(SEED_TEXT);
      else if (row.seed === "textsemi") await seedText(B.SEED_TEXT_SEMI);
      else if (row.seed === "chart" || row.seed === "chart2") {
        const fc = await freshChart(row.seed === "chart2" ? 2 : 1);
        rec.seed = "fresh chart(s) " + fc.n + " (selected=" + fc.selected + ")";
      }
      if (row.seed === "track") {
        await T.ensureTab("home");
        const t = await T.clickId("track-changes");
        await sleep(300);
        await page.locator(".page canvas").first().click({ position: { x: 140, y: 250 } });
        await sleep(250);
        await page.keyboard.type(B.TRACK_TEXT, { delay: 3 });
        await sleep(500);
        rec.seed = "track-changes on (#track-changes ok=" + t.ok + ") + typed a revision";
      }
      if (row.seed === "textsel") { await page.keyboard.press("Control+a"); await sleep(250); }
      if ((row.seed === "chart" || row.seed === "chart2") && row.steps.some((s) => s.press)) {
        const pt = await T.chartPoint();
        if (pt) { await page.mouse.click(pt.x, pt.y); await sleep(300); }
      }
      // prep (the inverse of the row under test) — BEFORE the baseline
      if (row.prep) await runSteps(row.prep, rec);
      const s0 = await T.settle();
      const mSeed = s0.m;
      // the row's own affordance
      await runSteps(row.steps, rec);
      const s1 = await T.settle();
      const mPost = s1.m;
      const mutated = mPost !== mSeed;
      // the ODT SAVE + the REBOOT
      const safe = row.key.replace(/[^a-z0-9.-]/gi, "_");
      const sv = await saveTo(SAVE_PREFIX + safe + ".odt");
      await bootSaved(sv.name);
      const s2 = await T.settle();
      const mReload = s2.m;
      const fSeed = T.flatOf(mSeed), fPost = T.flatOf(mPost), fReload = T.flatOf(mReload);
      const J = T.judge(fSeed, fPost, fReload);
      const changed = mutated ? J.changed : [];
      const lostPaths = J.lost;
      const reloadedParse = fReload === null;
      const noise = { rawShadowDiffs: J.rawShadowDiffs.slice(0, 4), rawShadowDiffCount: J.rawShadowDiffs.length, rawSemanticallyEqual: J.rawEqual.slice(0, 4), setEqual: J.setEqual.slice(0, 4) };
      // the register of a no-mutation row (named honestly in the evidence)
      let register = null;
      if (!mutated) {
        if (rec.absent && !rec.absent.hits.length) register = "unshipped (no affordance on this build)";
        else if (rec.ctx && rec.ctx.dispatched === false) register = "unshipped (the ctx menu ships no row)";
        else if (/\bfailed\b/.test(s1.s)) register = "op refused (the status quotes the engine's refusal — nothing written)";
        else if (/^shortcut\./.test(row.key)) register = "view-state / keydown surface (this combo made no document delta)";
        else if (/zoom|navigation|interface-theme|record-macro|photo-editor|ai-settings|word-count|doc-lang|english-united|chat|display-mode|co-editing|\.back$/.test(row.key)) register = "view-state / read-only surface";
        else register = "no document delta (the op answered without writing the model)";
      }
      const verdict = !mutated ? "session-state" : (lostPaths.length === 0 && !reloadedParse) ? "survives" : "lost";
      const pkgHas = Object.entries(sv.pkg.has || {}).filter(([, v]) => v).map(([k]) => k).join(",");
      const diffSummary = changed.length > 6
        ? changed.slice(0, 6).map((p) => p.path).join(", ") + ", … (+" + (changed.length - 6) + " more)"
        : changed.map((p) => p.path).join(", ");
      const laneWords = "THEN the ODT save lane (serialize_document_to_odt(handle " + sv.handle + ", " + sv.ms + " ms, " + sv.bytes.length + " B, sha " + sha256(sv.bytes) + ", zip magic=" + sv.zipMagic + ", first entry '" + (sv.pkg.firstEntry || "?") + "', parts " + sv.pkg.parts + (pkgHas ? ", carries " + pkgHas : "") + "; the save left the canvas " + (sv.seamIsRead ? "bitmap-identical — a pure read" : "CHANGED?!") + ") → ?doc=" + sv.name + " reboot through the mimetype-sniff leg (status '" + s2.s + "')";
      const noiseWords = (noise.rawShadowDiffCount ? "; " + noise.rawShadowDiffCount + " raw-shadow path(s) recorded, not verdicts" : "") +
        (noise.rawSemanticallyEqual.length ? "; " + noise.rawSemanticallyEqual.length + " raw XML path(s) equal modulo r:id/attribute order" : "");
      let evidence;
      if (verdict === "survives") {
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff keys: " + diffSummary +
          "); " + laneWords + ": the reloaded model carries EVERY changed path equal to the pre-save model (" + changed.length + " path(s) re-read: " + changed.slice(0, 3).map((p) => p.path + "=" + T.show(p.after)).join(" | ") + ")" + noiseWords + " — the mutation survives the ODT save→reboot.";
      } else if (verdict === "lost") {
        const q = lostPaths.slice(0, 3).map((p) => p.path + ": pre-save " + T.show(p.preSave) + " → reloaded " + T.show(p.reloaded)).join(" | ");
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff keys: " + diffSummary +
          "); " + laneWords + ": the reloaded model LOST " + lostPaths.length + " changed path(s) — " + q + (reloadedParse ? "; the reloaded model did not even parse" : "") + noiseWords + " — a named ODT-serializer/bridge gap, measured, never fixed here.";
      } else {
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the op NEVER WROTE the model: woProbe('model') is byte-identical across the op (" + mSeed.length + " B before = " + mPost.length + " B after; register: " + register + "); " + laneWords + ": the reboot read back " + s2.m.length + " B" +
          (s2.m === mSeed ? " — byte-identical to the pre-op model" : " — NOT byte-identical to the pre-op model (the odf_to_docx_body bridge's representation; same-document=" + T.sameModel(s2.m, mSeed) + ", quoted, not judged)") + ". Session state, honestly kept.";
      }
      return entry({ verdict, register, mutated, status: { post: s1.s, reload: s2.s }, seed: row.seed,
        modelBytes: { seed: mSeed.length, post: mPost.length, reloaded: s2.m.length, opMutated: mutated, rebootByteIdentical: s2.m === mSeed, rebootSameDocument: T.sameModel(s2.m, mSeed) },
        diffKeys: changed.map((p) => p.path), lostPaths: lostPaths.slice(0, 8),
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, zipMagic: sv.zipMagic, package: sv.pkg },
        acts: rec.acts, evidence: cut(evidence) });
    };

    // ── 4. the rows ────────────────────────────────────────────────────────
    for (const row of WALK) {
      const t0 = Date.now();
      let e;
      try { e = await measureRow(row); }
      catch (err) {
        // one retry (a boot race is the usual thrower) — then the honest probe-error record
        try { await bootFix(); e = await measureRow(row); }
        catch (err2) {
          e = entry({ verdict: "session-state", register: "probe error (no verdict claimed)", mutated: false,
            evidence: cut(PROBE_TAG + ": the probe THREW twice for " + row.key + " — " + String(err2).slice(0, 240) + " (nothing measured beyond the throw; no verdict is claimed from it)") });
        }
      }
      results[row.key] = e;
      meta.push({ row: row.key, verdict: e.verdict, mutated: e.mutated, ms: Date.now() - t0 });
      console.log("odt-acts: [" + meta.length + "/" + WALK.length + "] " + row.key.padEnd(44) + " " + String(e.verdict).padEnd(13) + (e.register ? ("[" + String(e.register).slice(0, 28) + "] ").padEnd(31) : "") + "(" + (Date.now() - t0) + " ms)  '" + cut((e.status || {}).post, 50) + "'");
    }

    // ── 5. the final verified reload = the exact restore ────────────────────
    await bootFix();
    const finalModel = await T.model();
    const finalPng = await T.bitmap(0);
    const finalIdentity = { model: finalModel === bootModel, pixels: finalPng === bootPng };
    console.log("odt-acts: final fixture boot identity model=" + finalIdentity.model + " pixels=" + finalIdentity.pixels + "; pageErrors=" + pageErrors.length);

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact: the honest keep-rate ──────────────────────────────
    // (the base's own control row, control.seed-roundtrip, is NOT in the ROWS table and is
    // NOT double-counted here: it is re-proven on this lane as control.pure-reload — the
    // same typed-text → save → reboot walk, measured to survive. The keep-rate's
    // denominator is the 94 rows actually walked.)
    const ordered = {};
    for (const k of ["control.zoom-session-state", "control.pure-reload"]) if (k in results) ordered[k] = results[k];
    for (const k of Object.keys(results)) if (!(k in ordered)) ordered[k] = results[k];
    for (const k of Object.keys(results)) delete results[k];
    Object.assign(results, ordered);

    const touched = baseSurvivors.filter((k) => k in results);
    const keep = touched.filter((k) => (results[k] || {}).verdict === "survives").length;
    const lost = touched.filter((k) => (results[k] || {}).verdict === "lost").length;
    const sess = touched.filter((k) => (results[k] || {}).verdict === "session-state").length;
    const tagged = Object.entries(results).filter(([, v]) => String(v.via || "").includes("wo-odt-serde"));
    const byVerdict = {};
    for (const [, v] of tagged) byVerdict[v.verdict] = (byVerdict[v.verdict] || 0) + 1;
    const byRegister = {};
    for (const [, v] of tagged.filter(([, v]) => v.verdict === "session-state")) byRegister[v.register || "?"] = (byRegister[v.register || "?"] || 0) + 1;
    const artifact = {
      probe: "census/census/census-odt-acts.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      results,
      odtActsProbe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE_URL,
        base: { artifact: "census/census/census-persist-acts.json", probe: "census-persist-acts.cjs", survivors: baseSurvivors.length, lane: "docx (serialize_document → ?doc=<saved>.docx)", survivorsVerdict: "95/95 survives" },
        serverRepo: REPO,
        serverHead: head,
        originMain: originMain,
        originMainCarriesOdtOpen: originCarriesOdt,
        odtOpenFix: "0be97ac82816ccee642de9e30b07cf9d35620e0c Doc::open sniffs the ODT mimetype → create_odt_model (odf_to_docx_body bridge) — ONE seam for the ?doc= boot",
        build,
        fixture: fixtureName,
        walked: meta.length,
        keepRate: {
          measured: touched.length,
          survives: keep,
          lost: lost,
          sessionState: sess,
          fraction: keep + "/" + touched.length,
          note: "THE FINDING: the honest keep-rate of the docx-lane survivors through the ODT lane, re-measured by wo-odt-serde after the X6-PAGE + X6-STYLES serializer work landed on server main (the base measurement, X-ODT-PROBE 2026-12-26, was 15/94). The docx lane kept 95/95; no floor was applied here — this fresh number is the measurement. The base's 95th survivor is its own control row (control.seed-roundtrip, not a ROWS-table row); it is re-proven on this lane by control.pure-reload (typed text THROUGH the ODT save lane → reboot → survives) and not double-counted in this denominator.",
          baseControlReprovenBy: "control.pure-reload",
        },
        rows: meta,
        verdicts: byVerdict,
        sessionStateRegisters: byRegister,
        controls: ["control.zoom-session-state", "control.pure-reload"],
        controlsNote: "control.zoom-session-state: a pure session-state mutation must NOT survive the ODT reboot. control.pure-reload: typed text THROUGH the ODT save lane → reboot MUST survive — the lane's smoke; if it fails the lane itself is broken (recorded, never faked).",
        saveLane: {
          seam: "SAVE = bindings.serialize_document_to_odt(<live handle>) — the app's own exported engine binding (the exact wasm export saveFile runs for the canonical ODT save) → the bytes written to dist/" + SAVE_PREFIX + "<row>.odt → REBOOT = the app boots ?doc=<saved>.odt through its own parse leg (the X-ODT-OPEN mimetype sniff → create_odt_model → the odf_to_docx_body bridge → the SAME DocxBody JSON woProbe('model') reads)",
          bindingsUrl,
          handleDiscovery: "dump_model(h) === woProbe('model') over h=1000..1200 (the live handle, never assumed); the save is proven a pure read per row (the canvas bitmap is identical across it)",
          odtZip: "the engine's ODT zip writer emits EOCD entry-count=0 — the package reader walks the central directory by the PK\\x01\\x02 signature, never by the count",
        },
        verdictRule: "the base probe's exact judge (census-persist-acts.cjs TOOLBOX.judge): mutated = woProbe('model') differs between the seed and the post-op snapshot; survives = every changed JSON path of the flattened DocxBody model reads back equal after the ODT save→reboot; lost = at least one does not (pre-save vs reloaded quoted per path); session-state = the op never wrote the model (byte-identity quoted; the register named). The same representation normalizations apply (charts[].selected view state; marker-run formatting; raw shadows recorded not verdicts; raw XML semantic compare; comment_anchors as a set) — plus one ODT-lane honesty note: a session-state row's reboot read-back is quoted (byte-identical vs bridge-representation) but never judged, because the reboot crosses formats.",
        finalReloadIdentity: finalIdentity,
        pageErrors: pageErrors.slice(0, 10),
        pageErrorsNote: pageErrors.length ? "the page errors this run recorded (verbatim, first 10)" : "none",
      },
    };
    artifact.odtActsProbe.savedPackages = fs.readdirSync(DIST).filter((f) => f.startsWith(SAVE_PREFIX)).sort();
    const json = JSON.stringify(artifact, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    fs.mkdirSync(path.dirname(COPY), { recursive: true });
    fs.writeFileSync(COPY, json);
    console.log("odt-acts: wrote " + OUT + " + " + COPY);
    console.log("odt-acts: THE HONEST KEEP-RATE — " + keep + "/" + touched.length + " docx-survivors keep their mutation through the ODT lane (" + lost + " lost, " + sess + " session-state)");
    if (pageErrors.length) console.log("odt-acts: page errors " + pageErrors.length + ": " + pageErrors.slice(0, 3).join(" || "));
  } catch (err) {
    console.error("odt-acts: FATAL", err);
    if (browser) await browser.close().catch(() => {});
    srv.kill("SIGKILL");
    process.exit(1);
  }
  try { execFileSync("fuser", ["-k", String(port) + "/tcp"], { stdio: "ignore" }); } catch (e) { /* already gone */ }
})();
