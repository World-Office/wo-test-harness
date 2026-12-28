#!/usr/bin/env node
/**
 * prod-complete-gate.cjs — X11-AUDIT's PROD legs, measured against the live prod
 * editor (http://192.168.42.42:8082/word/, knowledge/GATES.md:118). The audit
 * MEASURES prod; it never deploys to it and never edits server code. Two legs:
 *
 *  PROD-ODT   boot a fixture .odt through prod's OWN open leg (?doc=<file.odt> →
 *             the X-ODT-OPEN mimetype sniff → odf_to_docx_body bridge): the app
 *             boots ready, the canvas paints, woProbe('model') reads a document,
 *             0 page errors → prints PROD-ODT-OK. Anything else prints
 *             PROD-ODT-FAIL <reason> (a FINDING, recorded, never faked).
 *
 *  PROD-FLIP  >= 3 rows the X6 walk flipped lost→survives (ODT-PLANE section 2
 *             survivors, page.* sectPr geometry: page.a3, page.custom-margins,
 *             page.us-letter): seed the row's affordance on prod's own fixture
 *             boot, save the ODT through prod's own module export
 *             (serialize_document_to_odt over the LIVE handle — the same seam
 *             census-odt-acts.cjs drives), reboot the saved ODT on prod, and
 *             judge the reloaded model with the base's ONE judge (the base
 *             module's judge/flatOf — no second implementation). Each row prints
 *             PROD-FLIP-OK <row> when the mutation survives, or
 *             PROD-FLIP-STALE <row> <deployed-sha> when it does not — with the
 *             prod dist's freshness measured (build-info.json over HTTP + the
 *             deployed wasm's filename) and the flip commits' ancestry checked
 *             LOCALLY in the server repo: prod's wasm predating the flip is the
 *             deploy-freshness FINDING, recorded with the sha, never a faked OK.
 *
 * SEEDING (the only prod writes, x11-namespaced, removed in the finally):
 *   wo-x11-fixture.odt / wo-x11-flip-<row>.odt / wo-x11-rich-fixture.docx are
 *   copied into prod's static word/ dir (the docserver container's read-only
 *   bind mount of /home/weiss/editor-ui-latest/word serves them at /word/<name>).
 *   No index.html, no wasm, no CSS is ever touched — deploy stays OWNER-TRACK.
 *
 * Env: PROD_URL        default http://192.168.42.42:8082/word/
 *      PROD_DIR        default /home/weiss/editor-ui-latest/word
 *      WO_SERVER_REPO  default /home/weiss/git/World-Office/server
 *      OUT             default census/census/prod-complete-gate.json
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/prod-complete-gate.cjs
 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { execFileSync } = require("child_process");

const B = require(path.join(__dirname, "census", "census-persist-acts.cjs"));
const T = B.TOOLBOX;
const sleep = T.sleep;

const PROD_URL = (process.env.PROD_URL || "http://192.168.42.42:8082/word/").replace(/\/?$/, "/");
const PROD_DIR = process.env.PROD_DIR || "/home/weiss/editor-ui-latest/word";
const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server";
const OUT = process.env.OUT || path.join(__dirname, "census", "prod-complete-gate.json");
const VIEWPORT = B.VIEWPORT;
const pageErrors = [];
let page;

// the X6 flipped survivors the register picks (ODT-PLANE section 2 survivor list, page.* geometry)
const FLIP_ROWS = ["page.a3", "page.custom-margins", "page.us-letter"];
const SEED_DOCX_SRC = path.join(REPO, "apps", "web", "apps", "ribbon-leptos", "tests", "fixture", "rich-fixture.docx");
// the fixture .odt the PROD-ODT leg boots: the fresh walk's own control-pure-reload
// save (the lane's smoke — typed text through the ODT save lane), taken from the
// local dist the fresh census-odt-acts run left behind.
const ODT_FIXTURE_SRC = path.join(REPO, "apps", "web", "apps", "ribbon-leptos", "dist", "wo-odt-saved-control-pure-reload.odt");

const httpGet = (url) => new Promise((res) => {
  const rq = http.get(url, (r) => {
    const chunks = [];
    r.on("data", (c) => chunks.push(c));
    r.on("end", () => res({ status: r.statusCode, body: Buffer.concat(chunks) }));
  });
  rq.on("error", (e) => res({ status: 0, body: Buffer.alloc(0), error: String(e) }));
  rq.setTimeout(15000, () => { rq.destroy(); res({ status: 0, body: Buffer.alloc(0), error: "timeout" }); });
});

const git = (args) => { try { return execFileSync("git", args, { cwd: REPO }).toString().trim(); } catch (e) { return null; } };

(async () => {
  const t0 = Date.now();
  const seeded = [];
  const out = { probe: "wo-complete-gate X11-AUDIT prod legs", prodUrl: PROD_URL, startedAt: new Date().toISOString(), results: {}, flips: [] };
  let browser;
  try {
    // ── prod's deployed state, measured over HTTP (never assumed) ─────────
    const bi = await httpGet(PROD_URL + "build-info.json");
    let deployedSha = null, deployedBuiltAt = null;
    try { const j = JSON.parse(bi.body.toString("utf8")); deployedSha = j.sha || null; deployedBuiltAt = j.builtAt || null; } catch (e) {}
    const idx = await httpGet(PROD_URL);
    const html = idx.body.toString("utf8");
    const wasmName = (html.match(/([a-z0-9-]+_bg\.wasm)/) || [])[1] || null;
    out.deployed = { buildInfoStatus: bi.status, sha: deployedSha, builtAt: deployedBuiltAt, wasm: wasmName, indexStatus: idx.status };
    // freshness vs the flips: the X6 page/styles serializer commits (the flips' carriers)
    const carriers = ["d2c517538", "e5a7261a3"].map((c) => git(["log", "-1", "--format=%H", c])).filter(Boolean);
    out.deployed.flipsCarriedByDeployed = carriers.map((c) => ({ commit: c.slice(0, 9), ancestor: deployedSha ? git(["merge-base", "--is-ancestor", c, deployedSha + ""]) === "" : null }));
    console.log("prod-gate: deployed sha " + deployedSha + " (builtAt " + deployedBuiltAt + ", wasm " + wasmName + ")");

    // ── seed ────────────────────────────────────────────────────────────────
    if (!fs.existsSync(ODT_FIXTURE_SRC)) throw new Error("fixture .odt missing: " + ODT_FIXTURE_SRC + " — run census/census/census-odt-acts.cjs first (its control save is this fixture)");
    fs.copyFileSync(ODT_FIXTURE_SRC, path.join(PROD_DIR, "wo-x11-fixture.odt")); seeded.push("wo-x11-fixture.odt");
    fs.copyFileSync(SEED_DOCX_SRC, path.join(PROD_DIR, "wo-x11-rich-fixture.docx")); seeded.push("wo-x11-rich-fixture.docx");

    const { chromium } = require("playwright");
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 200)));
    B.setPage(page);

    const waitReady = () => page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 30000 });
    const boot = async (q) => {
      await page.goto(PROD_URL + q, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(600);
    };
    // prod's own bindings (the js bundle index.html imports) + the LIVE handle
    const jsRef = (html.match(/import\s+[^'"]*from\s*['"]([^'"]+\.js)['"]/) || html.match(/src="([^"]+\.js)"/) || html.match(/href="([^"]+\.js)"/) || [])[1] || "";
    const bindingsUrl = new URL(jsRef, PROD_URL).href;
    const discoverHandle = async () => page.evaluate(async (url) => {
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
      const bytes = m.serialize_document_to_odt(h);
      const b = new Uint8Array(bytes);
      let s = "";
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      return btoa(s);
    }, { url: bindingsUrl, h: handle });

    // ── leg 1: PROD-ODT (the fixture .odt through prod's own open leg) ────
    {
      const errsBefore = pageErrors.length;
      await boot("?doc=wo-x11-fixture.odt");
      const s = await T.settle();
      const model = s.m;
      const canvasPainted = await page.evaluate(() => {
        const c = document.querySelector(".page canvas");
        if (!c) return { ok: false, reason: "no .page canvas" };
        try {
          const g = c.getContext("2d");
          if (!g) return { ok: false, reason: "canvas has no 2d context" };
          const d = g.getImageData(0, 0, Math.min(c.width, 400), Math.min(c.height, 300)).data;
          let non = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i] !== 255 || d[i + 1] !== 255 || d[i + 2] !== 255) non++;
          return { ok: non > 50, nonWhitePx: non, w: c.width, h: c.height };
        } catch (e) { return { ok: false, reason: String(e).slice(0, 80) }; }
      });
      const typedCarried = model.includes("Persist probe alpha bravo");
      const errs = pageErrors.length - errsBefore;
      const ok = canvasPainted.ok && model.length > 0 && errs === 0;
      out.results.prodOdt = { verdict: ok ? "PROD-ODT-OK" : "PROD-ODT-FAIL", status: s.s, modelBytes: model.length, typedTextCarried: typedCarried, canvas: canvasPainted, pageErrors: errs, pageErrorsAll: pageErrors.slice(0, 5),
        fixture: { name: "wo-x11-fixture.odt", bytes: fs.statSync(ODT_FIXTURE_SRC).size, source: path.basename(ODT_FIXTURE_SRC) } };
      console.log(ok ? "PROD-ODT-OK" : "PROD-ODT-FAIL — " + JSON.stringify({ canvas: canvasPainted, errs }));
      console.log("  (fixture .odt " + fs.statSync(ODT_FIXTURE_SRC).size + " B booted ?doc=wo-x11-fixture.odt: status '" + s.s + "', model " + model.length + " B, canvas " + (canvasPainted.ok ? "paints (" + canvasPainted.nonWhitePx + " non-white px)" : "NOT painted") + ", page errors " + errs + ", typed text carried=" + typedCarried + ")");
    }

    // ── leg 2: the flipped-subject round-trips ─────────────────────────────
    const ROW_BY_KEY = new Map(B.ROWS.map((r) => [r.key, r]));
    const runSteps = async (steps) => {
      const acts = [];
      for (const st of steps || []) {
        if (st.tab) { acts.push("tab " + st.tab + ":" + (await T.ensureTab(st.tab))); }
        else if (st.click) { const r = await T.clickId(st.click); acts.push("click #" + st.click + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.sel) { const r = await T.clickSel(st.sel); acts.push("click " + st.sel + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.fill) { const r = await T.fillSel(st.fill[0], st.fill[1]); acts.push("type '" + String(st.fill[1]).slice(0, 24) + "' into " + st.fill[0] + (r.ok ? "" : " (NO field, matches=" + r.matches + ")")); await sleep(200); }
      }
      return acts;
    };

    for (const key of FLIP_ROWS) {
      const row = ROW_BY_KEY.get(key);
      if (!row) { out.flips.push({ row: key, verdict: "PROD-FLIP-SKIP", reason: "no row definition in the base table" }); continue; }
      let rec = { row: key, acts: [] };
      try {
        await boot("?doc=wo-x11-rich-fixture.docx");
        const s0 = await T.settle();
        rec.acts = await runSteps(row.steps);
        const s1 = await T.settle();
        const mutated = s1.m !== s0.m;
        if (!mutated) throw new Error("the affordance never wrote the model (acts: " + rec.acts.join("; ").slice(0, 160) + "; status '" + s1.s + "')");
        const hd = await discoverHandle();
        if (hd.error) throw new Error("handle discovery: " + hd.error);
        const b64 = await saveBytes(hd.handle);
        const bytes = Buffer.from(b64, "base64");
        if (bytes.length < 100) throw new Error("save produced " + bytes.length + " B");
        const name = "wo-x11-flip-" + key.replace(/[^a-z0-9.-]/gi, "_") + ".odt";
        fs.writeFileSync(path.join(PROD_DIR, name), bytes); seeded.push(name);
        // the reboot on prod — prod's own ?doc= parse leg
        await boot("?doc=" + name);
        const s2 = await T.settle();
        const J = T.judge(T.flatOf(s0.m), T.flatOf(s1.m), T.flatOf(s2.m));
        const reloadedParse = T.flatOf(s2.m) === null;
        const survived = !reloadedParse && J.changed.length > 0 && J.lost.length === 0;
        rec = { ...rec, mutated, savedName: name, savedBytes: bytes.length, changedPaths: J.changed.map((p) => p.path), lostPaths: J.lost.slice(0, 6).map((p) => p.path + ": pre-save " + T.show(p.preSave).slice(0, 60) + " → reloaded " + T.show(p.reloaded).slice(0, 60)), reloadedParse, reloadedBytes: s2.m.length, status: { post: s1.s, reload: s2.s }, deployedSha, deployedBuiltAt };
        rec.verdict = survived ? "PROD-FLIP-OK " + key : "PROD-FLIP-STALE " + key + " " + (deployedSha || "unknown-sha");
        out.flips.push(rec);
        console.log(rec.verdict);
        console.log("  (seed→save " + bytes.length + " B → reboot: mutated=" + mutated + " changed=[" + J.changed.map((p) => p.path).join(",") + "] lost=" + J.lost.length + " reloaded " + s2.m.length + " B, deployed " + deployedSha + " builtAt " + deployedBuiltAt + ")");
      } catch (e) {
        rec.verdict = "PROD-FLIP-ERROR " + key + " " + String(e).slice(0, 160);
        out.flips.push(rec);
        console.log("PROD-FLIP-ERROR " + key + " — " + String(e).slice(0, 200));
      }
    }

    out.finishedAt = new Date().toISOString();
    out.ms = Date.now() - t0;
    out.pageErrorsTotal = pageErrors.length;
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    console.log("prod-gate: wrote " + OUT + " (" + Math.round(out.ms / 1000) + " s, page errors " + pageErrors.length + ")");
  } finally {
    for (const n of seeded) { try { fs.unlinkSync(path.join(PROD_DIR, n)); } catch (e) {} }
    if (browser) try { await browser.close(); } catch (e) {}
  }
})().catch((e) => { console.error("prod-gate: FAILED — " + String(e).slice(0, 400)); process.exit(1); });
