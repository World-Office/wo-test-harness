#!/usr/bin/env node
/**
 * census-dialog2-reprobe.cjs — X4-REPROBE: re-probe EXACTLY the dialogs X4-WIRE
 * depth-completed, on the merged dist. The X4-MEASURE verdicts
 * (census-dialog2-acts.json: 23 closable-now rows, each naming its field gap vs OO)
 * were measured on the PRE-wire build (server 39b8cfe9f); X4-WIRE closed the named gaps
 * of the closable dialogs whose model slot could take a field (fa1d3a44d merge). A fixed
 * row without a FRESH verdict on the merged dist must not claim the depth tier — this
 * probe is the LEDGER's provenance.
 *
 * THE COMPLETED-DIALOG LIST (never hand-written): parsed at run time from the WIRE's own
 *   gate $WO_SERVER_REPO/apps/web/apps/ribbon-leptos/gate/dialog-depth2.cjs — the gate's
 *   DEPTH-OK/SURVIVE-OK subjects (its `key:` entries minus the lane's control.* rows) —
 *   cross-checked against the WIRE's commit list (git log main..HEAD filtered to X4-WIRE)
 *   and `git ls-tree HEAD` for the gate itself. If the WIRE merged no rows the probe
 *   writes the honest empty state (completed: []) and exits 0.
 *
 * THE WALK (the gate's own lane, re-driven by the census): LOCAL dist rebuilt from the
 *   merged server HEAD (git fetch → HEAD verified to carry the WIRE → trunk build
 *   --release under flock /tmp/wo-trunk.lock unless WO_DIALOG2_REPROBE_SKIP_BUILD=1 →
 *   REFUSE unless the dist mtime POSTDATES the HEAD commit — a stale bundle can never
 *   pose as this build), serve dist/ on a picked port, then per completed dialog:
 *     boot ?doc=rich-fixture.docx (#status ^(ready|engine) → woSetEditMode(true) → the
 *     '.page canvas' click 120,220 — the gate's boot) → the dialog's OWN affordance →
 *     set the NEW field → Apply/OK → the QUOTED model effect (woProbe('model')
 *     before/after) → verdict depth-applies;
 *     PLUS (all six persist) the house save lane: import('/'+the dist .js) = the SAME
 *     cached trunk module index.html imports, the live handle DISCOVERED by
 *     dump_model(h) === woProbe('model') over 1000..1200, serialize_document(h) → the
 *     bytes land in dist/dialog2-reprobe-saved-<row>.docx (the saved part re-read off
 *     the bytes: word/document.xml / word/header1.xml / word/comments.xml) → reboot
 *     ?doc=<saved> through the app's own parse lane → the field SURVIVES → verdict
 *     persists. A depth-ok row whose reboot drops the field stays depth-applies with
 *     the drop quoted (and the run exits 1 — loudly).
 *
 * CONTROL (never counted): control.columns-dialog — a dialog the WIRE did NOT touch
 *   (its gap is still open), walked through the SAME depth+save/reboot lane and required
 *   to apply AND persist: the harness is not blind and the lane itself is proven before
 *   any completed-dialog verdict rests on it.
 *
 * THE VERDICT: depth-applies = the NEW field wrote its model slot (the quoted effect);
 *   persists = it ALSO re-reads equal off the rebooted model with the saved package
 *   carrying the markup (the quoted survival). Zero page errors tolerated.
 *
 * Env: WO_SERVER_REPO                 default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                            default census/census/census-dialog2-reprobe.json
 *      WO_DIALOG2_REPROBE_COPY        default tests/parity/dialog2-reprobe-results.json
 *      WO_DIALOG2_REPROBE_SKIP_BUILD  "1" reuses dist/ (refused when it predates HEAD)
 *      WO_DIALOG2_REPROBE_PORT        pin the static-serve port (default: a free one)
 *      WO_DIALOG2_REPROBE_ONLY        comma list of gate subjects (smoke runs; every
 *                                     other prior wo-dialog2 reprobe entry is carried)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules node census/census/census-dialog2-reprobe.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { inflateRawSync } = require("zlib");
const { execFileSync, spawn } = require("child_process");
const { createHash } = require("crypto");

const B = require(path.join(__dirname, "census-persist-acts.cjs"));
const T = B.TOOLBOX;
const sleep = T.sleep;

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const GATE = path.join(CRATE, "gate", "dialog-depth2.cjs");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-dialog2-reprobe.json");
const COPY = process.env.WO_DIALOG2_REPROBE_COPY || path.join(HARNESS, "tests", "parity", "dialog2-reprobe-results.json");
const SKIP_BUILD = process.env.WO_DIALOG2_REPROBE_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_DIALOG2_REPROBE_PORT || "0", 10);
const ONLY = (process.env.WO_DIALOG2_REPROBE_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const MEASURE_ART = path.join(__dirname, "census-dialog2-acts.json");
const PROBE_TAG = "wo-dialog2 reprobe";
const SAVE_PREFIX = "dialog2-reprobe-saved-";
const FIXTURE = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
const VIEWPORT = { width: 2400, height: 1400 }; // wide: the whole tab bar; panels stay clear
const pageErrors = [];
let page = null;

const cut = (v, n) => String(v === undefined || v === null ? "" : v).slice(0, n || 900);
const q = (v) => JSON.stringify(v === undefined ? null : v);
// the gate's own 260-char detail cap
const show = (v) => (String(v).length > 260 ? String(v).slice(0, 257) + "…" : String(v));

// ── the completed dialogs: from the WIRE's gate + commit list, at run time ──────────────
const wireFacts = () => {
  const facts = { gate: path.relative(REPO, GATE), subjects: [], commits: [], headHasGate: false, changedFiles: [], note: "" };
  let src = "";
  try { src = fs.readFileSync(GATE, "utf8"); } catch (e) { facts.note = "the WIRE's gate is unreadable: " + e.message; }
  if (src) {
    // the gate's subjects are its `key: '<dialog>'` entries; the lane's own control.*
    // results are excluded BY NAME (they prove the lane, not completed dialogs)
    facts.subjects = [...new Set([...src.matchAll(/\bkey:\s*['"]([a-z0-9.-]+)['"]/g)].map((m) => m[1]))]
      .filter((k) => !k.startsWith("control"));
  }
  try { execFileSync("git", ["fetch"], { cwd: REPO, stdio: "pipe", timeout: 120000 }); facts.fetched = true; }
  catch (e) { facts.fetched = false; facts.note = (facts.note ? facts.note + "; " : "") + "git fetch failed (offline?): " + String(e.message).slice(0, 120); }
  try {
    facts.commits = execFileSync("git", ["log", "main..HEAD", "--oneline"], { cwd: REPO }).toString()
      .split("\n").filter((l) => /\bX4-WIRE\b/i.test(l)).map((l) => l.trim());
    facts.headHasGate = !!execFileSync("git", ["ls-tree", "HEAD", "--name-only", path.relative(REPO, GATE)], { cwd: REPO }).toString().trim();
    facts.changedFiles = execFileSync("git", ["diff", "--name-only", "main", "HEAD"], { cwd: REPO }).toString().split("\n").filter(Boolean);
    facts.main = execFileSync("git", ["rev-parse", "main"], { cwd: REPO }).toString().trim();
  } catch (e) { facts.note = (facts.note ? facts.note + "; " : "") + "git main..HEAD failed: " + e.message; }
  return facts;
};

// the gate's subject → the ledger's dialog row (the fid the LEDGER merge keys on)
const SUBJECT_TO_ROW = {
  "margins": "dialog.margins-dialog.l4",
  "page-size": "dialog.page-size-dialog.l4",
  "paragraph-settings": "dialog.paragraph-settings-dialog.l4",
  "watermark": "dialog.watermark-dialog.l4",
  "text-to-table": "dialog.text-to-table-dialog.l4",
  "comment": "dialog.comment-dialog.l4",
};

// ── the saved package's part reader (the WIRE gate's minimal ZIP walk; stored AND
//    deflated — trunk-stored entries are deflated, a flat reader false-negatives) ────────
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
      return method === 0 ? raw.toString("utf8") : method === 8 ? inflateRawSync(raw).toString("utf8") : null;
    }
    p += 46 + nlen + xlen + clen;
  }
  return null;
}

// ── the dialog-walk DOM helpers (the gate's: the first VISIBLE twin of an id wins) ──────
const escId = (id) => id.replace(/^#/, "").replace(/(:|\.|\[|\]|\/|#)/g, "\\$1");
const visibleEl = async (sel) => {
  const loc = page.locator(sel);
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (await el.isVisible().catch(() => false)) return el;
  }
  return null;
};
const clickId = async (id) => {
  const el = await visibleEl("#" + escId(id));
  if (!el) return false;
  await el.click({ timeout: 4000 });
  return true;
};
const fillId = async (id, v) => {
  const el = await visibleEl("#" + escId(id));
  if (!el) return false;
  const tag = await el.evaluate((e) => e.tagName);
  if (!["INPUT", "TEXTAREA"].includes(tag)) return false;
  await el.fill(String(v), { timeout: 4000 });
  return true;
};
const selectId = async (id, v) => {
  const el = await visibleEl("#" + escId(id));
  if (!el) return false;
  await el.selectOption(String(v), { timeout: 4000 }); // fires BOTH input and change (leptos binds either)
  return true;
};
const checkId = async (id, on) => {
  const el = await visibleEl("#" + escId(id));
  if (!el) return false;
  if (on) await el.check({ timeout: 4000 }); else await el.uncheck({ timeout: 4000 });
  return true;
};
const waitReady = () => page.waitForFunction(() => {
  const s = document.getElementById("status");
  return s && /^(ready|engine)/.test(s.textContent);
}, { timeout: 45000 });
const bindingsUrl = () => "/" + fs.readdirSync(DIST).find((f) => f.endsWith(".js") && !f.endsWith(".config.js"));
const boot = async (url) => {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitReady();
  await page.evaluate(() => window.woSetEditMode(true));
  await sleep(500);
  await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
  await sleep(250);
  await T.settle();
};
const typeText = async (text) => {
  await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
  await sleep(200);
  await page.keyboard.type(text, { delay: 3 });
  await sleep(400);
};
// the geometry seed (the margins/size/columns dialogs refuse "the document has no page
// geometry" on the fixture): the engine's OWN export set_page_geometry_for_size on the
// LIVE handle (dump_model(h) === woProbe('model') — never an assumed handle)
const discoverHandle = () => page.evaluate(async (url) => {
  const live = window.woProbe ? window.woProbe("model") : null;
  const m = await import(url);
  if (typeof m.dump_model !== "function") return { error: "bindings missing dump_model" };
  for (let h = 1000; h < 1200; h++) {
    try { if (m.dump_model(h) === live) return { handle: h }; } catch (e) { /* not a live handle */ }
  }
  return { error: "no live handle matched woProbe('model')" };
}, bindingsUrl());
const seedGeometry = async (rec) => {
  const hd = await discoverHandle();
  if (hd.error) throw new Error("geometry seed: " + hd.error);
  await page.evaluate(async ({ url, h }) => {
    const m = await import(url);
    m.set_page_geometry_for_size(h, "A4", "portrait", 90);
  }, { url: bindingsUrl(), h: hd.handle });
  await sleep(400);
  if (rec) rec.acts.push("seeded A4/portrait/90pt (engine export set_page_geometry_for_size, live handle " + hd.handle + ")");
  return hd.handle;
};
const modelStr = async () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));

// ── THE SAVE (the house lane: the app's OWN serialize_document, handle discovered) ──────
const saveBytes = () => page.evaluate(async (url) => {
  const live = window.woProbe ? window.woProbe("model") : null;
  const m = await import(url);
  if (typeof m.serialize_document !== "function" || typeof m.dump_model !== "function")
    return { error: "bindings missing (exports " + Object.keys(m).length + ")" };
  let handle = -1;
  for (let h = 1000; h < 1200; h++) {
    try { if (m.dump_model(h) === live) { handle = h; break; } } catch (e) { /* not a live handle */ }
  }
  if (handle < 0) return { error: "no live handle matched woProbe('model')" };
  const t0 = performance.now();
  const bytes = m.serialize_document(handle);
  const ms = Math.round(performance.now() - t0);
  const b = new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return { b64: btoa(s), ms, n: b.length, handle };
}, bindingsUrl());
const saveTo = async (name) => {
  const pngBefore = await T.bitmap(0);
  const sb = await saveBytes();
  if (sb.error) throw new Error("save lane: " + sb.error);
  const bytes = Buffer.from(sb.b64, "base64");
  if (bytes.length !== sb.n || bytes.length < 100) throw new Error("save produced " + sb.n + " bytes");
  fs.writeFileSync(path.join(DIST, name), bytes);
  const seamIsRead = (await T.bitmap(0)) === pngBefore;
  let doc = "", header = "", comments = "";
  try { doc = zipEntry(bytes, "word/document.xml") || ""; } catch (e) { /* not a zip */ }
  try { header = zipEntry(bytes, "word/header1.xml") || ""; } catch (e) { /* no header part */ }
  try { comments = zipEntry(bytes, "word/comments.xml") || ""; } catch (e) { /* no comments part */ }
  const pkg = T.pkgFacts(bytes);
  return { name, bytes, ms: sb.ms || 0, handle: sb.handle, seamIsRead, zipMagic: bytes.subarray(0, 4).toString("latin1") === "PK\x03\x04",
    doc, header, comments, pkg, sha: T.sha256(bytes) };
};

// ── field-wise model readers (the gate's own — serde key order must never matter) ───────
const parse = (m) => { try { return JSON.parse(m); } catch (e) { return null; } };
const paraText = (b) => ((b || {}).runs || []).map((r) => r.text || "").join("");
const findPara = (m, needle) => (m.blocks || []).find((b) => paraText(b).includes(needle));
const findTable = (m) => (m.blocks || []).find((b) => Array.isArray(b.rows));
const stopOf = (t) => t && { pos: t.pos, kind: t.kind, leader: t.leader === undefined ? null : t.leader };
const stopsOf = (m, needle) => {
  const p = findPara(m, needle);
  const st = p && (p.properties || {}).tab_stops;
  return Array.isArray(st) ? st.map(stopOf) : null;
};
const findComment = (m, author, text) => (m.comments || []).find((c) => c.author === author && c.text === text) || null;

// ── THE WALK TABLE: the completed dialogs transcribed from the gate's own runs (open →
//    set the NEW field → Apply/OK → the quoted model effect), each with its survival read ─
const ACTS = {
  "margins": {
    gap: "no gutter field (vs OO margins dialog)",
    depth: async (rec) => {
      const h = await seedGeometry(rec);
      const m0 = parse(await modelStr());
      rec.acts.push("Layout tab; click #page-margins-dialog; fill #margins-gutter=1.5; click #dialog-ok");
      await T.ensureTab("layout");
      if (!(await clickId("page-margins-dialog"))) throw new Error("#page-margins-dialog not clicked");
      await sleep(600);
      if (!(await fillId("margins-gutter", "1.5"))) throw new Error("#margins-gutter not filled (the new field is missing)");
      await clickId("dialog-ok");
      await sleep(600);
      const st = await T.settle();
      const m1 = parse(await modelStr());
      const effect = 'w:gutter="850"';
      const ok = String(m1.raw_sect_pr || "").includes(effect) && !String(m0.raw_sect_pr || "").includes(effect);
      return { ok, effect, status: st.s, handle: h,
        detail: "model raw_sect_pr " + (ok ? "GAINED" : "LACKED") + " " + effect + " (before: " + show(String(m0.raw_sect_pr || "∅").slice(0, 120)) + ")" };
    },
    survive: async (saved) => {
      const m = parse(await modelStr());
      const sect = String(m.raw_sect_pr || "");
      const ok = sect.includes('w:gutter="850"');
      return { ok, detail: "reloaded model raw_sect_pr " + (ok ? "carries" : "LOST") + ' w:gutter="850" — saved doc ' + (saved.doc.includes('w:gutter="850"') ? "carries" : "LOST") + " it in word/document.xml" };
    },
  },
  "page-size": {
    gap: "no paper-source field (vs OO page-size dialog)",
    depth: async (rec) => {
      const h = await seedGeometry(rec);
      const m0 = parse(await modelStr());
      rec.acts.push("Layout tab; click #page-size-dialog; select #size-paper-source=3 (Middle tray); click #dialog-ok");
      await T.ensureTab("layout");
      if (!(await clickId("page-size-dialog"))) throw new Error("#page-size-dialog not clicked");
      await sleep(600);
      if (!(await selectId("size-paper-source", "3"))) throw new Error("#size-paper-source not set (the new field is missing)");
      await clickId("dialog-ok");
      await sleep(600);
      const st = await T.settle();
      const m1 = parse(await modelStr());
      const effect = '<w:paperSrc w:val="3"/>';
      const ok = String(m1.raw_sect_pr || "").includes(effect) && !String(m0.raw_sect_pr || "").includes("paperSrc");
      return { ok, effect, status: st.s, handle: h,
        detail: "model raw_sect_pr " + (ok ? "GAINED" : "LACKED") + " " + effect };
    },
    survive: async (saved) => {
      const m = parse(await modelStr());
      const sect = String(m.raw_sect_pr || "");
      const ok = sect.includes('<w:paperSrc w:val="3"/>');
      return { ok, detail: "reloaded model raw_sect_pr " + (ok ? "carries" : "LOST") + ' <w:paperSrc w:val="3"/>' };
    },
  },
  "paragraph-settings": {
    gap: "no Tabs page in the modal (vs OO paragraph advanced settings)",
    seed: "Tabs depth probe alpha",
    depth: async (rec) => {
      const seed = "Tabs depth probe alpha";
      await typeText(seed + " beta");
      const m0 = parse(await modelStr());
      rec.acts.push("typed '" + seed + " beta'; Home tab; click #para-settings; click the Tabs page #dialog-paragraph-tab-2; #para-tabs-pos=2cm #para-tabs-align=center #para-tabs-leader=dot; #para-tabs-set; click #dialog-ok");
      await T.ensureTab("home");
      if (!(await clickId("para-settings"))) throw new Error("#para-settings not clicked");
      await sleep(600);
      if (!(await clickId("dialog-paragraph-tab-2"))) throw new Error("#dialog-paragraph-tab-2 not clicked (no Tabs page)");
      await sleep(300);
      const pos = await fillId("para-tabs-pos", "2");
      await selectId("para-tabs-align", "center");
      await selectId("para-tabs-leader", "dot");
      await clickId("para-tabs-set");
      await sleep(300);
      await clickId("dialog-ok");
      await sleep(600);
      const st = await T.settle();
      if (!pos) throw new Error("#para-tabs-pos not filled (the Tabs page fields are missing)");
      const m1 = parse(await modelStr());
      const stops = stopsOf(m1, seed);
      const want = [{ pos: 1134, kind: "center", leader: "dot" }];
      const before = stopsOf(m0, seed) || [];
      const ok = JSON.stringify(stops || []) === JSON.stringify(want) && before.length === 0;
      return { ok, effect: q(stops || []), status: st.s,
        detail: "the seed paragraph's properties.tab_stops " + (ok ? "is now" : "is NOT") + " " + q(stops || []) + " (before: " + q(before) + ")" };
    },
    survive: async (saved, seed) => {
      const stops = stopsOf(parse(await modelStr()), seed);
      const ok = JSON.stringify(stops || []) === JSON.stringify([{ pos: 1134, kind: "center", leader: "dot" }]);
      return { ok, detail: "reloaded seed paragraph's properties.tab_stops " + (ok ? "carries" : "LOST") + " " + q(stops || []) + " — saved doc " + (saved.doc.includes("<w:tabs>") ? "carries" : "LOST") + " <w:tabs>" };
    },
  },
  "watermark": {
    gap: "no font/size/color fields on the watermark (vs OO watermark dialog)",
    depth: async (rec) => {
      await typeText("Watermark depth probe charlie");
      const m0 = parse(await modelStr());
      rec.acts.push("Layout tab; click #watermark; #headers-value='DRAFT PROBE X4'; the NEW look fields #watermark-font='Times New Roman' #watermark-size=90pt #watermark-color=7F7F7F; click #headers-apply");
      await T.ensureTab("layout");
      if (!(await clickId("watermark"))) throw new Error("#watermark not clicked");
      await sleep(600);
      if (!(await fillId("headers-value", "DRAFT PROBE X4"))) throw new Error("#headers-value not filled");
      const f = await fillId("watermark-font", "Times New Roman");
      await fillId("watermark-size", "90");
      await fillId("watermark-color", "7F7F7F");
      if (!f) throw new Error("#watermark-font not filled (the look fields are missing)");
      await clickId("headers-apply");
      await sleep(600);
      const st = await T.settle();
      const m1 = parse(await modelStr());
      const run = ((((m1 || {}).header || {}).blocks || [])[0] || {}).runs ? m1.header.blocks[0].runs[0] : null;
      const got = run ? { text: run.text, font: run.font, size: run.font_size, color: run.color } : null;
      const want = { text: "DRAFT PROBE X4", font: "Times New Roman", size: 180, color: "7F7F7F" };
      const ok = JSON.stringify(got) === JSON.stringify(want) && !((m0 || {}).header || {}).blocks;
      return { ok, effect: q(got), status: st.s,
        detail: "model header.blocks[0].runs[0] " + (ok ? "is now" : "is NOT") + " " + q(got) + " (the fixture booted with NO header part: " + (!(m0 || {}).header ? "confirmed" : "PRESENT?!") + ") — 90pt → 180 half-points" };
    },
    survive: async (saved) => {
      const m = parse(await modelStr());
      const run = ((((m || {}).header || {}).blocks || [])[0] || {}).runs ? m.header.blocks[0].runs[0] : null;
      const got = run ? { text: run.text, font: run.font, size: run.font_size, color: run.color } : null;
      const ok = JSON.stringify(got) === JSON.stringify({ text: "DRAFT PROBE X4", font: "Times New Roman", size: 180, color: "7F7F7F" });
      return { ok, detail: "reloaded model header.blocks[0].runs[0] " + (ok ? "carries" : "LOST") + " " + q(got) + " — saved package " + (saved.header ? "carries word/header1.xml (" + saved.header.length + " B)" : "LOST word/header1.xml") };
    },
  },
  "text-to-table": {
    gap: "no heading-rows checkbox (vs OO convert-text-to-table)",
    depth: async (rec) => {
      await typeText("alpha; beta; gamma");
      await page.keyboard.press("Enter");
      await page.keyboard.type("delta; eps; zeta", { delay: 3 });
      await sleep(300);
      await page.keyboard.press("Control+a");
      await sleep(250);
      const m0 = parse(await modelStr());
      rec.acts.push("two ;-paragraphs typed, Ctrl+A; Insert tab; click #convert-text-to-table; #text-to-table-columns=2; the NEW #text-to-table-heading ✓; click #dialog-ok");
      await T.ensureTab("insert");
      if (!(await clickId("convert-text-to-table"))) throw new Error("#convert-text-to-table not clicked");
      await sleep(600);
      await fillId("text-to-table-columns", "2");
      if (!(await checkId("text-to-table-heading", true))) throw new Error("#text-to-table-heading not checked (the new field is missing)");
      await clickId("dialog-ok");
      await sleep(700);
      const st = await T.settle();
      const m1 = parse(await modelStr());
      const t = findTable(m1);
      const rows = t ? t.rows : [];
      const ok = rows.length >= 2 && rows[0].is_header === true
        && rows.slice(1).every((r) => r.is_header === false)
        && !((findTable(m0) || { rows: [] }).rows.length);
      return { ok, effect: "rows[0].is_header=" + (rows.length ? rows[0].is_header : "∅") + ", every body row false", status: st.s,
        detail: "model table " + rows.length + " rows: rows[0].is_header " + (rows.length ? rows[0].is_header : "∅") + ", every later row non-header " + (rows.length > 1 ? String(rows.slice(1).every((r) => !r.is_header)) : "∅") + " (OO's Heading rows = the FIRST row; the pre-op model carried no table)" };
    },
    survive: async (saved) => {
      const rows = (findTable(parse(await modelStr())) || { rows: [] }).rows;
      const ok = rows.length >= 2 && rows[0].is_header === true && rows.slice(1).every((r) => !r.is_header);
      return { ok, detail: "reloaded model table " + rows.length + " rows: rows[0].is_header=" + (rows.length ? rows[0].is_header : "∅") + " — saved doc " + (saved.doc.includes("<w:tblHeader/>") ? "carries" : "LOST") + " <w:tblHeader/>" };
    },
  },
  "comment": {
    gap: "no @-mention/author field on the comment (vs OO comment popover)",
    depth: async (rec) => {
      const seed = "Comment depth probe delta";
      await typeText(seed);
      await page.keyboard.press("Control+a");
      await sleep(250);
      const m0 = parse(await modelStr());
      rec.acts.push("typed '" + seed + "', Ctrl+A; Insert tab; click #insert-comment; the NEW #comment-author='Ada Lovelace'; #comment-value='Check this paragraph'; click #comment-add");
      await T.ensureTab("insert");
      if (!(await clickId("insert-comment"))) throw new Error("#insert-comment not clicked");
      await sleep(600);
      const a = await fillId("comment-author", "Ada Lovelace");
      await fillId("comment-value", "Check this paragraph");
      if (!a) throw new Error("#comment-author not filled (the new field is missing)");
      await clickId("comment-add");
      await sleep(700);
      const st = await T.settle();
      const m1 = parse(await modelStr());
      const c = findComment(m1, "Ada Lovelace", "Check this paragraph");
      const had = !!findComment(m0, "Ada Lovelace", "Check this paragraph");
      const ok = !!c && !had;
      return { ok, effect: c ? "author=" + q(c.author) : "∅", status: st.s,
        detail: "model comments gain author " + (c ? q(c.author) : "∅") + (c ? ", text " + q(c.text) : "") + " (the fixture's own comment(s) untouched: " + ((m0 || {}).comments || []).length + " before → " + ((m1 || {}).comments || []).length + " after — found by author+text, never by index)" };
    },
    survive: async (saved) => {
      const c = findComment(parse(await modelStr()), "Ada Lovelace", "Check this paragraph");
      const ok = !!c;
      return { ok, detail: "reloaded model comments " + (ok ? "carry" : "LOST") + " author " + (c ? q(c.author) : "∅") + " — saved package " + (saved.comments.includes('w:author="Ada Lovelace"') ? "carries" : "LOST") + " the author in word/comments.xml" };
    },
  },
};

// the CONTROL: a dialog the WIRE did NOT touch (its OO gap is still open), walked through
// the SAME depth + save/reboot lane and required to apply AND persist
const CONTROL = {
  key: "control.columns-dialog",
  gap: "no per-column width list (vs OO columns dialog) — the WIRE did not touch this dialog",
  depth: async (rec) => {
    const h = await seedGeometry(rec);
    const m0 = parse(await modelStr());
    rec.acts.push("Layout tab; click #columns; select #columns-count=3; click #dialog-ok");
    await T.ensureTab("layout");
    if (!(await clickId("columns"))) throw new Error("#columns not clicked");
    await sleep(600);
    if (!(await selectId("columns-count", "3"))) throw new Error("#columns-count not set");
    await clickId("dialog-ok");
    await sleep(600);
    const st = await T.settle();
    const m1 = parse(await modelStr());
    const effect = '<w:cols w:num="3"';
    const ok = String(m1.raw_sect_pr || "").includes(effect) && !String(m0.raw_sect_pr || "").includes('w:num="3"');
    return { ok, effect: effect + ' …/> (DD-COLUMNS)', status: st.s, handle: h,
      detail: "model raw_sect_pr " + (ok ? "GAINED" : "LACKED") + " " + effect + " (before: " + show(String((m0.raw_sect_pr || "∅").slice(0, 120))) + ")" };
  },
  survive: async (saved) => {
    const m = parse(await modelStr());
    const sect = String(m.raw_sect_pr || "");
    const ok = sect.includes('w:num="3"');
    return { ok, detail: "reloaded model raw_sect_pr " + (ok ? "carries" : "LOST") + ' <w:cols w:num="3"> — saved doc ' + (saved.doc.includes('w:num="3"') ? "carries" : "LOST") + " the w:cols element" };
  },
};

(async () => {
  // ── 1. the wire facts (refuse loudly when HEAD does not carry the wires) ───────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { /* not a repo */ }
  const wire = wireFacts();
  const subjects = ONLY.length ? wire.subjects.filter((k) => ONLY.includes(k)) : wire.subjects.slice();
  const writeArtifact = (artifact) => {
    const json = JSON.stringify(artifact, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, json);
    fs.mkdirSync(path.dirname(COPY), { recursive: true }); fs.writeFileSync(COPY, json);
    console.log("dialog2-reprobe: wrote " + OUT + " + " + COPY);
  };
  if (!wire.subjects.length || !wire.commits.length || !wire.headHasGate) {
    // the honest empty state: the WIRE merged no reprobeable dialogs — the artifact says
    // so and the LEDGER proceeds on what IS proven
    const artifact = {
      probe: "census/census/census-dialog2-reprobe.cjs", via: PROBE_TAG, generated: new Date().toISOString(),
      results: {}, completed: [], completed_dialogs: [],
      dialog2Reprobe: { at: new Date().toISOString(), via: PROBE_TAG, heads: { serverHead: head, harnessHead }, wire,
        emptyState: "the WIRE merged no reprobeable dialogs (subjects " + wire.subjects.length + ", commits " + wire.commits.length + ", gate at HEAD " + wire.headHasGate + ") — the honest empty state; the LEDGER proceeds on the measure census alone" },
    };
    writeArtifact(artifact);
    console.log("dialog2-reprobe: HONEST EMPTY STATE — no completed dialogs to re-probe (" + (wire.note || "subjects/commits/gate checks failed") + ")");
    process.exit(0);
  }
  console.log("dialog2-reprobe: wire commits " + wire.commits.length + " (" + wire.commits.map((c) => c.slice(0, 9)).join(", ") + "); subjects " + JSON.stringify(wire.subjects) + "; HEAD " + head.slice(0, 9) + " carries the gate " + wire.headHasGate);

  // ── 2. the LOCAL build (never prod) — under flock /tmp/wo-trunk.lock when we build ─────
  let build = { skipped: SKIP_BUILD, head, harnessHead, main: wire.main, fetched: wire.fetched };
  if (!SKIP_BUILD) {
    console.log("dialog2-reprobe: trunk build --release (flock /tmp/wo-trunk.lock) in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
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
    console.error("dialog2-reprobe: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (flock /tmp/wo-trunk.lock trunk build --release) and re-run.");
    process.exit(1);
  }
  const fixtureName = fs.existsSync(FIXTURE) ? path.basename(FIXTURE) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(FIXTURE, path.join(DIST, fixtureName));
  const fixUrlFor = (base) => base + (fixtureName ? "?doc=" + fixtureName : "");

  // the stale measure verdicts these reprobe rows supersede (the LEDGER's provenance)
  const staleMeasure = {};
  try {
    const prior = JSON.parse(fs.readFileSync(MEASURE_ART, "utf8"));
    for (const k of subjects.map((s) => SUBJECT_TO_ROW[s]).concat([CONTROL.key])) {
      const e = (prior.results || {})[k];
      if (e) staleMeasure[k] = { verdict: e.verdict, via: e.via, measuredAt: prior.generated,
        onServerHead: ((prior.dialog2Acts || {}).heads || {}).server || ((prior.dialog2Acts || {}).heads || {}).serverHead || null,
        evidence: String(e.evidence || "").slice(0, 200) };
    }
  } catch (e) { staleMeasure.note = "census-dialog2-acts.json unreadable: " + e.message; }

  // ── 3. serve dist/ statically on a PICKED port (killed before we return) ───────────────
  const port = PINNED_PORT || await new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const srv = spawn("/usr/bin/python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", DIST], { stdio: "ignore" });
  const BASE = "http://127.0.0.1:" + port + "/";
  console.log("dialog2-reprobe: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " >= HEAD " + build.headCommitTime + ")");

  let browser;
  const results = {};
  const meta = [];
  try {
    const { chromium } = require("playwright");
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
    page.on("console", (m) => m.type() === "error" && pageErrors.push(m.text().slice(0, 160)));
    B.setPage(page);
    await boot(fixUrlFor(BASE));
    const bootModel = await T.model();
    const bootPng = await T.bitmap(0);
    console.log("dialog2-reprobe: booted the fixture (" + String(bootModel).length + " B model)");

    const entry = (o) => ({ via: PROBE_TAG, ...o });

    // the per-dialog cycle: depth (the NEW field's quoted model effect) → the house save
    // lane → ?doc= reboot → the quoted survival
    const measureSubject = async (subject, isControl) => {
      const row = isControl ? CONTROL : (ACTS[subject] || null);
      const fid = isControl ? CONTROL.key : (SUBJECT_TO_ROW[subject] || null);
      const rec = { acts: [] };
      await boot(fixUrlFor(BASE));
      let d, sv = null, svr = null, err = null;
      try { d = await row.depth(rec); }
      catch (e) {
        err = String(e && e.message ? e.message : e).slice(0, 300);
        console.log("dialog2-reprobe: depth THREW for " + (fid || subject) + " (" + err + ") — one retry after a fresh boot");
        try { await boot(fixUrlFor(BASE)); d = await row.depth(rec); err = null; }
        catch (e2) { err = String(e2 && e2.message ? e2.message : e2).slice(0, 300); d = { ok: false, effect: "", status: "", detail: "the probe THREW twice: " + err }; }
      }
      let verdict = d.ok ? "depth-applies" : (err ? "probe-error" : "depth-no-effect");
      if (d.ok) {
        const safe = String(fid || subject).replace(/[^a-z0-9.-]/gi, "_");
        sv = await saveTo(SAVE_PREFIX + safe + ".docx");
        await boot(BASE + "?" + "doc=" + sv.name);
        svr = await row.survive(sv, ACTS[subject] && ACTS[subject].seed);
        verdict = svr.ok ? "persists" : "depth-applies";
      }
      const stale = staleMeasure[fid] || {};
      const lane = sv
        ? " THEN the house save lane (the app's OWN module: serialize_document(handle " + sv.handle + ", " + sv.ms + " ms, " + sv.bytes.length + " B, sha " + sv.sha + ", zip magic=" + sv.zipMagic + ", parts " + sv.pkg.parts + (sv.doc ? ", document.xml " + sv.doc.length + " B" : "") + (sv.header ? ", header1.xml " + sv.header.length + " B" : "") + (sv.comments ? ", comments.xml " + sv.comments.length + " B" : "") + "); the save left the canvas " + (sv.seamIsRead ? "bitmap-identical — a pure read" : "CHANGED?!") + ") → reboot ?doc=" + sv.name + " → " + (svr ? svr.detail : "") + (verdict === "persists" ? " — the NEW field DEPTH-APPLIES and its slot PERSISTS the docx round-trip." : " — the reboot DROPPED the field: the verdict stays depth-applies and the run is RED (a fixed row must not claim persistence).")
        : " NO save lane walked (the depth leg itself failed" + (err ? " with a probe error: " + err : "") + ").";
      const evidence = PROBE_TAG + ": [" + subject + " → " + fid + "] " + rec.acts.join("; ")
        + " — status '" + cut(d.status, 90) + "' — the NEW field's QUOTED model effect: " + (d.effect || "∅") + " (" + d.detail + ")." + lane
        + " Supersedes the stale measure verdict '" + (stale.verdict || "unrecorded") + "' (" + (stale.via || "wo-dialog2 measure") + " @ server " + String(stale.onServerHead || "39b8cfe9f").slice(0, 9) + ", pre-wire).";
      return entry({
        verdict, dialog: subject, gap: row.gap,
        status: { post: cut(d.status, 120) },
        modelEffect: d.effect || null,
        depthOk: !!d.ok, depthDetail: cut(d.detail, 400),
        surviveOk: svr ? !!svr.ok : null, surviveDetail: svr ? cut(svr.detail, 400) : null,
        error: err || null,
        modelBytes: sv ? { preSave: null, savedBytes: sv.bytes.length } : null,
        saved: sv ? { name: sv.name, bytes: sv.bytes.length, sha256: sv.sha, ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, zipMagic: sv.zipMagic, package: sv.pkg } : null,
        acts: rec.acts,
        evidence: cut(evidence, 2400),
      });
    };

    // ── 4. the control first, then the WIRE's completed dialogs in gate order ─────────────
    const RUN = [{ subject: null, control: true }, ...subjects.map((s) => ({ subject: s, control: false }))]
      .filter((r) => !ONLY.length || r.control || ONLY.includes(r.subject));
    for (const r of RUN) {
      const t0 = Date.now();
      const key = r.control ? CONTROL.key : (SUBJECT_TO_ROW[r.subject] || r.subject);
      let e;
      try { e = await measureSubject(r.subject, r.control); }
      catch (err) {
        e = entry({ verdict: "probe-error", dialog: r.subject || CONTROL.key, gap: (r.control ? CONTROL : ACTS[r.subject] || {}).gap || "",
          error: String(err).slice(0, 300),
          evidence: cut(PROBE_TAG + ": the probe CRASHED for " + key + " — " + String(err).slice(0, 240) + " (no verdict claimed from a crash)") });
      }
      results[key] = e;
      meta.push({ row: key, subject: e.dialog, verdict: e.verdict, ms: Date.now() - t0 });
      console.log("dialog2-reprobe: [" + meta.length + "/" + RUN.length + "] " + key.padEnd(34) + " " + String(e.verdict).padEnd(14) + " (" + (Date.now() - t0) + " ms)  '" + cut(e.status ? e.status.post : "", 60) + "'");
    }

    // ── 5. the final verified reload = the exact restore ──────────────────────────────────
    await boot(fixUrlFor(BASE));
    const finalModel = await T.model();
    const finalPng = await T.bitmap(0);
    const finalIdentity = { model: finalModel === bootModel, pixels: finalPng === bootPng };
    console.log("dialog2-reprobe: final fixture boot identity model=" + finalIdentity.model + " pixels=" + finalIdentity.pixels + "; pageErrors=" + pageErrors.length);

    await browser.close(); browser = null;
    srv.kill("SIGKILL");

    // ── 6. the artifact ───────────────────────────────────────────────────────────────────
    const carried = [];
    if (ONLY.length) {
      try {
        const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
        for (const [k, v] of Object.entries((prior && prior.results) || {})) {
          if (!String(v.via || "").includes(PROBE_TAG) || k in results) continue;
          results[k] = { ...v, carried: prior.dialog2Reprobe && prior.dialog2Reprobe.at };
          carried.push(k);
        }
      } catch (e) { /* no prior artifact */ }
    }
    const ordered = {};
    for (const k of [CONTROL.key]) if (k in results) ordered[k] = results[k];
    for (const k of Object.keys(results)) if (!(k in ordered)) ordered[k] = results[k];
    for (const k of Object.keys(results)) delete results[k];
    Object.assign(results, ordered);

    const completed = subjects.map((s) => SUBJECT_TO_ROW[s] || s).filter((k) => k in results && !results[k].carried && !k.startsWith("control"));
    const tagged = Object.entries(results).filter(([, v]) => String(v.via || "").includes(PROBE_TAG));
    const byVerdict = {};
    for (const [, v] of tagged) byVerdict[v.verdict] = (byVerdict[v.verdict] || 0) + 1;
    const persisting = completed.filter((k) => (results[k] || {}).verdict === "persists");
    const ctl = results[CONTROL.key] || {};
    const artifact = {
      probe: "census/census/census-dialog2-reprobe.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      results,
      completed,
      completed_dialogs: completed,
      dialog2Reprobe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        heads: { serverHead: head, serverMain: wire.main, harnessHead, headCommitTime: build.headCommitTime },
        wire: { gate: wire.gate, subjects: wire.subjects, subjectToRow: SUBJECT_TO_ROW, commits: wire.commits, headHasGate: wire.headHasGate, changedFiles: wire.changedFiles, fetched: wire.fetched, note: wire.note },
        build,
        distMtime: build.distMtime,
        fixture: fixtureName,
        rows: meta,
        verdicts: byVerdict,
        persisting,
        staleMeasure,
        controls: {
          [CONTROL.key]: {
            verdict: ctl.verdict,
            frame: "a dialog the WIRE did NOT touch (its OO gap — the per-column width list — is still open), walked through the SAME depth+save/reboot lane and required to apply AND persist: the harness is not blind and the lane is proven before any completed-dialog verdict rests on it",
          },
        },
        saveLane: {
          seam: "SAVE = bindings.serialize_document(<live handle>) — the app's OWN exported binding (the exact wasm export Doc::to_docx that saveFileDocx runs) → the bytes written to dist/dialog2-reprobe-saved-<row>.docx (the saved part re-read OFF the bytes: the gate's minimal ZIP walk, stored AND deflated) → RELOAD = the app boots ?doc=<saved> through its own ?doc= path (the parse lane)",
          bindingsUrl: "/" + jsFile,
          handleDiscovery: "dump_model(h) === woProbe('model') over h=1000..1200 (the live handle, never assumed); the save is proven a pure read per row (the canvas bitmap is identical across it)",
        },
        verdictRule: "depth-applies = the dialog's NEW field wrote its model slot (woProbe('model') differs across Apply/OK; the changed slot quoted verbatim); persists = the field ALSO re-reads equal off the rebooted model (?doc=<saved> through the app's own parse lane) with the saved package carrying the markup (quoted). A depth-ok row that fails the reboot stays depth-applies with the drop quoted and the run exits 1 — a fixed row never claims persistence silently.",
        finalReloadIdentity: finalIdentity,
        pageErrors: pageErrors.slice(0, 10),
        pageErrorsNote: pageErrors.length ? "the page errors this run recorded (verbatim, first 10)" : "none",
        only: ONLY,
        carried,
      },
    };
    artifact.dialog2Reprobe.savedPackages = fs.readdirSync(DIST).filter((f) => f.startsWith(SAVE_PREFIX)).sort();
    writeArtifact(artifact);
    console.log("dialog2-reprobe: completed " + completed.length + " (persisting " + persisting.length + "), verdicts " + JSON.stringify(byVerdict) + ", control " + (ctl.verdict || "∅") + ", page errors " + pageErrors.length);

    // ── 7. the floors (the WIRE's own green condition, mirrored) ──────────────────────────
    const failing = completed.filter((k) => { const v = (results[k] || {}).verdict; return v !== "depth-applies" && v !== "persists"; });
    const notPersisting = completed.filter((k) => (results[k] || {}).verdict !== "persists");
    if (failing.length) console.error("dialog2-reprobe: " + failing.length + " completed dialog(s) WITHOUT a fresh depth verdict: " + JSON.stringify(failing));
    if (notPersisting.length) console.error("dialog2-reprobe: " + notPersisting.length + " completed dialog(s) did NOT persist: " + JSON.stringify(notPersisting));
    if (ctl.verdict !== "persists") console.error("dialog2-reprobe: the control " + CONTROL.key + " did NOT persist (verdict " + ctl.verdict + "): the lane's frame is broken — read every verdict with this in mind");
    const green = completed.length >= 5 && failing.length === 0 && notPersisting.length === 0 && ctl.verdict === "persists" && pageErrors.length === 0;
    console.log(green ? "MODULE OK" : "MODULE: FAILED");
    process.exitCode = green ? 0 : 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    try { srv.kill("SIGKILL"); } catch (e) { /* gone */ }
  }
})().catch((e) => { console.error("PROBE CRASHED", e.stack || e.message); try { fs.appendFileSync("/tmp/x4-reprobe-crash.txt", String(e.stack || e.message) + "\n"); } catch (e2) { /* ignore */ } process.exit(2); });
