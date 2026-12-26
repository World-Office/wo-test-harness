#!/usr/bin/env node
/**
 * census-l2-reprobe.cjs — X2-REPROBE: re-walk EXACTLY the rows the X2-WIRE change closed,
 * on the dist that carries the fixes. The X2-MEASURE verdicts for these rows
 * (census-l2-acts.json: page.bring-forward / page.send-backward → lost — the writer
 * re-emitted only shapes with a captured verbatim subtree and every session-drawn shape
 * has none, so both rows saved an identical drawing-less package) are STALE — they
 * measured the pre-wire build (566ee1836). This probe is the LEDGER's provenance: a fixed
 * row without a fresh surviving verdict must NOT claim the round-trip tier.
 *
 * THE FIXED-ROW LIST (never hand-written): parsed at run time from the WIRE's own gate
 *   $WO_SERVER_REPO/apps/web/apps/ribbon-leptos/gate/l2-roundtrip.cjs — the gate's
 *   SUBJECTS (the SURVIVE-OK subjects; `key:` entries minus the lane's control.* rows)
 *   — cross-checked against the WIRE's commit list (git log main..HEAD filtered to
 *   X2-WIRE) and `git diff --name-only main HEAD`. If the WIRE merged no rows the probe
 *   writes the honest empty state (fixed_rows: []).
 *
 * THE WALK (the census-l2-acts.cjs lane, verbatim): boot the LOCAL dist
 * ?doc=rich-fixture.docx (the app's own boot path) → #status ^(ready|engine) →
 * woSetEditMode(true) → seed shape2 (the INSERT tab's #insert-shape ×2 — the engine's
 * insert convention selects the shape it just drew, so the FRONT-most is the op target)
 * → the row's OWN affordance (the Layout tab's #send-backward prep, then #bring-forward /
 * #send-backward — the z-order bubble swap of DocxBody::shapes) → THE SAVE: import('/' +
 * the dist .js) = the SAME cached trunk module index.html imports; the live handle
 * DISCOVERED by dump_model(h) === woProbe('model') over 1000..1200; serialize_document(h)
 * = the exact wasm export Doc::to_docx that saveFileDocx runs (a pure read — the canvas
 * bitmap is identical across it) → the bytes land in dist/wo-l2-reprobe-saved-<row>.docx
 * (the saved word/document.xml re-read off the bytes: <wp:anchor count + wps:wsp — the
 * generated drawings reaching the package) → THE REBOOT page.goto(?doc=<saved>) through
 * the app's own parse leg → the verdict on the reloaded model.
 *
 * THE VERDICT (the measure probe's judge — census-persist-acts.cjs TOOLBOX — over the
 * three model reads seed / post-op / reloaded, with ONE addition named after the gate's
 * own rule): survives = the op mutated the live model AND every changed path reads back
 * equal after the save→reboot (the diff quoted); lost = at least one does not. The
 * shapes' `selected` flag is VIEW STATE — no OOXML markup carries a selection, a reload
 * opens nothing selected (gate/l2-roundtrip.cjs's shapesTree excludes it BY NAME; the
 * census's chart-selected precedent) — so this probe deletes shapes[N].selected from the
 * flattened maps before judging, counted per row in diff.normalized.shapesSelected,
 * never silently. Evidence: the quoted status change, the model bytes, the diff paths and
 * the shape tree (type/extent/anchored float/fill/wrap in z-order) pre-save vs reloaded,
 * ≥40 chars, every claim from a measured read.
 *
 * CONTROL: control.bold-ctrl-b (Ctrl+B on seeded+selected text — MUST survive) frames
 * the run: the same save→reboot lane proves it carries a text mutation.
 *
 * THE BUILD (never prod): the $WO_SERVER_REPO dist — trunk build --release under
 * flock /tmp/wo-trunk.lock unless WO_L2_REPROBE_SKIP_BUILD=1; the dist mtime must be >=
 * the server HEAD's commit time or the probe REFUSES (a stale dist can never pose as this
 * build — the whole point of the reprobe). The fixture is copied into dist/ (trunk wipes
 * it).
 *
 * Env: WO_SERVER_REPO            default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                       default census/census/census-l2-reprobe.json
 *      WO_L2_REPROBE_COPY        default tests/parity/l2-reprobe-results.json
 *      WO_L2_REPROBE_SKIP_BUILD  "1" reuses dist/ (refused when it predates the server HEAD)
 *      WO_L2_REPROBE_PORT        pin the static-serve port (default: a free one)
 *      WO_L2_REPROBE_ONLY        comma list of rows to measure (smoke runs); every other
 *                                prior wo-l2-term reprobe entry is carried forward
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-l2-reprobe.cjs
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
const GATE = path.join(CRATE, "gate", "l2-roundtrip.cjs");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-l2-reprobe.json");
const COPY = process.env.WO_L2_REPROBE_COPY || path.join(HARNESS, "tests", "parity", "l2-reprobe-results.json");
const SKIP_BUILD = process.env.WO_L2_REPROBE_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_L2_REPROBE_PORT || "0", 10);
const ONLY = (process.env.WO_L2_REPROBE_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const MEASURE_ART = path.join(__dirname, "census-l2-acts.json");
const sleep = T.sleep;
const PROBE_TAG = "wo-l2-term reprobe";
const SAVE_PREFIX = "wo-l2-reprobe-saved-";
const SEED_TEXT = B.SEED_TEXT;
const VIEWPORT = { width: 2400, height: 1400 }; // wide: the whole tab bar visible; the panels stay clear
const pageErrors = [];
let page = null;

// ── the fixed rows: from the WIRE's gate + commit list, at run time ─────────────────────
const wireFacts = () => {
  const facts = { gate: path.relative(REPO, GATE), subjects: [], commits: [], headHasGate: false, changedFiles: [], note: "" };
  let src = "";
  try { src = fs.readFileSync(GATE, "utf8"); } catch (e) { facts.note = "the WIRE's gate is unreadable: " + e.message; }
  if (src) {
    // the gate's SUBJECTS are its `key: '<ledger-row>'` entries; the lane's own control.*
    // results are excluded BY NAME (they prove the lane, not ledger rows)
    facts.subjects = [...new Set([...src.matchAll(/\bkey:\s*['"]([a-z0-9.-]+)['"]/g)].map((m) => m[1]))]
      .filter((k) => !k.startsWith("control."));
  }
  try {
    facts.commits = execFileSync("git", ["log", "main..HEAD", "--oneline"], { cwd: REPO }).toString()
      .split("\n").filter((l) => /\bX2-WIRE\b/i.test(l)).map((l) => l.trim());
    facts.headHasGate = !!execFileSync("git", ["ls-tree", "HEAD", "--name-only", path.relative(REPO, GATE)], { cwd: REPO }).toString().trim();
    facts.changedFiles = execFileSync("git", ["diff", "--name-only", "main", "HEAD"], { cwd: REPO }).toString().split("\n").filter(Boolean);
    facts.main = execFileSync("git", ["rev-parse", "main"], { cwd: REPO }).toString().trim();
  } catch (e) { facts.note = (facts.note ? facts.note + "; " : "") + "git main..HEAD failed: " + e.message; }
  return facts;
};

// ── the saved package's part reader (the WIRE gate's minimal ZIP reader — no new dep) ──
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

// ── the shape tree read (the WIRE gate's shapesTree — the z-order op's document content;
//    `selected` is view state and is excluded here BY NAME, never silently) ─────────────
const shapesTree = (m) => {
  const v = T.parseModel(m);
  return ((v && v.shapes) || []).map((s) => ({
    type: s.shape_type, w: s.width_emu, h: s.height_emu,
    float: s.float ? { x: s.float.offset_x, y: s.float.offset_y } : null,
    fill: s.fill === undefined ? null : s.fill,
    wrap: s.wrap_mode === undefined ? null : s.wrap_mode,
  }));
};

// the flattened model with the shapes' selected flag dropped BY NAME (the gate's rule) —
// counted per row, never silently: seed/post/reload are normalized the SAME way so the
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

// ── the walk table: the fixed rows transcribed from the gate's SUBJECTS (prep + steps
//    identical to the gate's and to census-l2-acts.cjs's entries) + the bold control ────
const T_ = (tab) => ({ tab });
const C = (id) => ({ click: id });
const P = (k) => ({ press: k });
const ROWS = [
  { key: "control.bold-ctrl-b", seed: "textsel", steps: [P("Control+b")],
    control: "the frame: Ctrl+B on seeded+selected text MUST survive the save→reboot (bold rides the run's rPr into the docx) — the same lane the fixed rows walk" },
];
const rowFor = (key) => {
  if (key === "page.bring-forward")
    return { key, seed: "shape2", prep: [T_("layout"), C("send-backward")], steps: [T_("layout"), C("bring-forward")],
      note: "seeded 2 shapes — the insert convention selects the FRONT-most; the prep send-backward gives it a neighbour behind it (the gate's walk)" };
  if (key === "page.send-backward")
    return { key, seed: "shape2", steps: [T_("layout"), C("send-backward")],
      note: "seeded 2 shapes — the insert convention selects the FRONT-most, so send-backward has a neighbour to swap with (the gate's walk)" };
  return null;
};

(async () => {
  // ── 1. the wire facts (refuse loudly when HEAD does not carry the wires) ───────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { /* not a repo */ }
  const wire = wireFacts();
  const fixedRows = ONLY.length ? wire.subjects.filter((k) => ONLY.includes(k)) : wire.subjects.slice();
  if (!wire.subjects.length || !wire.commits.length || !wire.headHasGate) {
    // the honest empty state: the WIRE merged no rows (or its gate is gone) — the artifact
    // says so and the LEDGER proceeds on the measure census alone
    const artifact = {
      probe: "census/census/census-l2-reprobe.cjs", via: PROBE_TAG, generated: new Date().toISOString(),
      results: {}, fixed_rows: [],
      l2Reprobe: { at: new Date().toISOString(), via: PROBE_TAG, heads: { serverHead: head, harnessHead }, wire,
        emptyState: "the WIRE merged no reprobeable rows (subjects " + wire.subjects.length + ", commits " + wire.commits.length + ", gate at HEAD " + wire.headHasGate + ") — the honest empty state; the LEDGER proceeds on the L2-reason audit alone" },
    };
    fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(artifact, null, 1));
    fs.mkdirSync(path.dirname(COPY), { recursive: true }); fs.writeFileSync(COPY, JSON.stringify(artifact, null, 1));
    console.log("l2-reprobe: HONEST EMPTY STATE — no fixed rows to re-probe (" + (wire.note || "subjects/commits/gate checks failed") + "); wrote " + OUT);
    process.exit(0);
  }
  console.log("l2-reprobe: wire commits " + wire.commits.length + " (" + wire.commits.map((c) => c.slice(0, 9)).join(", ") + "); subjects " + JSON.stringify(wire.subjects) + "; HEAD " + head.slice(0, 9) + " carries the gate " + wire.headHasGate);

  // ── 2. the LOCAL build (never prod) — under flock /tmp/wo-trunk.lock when we build ─────
  let build = { skipped: SKIP_BUILD, head, harnessHead, main: wire.main };
  if (!SKIP_BUILD) {
    console.log("l2-reprobe: trunk build --release (flock /tmp/wo-trunk.lock) in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    const buildEnv = { ...process.env, RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup", CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo" };
    execFileSync("flock", ["/tmp/wo-trunk.lock", "trunk", "build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1800000, env: buildEnv });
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
    console.error("l2-reprobe: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (flock /tmp/wo-trunk.lock trunk build --release) and re-run.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  // the stale measure verdicts these rows supersede (the LEDGER's provenance)
  const staleMeasure = {};
  try {
    const prior = JSON.parse(fs.readFileSync(MEASURE_ART, "utf8"));
    for (const k of fixedRows.concat(["control.bold-ctrl-b"])) {
      const e = (prior.results || {})[k];
      if (e) staleMeasure[k] = { verdict: e.verdict, via: e.via, measuredAt: prior.generated,
        onServerHead: (prior.l2ActsProbe || {}).heads ? (prior.l2ActsProbe || {}).heads.serverHead : null,
        evidence: String(e.evidence || "").slice(0, 200) };
    }
  } catch (e) { staleMeasure.note = "census-l2-acts.json unreadable: " + e.message; }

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
  console.log("l2-reprobe: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " >= HEAD " + build.headCommitTime + ")");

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
    const bootSaved = async (name) => {
      await page.goto(BASE + "?doc=" + name, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(600);
    };
    // THE SAVE — the app's OWN module (the measure probe's lane, verbatim)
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
        pkg: T.pkgFacts(bytes), anchors: (docXml.match(/<wp:anchor /g) || []).length, carriesShape: docXml.includes("wps:wsp") };
    };

    await bootFix();
    const bootModel = await T.model();
    const bootPng = await T.bitmap(0);
    console.log("l2-reprobe: booted (" + bootModel.length + " B model)");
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
    const shapesInfo = () => page.evaluate(() => {
      let m = null;
      try { m = JSON.parse(window.woProbe("model")); } catch (e) { return { err: String(e).slice(0, 60) }; }
      const sh = (m && m.shapes) || [];
      return { n: sh.length, sel: sh.map((s, i) => (s.selected ? i : -1)).filter((i) => i >= 0) };
    });
    const seedShapes = async (n) => {
      await T.ensureTab("insert");
      for (let i = 0; i < n; i++) { await T.clickId("insert-shape"); await sleep(700); }
      await T.ensureTab("layout");
      return await shapesInfo();
    };
    const runSteps = async (steps, rec) => {
      for (const st of steps || []) {
        if (st.tab) rec.tabs.push(st.tab + ":" + (await T.ensureTab(st.tab)));
        else if (st.click) { const r = await T.clickId(st.click); rec.acts.push("click #" + st.click + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.press) { await page.keyboard.press(st.press); rec.acts.push("key " + st.press); await sleep(450); }
      }
    };

    // ── the per-row round-trip cycle (the measure probe's, with the gate's selected rule) ──
    const measureRow = async (row) => {
      const rec = { acts: [], tabs: [] };
      await bootFix();
      if (row.seed === "textsel") { await seedText(SEED_TEXT); await page.keyboard.press("Control+a"); await sleep(250); }
      else if (row.seed === "shape2") {
        const si = await seedShapes(2);
        rec.seed = "seeded 2 shapes (tree " + si.n + ", selected " + JSON.stringify(si.sel) + ")";
      }
      if (row.prep) await runSteps(row.prep, rec); // BEFORE the baseline (the gate's rule)
      const s0 = await T.settle();
      const mSeed = s0.m;
      const t0 = Date.now();
      await runSteps(row.steps, rec);
      const s1 = await T.settle();
      const mPost = s1.m;
      const mutated = mPost !== mSeed;
      const safe = row.key.replace(/[^a-z0-9.-]/gi, "_");
      const sv = await saveTo(SAVE_PREFIX + safe + ".docx");
      await bootSaved(sv.name);
      const s2 = await T.settle();
      const mReload = s2.m;
      const fSeed = flatOfShapes(mSeed), fPost = flatOfShapes(mPost), fReload = flatOfShapes(mReload);
      const J = T.judge(fSeed, fPost, fReload);
      const changed = mutated ? J.changed : [];
      const lostPaths = J.lost;
      const reloadedParse = fReload === null;
      const verdict = !mutated ? "session-state" : (lostPaths.length === 0 && !reloadedParse) ? "survives" : "lost";
      const pkgHas = Object.entries(sv.pkg.has || {}).filter(([, v]) => v).map(([k]) => k).join(",");
      const diffSummary = changed.length > 6
        ? changed.slice(0, 6).map((p) => p.path).join(", ") + ", … (+" + (changed.length - 6) + " more)"
        : changed.map((p) => p.path).join(", ");
      const treeWords = row.seed === "shape2"
        ? " the shape tree (type/extent/anchored float/fill/wrap in z-order; selected excluded BY NAME as view state — the gate's rule): pre-save " + JSON.stringify(shapesTree(mPost)) + " → reloaded " + JSON.stringify(shapesTree(mReload)) + (JSON.stringify(shapesTree(mReload)) === JSON.stringify(shapesTree(mPost)) ? " — EQUAL" : " — DIFFERS") + ";"
        : "";
      const laneWords = "THEN the save lane (the app's own module: serialize_document(handle " + sv.handle + ", " + sv.ms + " ms, " + sv.bytes.length + " B, sha " + T.sha256(sv.bytes) + ", zip magic=" + sv.zipMagic + ", parts " + sv.pkg.parts + (pkgHas ? ", carries " + pkgHas : "") + (row.seed === "shape2" ? ", document.xml carries " + sv.anchors + " <wp:anchor> and the generated wps:wsp drawings" : "") + "; the save left the canvas " + (sv.seamIsRead ? "bitmap-identical — a pure read" : "CHANGED?!") + ") → ?doc=" + sv.name + " reboot (status '" + s2.s + "')";
      let evidence;
      if (verdict === "survives") {
        evidence = PROBE_TAG + ": " + (rec.seed ? rec.seed + "; " : "") + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff vs the pre-save probe: " + diffSummary + ");" + treeWords + " " + laneWords + ": the reloaded model carries EVERY changed path equal to the pre-save model (" + changed.length + " path(s) re-read: " + changed.slice(0, 3).map((p) => p.path + "=" + T.show(p.after)).join(" | ") + ")" + " — the docx HOLDS the mutation; the round-trip survives. [" + (row.note || row.control) + "]";
      } else if (verdict === "lost") {
        const q = lostPaths.slice(0, 3).map((p) => p.path + ": pre-save " + T.show(p.preSave) + " → reloaded " + T.show(p.reloaded)).join(" | ");
        evidence = PROBE_TAG + ": " + (rec.seed ? rec.seed + "; " : "") + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff keys: " + diffSummary + ");" + treeWords + " " + laneWords + ": the docx DROPPED " + lostPaths.length + " of " + changed.length + " changed path(s) — " + q + (reloadedParse ? "; the reloaded model did not even parse" : "") + " — the fix did NOT hold for this row; read the walk before promoting.";
      } else {
        evidence = PROBE_TAG + ": " + (rec.seed ? rec.seed + "; " : "") + rec.acts.join("; ") + " — status '" + s1.s + "' — the op NEVER WROTE the model: woProbe('model') is BYTE-IDENTICAL across the op (" + mSeed.length + " B before = " + mPost.length + " B after); " + laneWords + ": the reboot read back " + mReload.length + " B. No mutation to carry — session-state, honestly kept.";
      }
      return entry({ verdict, mutated, seed: row.seed, note: row.note || row.control,
        status: { post: s1.s, reload: s2.s },
        modelBytes: { seed: mSeed.length, post: mPost.length, reloaded: mReload.length, opMutated: mutated, rebootByteIdentical: mReload === mSeed, rebootSameDocument: T.sameModel(mReload, mSeed) },
        shapesTree: row.seed === "shape2" ? { preSave: shapesTree(mPost), reloaded: shapesTree(mReload), equal: JSON.stringify(shapesTree(mPost)) === JSON.stringify(shapesTree(mReload)) } : undefined,
        diff: { changed: changed.length, lost: lostPaths.length, keys: changed.slice(0, 12).map((p) => ({ path: p.path, before: p.before, after: p.after })),
          lostDetail: lostPaths.slice(0, 8).map((p) => ({ path: p.path, preSave: p.preSave, reloaded: p.reloaded })),
          normalized: { shapesSelected: (fPost.notes || {}).shapesSelected || 0 } },
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: T.sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, zipMagic: sv.zipMagic, anchors: sv.anchors, carriesShape: sv.carriesShape, package: sv.pkg },
        acts: rec.acts, tabs: rec.tabs,
        ms: Date.now() - t0,
        evidence: cut(evidence, 1600) });
    };

    // ── 4. the rows: the bold control first, then the WIRE's fixed rows in gate order ──────
    const ROWS_RUN = [ROWS[0], ...fixedRows.map(rowFor).filter(Boolean)].filter((r) => !ONLY.length || ONLY.includes(r.key));
    const unmatched = fixedRows.filter((k) => !rowFor(k));
    if (unmatched.length) console.error("l2-reprobe: WARNING — gate subjects with no transcribed walk (not measured): " + JSON.stringify(unmatched));
    for (const row of ROWS_RUN) {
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
      console.log("l2-reprobe: [" + meta.length + "/" + ROWS_RUN.length + "] " + row.key.padEnd(28) + " " + String(e.verdict).padEnd(13) + " (" + (Date.now() - t0) + " ms)  '" + cut((e.status || {}).post, 50) + "'");
    }

    // ── 5. the final verified reload = the exact restore ────────────────────
    await bootFix();
    const finalModel = await T.model();
    const finalPng = await T.bitmap(0);
    const finalIdentity = { model: finalModel === bootModel, pixels: finalPng === bootPng };
    console.log("l2-reprobe: final fixture boot identity model=" + finalIdentity.model + " pixels=" + finalIdentity.pixels + "; pageErrors=" + pageErrors.length);

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact ─────────────────────────────────────────────────────
    const carried = [];
    if (ONLY.length) {
      try {
        const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
        for (const [k, v] of Object.entries((prior && prior.results) || {})) {
          if (!String(v.via || "").includes(PROBE_TAG) || k in results) continue;
          results[k] = { ...v, carried: prior.l2Reprobe && prior.l2Reprobe.at };
          carried.push(k);
        }
      } catch (e) { /* no prior artifact */ }
    }
    const ordered = {};
    for (const k of ["control.bold-ctrl-b"]) if (k in results) ordered[k] = results[k];
    for (const k of Object.keys(results)) if (!(k in ordered)) ordered[k] = results[k];
    for (const k of Object.keys(results)) delete results[k];
    Object.assign(results, ordered);

    const tagged = Object.entries(results).filter(([, v]) => String(v.via || "").includes(PROBE_TAG));
    const byVerdict = {};
    for (const [, v] of tagged) byVerdict[v.verdict] = (byVerdict[v.verdict] || 0) + 1;
    const survivors = fixedRows.filter((k) => (results[k] || {}).verdict === "survives");
    const bold = results["control.bold-ctrl-b"] || {};
    if (bold.verdict !== "survives") console.error("l2-reprobe: WARNING — the bold control did NOT survive (verdict " + bold.verdict + "): the lane's frame is broken, read every verdict with this in mind");
    const artifact = {
      probe: "census/census/census-l2-reprobe.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      results,
      fixed_rows: fixedRows,
      l2Reprobe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        heads: { serverHead: head, serverMain: wire.main, harnessHead },
        wire: { gate: wire.gate, subjects: wire.subjects, commits: wire.commits, headHasGate: wire.headHasGate, changedFiles: wire.changedFiles, note: wire.note },
        build,
        distMtime: build.distMtime,
        fixture: fixtureName,
        rows: meta,
        verdicts: byVerdict,
        survivingFixedRows: survivors,
        staleMeasure,
        controls: { "control.bold-ctrl-b": { verdict: bold.verdict, frame: "Ctrl+B on seeded+selected text MUST survive — the docx carries bold (the lane's frame)" } },
        saveLane: {
          seam: "SAVE = bindings.serialize_document(<live handle>) — the app's own exported engine binding (the exact wasm export Doc::to_docx runs for saveFileDocx) → the bytes written to dist/wo-l2-reprobe-saved-<row>.docx → RELOAD = the app boots ?doc=<saved> through its own ?doc= path (the parse leg)",
          bindingsUrl,
          handleDiscovery: "dump_model(h) === woProbe('model') over h=1000..1200 (the live handle, never assumed); the save is proven a pure read per row (the canvas bitmap is identical across it)",
        },
        verdictRule: "mutated = woProbe('model') differs between the baseline snapshot (taken AFTER the prep — the gate's rule) and the post-op snapshot; survives = every changed JSON path of the flattened model reads back equal after the save→reboot (the docx holds the mutation); lost = at least one does not. Normalization named after gate/l2-roundtrip.cjs's own rule: shapes[N].selected is VIEW STATE (no OOXML markup carries a selection; a reload opens nothing selected — the census's chart-selected precedent), deleted from the flattened maps BY NAME and counted per row under diff.normalized.shapesSelected, never silently. Everything else is the base probe's strict judge.",
        finalReloadIdentity: finalIdentity,
        pageErrors: pageErrors.slice(0, 10),
        pageErrorsNote: pageErrors.length ? "the page errors this run recorded (verbatim, first 10)" : "none",
        only: ONLY,
        carried,
      },
    };
    artifact.l2Reprobe.savedPackages = fs.readdirSync(DIST).filter((f) => f.startsWith(SAVE_PREFIX)).sort();
    const json = JSON.stringify(artifact, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    fs.mkdirSync(path.dirname(COPY), { recursive: true });
    fs.writeFileSync(COPY, json);
    console.log("l2-reprobe: wrote " + OUT + " (fixed_rows " + fixedRows.length + ", survivors " + survivors.length + ": " + JSON.stringify(byVerdict) + ") + " + COPY + (carried.length ? " (carried " + carried.length + " prior entries)" : ""));
    const failing = fixedRows.filter((k) => (results[k] || {}).verdict !== "survives");
    if (failing.length) { console.error("l2-reprobe: " + failing.length + " fixed row(s) NOT surviving on the merged dist — the LEDGER cannot promote them"); process.exitCode = 1; }
  } finally {
    if (browser) await browser.close().catch(() => {});
    try { srv.kill("SIGKILL"); } catch (e) { /* gone */ }
  }
})().catch((e) => { console.error("PROBE CRASHED", e.stack || e.message); try { require("fs").appendFileSync("/tmp/x2-reprobe-crash.txt", String(e.stack || e.message) + "\n"); } catch (e2) {} process.exit(2); });
