#!/usr/bin/env node
/**
 * census-plugin-acts.cjs — X5-PROBE: the harness walk of the live AI plugins on the merged
 * dist — the ledger's provenance. X5-WIRE made translator + thesaurus + ocr REAL through the
 * wired /ai/generate route (gate/plugins-ai.cjs is the wire's own floor: ≥2 PLUGIN-OK +
 * 1 SURVIVE-OK); this probe is the HARNESS-side proof on the merged build, in the census acts
 * shape the X5-LEDGER merge consumes.
 *
 * THE WALK (the census acts pattern — the wire gate's lane, the shape probe's save seam):
 *   LOCAL dist rebuilt from merged server main (git fetch; verify HEAD carries X5-WIRE —
 *   its commits in main..HEAD + gate/plugins-ai.cjs at HEAD; flock /tmp/wo-trunk.lock trunk
 *   build --release; the dist mtime must POSTDATE the HEAD commit or the probe REFUSES — a
 *   stale bundle can never pose as this build) → per live plugin:
 *   1. seed known input (typed text; ocr's picture lands through the app's OWN engine export
 *      apply_structure_op_with_value(handle, 'insert-image', data-url)),
 *   2. trigger via the plugin's OWN affordance (the Plugins-tab button opens the panel; the
 *      panel's Run button re-dispatches the command WITH a value),
 *   3. the QUOTED model delta (effect shape, never exact strings — the AI varies: translator
 *      = the German seed's words GONE + the answered text present; thesaurus = the seed word
 *      replaced by the picked synonym; ocr = the recognised marker present),
 *   4. the house save lane — the app's OWN serialize_document, the live handle DISCOVERED by
 *      dump_model(h) === woProbe('model') over 1000..1200, NO node-only identifiers in the
 *      browser callbacks → the bytes land in dist/plugin-acts-<row>.docx,
 *   5. REBOOT ?doc=<saved> through the app's own parse leg → the QUOTED survival.
 *   Plus the manager dialog listing (the registry marks the wired plugins — ≥2 live quoted),
 *   and the unwired external-surface plugins walked to their honest DEFER rows (each quotes
 *   the named gap — the panel answers, no service is wired).
 *   CONTROL: control.bold-ctrl-b (Ctrl+B on seeded+selected text) MUST persist — it frames
 *   the run: the same save→reboot lane carries a plain text mutation.
 *
 * THE VERDICT (this task's vocabulary, the X5-LEDGER's input):
 *   persists = the affordance MUTATED the live model with the expected effect shape AND the
 *   mutation survives the save→reboot (quoted); acts = the surface answered/changed but no
 *   round-trip is claimed (the manager listing); defer = the honest no-service row (the gap
 *   NAMED — external surface or unreachable gateway). The AI is non-deterministic: verdicts
 *   assert the EFFECT SHAPE, never exact answer strings. Zero page errors tolerated.
 *
 * Env: WO_SERVER_REPO             default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                        default census/census/census-plugin-acts.json
 *      WO_PLUGIN_ACTS_COPY        default tests/parity/plugin-acts-results.json
 *      WO_PLUGIN_ACTS_SKIP_BUILD  "1" reuses dist/ (still refused when it predates HEAD)
 *      WO_PLUGIN_ACTS_ONLY        comma list of rows to measure (smoke); the other prior
 *                                 wo-plugin-ai probe entries are carried forward
 *      LITELLM_BASE / LITELLM_API_KEY / GATE_AI_MODEL / GATE_VISION_MODEL  the AI gateway
 *                                 (the app's same-origin default is exactly this server)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-plugin-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const http = require("http");
const { execFileSync, spawn } = require("child_process");

const B = require(path.join(__dirname, "census-persist-acts.cjs"));
const T = B.TOOLBOX;

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const GATE = path.join(CRATE, "gate", "plugins-ai.cjs");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-plugin-acts.json");
const COPY = process.env.WO_PLUGIN_ACTS_COPY || path.join(HARNESS, "tests", "parity", "plugin-acts-results.json");
const SKIP_BUILD = process.env.WO_PLUGIN_ACTS_SKIP_BUILD === "1";
const ONLY = (process.env.WO_PLUGIN_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const PINNED_PORT = parseInt(process.env.WO_PLUGIN_ACTS_PORT || "0", 10);
const PROBE_TAG = "wo-plugin-ai probe";
const SAVE_PREFIX = "plugin-acts-";
const VIEWPORT = { width: 2400, height: 1400 }; // the census's width: the whole tab bar visible
const sleep = T.sleep;
const pageErrors = [];

// ── the AI gateway (the wire gate's contract: the docserver's /ai/generate — text prompts
//    to the text model, an `image` body to the vision model; wrapped in {markdown}) ────────
const LITELLM_BASE = (process.env.LITELLM_BASE || "http://127.0.0.1:4000/v1").replace(/\/?$/, "");
const LITELLM_KEY = process.env.LITELLM_API_KEY || "";
const TEXT_MODEL = process.env.GATE_AI_MODEL || "glm-5.3-flash";
const VISION_MODEL = process.env.GATE_VISION_MODEL || "glm-4.6V";
const AI_TIMEOUT_MS = 60000; // the plugins' own honest "… failed —" lands when this bursts

// The OCR seed: a real rendered PNG (PIL, /usr/bin/python3) — the vision model must READ it;
// the recognised marker's digits are what the verdict greps in the model (effect shape).
const OCR_TEXT = "WO-OCR-2026";
function renderOcrPng() {
  const script = `
import base64, sys
from PIL import Image, ImageDraw, ImageFont
img = Image.new("RGB", (560, 140), "white")
d = ImageDraw.Draw(img)
try:
    import glob
    cands = sorted(glob.glob("/usr/share/fonts/**/DejaVuSans-Bold.ttf", recursive=True)) or \\
            sorted(glob.glob("/usr/share/fonts/**/*Sans*Bold*.ttf", recursive=True))
    font = ImageFont.truetype(cands[0], 64) if cands else ImageFont.load_default(size=64)
except Exception:
    font = ImageFont.load_default(size=64)
d.text((30, 30), ${JSON.stringify(OCR_TEXT)}, fill="black", font=font)
import io
b = io.BytesIO(); img.save(b, "PNG")
sys.stdout.write(base64.b64encode(b.getvalue()).decode())
`;
  return execFileSync("/usr/bin/python3", ["-c", script], { encoding: "utf8" }).trim();
}

const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".wasm": "application/wasm", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".map": "application/json", ".txt": "text/plain", ".xml": "application/xml",
  ".ttf": "font/ttf", ".woff": "font/woff", ".woff2": "font/woff2", ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

// dist/ static + POST /ai/generate PROXIED to the real litellm gateway (the wire gate's
// server, verbatim contract). A gateway failure surfaces as the app's honest "… failed —"
// status — the row records it and defers with the named gap; never a fake pass.
function startServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const url = (req.url || "/").split("?")[0];
      if (req.method === "POST" && url === "/ai/generate") {
        let body = "";
        req.on("data", (c) => { body += c; if (body.length > 30e6) req.destroy(); });
        req.on("end", async () => {
          let parsed = {};
          try { parsed = JSON.parse(body || "{}"); } catch { /* honest 400 below */ }
          const prompt = typeof parsed.prompt === "string" ? parsed.prompt : "";
          const image = typeof parsed.image === "string" && parsed.image.trim() ? parsed.image : null;
          if (!prompt) {
            res.writeHead(400, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ error: "expected {prompt, format:\"markdown\"[, image]}" }));
          }
          const model = image ? VISION_MODEL : TEXT_MODEL;
          const message = image
            ? { role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: image } }] }
            : { role: "user", content: prompt };
          const payload = JSON.stringify({
            model, max_tokens: 2048,
            messages: [
              { role: "system", content: "You are a document assistant. Answer with markdown only, no preamble." },
              message,
            ],
          });
          let upstream;
          try {
            upstream = await new Promise((ok, bad) => {
              const u = new URL(LITELLM_BASE + "/chat/completions");
              const rq = http.request(u, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Content-Length": Buffer.byteLength(payload),
                  ...(LITELLM_KEY ? { Authorization: "Bearer " + LITELLM_KEY } : {}),
                },
                timeout: AI_TIMEOUT_MS,
              }, (rs) => {
                let rb = "";
                rs.on("data", (c) => { rb += c; });
                rs.on("end", () => ok({ status: rs.statusCode, body: rb }));
              });
              rq.on("timeout", () => { rq.destroy(new Error("gateway timeout after " + AI_TIMEOUT_MS + " ms")); });
              rq.on("error", bad);
              rq.end(payload);
            });
          } catch (e) {
            res.writeHead(502, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ error: "gateway unreachable: " + String(e).slice(0, 200) }));
          }
          if (upstream.status !== 200) {
            res.writeHead(502, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ error: "gateway " + upstream.status + ": " + upstream.body.slice(0, 200) }));
          }
          let content = "";
          try { content = JSON.parse(upstream.body).choices[0].message.content || ""; } catch { /* empty below */ }
          if (!content.trim()) {
            res.writeHead(502, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ error: "gateway answered empty content" }));
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ status: "Success", model, format: "markdown", markdown: content }));
        });
        return;
      }
      if (url === "/favicon.ico") { res.writeHead(204); return res.end(); }
      let rel = url === "/" ? "/index.html" : decodeURIComponent(url);
      const file = path.join(DIST, path.normalize(rel).replace(/^(\.\.[/\\])+/, ""));
      if (!file.startsWith(DIST) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        return res.end("not found");
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    srv.on("error", reject);
    srv.listen(PINNED_PORT || 0, "127.0.0.1", () => resolve({ srv, port: srv.address().port }));
  });
}

// ── the X5-WIRE facts (never hand-asserted): HEAD must CARRY the wire ────────────────────
const wireFacts = () => {
  const facts = { gate: path.relative(REPO, GATE), commits: [], headHasGate: false, main: "", fetch: "", note: "" };
  try { execFileSync("git", ["fetch", "origin"], { cwd: REPO, stdio: "pipe", timeout: 120000 }); facts.fetch = "origin fetched"; }
  catch (e) { facts.fetch = "fetch failed (" + String(e.message || e).slice(0, 80) + ") — the walk proceeds on the local refs"; }
  try {
    facts.commits = execFileSync("git", ["log", "main..HEAD", "--oneline"], { cwd: REPO }).toString()
      .split("\n").filter((l) => /\bX5-WIRE\b/.test(l)).map((l) => l.trim());
    facts.headHasGate = !!execFileSync("git", ["ls-tree", "HEAD", "--name-only", path.relative(REPO, GATE)], { cwd: REPO }).toString().trim();
    facts.main = execFileSync("git", ["rev-parse", "main"], { cwd: REPO }).toString().trim();
    facts.mainMergedIntoHead = (() => { try { execFileSync("git", ["merge-base", "--is-ancestor", "main", "HEAD"], { cwd: REPO }); return true; } catch (e) { return false; } })();
  } catch (e) { facts.note = "git main..HEAD failed: " + e.message; }
  return facts;
};

(async () => {
  // ── 1. the wire facts (refuse loudly when HEAD does not carry X5-WIRE) ─────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = Number(execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim());
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { /* not a repo */ }
  const wire = wireFacts();
  if (!wire.commits.length || !wire.headHasGate) {
    console.error("plugin-acts: REFUSING — HEAD " + head.slice(0, 9) + " does not carry X5-WIRE (commits " + wire.commits.length + ", gate at HEAD " + wire.headHasGate + (wire.note ? "; " + wire.note : "") + "). The merged dist is not this build's subject.");
    process.exit(1);
  }
  console.log("plugin-acts: X5-WIRE commits " + JSON.stringify(wire.commits.map((c) => c.slice(0, 9))) + "; gate at HEAD " + wire.headHasGate + "; main " + (wire.mainMergedIntoHead ? "merged into HEAD" : "NOT merged (" + wire.main.slice(0, 9) + ")") + "; " + wire.fetch);

  // ── 2. the LOCAL build (never prod) — under flock /tmp/wo-trunk.lock when we build ─────
  let build = { skipped: SKIP_BUILD, head, harnessHead, main: wire.main, mainMergedIntoHead: wire.mainMergedIntoHead };
  if (!SKIP_BUILD) {
    console.log("plugin-acts: trunk build --release (flock /tmp/wo-trunk.lock) in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    const buildEnv = { ...process.env, RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup", CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo" };
    execFileSync("flock", ["/tmp/wo-trunk.lock", "trunk", "build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 3600000, env: buildEnv });
    build.ok = true;
  }
  const wasmFile = fs.readdirSync(DIST).find((f) => f.endsWith("_bg.wasm"));
  const jsFile = fs.readdirSync(DIST).find((f) => f.endsWith(".js") && !f.endsWith(".config.js"));
  const wasmBytes = fs.statSync(path.join(DIST, wasmFile)).size;
  const jsBytes = fs.statSync(path.join(DIST, jsFile)).size;
  const distMtime = Math.floor(fs.statSync(path.join(DIST, wasmFile)).mtimeMs / 1000);
  // positive lane checks on the BUILT bundle: the wire's plugin ids + the save seam must be IN it
  const jsText = fs.readFileSync(path.join(DIST, jsFile), "utf8");
  const bundleCarries = {
    translator: jsText.includes("translator-run"),
    thesaurus: jsText.includes("thesaurus-run"),
    ocr: jsText.includes("ocr-run"),
    pluginManager: jsText.includes("plugin-manager"),
    aiRoute: jsText.includes("/ai/generate"),
    serialize_document: jsText.includes("serialize_document"),
  };
  build = { ...build, wasm: wasmFile, wasmBytes, js: jsFile, jsBytes, bundleCarries,
    distMtime: new Date(distMtime * 1000).toISOString(),
    headCommitTime: new Date(headTime * 1000).toISOString(),
    distNewerThanHead: distMtime > headTime };
  if (!build.distNewerThanHead) {
    console.error("plugin-acts: REFUSING — dist/ (" + build.distMtime + ") does not POSTDATE the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (flock /tmp/wo-trunk.lock trunk build --release) and re-run.");
    process.exit(1);
  }

  // ── 3. serve dist/ + the /ai/generate proxy (killed before we return) ──────────────────
  const { srv, port } = await startServer();
  const BASE = "http://127.0.0.1:" + port + "/";
  console.log("plugin-acts: serving " + DIST + " at " + BASE + " — AI " + LITELLM_BASE + " (text " + TEXT_MODEL + ", vision " + VISION_MODEL + "; dist " + build.distMtime + " > HEAD " + build.headCommitTime + ")");
  const ocrDataUrl = "data:image/png;base64," + renderOcrPng();

  let browser;
  try {
    const { chromium } = require("playwright");
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
    page.on("console", (m) => m.type() === "error" && pageErrors.push(m.text().slice(0, 160)));
    B.setPage(page);

    // ── reads + gestures (the house lane's; every callback takes its arguments) ──────────
    const modelJson = async () => JSON.parse(await page.evaluate(() => (window.woProbe ? window.woProbe("model") : "null")));
    const modelStr = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
    const status = () => page.evaluate(() => (document.getElementById("status") || {}).textContent || "");
    const settle = async () => {
      let s = await status();
      for (let i = 0; i < 10; i++) { await sleep(250); const s2 = await status(); if (s2 === s) return s; s = s2; }
      return s;
    };
    const waitReady = () => page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 45000 });
    const bindingsUrl = "/" + jsFile;
    // THE BOOT (the wire gate's): #status ^(ready|engine) → woSetEditMode(true) → the
    // '.page canvas' click 120,220 — focus seeded before any affordance.
    const boot = async (url) => {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitReady();
      await page.evaluate(() => window.woSetEditMode(true));
      await sleep(500);
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(300);
    };
    const typeText = async (text) => {
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(200);
      await page.keyboard.type(text, { delay: 3 });
      await sleep(400);
    };
    const ensureTab = async (tab) => {
      const cur = await page.evaluate(() => (document.querySelector("section[role=tabpanel]") || {}).getAttribute("data-tab") || "");
      if (cur !== tab) { await page.locator("#tab-" + tab).click(); await sleep(400); }
      return cur;
    };
    // THE SAVE — the app's OWN serialize_document, the live handle DISCOVERED by
    // dump_model(h) === woProbe('model') over 1000..1200 (never assumed). The browser
    // callbacks take EVERYTHING as arguments — no node-only identifiers in the page.
    const saveTo = async (name) => {
      const hd = await page.evaluate(async (url) => {
        const live = window.woProbe ? window.woProbe("model") : null;
        const m = await import(url);
        if (typeof m.serialize_document !== "function" || typeof m.dump_model !== "function")
          return { error: "bindings missing serialize_document/dump_model (exports " + Object.keys(m).length + ")" };
        for (let h = 1000; h < 1200; h++) {
          try { if (m.dump_model(h) === live) return { handle: h, exports: Object.keys(m).length }; } catch (e) { /* not the live handle */ }
        }
        return { error: "no live handle matched woProbe('model')" };
      }, bindingsUrl);
      if (hd.error) throw new Error("handle discovery: " + hd.error);
      const sb = await page.evaluate(async ({ url, h }) => {
        const m = await import(url);
        const t0 = performance.now();
        const bytes = m.serialize_document(h);
        const ms = Math.round(performance.now() - t0);
        const b = new Uint8Array(bytes);
        let s = "";
        for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        return { b64: btoa(s), ms, n: b.length };
      }, { url: bindingsUrl, h: hd.handle });
      const bytes = Buffer.from(sb.b64, "base64");
      if (bytes.length !== sb.n || bytes.length < 100) throw new Error("save produced " + sb.n + " bytes");
      fs.writeFileSync(path.join(DIST, name), bytes);
      return { name, bytes, ms: sb.ms, handle: hd.handle, zipMagic: bytes.subarray(0, 4).toString("latin1") === "PK\x03\x04" };
    };
    // The AI wait: the immediate line says "request sent" and never quotes; the FINAL answer
    // (applied-and-quoted, or the honest failure) replaces it. Bounded, gateway-local.
    const waitAiFinal = async () => {
      const t0 = Date.now();
      let s = await status();
      let stable = 0;
      while (Date.now() - t0 < AI_TIMEOUT_MS + 15000) {
        await sleep(500);
        const s2 = await status();
        if (s2 === s) stable++; else stable = 0;
        s = s2;
        if (!s.includes("request sent") && stable >= 1) return s;
      }
      return s;
    };
    const textOf = (m) => (m.blocks || [])
      .map((b) => ((b.runs || []).map((r) => r.text || "").join("") || (b.rows ? "<table>" : "")))
      .join("\n");
    const squash = (t) => (t || "").replace(/\s+/g, " ").trim();
    // The bold profile: every run's bold flag (the control's effect shape — plain runs only;
    // the typed seed carries no zero-width marker runs, so no normalization applies).
    const boldProfile = (m) => JSON.stringify(((m || {}).blocks || []).map((b) => ((b.runs || []).map((r) => !!r.bold))));

    const results = {};
    const meta = [];
    const cut = (v, n) => String(v === undefined ? "" : v).slice(0, n || 900);
    const entry = (o) => ({ via: PROBE_TAG, ...o });
    const laneWords = (sv, sReload) => "THEN the house save lane (the app's OWN serialize_document: live handle " + sv.handle + " discovered by dump_model(h) === woProbe('model') over 1000..1200; " + sv.ms + " ms; " + sv.bytes.length + " B, sha " + T.sha256(sv.bytes) + ", zip magic=" + sv.zipMagic + ") → REBOOT ?doc=" + sv.name + " through the app's own parse leg (status '" + cut(sReload, 60) + "')";

    // ═══ the manager dialog listing — the registry's honesty (quoted ≥2 live) ═════════════
    const walkManager = async () => {
      await boot(BASE);
      await ensureTab("plugins");
      await page.locator("#plugin-manager").click();
      await sleep(400);
      const mgr = await page.evaluate(() => {
        const panel = document.getElementById("ops-plugins");
        const rows = [...((panel || {}).querySelectorAll(".pl-row") || [])];
        return {
          visible: !!(panel && panel.offsetParent !== null),
          title: ((panel || {}).querySelector(".pl-title") || {}).textContent || "",
          meta: ((panel || {}).querySelector(".pl-meta") || {}).textContent || "",
          rows: rows.length,
          live: rows.filter((r) => r.querySelector(".pl-status.live")).map((r) => ((r.querySelector("span") || {}).textContent || "")),
          unavailable: rows.filter((r) => r.querySelector(".pl-status.unavailable")).length,
        };
      });
      const ok = mgr.visible && mgr.rows >= 12 && mgr.live.length >= 2 && mgr.unavailable >= 1;
      const evidence = PROBE_TAG + ": the PLUGINS tab's manager dialog (#plugin-manager) — the registry lists " + mgr.rows + " plugin rows" + (mgr.title ? " (title '" + cut(mgr.title, 60) + "'" + (mgr.meta ? ", meta '" + cut(mgr.meta, 80) + "'" : "") + ")" : "") + "; the WIRED plugins show ready/live: [" + mgr.live.join(", ") + "] (" + mgr.live.length + " live ≥ 2), the unwired stay 'unavailable' (" + mgr.unavailable + " rows) — the manager's live status is the honest registry, quoted verbatim off the dialog DOM.";
      return entry({
        verdict: ok ? "acts" : "defer",
        manager: mgr,
        namedGap: ok ? undefined : "the manager did not list ≥2 live plugins off the registry (visible=" + mgr.visible + ", rows=" + mgr.rows + ", live=" + mgr.live.length + ", unavailable=" + mgr.unavailable + ")",
        status: { post: await settle() },
        evidence: cut(evidence, 1600),
      });
    };

    // ═══ the bold control — the lane's frame (MUST persist) ═══════════════════════════════
    const walkBold = async () => {
      await boot(BASE);
      const seedText = "The bold control seed text lives here.";
      await typeText(seedText);
      await page.keyboard.press("Control+a"); await sleep(250);
      const mSeed = await modelStr();
      const pSeed = await modelJson();
      await page.keyboard.press("Control+b"); await sleep(450);
      const stPost = await settle();
      const mPost = await modelStr();
      const pPost = await modelJson();
      const boldSeed = boldProfile(pSeed), boldPost = boldProfile(pPost);
      const mutated = mPost !== mSeed && boldPost !== boldSeed && boldPost.includes("true");
      const sv = await saveTo(SAVE_PREFIX + "control-bold.docx");
      await boot(BASE + "?doc=" + sv.name);
      const stReload = await settle();
      const mReload = await modelStr();
      const pReload = await modelJson();
      const boldReload = boldProfile(pReload);
      const persists = mutated && boldReload === boldPost;
      const evidence = PROBE_TAG + ": the CONTROL — typed '" + cut(seedText, 50) + "', Ctrl+A selected all, key Control+b — status '" + cut(stPost, 80) + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; the bold profile flipped: " + cut(boldSeed, 60) + " → " + cut(boldPost, 60) + " — bold rides the run's rPr); " + laneWords(sv, stReload) + ": the rebooted model's bold profile re-reads " + (boldReload === boldPost ? "EQUAL (" + cut(boldReload, 60) + ") — the docx HOLDS the bold, the round-trip SURVIVES. The lane's frame: a plain text mutation persists, so every 'defer' below is the PLUGIN's gap, not the lane's." : "DIFFERENT (" + cut(boldReload, 60) + ") — THE LANE'S FRAME IS BROKEN; read every verdict with this in mind.");
      return entry({
        verdict: persists ? "persists" : "defer",
        mutated, bold: { seed: boldSeed, post: boldPost, reload: boldReload, equal: boldReload === boldPost },
        modelBytes: { baseline: mSeed.length, postOp: mPost.length, postReboot: mReload.length },
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: T.sha256(sv.bytes), ms: sv.ms, handle: sv.handle, zipMagic: sv.zipMagic },
        status: { post: stPost, reload: stReload },
        namedGap: persists ? undefined : "the bold control did not survive its own round-trip — the lane's frame is broken",
        evidence: cut(evidence, 2000),
      });
    };

    // ═══ translator: the selection translates and REPLACES the selection ══════════════════
    const walkTranslator = async () => {
      await boot(BASE);
      const seed = "Der schnelle braune Fuchs springt über den faulen Hund.";
      await typeText(seed);
      await page.keyboard.press("Control+a"); await sleep(300);
      const before = squash(textOf(await modelJson()));
      await ensureTab("plugins");
      await page.locator("#translator").click(); await sleep(300);
      if (!(await page.locator("#translator-run").isVisible().catch(() => false)))
        throw new Error("translator: the panel run button never mounted");
      await page.locator("#translator-run").click();
      const st = await waitAiFinal();
      const okSt = st.startsWith("translator ok");
      const result = squash((st.match(/the selection is now: "([^"]+)"/) || [])[1] || "");
      const after = squash(textOf(await modelJson()));
      const changed = after !== before && after.length > 0;
      const seedGone = !after.includes("springt") && !after.includes("Fuchs");
      const acted = okSt && changed && seedGone;
      if (!acted) return entry({ verdict: "defer", acted: false, status: { post: st },
        namedGap: "the translator never produced its effect shape (status '" + cut(st, 120) + "'; model before '" + cut(before, 80) + "' → after '" + cut(after, 80) + "') — " + (okSt ? "the answered selection did not replace the seed" : "the AI route answered honestly failed (the gateway leg)") ,
        evidence: cut(PROBE_TAG + ": typed the German seed '" + cut(seed, 60) + "', Ctrl+A, click #translator → #translator-run — status '" + cut(st, 160) + "'; model before '" + cut(before, 90) + "' → after '" + cut(after, 90) + "' — the effect shape did NOT land; the row defers with the named gap (never a fake pass).", 1600) });
      const sv = await saveTo(SAVE_PREFIX + "translator.docx");
      await boot(BASE + "?doc=" + sv.name);
      const stReload = await settle();
      const reloaded = squash(textOf(await modelJson()));
      const survives = result ? reloaded.includes(result) : false;
      const evidence = PROBE_TAG + ": typed the German seed '" + cut(seed, 60) + "', Ctrl+A selected it, click #translator → the panel's #translator-run — status '" + cut(st, 140) + "' — the live model MUTATED (" + before.length + " → " + after.length + " chars): the seed's words GONE (no 'springt', no 'Fuchs'), the answered English present: '" + cut(after, 120) + "' — effect shape, never exact strings: the AI varies); " + laneWords(sv, stReload) + ": the rebooted document reads '" + cut(reloaded, 120) + "' — the translated selection " + (survives ? "IS present after the reboot (quoted above): the AI's answer is document text and the docx HOLDS it. PERSISTS." : "is NOT in the rebooted document — the answer dropped in the save.");
      return entry({ verdict: survives ? "persists" : "acts", acted: true, status: { post: st, reload: stReload },
        modelText: { before, after, reloaded }, saved: { name: sv.name, bytes: sv.bytes.length, sha256: T.sha256(sv.bytes), ms: sv.ms, handle: sv.handle, zipMagic: sv.zipMagic },
        namedGap: survives ? undefined : "the translator's answer did not survive the round-trip (wanted '" + cut(result, 60) + "', reboot read '" + cut(reloaded, 90) + "')",
        evidence: cut(evidence, 2400) });
    };
    // ═══ thesaurus: the word at the selection → synonyms → a pick replaces the word ═══════
    // ═══ thesaurus: the word at the selection → synonyms → a pick replaces the word ═══════
    const walkThesaurus = async () => {
      await boot(BASE);
      const seed = "The happy fox stays happy today.";
      await typeText(seed);
      const hd = await page.evaluate(async (url) => {
        const live = window.woProbe ? window.woProbe("model") : null;
        const m = await import(url);
        for (let h = 1000; h < 1200; h++) {
          try { if (m.dump_model(h) === live) return { handle: h }; } catch (e) { /* not live */ }
        }
        return { error: "no live handle matched woProbe('model')" };
      }, bindingsUrl);
      if (hd.error) throw new Error("thesaurus: " + hd.error);
      const sel = await page.evaluate(async ({ url, h }) => {
        const m = await import(url);
        const para = JSON.parse(window.woProbe("model")).blocks[0];
        const text = (para.runs || []).map((r) => r.text || "").join("");
        const i = text.indexOf("happy");
        if (i < 0) return { error: "the seed lost its word" };
        m.select_range(h, 0, i, i + "happy".length, "A4", "portrait", 90);
        return { i, text };
      }, { url: bindingsUrl, h: hd.handle });
      if (sel.error) throw new Error("thesaurus: " + sel.error);
      await sleep(300);
      const before = squash(textOf(await modelJson()));
      await ensureTab("plugins");
      await page.locator("#thesaurus").click(); await sleep(300);
      if (!(await page.locator("#thesaurus-run").isVisible().catch(() => false)))
        throw new Error("thesaurus: the panel run button never mounted");
      await page.locator("#thesaurus-run").click();
      const stFind = await waitAiFinal();
      const findOk = stFind.startsWith("thesaurus ok") && /synonyms for "happy"/.test(stFind);
      const chips = await page.evaluate(() => [...document.querySelectorAll("#ops-plugins .th-word")].map((b) => b.textContent.trim()));
      if (!findOk || !chips.length) return entry({ verdict: "defer", acted: false, status: { post: stFind },
        namedGap: "the thesaurus never rendered its synonyms list (status '" + cut(stFind, 140) + "'; chips " + chips.length + ") — the synonym-model leg answered honestly failed",
        evidence: cut(PROBE_TAG + ": typed '" + seed + "', the engine's own select_range over 'happy' (index " + sel.i + "), click #thesaurus → #thesaurus-run — status '" + cut(stFind, 160) + "'; chips: " + chips.slice(0, 6).join(", ") + " — no list to pick from; the row defers with the named gap.", 1600) });
      const pick = chips.find((w) => w.toLowerCase() !== "happy") || chips[0];
      await page.locator("#ops-plugins .th-word").first().click();
      const stApply = await waitAiFinal();
      const applyOk = stApply.startsWith("thesaurus ok") && stApply.includes("replaced");
      const after = squash(textOf(await modelJson()));
      const wordGone = !after.includes("happy");
      const synIn = after.includes(pick);
      const acted = applyOk && wordGone && synIn;
      if (!acted) return entry({ verdict: "defer", acted: false, status: { post: stApply },
        namedGap: "the thesaurus pick never replaced the word in the model (apply status '" + cut(stApply, 120) + "'; model '" + cut(after, 100) + "')",
        evidence: cut(PROBE_TAG + ": synonyms for 'happy' rendered " + chips.length + " chips [" + chips.slice(0, 6).join(", ") + "]; clicked '" + pick + "' — apply status '" + cut(stApply, 160) + "'; model '" + cut(after, 120) + "' — the replacement did not land; the row defers with the named gap.", 1600) });
      const sv = await saveTo(SAVE_PREFIX + "thesaurus.docx");
      await boot(BASE + "?doc=" + sv.name);
      const stReload = await settle();
      const reloaded = squash(textOf(await modelJson()));
      const survives = reloaded.includes(pick) && !reloaded.includes("happy");
      const evidence = PROBE_TAG + ": typed '" + seed + "', the engine's own select_range(handle " + hd.handle + ", 0, " + sel.i + ", " + (sel.i + 5) + ") over 'happy', click #thesaurus → #thesaurus-run — status '" + cut(stFind, 110) + "' — the synonyms rendered as " + chips.length + " chips [" + chips.slice(0, 5).join(", ") + "]; clicked the pick '" + pick + "' — apply status '" + cut(stApply, 110) + "' — the live model MUTATED (" + before.length + " → " + after.length + " chars): the seed word 'happy' GONE, the synonym '" + pick + "' present ('" + cut(after, 100) + "'); " + laneWords(sv, stReload) + ": the rebooted document reads '" + cut(reloaded, 110) + "' — " + (survives ? "the synonym IS there and 'happy' stays gone after the reboot: the applied pick is document text and the docx HOLDS it. PERSISTS." : "the applied state did NOT survive (pick present=" + reloaded.includes(pick) + ", happy gone=" + !reloaded.includes("happy") + ").");
      return entry({ verdict: survives ? "persists" : "acts", acted: true, status: { find: stFind, apply: stApply, reload: stReload },
        chips, pick, modelText: { before, after, reloaded }, saved: { name: sv.name, bytes: sv.bytes.length, sha256: T.sha256(sv.bytes), ms: sv.ms, handle: sv.handle, zipMagic: sv.zipMagic },
        namedGap: survives ? undefined : "the applied synonym did not survive the round-trip (reboot read '" + cut(reloaded, 100) + "')",
        evidence: cut(evidence, 2400) });
    };

    // ═══ ocr: the image at the caret → the vision route → the text at the caret ═══════════
    const walkOcr = async () => {
      await boot(BASE);
      await typeText("figure: ");
      const hd = await page.evaluate(async (url) => {
        const live = window.woProbe ? window.woProbe("model") : null;
        const m = await import(url);
        for (let h = 1000; h < 1200; h++) {
          try { if (m.dump_model(h) === live) return { handle: h }; } catch (e) { /* not live */ }
        }
        return { error: "no live handle matched woProbe('model')" };
      }, bindingsUrl);
      if (hd.error) throw new Error("ocr: " + hd.error);
      const ins = await page.evaluate(async ({ url, h, dataUrl }) => {
        const m = await import(url);
        try { m.apply_structure_op_with_value(h, "insert-image", dataUrl, "A4", "portrait", 90); return { ok: true }; }
        catch (e) { return { error: String(e) }; }
      }, { url: bindingsUrl, h: hd.handle, dataUrl: ocrDataUrl });
      if (ins.error) throw new Error("ocr seed: " + ins.error);
      await sleep(500);
      const seededImg = await page.evaluate(() => JSON.parse(window.woProbe("model")).blocks.some((b) => b.image || b.kind === "image" || b.type === "image"));
      const before = squash(textOf(await modelJson()));
      await ensureTab("plugins");
      await page.locator("#ocr").click(); await sleep(300);
      if (!(await page.locator("#ocr-run").isVisible().catch(() => false)))
        throw new Error("ocr: the panel run button never mounted");
      await page.locator("#ocr-run").click();
      const st = await waitAiFinal();
      const okSt = st.startsWith("ocr ok");
      const after = squash(textOf(await modelJson()));
      const marker = /2026/.test(after) || /WO[\s-]?OCR/i.test(after);
      const acted = okSt && marker;
      if (!acted) return entry({ verdict: "defer", acted: false, seededImage: seededImg, status: { post: st },
        namedGap: "the vision route never answered its effect shape (seed image in model=" + seededImg + "; status '" + cut(st, 140) + "'; model '" + cut(after, 100) + "') — the ocr plugin defers with the named gap (vision model unreachable or the read failed)",
        evidence: cut(PROBE_TAG + ": typed 'figure: ', the app's OWN apply_structure_op_with_value(handle " + hd.handle + ", 'insert-image', <" + OCR_TEXT + " PNG data-url>) seeded the picture (in model=" + seededImg + "), click #ocr → #ocr-run — status '" + cut(st, 160) + "'; model '" + cut(after, 110) + "' — the recognised marker never landed; the row defers with the named gap.", 1600) });
      const sv = await saveTo(SAVE_PREFIX + "ocr.docx");
      await boot(BASE + "?doc=" + sv.name);
      const stReload = await settle();
      const reloaded = squash(textOf(await modelJson()));
      const survives = /2026/.test(reloaded) || /WO[\s-]?OCR/i.test(reloaded);
      const evidence = PROBE_TAG + ": typed 'figure: ', the app's OWN apply_structure_op_with_value(handle " + hd.handle + ", 'insert-image', <" + OCR_TEXT + " PNG data-url>) seeded the picture (in model=" + seededImg + "), click #ocr → the panel's #ocr-run — status '" + cut(st, 130) + "' — the live model MUTATED (" + before.length + " → " + after.length + " chars): the recognised marker present ('" + cut(after, 120) + "' — effect shape: the digits/marker the vision model READ off the image, never exact strings); " + laneWords(sv, stReload) + ": the rebooted document reads '" + cut(reloaded, 120) + "' — " + (survives ? "the recognised text IS in the rebooted document (and the image travels with the docx): PERSISTS." : "the recognised text did NOT survive the round-trip.");
      return entry({ verdict: survives ? "persists" : "acts", acted: true, seededImage: seededImg, status: { post: st, reload: stReload },
        modelText: { before, after, reloaded }, saved: { name: sv.name, bytes: sv.bytes.length, sha256: T.sha256(sv.bytes), ms: sv.ms, handle: sv.handle, zipMagic: sv.zipMagic },
        namedGap: survives ? undefined : "the recognised text did not survive the round-trip (reboot read '" + cut(reloaded, 110) + "')",
        evidence: cut(evidence, 2400) });
    };

    // ═══ the unwired external-surface plugins — the honest DEFER rows (the gap NAMED) ═════
    const walkUnwired = async (id, name, gap) => {
      await boot(BASE);
      await ensureTab("plugins");
      await page.locator("#" + id).click(); await sleep(450);
      const st = await settle();
      const mBefore = await modelStr();
      await sleep(200);
      const mAfter = await modelStr();
      const evidence = PROBE_TAG + ": click #" + id + " on the PLUGINS tab — status '" + cut(st, 160) + "' — the panel answers (" + (mBefore === mAfter ? "the document model untouched, " : "the document model ") + mAfter.length + " B) — " + gap + " This row is the honest DEFER: the affordance and the panel are real (X1's census proved the open), the SERVICE behind it is not wired on this build — named gap, never a fake pass.";
      return entry({ verdict: "defer", namedGap: gap, modelBytes: { before: mBefore.length, after: mAfter.length }, status: { post: st }, evidence: cut(evidence, 1600) });
    };

    // ── the rows (the walk order: the frame, the manager, the live three, the defers) ─────
    const WALKS = [
      { key: "control.bold-ctrl-b", fn: walkBold },
      { key: "plugins.plugin-manager", fn: walkManager },
      { key: "plugins.translator", fn: walkTranslator },
      { key: "review.thesaurus", fn: walkThesaurus },
      { key: "plugins.ocr", fn: walkOcr },
      { key: "plugins.youtube", fn: () => walkUnwired("youtube", "YouTube", "the embed clip surface — embedding needs the external video service + a clip surface the engine does not model (read-only preview at best).") },
      { key: "plugins.zotero", fn: () => walkUnwired("zotero", "Zotero", "the citation service — Zotero's library API + auth are external and no citation store is wired.") },
      { key: "plugins.mendeley", fn: () => walkUnwired("mendeley", "Mendeley", "the reference service — Mendeley's cloud library API + auth are external and no reference store is wired.") },
      { key: "plugins.speech-input", fn: () => walkUnwired("speech-input", "Dictate", "the mic/ASR surface — dictation needs a speech recognizer no gateway leg carries.") },
      { key: "plugins.background-plugins", fn: () => walkUnwired("background-plugins", "Background Plugins", "a plugin RUNTIME beyond single AI calls — no background add-in service is wired.") },
    ];
    for (const row of WALKS.filter((r) => !ONLY.length || ONLY.includes(r.key))) {
      const t0 = Date.now();
      let e;
      try { e = await row.fn(); }
      catch (err) {
        try { await boot(BASE); e = await row.fn(); }
        catch (err2) {
          e = entry({ verdict: "defer", register: "probe error (no verdict claimed)", namedGap: "the probe THREW twice for " + row.key + ": " + cut(err2, 200),
            evidence: cut(PROBE_TAG + ": the probe THREW twice for " + row.key + " — " + cut(err2, 240) + " (nothing measured beyond the throw; no verdict is claimed from it)", 900) });
        }
      }
      results[row.key] = e;
      meta.push({ row: row.key, verdict: e.verdict, acted: e.acted, ms: Date.now() - t0 });
      console.log("plugin-acts: [" + meta.length + "/" + WALKS.length + "] " + row.key.padEnd(28) + " " + String(e.verdict).padEnd(8) + " (" + Math.round((Date.now() - t0) / 1000) + " s)  '" + cut((e.status || {}).post || (e.status || {}).find || "", 70) + "'");
    }

    // ── the final verified reload of the bare boot ────────────────────────────────────────
    await boot(BASE);
    const finalStatus = await settle();

    await browser.close();

    // ── the artifact (the control first — the lane's frame leads the register) ────────────
    const carried = [];
    if (ONLY.length) {
      try {
        const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
        for (const [k, v] of Object.entries((prior && prior.results) || {})) {
          if (!String(v.via || "").includes(PROBE_TAG) || k in results) continue;
          results[k] = { ...v, carried: prior.pluginActsProbe && prior.pluginActsProbe.at };
          carried.push(k);
        }
      } catch (e) { /* no prior artifact */ }
    }
    const ordered = {};
    for (const k of ["control.bold-ctrl-b", "plugins.translator", "review.thesaurus", "plugins.ocr", "plugins.plugin-manager", "plugins.youtube", "plugins.zotero", "plugins.mendeley", "plugins.speech-input", "plugins.background-plugins"]) if (k in results) ordered[k] = results[k];
    for (const k of Object.keys(results)) if (!(k in ordered)) ordered[k] = results[k];
    for (const k of Object.keys(results)) delete results[k];
    Object.assign(results, ordered);

    const tagged = Object.entries(results).filter(([, v]) => String(v.via || "").includes(PROBE_TAG));
    const byVerdict = {};
    for (const [, v] of tagged) byVerdict[v.verdict] = (byVerdict[v.verdict] || 0) + 1;
    const liveRows = tagged.filter(([k, v]) => v.verdict === "persists" && !k.toLowerCase().startsWith("control")).map(([k]) => k);
    const bold = results["control.bold-ctrl-b"] || {};
    const mgrRow = results["plugins.plugin-manager"] || {};
    if (bold.verdict !== "persists") console.error("plugin-acts: WARNING — the bold control did NOT persist (verdict " + bold.verdict + "): the lane's frame is broken, read every verdict with this in mind");
    if (liveRows.length < 2) console.error("plugin-acts: WARNING — only " + liveRows.length + " live plugin(s) persist end-to-end (the floor is 2): " + JSON.stringify(liveRows));
    const livePlugins = ((mgrRow.manager || {}).live || []);
    const artifact = {
      probe: "census/census/census-plugin-acts.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      results,
      pluginActsProbe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        heads: { serverHead: head, serverMain: wire.main, mainMergedIntoHead: wire.mainMergedIntoHead, harnessHead },
        wire: { gate: wire.gate, commits: wire.commits, headHasGate: wire.headHasGate, fetch: wire.fetch, note: wire.note,
          role: "X5-WIRE made translator + thesaurus + ocr real through the wired /ai/generate route (gate/plugins-ai.cjs is the wire's floor) — this walk is the HARNESS-side provenance on the merged dist" },
        build,
        distMtime: build.distMtime,
        ai: { litellmBase: LITELLM_BASE, textModel: TEXT_MODEL, visionModel: VISION_MODEL, keyPresent: !!LITELLM_KEY,
          contract: "the same-origin /ai/generate (the docserver's): {prompt, format:'markdown'[, image]} → {markdown}; text prompts ride " + TEXT_MODEL + ", an image body rides " + VISION_MODEL,
          honesty: "the AI is non-deterministic — every verdict asserts the EFFECT SHAPE (the seed gone / the answered text present / the recognised marker present), never exact answer strings" },
        rows: meta,
        verdicts: byVerdict,
        livePlugins,
        livePluginRows: liveRows,
        controls: { "control.bold-ctrl-b": { verdict: bold.verdict, frame: "Ctrl+B on seeded+selected text MUST persist — the docx carries bold (the lane's frame); it is the FIRST control row so the gate's ctrl[0] read lands on it" } },
        saveLane: {
          seam: "SAVE = bindings.serialize_document(<live handle>) — the app's OWN exported engine binding (the exact wasm export Doc::to_docx runs for saveFileDocx) → the bytes written to dist/plugin-acts-<row>.docx → REBOOT = the app boots ?doc=<saved> through its own ?doc= path (the parse leg)",
          bindingsUrl,
          handleDiscovery: "dump_model(h) === woProbe('model') over h=1000..1200 (the live handle, never assumed); no node-only identifiers in the browser callbacks — every callback takes its arguments",
        },
        verdictRule: "persists = the plugin's affordance MUTATED the live model with the expected effect shape AND the mutation survives the save→reboot (quoted); acts = the surface answered with no round-trip claimed (the manager listing); defer = the honest no-service row with the gap NAMED (external surface / unwired leg / an AI route that honestly failed). The AI varies — the effect shape is the contract, never the exact answer.",
        finalReloadStatus: finalStatus,
        pageErrors: pageErrors.slice(0, 10),
        pageErrorsNote: pageErrors.length ? "the page errors this run recorded (verbatim, first 10)" : "none",
        only: ONLY,
        carried,
      },
    };
    artifact.pluginActsProbe.savedPackages = fs.readdirSync(DIST).filter((f) => f.startsWith(SAVE_PREFIX) && f.endsWith(".docx")).sort();
    const json = JSON.stringify(artifact, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    fs.mkdirSync(path.dirname(COPY), { recursive: true });
    fs.writeFileSync(COPY, json);
    console.log("plugin-acts: wrote " + OUT + " (" + JSON.stringify(byVerdict) + "; live persists " + liveRows.length + ": " + liveRows.join(", ") + "; manager live list " + JSON.stringify(livePlugins) + "; bold control " + bold.verdict + "; pageErrors " + pageErrors.length + ") + " + COPY + (carried.length ? " (carried " + carried.length + " prior entries)" : ""));
    let bad = 0;
    if (bold.verdict !== "persists") { console.error("plugin-acts: RED — the bold control did not persist"); bad = 1; }
    if (liveRows.length < 2) { console.error("plugin-acts: RED — fewer than 2 live plugins persist end-to-end"); bad = 1; }
    if (pageErrors.length) { console.error("plugin-acts: RED — " + pageErrors.length + " page error(s)"); bad = 1; }
    process.exitCode = bad;
  } finally {
    if (browser) await browser.close().catch(() => {});
    try { srv.close(); } catch (e) { /* gone */ }
  }
})().catch((e) => { console.error("PROBE CRASHED", e.stack || e.message); try { fs.appendFileSync("/tmp/x5-plugin-crash.txt", String(e.stack || e.message) + "\n"); } catch (e2) {} process.exit(2); });
