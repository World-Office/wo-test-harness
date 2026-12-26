#!/usr/bin/env node
/**
 * census-shape-acts.cjs — X3-PROBE: the shape/smartart walk on the fixed dist — the
 * ledger's provenance. The X2-MEASURE verdicts for insert.shape / insert.smartart
 * (census-l2-acts.json) are "defer-x3" — deliberately NOT judged on the L2 lane, routed to
 * this campaign. The X3-WIRE change (the shape serializer parts: X2-WIRE's generated-anchor
 * writer + the SHAPES-MODEL parser, proof-tested by gate/shape-roundtrip.cjs) closed the
 * insert.shape leg locally; this probe is the HARNESS-side proof that the round-trip holds
 * on the merged dist, and re-quotes insert.smartart's drop for the L4 register.
 *
 * THE WALK (the census-l2-acts.cjs / census-l2-reprobe.cjs house save lane):
 *   LOCAL dist rebuilt from merged server main (git fetch; verify HEAD carries X3-WIRE;
 *   flock /tmp/wo-trunk.lock trunk build --release; the dist mtime must postdate the HEAD
 *   commit or the probe REFUSES — a stale bundle can never pose as this build) → boot
 *   ?doc=rich-fixture.docx (#status ^(ready|engine) → woSetEditMode(true) → the '.page
 *   canvas' click 120,220) → per row:
 *   1. insert.shape: drive its OWN affordance (the INSERT tab's #insert-shape) →
 *      dump_model pre-save (the shape fields QUOTED verbatim) → the app's OWN
 *      serialize_document (the live handle DISCOVERED by dump_model(h) === woProbe('model')
 *      over 1000..1200 — NO node-only identifiers in the browser callbacks) → the bytes
 *      land in dist/shape-probe.docx → REBOOT page.goto(?doc=shape-probe.docx) through the
 *      app's own parse leg → dump_model post-reboot → verdict survives (the shape fields
 *      equal, quoted) or lost (quoted what dropped).
 *   2. insert.smartart: the same walk via its OWN affordance (#insert-smart-art — the
 *      process diagram as a group of labelled shapes) → the verdict records the drop diff
 *      VERBATIM (what the model holds pre-save vs post-reboot) — this is the L4 register's
 *      evidence, not a failure to fix.
 *   CONTROL: control.bold-ctrl-b (Ctrl+B on seeded+selected text) MUST survive — it frames
 *   the run: the same save→reboot lane proves it carries a text mutation.
 *
 * THE VERDICT (the measure probe's judge — census-persist-acts.cjs TOOLBOX — over the
 * three model reads baseline / post-op / reloaded): survives = the affordance MUTATED the
 * live model AND every changed path of the flattened model reads back equal after the
 * save→reboot; lost = at least one does not (the drop diff quoted verbatim). The shapes'
 * `selected` flag is VIEW STATE — no OOXML markup carries a selection and a reload opens
 * nothing selected (gate/shape-roundtrip.cjs excludes it BY NAME; the census's
 * chart-selected precedent) — deleted from the flattened maps BY NAME, counted per row
 * under diff.normalized.shapesSelected, never silently. Every claim in the evidence comes
 * from a measured read; evidence ≥ 40 chars.
 *
 * Env: WO_SERVER_REPO            default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                       default census/census/census-shape-acts.json
 *      WO_SHAPE_ACTS_COPY        default tests/parity/shape-acts-results.json
 *      WO_SHAPE_ACTS_SKIP_BUILD  "1" reuses dist/ (still refused when it predates HEAD)
 *      WO_SHAPE_ACTS_PORT        pin the static-serve port (default: a free one)
 *      WO_SHAPE_ACTS_ONLY        comma list of rows to measure (smoke); the other prior
 *                                wo-shape-wire probe entries are carried forward
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-shape-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { inflateRawSync } = require("zlib");
const { execFileSync, spawn } = require("child_process");
const { createHash } = require("crypto");

const B = require(path.join(__dirname, "census-persist-acts.cjs"));
const T = B.TOOLBOX;

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const GATE = path.join(CRATE, "gate", "shape-roundtrip.cjs");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-shape-acts.json");
const COPY = process.env.WO_SHAPE_ACTS_COPY || path.join(HARNESS, "tests", "parity", "shape-acts-results.json");
const SKIP_BUILD = process.env.WO_SHAPE_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_SHAPE_ACTS_PORT || "0", 10);
const ONLY = (process.env.WO_SHAPE_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const MEASURE_ART = path.join(__dirname, "census-l2-acts.json");
const sleep = T.sleep;
const PROBE_TAG = "wo-shape-wire probe";
const SAVE_PREFIX = "shape-";
const SEED_TEXT = B.SEED_TEXT;
const VIEWPORT = { width: 2400, height: 1400 }; // wide: the whole tab bar visible; the panels stay clear (the ctx2 finding)
const pageErrors = [];
let page = null;

// ── the X3-WIRE facts (never hand-asserted): HEAD must CARRY the wire — its commits in
//    main..HEAD (word-boundary regex: "X3-WIRE" must not substring-match another lane's
//    name) and its gate file present at HEAD ──────────────────────────────────────────────
const wireFacts = () => {
  const facts = { gate: path.relative(REPO, GATE), commits: [], headHasGate: false, main: "", fetch: "", note: "" };
  try { execFileSync("git", ["fetch", "origin"], { cwd: REPO, stdio: "pipe", timeout: 120000 }); facts.fetch = "origin fetched"; }
  catch (e) { facts.fetch = "fetch failed (" + String(e.message || e).slice(0, 80) + ") — the walk proceeds on the local refs"; }
  try {
    facts.commits = execFileSync("git", ["log", "main..HEAD", "--oneline"], { cwd: REPO }).toString()
      .split("\n").filter((l) => /\bX3-WIRE\b/.test(l)).map((l) => l.trim());
    facts.headHasGate = !!execFileSync("git", ["ls-tree", "HEAD", "--name-only", path.relative(REPO, GATE)], { cwd: REPO }).toString().trim();
    facts.main = execFileSync("git", ["rev-parse", "main"], { cwd: REPO }).toString().trim();
    facts.mainMergedIntoHead = (() => { try { execFileSync("git", ["merge-base", "--is-ancestor", "main", "HEAD"], { cwd: REPO }); return true; } catch (e) { return false; } })();
  } catch (e) { facts.note = "git main..HEAD failed: " + e.message; }
  return facts;
};

// ── the saved package's part reader (the gate's minimal ZIP reader — no new dep) ─────────
function zipEntry(buf, name) {
  const u16 = (o) => buf.readUInt16LE(o), u32 = (o) => buf.readUInt32LE(o);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (u32(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("no EOCD — not a zip");
  const count = u16(eocd + 10), cdOff = u32(eocd + 16);
  let p = cdOff;
  for (let i = 0; i < count; i++) {
    const method = u16(p + 10), csize = u32(p + 20);
    const nlen = u16(p + 28), xlen = u16(p + 30), clen = u16(p + 32), loff = u32(p + 42);
    const n = buf.toString("utf8", p + 46, p + 46 + nlen);
    if (n === name) {
      const start = loff + 30 + u16(loff + 26) + u16(loff + 28);
      const raw = buf.subarray(start, start + csize);
      return method === 0 ? raw : method === 8 ? inflateRawSync(raw) : null;
    }
    p += 46 + nlen + xlen + clen;
  }
  return null;
}

// ── the shape tree read (gate/shape-roundtrip.cjs's shapesTree — the shape fields the
//    round-trip must preserve: kind + geometry + anchored position + fill + line + wrap;
//    `selected` is view state and is excluded here BY NAME, never silently) ────────────────
const shapesTree = (m) => {
  const v = T.parseModel(m);
  return ((v && v.shapes) || []).map((s) => ({
    type: s.shape_type, w: s.width_emu, h: s.height_emu,
    float: s.float ? { a: s.float.align, x: s.float.offset_x, y: s.float.offset_y } : null,
    fill: s.fill === undefined ? null : s.fill,
    line: s.line === undefined ? null : s.line,
    wrap: s.wrap_mode === undefined ? null : s.wrap_mode,
  }));
};

// the flattened model with the shapes' selected flag dropped BY NAME (the gate's rule) —
// counted per row, never silently: baseline/post/reload are normalized the SAME way so the
// judge never sees a selection flag as a document path.
const SHAPES_SEL = /^shapes\[\d+\]\.selected$/;
const flatOfShapes = (m) => {
  const f = T.flatOf(m);
  if (!f) return null;
  let n = 0;
  for (const k of Object.keys(f.flat)) if (SHAPES_SEL.test(k)) { delete f.flat[k]; n++; }
  f.notes.shapesSelected = n;
  return f;
};

// ── the walk table: the bold control FIRST (it frames the run), then the two defer-x3
//    rows in the L2 census's order — each through its OWN affordance ──────────────────────
const ROWS_RUN = [
  { key: "control.bold-ctrl-b", seed: "textsel", save: "shape-control-bold.docx", steps: [{ press: "Control+b" }],
    frame: "the frame: Ctrl+B on seeded+selected text MUST survive the save→reboot (bold rides the run's rPr into the docx) — the same lane the shape rows walk" },
  { key: "insert.shape", seed: "none", save: "shape-probe.docx",
    steps: [{ tab: "insert" }, { click: "insert-shape", wait: 700 }],
    note: "the X2-MEASURE defer-x3 row, judged here on the fixed dist — the shape parts round-trip (X3-WIRE's gate proved it locally; this is the harness-side provenance)" },
  { key: "insert.smartart", seed: "none", save: "shape-smartart-probe.docx",
    steps: [{ tab: "insert" }, { click: "insert-smart-art", wait: 900 }],
    note: "the X2-MEASURE defer-x3 row — the process diagram as a group of labelled shapes; the verdict records the drop diff VERBATIM for the L4 register (expected lost, honestly)" },
];

(async () => {
  // ── 1. the wire facts (refuse loudly when HEAD does not carry X3-WIRE) ─────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = Number(execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim());
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { /* not a repo */ }
  const wire = wireFacts();
  if (!wire.commits.length || !wire.headHasGate) {
    console.error("shape-acts: REFUSING — HEAD " + head.slice(0, 9) + " does not carry X3-WIRE (commits " + wire.commits.length + ", gate at HEAD " + wire.headHasGate + (wire.note ? "; " + wire.note : "") + "). The fixed dist is not this build's subject.");
    process.exit(1);
  }
  console.log("shape-acts: X3-WIRE commits " + JSON.stringify(wire.commits.map((c) => c.slice(0, 9))) + "; gate at HEAD " + wire.headHasGate + "; main " + (wire.mainMergedIntoHead ? "merged into HEAD" : "NOT merged (" + wire.main.slice(0, 9) + ")") + "; " + wire.fetch);

  // ── 2. the LOCAL build (never prod) — under flock /tmp/wo-trunk.lock when we build ─────
  let build = { skipped: SKIP_BUILD, head, harnessHead, main: wire.main, mainMergedIntoHead: wire.mainMergedIntoHead };
  if (!SKIP_BUILD) {
    console.log("shape-acts: trunk build --release (flock /tmp/wo-trunk.lock) in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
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
    console.error("shape-acts: REFUSING — dist/ (" + build.distMtime + ") does not POSTDATE the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (flock /tmp/wo-trunk.lock trunk build --release) and re-run.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  // the defer-x3 register these rows answer (the LEDGER's provenance)
  const deferRegister = {};
  try {
    const prior = JSON.parse(fs.readFileSync(MEASURE_ART, "utf8"));
    for (const k of ["insert.shape", "insert.smartart"]) {
      const e = (prior.results || {})[k];
      if (e) deferRegister[k] = { verdict: e.verdict, via: e.via, measuredAt: prior.generated, reason: String(e.reason || "").slice(0, 200) };
    }
  } catch (e) { deferRegister.note = "census-l2-acts.json unreadable: " + e.message; }

  // ── 3. serve dist/ statically on a PICKED port (killed before we return) ───────────────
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
  console.log("shape-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " > HEAD " + build.headCommitTime + ")");

  let browser;
  try {
    const { chromium } = require("playwright");
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
    B.setPage(page);

    const waitReady = () => page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 30000 });
    const bindingsUrl = "/" + jsFile;
    // THE BOOT (the walk's boot: #status ^(ready|engine) → woSetEditMode(true) → the
    // '.page canvas' click 120,220 — focus seeded before any affordance)
    const boot = async (url) => {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(500);
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(300);
    };
    const bootFix = () => boot(FIX_URL);
    const bootSaved = (name) => boot(BASE + "?doc=" + name);

    // THE SAVE — the app's OWN module (the house save lane): the live handle DISCOVERED by
    // dump_model(h) === woProbe('model') over 1000..1200; serialize_document(h) = the exact
    // wasm export Doc::to_docx that saveFileDocx runs (a pure read). The browser callbacks
    // take EVERYTHING as arguments — no node-only identifiers inside the page.
    const discoverHandle = () => page.evaluate(async (url) => {
      const live = window.woProbe ? window.woProbe("model") : null;
      const m = await import(url);
      if (typeof m.serialize_document !== "function" || typeof m.dump_model !== "function")
        return { error: "bindings missing serialize_document/dump_model (exports " + Object.keys(m).length + ")" };
      for (let h = 1000; h < 1200; h++) {
        try { if (m.dump_model(h) === live) return { handle: h, exports: Object.keys(m).length }; } catch (e) { /* not a live handle */ }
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
      // the shape read: the saved word/document.xml re-read OFF the bytes — the generated
      // drawings reaching the package (the gate's carriesShape proof)
      let docXml = "";
      try { docXml = (zipEntry(bytes, "word/document.xml") || "").toString("utf8"); } catch (e) { /* not a zip */ }
      return { name, bytes, ms: sb.ms, handle: hd.handle, seamIsRead, zipMagic: head4 === "PK\x03\x04",
        pkg: T.pkgFacts(bytes), anchors: (docXml.match(/<wp:anchor /g) || []).length,
        wpsWsp: (docXml.match(/<wps:wsp>/g) || []).length,
        grpSp: (docXml.match(/<wpg:wgp>/g) || []).length,
        carriesShape: docXml.includes("wps:wsp") };
    };

    await bootFix();
    const bootModel = await T.model();
    const bootPng = await T.bitmap(0);
    console.log("shape-acts: booted (" + bootModel.length + " B model)");
    const results = {};
    const meta = [];
    const cut = (v, n) => String(v === undefined ? "" : v).slice(0, n || 900);
    const entry = (o) => ({ via: PROBE_TAG, ...o });

    const seedText = async (text) => {
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(250);
      await page.keyboard.type(text, { delay: 3 });
      await sleep(500);
    };
    const runSteps = async (steps, rec) => {
      for (const st of steps || []) {
        if (st.tab) rec.tabs.push(st.tab + ":" + (await T.ensureTab(st.tab)));
        else if (st.click) { const r = await T.clickId(st.click); rec.acts.push("click #" + st.click + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); await sleep(st.wait || 450); }
        else if (st.press) { await page.keyboard.press(st.press); rec.acts.push("key " + st.press); await sleep(450); }
      }
    };

    // ── the per-row round-trip cycle (the measure probe's judge + the gate's selected rule) ─
    const measureRow = async (row) => {
      const rec = { acts: [], tabs: [] };
      await bootFix();
      if (row.seed === "textsel") { await seedText(SEED_TEXT); await page.keyboard.press("Control+a"); await sleep(250); rec.seed = "seeded typed text, Ctrl+A selected"; }
      const s0 = await T.settle();
      const mSeed = s0.m;
      const t0 = Date.now();
      await runSteps(row.steps, rec);
      const s1 = await T.settle();
      const mPost = s1.m;
      const mutated = mPost !== mSeed;
      const treePost = shapesTree(mPost);
      const treeSeed = shapesTree(mSeed);
      const sv = await saveTo(row.save);
      await bootSaved(sv.name);
      const s2 = await T.settle();
      const mReload = s2.m;
      const treeReload = shapesTree(mReload);
      const fSeed = flatOfShapes(mSeed), fPost = flatOfShapes(mPost), fReload = flatOfShapes(mReload);
      const J = fSeed && fPost ? T.judge(fSeed, fPost, fReload) : { changed: [], lost: [] };
      const changed = mutated ? J.changed : [];
      const lostPaths = fReload ? J.lost : [];
      const reloadedParse = fReload === null;
      const shapeFieldsEqual = mutated && JSON.stringify(treePost) === JSON.stringify(treeReload);
      const verdict = !mutated ? "session-state"
        : (reloadedParse || lostPaths.length > 0 || !shapeFieldsEqual) ? "lost"
        : "survives";
      const pkgHas = Object.entries(sv.pkg.has || {}).filter(([, v]) => v).map(([k]) => k).join(",");
      const diffSummary = changed.length > 6
        ? changed.slice(0, 6).map((p) => p.path).join(", ") + ", … (+" + (changed.length - 6) + " more)"
        : changed.map((p) => p.path).join(", ");
      const laneWords = "THEN the save lane (the app's OWN serialize_document: live handle " + sv.handle + " discovered by dump_model(h) === woProbe('model') over 1000..1200; " + sv.ms + " ms; " + sv.bytes.length + " B, sha " + T.sha256(sv.bytes) + ", zip magic=" + sv.zipMagic + ", parts " + sv.pkg.parts + (pkgHas ? ", carries " + pkgHas : "") + ", document.xml carries " + sv.anchors + " <wp:anchor> / " + sv.wpsWsp + " <wps:wsp>" + (sv.grpSp ? " / " + sv.grpSp + " <wpg:wgp>" : "") + (sv.carriesShape ? " — the generated shape drawing REACHES the package" : " — NO shape drawing in the package") + "; the save left the canvas " + (sv.seamIsRead ? "bitmap-identical — a pure read" : "CHANGED?!") + ") → ?doc=" + sv.name + " reboot (status '" + s2.s + "')";
      const shapeWords = "THE SHAPE FIELDS QUOTED (kind + geometry + anchored position + fill/line/wrap; selected excluded BY NAME as view state — the gate's rule): pre-save " + JSON.stringify(treePost) + " → post-reboot " + JSON.stringify(treeReload) + " (" + (shapeFieldsEqual ? "EQUAL" : "DIFFERS") + ");";
      let evidence;
      if (verdict === "survives") {
        evidence = PROBE_TAG + ": " + (rec.seed ? rec.seed + "; " : "") + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; the shape tree gained " + (treePost.length - treeSeed.length) + " shape(s)); " + shapeWords + " " + laneWords + ": the rebooted model carries EVERY changed path equal (" + changed.length + " path(s) re-read: " + changed.slice(0, 3).map((p) => p.path + "=" + T.show(p.after)).join(" | ") + ") — the docx HOLDS the shape, the round-trip SURVIVES on the fixed dist. [" + (row.note || row.frame) + "]";
      } else if (verdict === "lost") {
        const q = lostPaths.slice(0, 4).map((p) => p.path + ": pre-save " + T.show(p.preSave) + " → post-reboot " + T.show(p.reloaded)).join(" | ");
        evidence = PROBE_TAG + ": " + (rec.seed ? rec.seed + "; " : "") + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B); " + shapeWords + " " + laneWords + ": the round-trip DROPPED " + lostPaths.length + " of " + changed.length + " changed path(s) — THE DROP DIFF VERBATIM: " + q + (reloadedParse ? "; the rebooted model did not even parse" : "") + " — the mutation does not round-trip; this row's honest drop feeds the L4 register, not a failure to fix. [" + (row.note || row.frame) + "]";
      } else {
        evidence = PROBE_TAG + ": " + (rec.seed ? rec.seed + "; " : "") + rec.acts.join("; ") + " — status '" + s1.s + "' — the affordance NEVER WROTE the model: woProbe('model') is BYTE-IDENTICAL across the op (" + mSeed.length + " B before = " + mPost.length + " B after); " + laneWords + ": the reboot read back " + mReload.length + " B. No mutation to carry. [" + (row.note || row.frame) + "]";
      }
      return entry({ verdict, mutated, seed: row.seed, note: row.note || row.frame,
        status: { post: s1.s, reload: s2.s },
        modelBytes: { baseline: mSeed.length, postOp: mPost.length, postReboot: mReload.length, opMutated: mutated, rebootByteIdentical: mReload === mSeed, rebootSameDocument: T.sameModel(mReload, mSeed) },
        shapeFields: { preSave: treePost, postReboot: treeReload, equal: shapeFieldsEqual, gained: treePost.length - treeSeed.length },
        diff: { changed: changed.length, lost: lostPaths.length, keys: changed.slice(0, 12).map((p) => ({ path: p.path, before: p.before, after: p.after })),
          lostDetail: lostPaths.slice(0, 8).map((p) => ({ path: p.path, preSave: p.preSave, postReboot: isAbsentSafe(p.reloaded) })),
          normalized: { shapesSelected: (fPost && fPost.notes || {}).shapesSelected || 0 } },
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: T.sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, zipMagic: sv.zipMagic, anchors: sv.anchors, wpsWsp: sv.wpsWsp, grpSp: sv.grpSp, carriesShape: sv.carriesShape, package: sv.pkg },
        acts: rec.acts, tabs: rec.tabs,
        ms: Date.now() - t0,
        evidence: cut(evidence, 2600) });
    };
    const isAbsentSafe = (v) => (v === undefined || v === null) ? null : v;

    // ── 4. the rows: the bold control first, then the two defer-x3 rows ───────────────────
    for (const row of ROWS_RUN.filter((r) => !ONLY.length || ONLY.includes(r.key))) {
      const t0 = Date.now();
      let e;
      try { e = await measureRow(row); }
      catch (err) {
        try { await bootFix(); e = await measureRow(row); }
        catch (err2) {
          e = entry({ verdict: "session-state", register: "probe error (no verdict claimed)", mutated: false,
            evidence: cut(PROBE_TAG + ": the probe THREW twice for " + row.key + " — " + String(err2).slice(0, 240) + " (nothing measured beyond the throw; no verdict is claimed from it)") });
        }
      }
      results[row.key] = e;
      meta.push({ row: row.key, verdict: e.verdict, mutated: e.mutated, ms: Date.now() - t0 });
      console.log("shape-acts: [" + meta.length + "/" + ROWS_RUN.length + "] " + row.key.padEnd(20) + " " + String(e.verdict).padEnd(13) + " (" + (Date.now() - t0) + " ms)  '" + cut((e.status || {}).post, 50) + "'");
    }

    // ── 5. the final verified reload = the exact restore ────────────────────
    await bootFix();
    const finalModel = await T.model();
    const finalPng = await T.bitmap(0);
    const finalIdentity = { model: finalModel === bootModel, pixels: finalPng === bootPng };
    console.log("shape-acts: final fixture boot identity model=" + finalIdentity.model + " pixels=" + finalIdentity.pixels + "; pageErrors=" + pageErrors.length);

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact (the control first — the lane's frame leads the register) ──────────
    const carried = [];
    if (ONLY.length) {
      try {
        const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
        for (const [k, v] of Object.entries((prior && prior.results) || {})) {
          if (!String(v.via || "").includes(PROBE_TAG) || k in results) continue;
          results[k] = { ...v, carried: prior.shapeActs && prior.shapeActs.at };
          carried.push(k);
        }
      } catch (e) { /* no prior artifact */ }
    }
    const ordered = {};
    for (const k of ["control.bold-ctrl-b", "insert.shape", "insert.smartart"]) if (k in results) ordered[k] = results[k];
    for (const k of Object.keys(results)) if (!(k in ordered)) ordered[k] = results[k];
    for (const k of Object.keys(results)) delete results[k];
    Object.assign(results, ordered);

    const tagged = Object.entries(results).filter(([, v]) => String(v.via || "").includes(PROBE_TAG));
    const byVerdict = {};
    for (const [, v] of tagged) byVerdict[v.verdict] = (byVerdict[v.verdict] || 0) + 1;
    const bold = results["control.bold-ctrl-b"] || {};
    const shape = results["insert.shape"] || {};
    const smartart = results["insert.smartart"] || {};
    if (bold.verdict !== "survives") console.error("shape-acts: WARNING — the bold control did NOT survive (verdict " + bold.verdict + "): the lane's frame is broken, read every verdict with this in mind");
    const artifact = {
      probe: "census/census/census-shape-acts.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      results,
      shapeActsProbe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        heads: { serverHead: head, serverMain: wire.main, mainMergedIntoHead: wire.mainMergedIntoHead, harnessHead },
        x3Wire: { gate: wire.gate, commits: wire.commits, headHasGate: wire.headHasGate, fetch: wire.fetch, note: wire.note,
          role: "X3-WIRE's shape serializer parts (X2-WIRE's generated-anchor writer + the SHAPES-MODEL parser, proof gate " + path.basename(GATE) + ") — this walk is the HARNESS-side provenance on the merged dist" },
        build,
        distMtime: build.distMtime,
        fixture: fixtureName,
        deferRegister,
        rows: meta,
        verdicts: byVerdict,
        controls: { "control.bold-ctrl-b": { verdict: bold.verdict, frame: "Ctrl+B on seeded+selected text MUST survive — the docx carries bold (the lane's frame)" } },
        saveLane: {
          seam: "SAVE = bindings.serialize_document(<live handle>) — the app's OWN exported engine binding (the exact wasm export Doc::to_docx runs for saveFileDocx) → the bytes written to dist/shape-probe.docx → REBOOT = the app boots ?doc=<saved> through its own ?doc= path (the parse leg)",
          bindingsUrl,
          handleDiscovery: "dump_model(h) === woProbe('model') over h=1000..1200 (the live handle, never assumed); the save is proven a pure read per row (the canvas bitmap is identical across it); no node-only identifiers in the browser callbacks — every callback takes its arguments",
        },
        verdictRule: "mutated = woProbe('model') differs between the baseline snapshot and the post-op snapshot; survives = every changed JSON path of the flattened model reads back equal after the save→reboot AND the shape fields (kind/geometry/anchored position/fill/line/wrap) re-read EQUAL; lost = at least one does not — the drop diff quoted VERBATIM (what the model holds pre-save vs post-reboot). Normalization named after gate/shape-roundtrip.cjs's own rule: shapes[N].selected is VIEW STATE (no OOXML markup carries a selection; a reload opens nothing selected — the census's chart-selected precedent), deleted from the flattened maps BY NAME and counted per row under diff.normalized.shapesSelected, never silently. insert.smartart's 'lost' is the L4 register's evidence (the honest drop), not a failure to fix.",
        finalReloadIdentity: finalIdentity,
        pageErrors: pageErrors.slice(0, 10),
        pageErrorsNote: pageErrors.length ? "the page errors this run recorded (verbatim, first 10)" : "none",
        only: ONLY,
        carried,
      },
    };
    artifact.shapeActsProbe.savedPackages = fs.readdirSync(DIST).filter((f) => f.startsWith(SAVE_PREFIX) && f.endsWith(".docx")).sort();
    const json = JSON.stringify(artifact, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    fs.mkdirSync(path.dirname(COPY), { recursive: true });
    fs.writeFileSync(COPY, json);
    console.log("shape-acts: wrote " + OUT + " (" + JSON.stringify(byVerdict) + ": shape " + shape.verdict + ", smartart " + smartart.verdict + ", bold control " + bold.verdict + ") + " + COPY + (carried.length ? " (carried " + carried.length + " prior entries)" : ""));
    if (shape.verdict !== "survives") { console.error("shape-acts: insert.shape did NOT survive on the fixed dist — the harness-side provenance is RED"); process.exitCode = 1; }
    if (bold.verdict !== "survives") process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    try { srv.kill("SIGKILL"); } catch (e) { /* gone */ }
  }
})().catch((e) => { console.error("PROBE CRASHED", e.stack || e.message); try { fs.appendFileSync("/tmp/x3-shape-crash.txt", String(e.stack || e.message) + "\n"); } catch (e2) {} process.exit(2); });
