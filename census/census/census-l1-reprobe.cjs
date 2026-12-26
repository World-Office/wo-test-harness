#!/usr/bin/env node
/**
 * census-l1-reprobe.cjs — X1-REPROBE: re-walk EXACTLY the rows the X1-WIRE change wired, on
 * the dist that carries the wires. The X1-MEASURE verdicts for these rows (census-l1-acts.json)
 * are stale — they measured the PRE-wire build (file.find-ctrl-f → noop, ctx.undo/redo →
 * unshipped) — so this probe is the LEDGER's provenance: a wired row without a fresh acting
 * verdict must NOT promote.
 *
 * THE WIRED-ROW LIST (never hand-written): parsed at run time from the WIRE's own gate
 *   $WO_SERVER_REPO/apps/web/apps/ribbon-leptos/gate/l1-wire.cjs  — the gate's act() subjects
 *   are the wired rows — cross-checked against the WIRE's commit list (git log main..HEAD
 *   filtered to X1-WIRE). If the WIRE merged no rows the probe writes the honest empty state.
 *
 * THE WALK (the census-acts pattern, l1-acts lane): boot the LOCAL dist
 * ?doc=rich-fixture.docx → #status ^(ready|engine) → woSetEditMode(true) → the '.page canvas'
 * click seeds typed prose → the row's OWN affordance, transcribed from the gate:
 *   file.find-ctrl-f — Control+f pressed through the #ime-bridge keydown surface →
 *                      #dialog-search opens, #status quotes `find ok (n of N)`,
 *                      woProbe('model') byte-identical (a panel open, not a mutation) → dialog
 *   ctx.undo         — seeded text → Ctrl+A → Ctrl+b lands (status `key b ok`, model moves) →
 *                      a real right-click at the caret opens #ctx-menu → [data-ctx="undo"]
 *                      clicked → status `undo ok`, the model back BYTE-IDENTICAL to the
 *                      pre-bold baseline → mutated
 *   ctx.redo         — the twin: [data-ctx="redo"] re-applies → status `redo ok`, the model
 *                      back to the bolded state → mutated
 * Verdict grammar (acting classes only — a reprobe that cannot act is a failed reprobe):
 *   mutated | dialog | session-state. Evidence: the quoted status change AND/OR the model
 *   diff, ≥40 chars, every claim from a measured read.
 *
 * CONTROL: control.bold-ctrl-b (Ctrl+B on seeded+selected text — MUST mutate) frames the run.
 *
 * THE BUILD (never prod): the $WO_SERVER_REPO dist — trunk build --release under
 * flock /tmp/wo-trunk.lock unless WO_L1_REPROBE_SKIP_BUILD=1; the dist mtime must be >= the
 * server HEAD's commit time or the probe REFUSES (a stale dist can never pose as this build —
 * the whole point of the reprobe). The fixture is copied into dist/ (trunk wipes it).
 *
 * Env: WO_SERVER_REPO            default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                       default census/census/census-l1-reprobe.json
 *      WO_L1_REPROBE_COPY        default tests/parity/l1-reprobe-results.json
 *      WO_L1_REPROBE_SKIP_BUILD  "1" reuses dist/ (refused when it predates the server HEAD)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-l1-reprobe.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const GATE = path.join(CRATE, "gate", "l1-wire.cjs");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-l1-reprobe.json");
const COPY = process.env.WO_L1_REPROBE_COPY || path.join(HARNESS, "tests", "parity", "l1-reprobe-results.json");
const SKIP_BUILD = process.env.WO_L1_REPROBE_SKIP_BUILD === "1";
const PROBE_TAG = "wo-l1-wire reprobe (local leptos build, X1-WIRE dist)";
const SEED_TEXT = "L1 reprobe alpha bravo charlie delta. Echo foxtrot golf hotel india.";
const VIEWPORT = { width: 1600, height: 1400 }; // the l1-wire gate's viewport (proven on this build)
const pageErrors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── the wired rows: from the WIRE's gate + commit list, at run time ─────────────────────
const wireFacts = () => {
  const facts = { gate: path.relative(REPO, GATE), subjects: [], wireCommits: [], headHasWires: false, note: "" };
  let src = "";
  try { src = fs.readFileSync(GATE, "utf8"); } catch (e) { facts.note = "the WIRE's gate is unreadable: " + e.message; return facts; }
  facts.subjects = [...new Set([...src.matchAll(/act\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]))];
  try {
    facts.wireCommits = execFileSync("git", ["log", "main..HEAD", "--oneline"], { cwd: REPO })
      .toString().split("\n").filter((l) => /X1-WIRE/i.test(l)).map((l) => l.trim());
    const headTreeHasGate = execFileSync("git", ["ls-tree", "HEAD", "--name-only", path.relative(REPO, GATE)], { cwd: REPO }).toString().trim();
    facts.headHasWires = facts.wireCommits.length > 0 && !!headTreeHasGate;
  } catch (e) { facts.note = "git main..HEAD failed: " + e.message; }
  return facts;
};

// ── reads + helpers (l1-acts', proven on this lane) ────────────────────────────────────
let page = null;
const model = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
const statusLine = () => page.evaluate(() => { const s = document.getElementById("status"); return s ? s.textContent : ""; });
const firstDiff = (a, b) => {
  const s1 = String(a || ""), s2 = String(b || "");
  let i = 0;
  while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
  return "'" + s1.slice(Math.max(0, i - 40), i + 60) + "' -> '" + s2.slice(Math.max(0, i - 40), i + 60) + "'";
};
const parseModel = (m) => { try { return JSON.parse(m); } catch (e) { return null; } };
function flatten(v, prefix, out) {
  if (v === null || typeof v !== "object") { out[prefix] = v; return; }
  if (Array.isArray(v)) { if (!v.length) out[prefix + "[/]"] = 0; v.forEach((x, i) => flatten(x, prefix + "[" + i + "]", out)); return; }
  const keys = Object.keys(v);
  if (!keys.length) out[prefix + "{/}"] = 1;
  for (const k of keys) flatten(v[k], prefix ? prefix + "." + k : k, out);
}
function diffPaths(ma, mb, limit) {
  const a = parseModel(ma), b = parseModel(mb);
  if (a === null || b === null) return { paths: [], unparsed: true };
  const fa = {}, fb = {};
  flatten(a, "", fa); flatten(b, "", fb);
  const keys = new Set([...Object.keys(fa), ...Object.keys(fb)]);
  const paths = [];
  for (const k of keys) if (JSON.stringify(fa[k]) !== JSON.stringify(fb[k])) paths.push(k.replace(/^\./, ""));
  paths.sort();
  return { paths: paths.slice(0, limit || 8), count: paths.length, unparsed: false };
}
// settle: the model, the chrome and the status stable across two reads (bounded)
const chrome = () => page.evaluate(() => {
  const vis = [];
  for (const e of document.querySelectorAll("body *")) {
    if (e.id === "ime-bridge" || e.id === "ime-out" || e.id === "status") continue;
    const cls = typeof e.className === "string" ? e.className : "";
    if (/\bcaret\b|\bsel\b|sel-|blink/i.test(cls + " " + e.id)) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const st = getComputedStyle(e);
    if (st.visibility === "hidden" || st.display === "none") continue;
    vis.push(e.tagName + "#" + (e.id || "") + "." + cls + "@" + Math.round(r.x) + "," + Math.round(r.y) + "," + Math.round(r.width) + "x" + Math.round(r.height));
  }
  return vis.join("|");
});
const settle = async () => {
  let M = await model(), Cc = await chrome(), Ss = await statusLine();
  for (let i = 0; i < 12; i++) {
    await sleep(250);
    const m2 = await model(), c2 = await chrome(), s2 = await statusLine();
    if (m2 === M && c2 === Cc && s2 === Ss) return { m: M, s: Ss };
    M = m2; Cc = c2; Ss = s2;
  }
  return { m: M, s: Ss };
};
const menuOpen = () => page.evaluate(() => { const m = document.getElementById("ctx-menu"); return !!m && m.classList.contains("open") && m.getBoundingClientRect().width > 0; });
const readMenu = () => page.evaluate(() => {
  const m = document.getElementById("ctx-menu");
  if (!m) return { open: false, items: [] };
  return { open: m.classList.contains("open"), dataMenu: m.getAttribute("data-menu"),
    items: [...m.querySelectorAll("button.ctx-item")].map((b) => ({ ctx: b.getAttribute("data-ctx"), value: b.getAttribute("data-value"), label: (b.textContent || "").trim() })) };
});
const openMenuAt = async (X, Y) => {
  await page.mouse.click(X, Y, { button: "right" });
  let opened = true;
  try { await page.waitForSelector("#ctx-menu.open", { timeout: 2500, state: "visible" }); } catch (e) { opened = false; }
  let openPath = opened ? "real right-click" : null;
  if (!opened) {
    await page.locator(".page canvas").first().evaluate((el, xy) => {
      el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2 }));
    }, [Math.round(X), Math.round(Y)]);
    await sleep(400);
    opened = await menuOpen();
    if (opened) openPath = "contextmenu-event dispatch (selection-preserving)";
  }
  return { opened, openPath };
};
const ctxClick = async (cmd) => {
  const sel = '#ctx-menu button.ctx-item[data-ctx="' + cmd + '"]';
  const loc = page.locator(sel);
  const n = await loc.count();
  if (!n || !(await loc.first().isVisible().catch(() => false))) return { ok: false, matches: n };
  try { await loc.first().click({ timeout: 4000 }); return { ok: true, matches: n }; }
  catch (e) { return { ok: false, matches: n, err: String(e).slice(0, 140) }; }
};
const closeCtx = async () => {
  await page.keyboard.press("Escape");
  await sleep(200);
  if (await menuOpen()) { await page.mouse.click(5, 5); await sleep(200); }
};
const dialogEl = () => page.evaluate(() => {
  const el = document.getElementById("dialog-search");
  const title = document.getElementById("dialog-title");
  const r = el ? el.getBoundingClientRect() : null;
  return { id: "dialog-search", open: !!el && !!r && r.width > 0, title: title ? title.textContent : "" };
});

(async () => {
  // ── 0. the wired-row list — the WIRE's gate subjects + its commit list ──────────────
  const wire = wireFacts();
  if (!wire.subjects.length) {
    // the honest empty state: the WIRE merged no rows (its floor failed) — write it and exit 0
    const empty = { campaign: "X1-REPROBE", measuredAt: new Date().toISOString(),
      probe: "census/census/census-l1-reprobe.cjs", wire, wired_rows: [], repoHeads: {
        harness: (() => { try { return execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { return "unknown"; } })(),
        server: (() => { try { return execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim(); } catch (e) { return "unknown"; } })() },
      distMtime: null, pageErrors, results: {},
      note: "the WIRE merged no rows — the reprobe records the honest empty state (the LEDGER proceeds on re-tiering alone)" };
    fs.writeFileSync(OUT, JSON.stringify(empty, null, 1));
    console.log("l1-reprobe: the WIRE merged no rows — honest empty state written to " + OUT);
    return;
  }
  if (!wire.headHasWires) {
    console.error("l1-reprobe: REFUSING — the server HEAD does not carry the X1-WIRE commits (main..HEAD X1-WIRE lines: " + JSON.stringify(wire.wireCommits) + "): the wires are not in the tree this dist would build.");
    process.exit(1);
  }

  // ── 1. the LOCAL build (never prod) ─────────────────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { harnessHead = "unknown"; }
  let build = { skipped: SKIP_BUILD, head, harnessHead };
  if (!SKIP_BUILD) {
    console.log("l1-reprobe: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ") under flock /tmp/wo-trunk.lock");
    const buildEnv = { ...process.env, RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup", CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo" };
    try { execFileSync("flock", ["/tmp/wo-trunk.lock", "trunk", "build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1500000, env: buildEnv }); }
    catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("l1-reprobe: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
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
    console.error("l1-reprobe: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" + build.headCommitTime + "): the bundle does not carry the wires. Rebuild (drop SKIP_BUILD) and re-run.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  // ── 2. serve dist/ statically on a PICKED port (killed in the finally) ──────────────
  const port = await new Promise((res) => {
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
  console.log("l1-reprobe: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " >= HEAD " + build.headCommitTime + ")");

  const cut = (v, n) => String(v === undefined ? "" : v).slice(0, n || 1400);
  const results = {};
  let browser;
  try {
    const { chromium } = require("playwright");
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));

    // THE BOOT (the l1-wire gate's own boot): status ^(ready|engine) → edit mode → the
    // canvas click seeds typing (the ctx rows need the typed run the bold lands on).
    const boot = async () => {
      await page.goto(FIX_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 45000 });
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(500);
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(250);
      await page.keyboard.type(SEED_TEXT, { delay: 3 });
      await page.waitForFunction(() => /^insert ok/.test((document.getElementById("status") || {}).textContent || ""), null, { timeout: 10000 });
      await sleep(400);
      return await settle();
    };
    // the ctx row's affordance: a real right-click at the caret (150,230) opens the text
    // menu, then the row's own [data-ctx] item is clicked
    const ctxWalk = async (cmd) => {
      const box = await page.locator(".page canvas").first().boundingBox();
      const pt = { x: Math.round(box.x + 150), y: Math.round(box.y + 230) };
      const op = await openMenuAt(pt.x, pt.y);
      const menu = await readMenu();
      const item = menu.items.find((i) => i.ctx === cmd);
      const hit = op.opened ? await ctxClick(cmd) : { ok: false, matches: 0 };
      if (hit.ok) { await sleep(600); }
      else await closeCtx();
      return { opened: op.opened, openPath: op.openPath, clicked: !!hit.ok, matches: hit.matches,
        liveItems: menu.items.map((i) => i.ctx).join(","), item: item ? item.label : null };
    };
    const finish = (key, verdict, evidence, extra) => {
      results[key] = { via: PROBE_TAG, verdict, evidence: cut(evidence, 1500), ...(extra || {}) };
      console.log("  [" + (key.startsWith("control") ? "C" : "W") + "] " + key + " → " + verdict);
    };

    // ── 3. the control first: control.bold-ctrl-b MUST mutate ─────────────────────────
    {
      const s0 = await boot();
      const mSeed = s0.m;
      await page.keyboard.press("Control+a"); await sleep(250);
      await page.keyboard.press("Control+b"); await sleep(500);
      const s1 = await settle();
      const mPost = s1.m;
      const mutated = mPost !== mSeed;
      const d = mutated ? diffPaths(mSeed, mPost, 8) : { paths: [], count: 0 };
      finish("control.bold-ctrl-b", mutated ? "mutated" : "noop",
        PROBE_TAG + ": seeded text → Ctrl+A, key Control+b — status '" + s0.s + "' → '" + s1.s + "'; woProbe('model') " +
        (mutated ? "MUTATED (" + mSeed.length + " → " + mPost.length + " B; " + d.count + " path(s): " + d.paths.join(", ") + "; first-diff " + cut(firstDiff(mSeed, mPost), 120) + ")" : "BYTE-IDENTICAL — THE CONTROL FAILED, every verdict below is unsound") +
        ". The known-good control frames the run: the bold op answers through the same keydown surface the wired rows use.",
        { control: "a known-good act: Ctrl+B on seeded+selected text MUST mutate the model",
          status: { pre: s0.s, post: s1.s }, modelBytes: { seed: mSeed.length, post: mPost.length }, diff: d });
      if (!mutated) console.error("l1-reprobe: THE CONTROL DID NOT MUTATE — the run is unsound");
    }

    // ── 4. row: file.find-ctrl-f — Control+f through #ime-bridge opens the Find dialog ──
    if (wire.subjects.includes("file.find-ctrl-f")) {
      const s0 = await boot();
      const m0 = s0.m;
      await page.keyboard.press("Control+f");
      await sleep(700);
      const s1 = await settle();
      const dlg = await dialogEl();
      const m1 = s1.m;
      const ok = /^find ok \(/.test(s1.s) && dlg.open && m1 === m0;
      const d = diffPaths(m0, m1, 8);
      finish("file.find-ctrl-f", ok ? "dialog" : "noop",
        PROBE_TAG + ": seeded text, key Control+f pressed through the #ime-bridge keydown surface — status '" + s0.s + "' → '" + s1.s + "'" +
        (ok ? " (the op's own ack, was 'insert ok' on the pre-wire build)" : "") +
        "; #dialog-search " + (dlg.open ? "OPEN (title '" + dlg.title + "')" : "not open") +
        "; woProbe('model') " + (m1 === m0 ? "BYTE-IDENTICAL across the op (" + m0.length + " B — a panel open, not a mutation)" : "MUTATED (" + m0.length + " → " + m1.length + " B; first-diff " + cut(firstDiff(m0, m1), 120) + ")") +
        ". The X1-MEASURE verdict for this row was noop (the combo ran, nothing listened) — the wire dispatched ops::find_replace's `find` and the shell's Find dialog now answers.",
        { affordance: "key Control+f through #ime-bridge (the wired keydown lane, not a ribbon button)",
          status: { pre: s0.s, post: s1.s }, dialog: dlg, modelBytes: { seed: m0.length, post: m1.length }, diff: d, gateOk: ok });
      if (!ok) console.error("l1-reprobe: file.find-ctrl-f did NOT act on the wired build");
    }

    // ── 5. rows: ctx.undo + ctx.redo — the menu rows on the ENGINE's own ops (one boot,
    //      the gate's proven sequence: seed → bold → undo via the menu → redo via the menu)
    const wants = ["ctx.undo", "ctx.redo"].filter((k) => wire.subjects.includes(k));
    if (wants.length) {
      const s0 = await boot();
      const baseline = s0.m;
      await page.keyboard.press("Control+a"); await sleep(250);
      await page.keyboard.press("Control+b"); await sleep(500);
      const sBold = await settle();
      const bolded = sBold.m;
      const boldLanded = bolded !== baseline && /key b ok/.test(sBold.s);
      if (!boldLanded) {
        for (const k of wants) finish(k, "noop",
          PROBE_TAG + ": THE SEED STEP FAILED — bold: status '" + sBold.s + "', model " + (bolded === baseline ? "BYTE-IDENTICAL (the step did not land)" : "changed") + " — the undo/redo subject never seeded; recorded honestly as a failed walk (never a pass).",
          { status: { pre: s0.s, post: sBold.s }, modelBytes: { seed: baseline.length, post: bolded.length } });
        console.error("l1-reprobe: the bold seed failed — undo/redo not measured");
      } else {
        // ctx.undo
        const u = await ctxWalk("undo");
        const sUndo = await settle();
        const undone = sUndo.m === baseline;
        finish("ctx.undo", u.clicked && undone && /^undo ok/.test(sUndo.s) ? "mutated" : "noop",
          PROBE_TAG + ": seeded text → Ctrl+A, Ctrl+b (status '" + sBold.s + "', model " + baseline.length + " → " + bolded.length + " B); ctx-menu [undo] (real right-click at the caret" +
          (u.opened ? (u.clicked ? ", row '" + u.item + "' clicked" : ", ROW MISSING — live rows: " + u.liveItems) : ", menu did not open") + ") — status '" + sUndo.s + "'; woProbe('model') " +
          (undone ? "back BYTE-IDENTICAL to the pre-bold baseline (" + baseline.length + " B; the bold step reverted" + (sUndo.s !== sBold.s ? ", status '" + sBold.s + "' → '" + sUndo.s + "'" : "") + ")" : "NOT reverted (" + sUndo.m.length + " B vs " + baseline.length + " B; first-diff " + cut(firstDiff(baseline, sUndo.m), 120) + ")") +
          ". The X1-MEASURE verdict for this row was unshipped (the menu shipped no row) — the wire added the row and it now answers on the ENGINE's undo op.",
          { affordance: "the text ctx-menu's own [data-ctx=undo] row (a real right-click opener)",
            ctx: u, status: { pre: sBold.s, post: sUndo.s }, modelBytes: { seed: bolded.length, post: sUndo.m.length }, baselineBytes: baseline.length, diff: diffPaths(bolded, sUndo.m, 8) });
        // ctx.redo
        const r = await ctxWalk("redo");
        const sRedo = await settle();
        const redone = sRedo.m === bolded;
        finish("ctx.redo", r.clicked && redone && /^redo ok/.test(sRedo.s) ? "mutated" : "noop",
          PROBE_TAG + ": after the menu undo — ctx-menu [redo] (real right-click at the caret" +
          (r.opened ? (r.clicked ? ", row '" + r.item + "' clicked" : ", ROW MISSING — live rows: " + r.liveItems) : ", menu did not open") + ") — status '" + sRedo.s + "'; woProbe('model') " +
          (redone ? "back BYTE-IDENTICAL to the bolded state (" + bolded.length + " B; " + (bolded.length - baseline.length) + " B delta re-applied, status '" + sUndo.s + "' → '" + sRedo.s + "')" : "NOT re-applied (" + sRedo.m.length + " B vs " + bolded.length + " B; first-diff " + cut(firstDiff(bolded, sRedo.m), 120) + ")") +
          ". The X1-MEASURE verdict for this row was unshipped (the menu shipped no row) — the wire added the row and it now answers on the ENGINE's redo op.",
          { affordance: "the text ctx-menu's own [data-ctx=redo] row (a real right-click opener)",
            ctx: r, status: { pre: sUndo.s, post: sRedo.s }, modelBytes: { seed: sUndo.m.length, post: sRedo.m.length }, boldedBytes: bolded.length, diff: diffPaths(sUndo.m, sRedo.m, 8) });
      }
    }

    // ── 6. the honest-fail guard: every wired row must carry an acting verdict ──────────
    const missing = wire.subjects.filter((k) => !results[k] || !["mutated", "dialog", "session-state"].includes(results[k].verdict));
    if (missing.length) console.error("l1-reprobe: wired rows WITHOUT a fresh acting verdict: " + missing.join(", "));
    const shallow = wire.subjects.filter((k) => results[k] && String(results[k].evidence || "").trim().length < 40);
    if (shallow.length) console.error("l1-reprobe: shallow evidence: " + shallow.join(", "));
    if (pageErrors.length) console.error("l1-reprobe: page errors: " + pageErrors.join(" | "));

    // ── 7. the artifact ────────────────────────────────────────────────────────────────
    const artifact = {
      campaign: "X1-REPROBE",
      measuredAt: new Date().toISOString(),
      probe: "census/census/census-l1-reprobe.cjs",
      wire,
      wired_rows: wire.subjects,
      repoHeads: { harness: harnessHead, server: head },
      distMtime: build.distMtime,
      build,
      fixture: fixtureName,
      pageErrors,
      staleMeasure: {
        artifact: "census/census/census-l1-acts.json",
        note: "the X1-MEASURE verdicts for these rows measured the PRE-wire build (server e90520d492) — this reprobe supersedes them for promotion",
        verdicts: Object.fromEntries(wire.subjects.map((k) => { try { const r = JSON.parse(fs.readFileSync(path.join(__dirname, "census-l1-acts.json"), "utf8")).results[k] || {}; return [k, r.verdict || null]; } catch (e) { return [k, null]; } })),
      },
      controls: { "control.bold-ctrl-b": results["control.bold-ctrl-b"] || null },
      results,
    };
    fs.writeFileSync(OUT, JSON.stringify(artifact, null, 1));
    console.log("l1-reprobe: wrote " + OUT + " (" + wire.subjects.length + " wired rows: " + wire.subjects.map((k) => k + "=" + ((results[k] || {}).verdict || "MISSING")).join(", ") + ")");
    if (COPY) {
      fs.mkdirSync(path.dirname(COPY), { recursive: true });
      fs.writeFileSync(COPY, JSON.stringify(artifact, null, 1));
      console.log("l1-reprobe: copied to " + COPY);
    }
    const clean = !missing.length && !shallow.length && !pageErrors.length && results["control.bold-ctrl-b"] && results["control.bold-ctrl-b"].verdict === "mutated";
    console.log(clean ? "MODULE OK" : "MODULE: FAILED");
    process.exitCode = clean ? 0 : 1;
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* already closed */ }
    try { execFileSync("fuser", ["-k", String(port) + "/tcp"], { stdio: "ignore" }); } catch (e) { /* gone */ }
  }
})().catch((e) => { console.error("l1-reprobe: FATAL " + (e && e.stack ? e.stack.split("\n").slice(0, 6).join("\n") : e)); process.exit(1); });
