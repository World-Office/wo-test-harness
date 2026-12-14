#!/usr/bin/env node
/**
 * census-wo-shortcuts.cjs — keyboard acts phase for the OO shortcut census
 * (S-PROBE, wo-shortcut-core). Sibling of census-wo-acts.cjs: it does NOT
 * re-run the click probe. It READS census/census/census-wo-acts.json,
 * measures the OO census's matched combos that have no live keyboard
 * observation on the PROD editor, updates ONLY the keys it measured, and
 * writes the capture back — click-era entries are never clobbered (an
 * existing mutated|dialog entry wins, the same monotone-merge rule
 * census-wo-acts.cjs applies to its own prior captures).
 *
 * PROD SURFACE (measured 2026-12-14, server-leptos-port 9bc363e26):
 * the prod word editor (http://192.168.42.42:8082/word/) is the
 * ribbon-leptos canvas editor — there is NO #editor contenteditable. The
 * keyboard focus target is the hidden #ime-bridge textarea (editor.rs binds
 * one keydown there); the serialization truth is window.woProbe("model")
 * (the engine DocxBody JSON), the caret lives on .page canvas overlays.
 *
 * Per combo the phase:
 *   1. settles two byte-equal woProbe("model") baselines ~700ms apart
 *      (scheduleReflow debounce) with an identical chrome fingerprint
 *      (caret + selection overlays excluded — they are state, not surfaces),
 *   2. does any best-effort prep the combo needs (real Ctrl+A select-all
 *      immediately before formatting/format-copy combos; a real bold run
 *      for copy/paste format; a real page-number field for F9
 *      update-fields) — every prep mutation is COUNTED,
 *   3. sends ONE trusted key event (page.keyboard.press -> CDP, the real
 *      user action) — Playwright spelling: Ctrl->Control,
 *      Ctrl+Alt+Equal -> Control+Alt+Equal, F1/F9 plain,
 *   4. re-reads model + chrome + status and records
 *      {mutated:true} | {mutated:false, dialog:true} | honest noop.
 *
 * SAFETY ON PROD (hard rules): the phase never presses persist/leave
 * combos (Ctrl+S/O/P, file-menu openers — none are in the target list), and
 * after every combo it restores the document and closes any surface before
 * the next one. Undo is EXACT, never blind: MEASURED on this build, an
 * empty-undo-stack Ctrl+Z deletes one trailing character per press (the
 * engine's undo miscounts an empty history), so the phase presses undo only
 * as many times as it recorded real mutations, then verifies the seed text
 * survived (and retypes it if anything still ate it). The page is never
 * reloaded mid-probe.
 *
 * Env: WO_URL      default http://192.168.42.42:8082/word/
 *      ACTS_IN/OUT default census/census/census-wo-acts.json (read + written back)
 *      COMBOS      optional comma-separated override of the OO census combos
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const WO_URL = process.env.WO_URL || "http://192.168.42.42:8082/word/";
const ACTS = process.env.ACTS_IN || process.env.ACTS_OUT ||
  path.join(__dirname, "census/census-wo-acts.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-shortcut-core keyboard phase (prod ribbon-leptos)";
const SEED_TEXT = "Shortcut census keyboard phase.";

// The OO census matched combos with no live acts entry on the current
// editor (canon: build.py::_canon_combo — Meta->Cmd, modifiers first).
const COMBOS = (process.env.COMBOS || [
  "Alt+Meta+X", "Alt+Semicolon", "Ctrl+0", "Ctrl+Alt+C", "Ctrl+Alt+Equal",
  "Ctrl+Alt+Q", "Ctrl+Alt+V", "Ctrl+BracketLeft", "Ctrl+BracketRight",
  "Ctrl+Escape", "Ctrl+F", "Ctrl+H", "Ctrl+K", "Ctrl+Shift+H",
  "Ctrl+Shift+P", "Ctrl+T", "F1", "F9", "Meta+O", "Meta+W",
].join(",")).split(",").map((s) => s.trim()).filter(Boolean);

const canonCombo = (c) => {
  const map = { Control: "Ctrl", Meta: "Cmd", Option: "Opt", Alt: "Alt", Shift: "Shift" };
  const t = String(c || "").trim().split("+").filter(Boolean);
  if (t.length < 2) return t[0] || null;
  return t.slice(0, -1).map((m) => map[m] || m).join("+") + "+" + t[t.length - 1];
};
// Playwright key spelling: Ctrl is "Control"; named keys pass through.
const toPW = (c) => c.split("+").map((x) => (x === "Ctrl" ? "Control" : x)).join("+");

// Combos that act on a selection / paragraph formatting: real select-all first
// (a collapsed caret makes them genuine noops — click-phase SELECT_CMDS rule).
const NEEDS_SELECTION = new Set(["Ctrl+0", "Ctrl+Alt+C", "Ctrl+Alt+V", "Ctrl+Alt+Equal",
  "Ctrl+BracketLeft", "Ctrl+BracketRight", "Ctrl+Shift+P", "Ctrl+T"]);
// Copy/paste-format: only meaningful once the doc HAS a format to copy.
const COPY_FORMAT = new Set(["Ctrl+Alt+C", "Ctrl+Alt+V"]);

(async () => {
  const capture = JSON.parse(fs.readFileSync(ACTS, "utf8"));
  const results = capture.results || (capture.results = {});

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(WO_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(
    () => { const s = document.getElementById("status"); return s && /^ready/.test(s.textContent); },
    { timeout: 30000 });
  await page.evaluate(() => window.woSetEditMode(true));
  await sleep(700);
  // Click the page canvas -> the hidden #ime-bridge textarea takes the focus
  // (the one keydown surface), then seed real prose with real key events.
  await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
  await sleep(300);
  await page.keyboard.type("Probe sentence alpha beta gamma delta epsilon. ", { delay: 5 });
  await page.keyboard.type(SEED_TEXT + " ", { delay: 5 });
  await sleep(900);

  const model = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
  const status = () => page.evaluate(() => {
    const s = document.getElementById("status");
    return s ? s.textContent : "";
  });
  // Visible-chrome fingerprint: caret (blinks at 530ms) and the .sel
  // selection overlay (select-all state) are EXCLUDED — they are input
  // state, not a dialog/panel surface.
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
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      const m1 = await model(); const c1 = await chrome();
      await sleep(700);
      const m2 = await model(); const c2 = await chrome();
      if (m1 === m2 && c1 === c2) return { m1, c1 };
      await sleep(600);
    }
    return { m1: await model(), c1: await chrome() };
  };
  const seedIntact = async () => (await model()).includes(SEED_TEXT);
  // EXACT undo: press only as many times as real mutations were recorded.
  // An empty-stack Ctrl+Z DELETES a character (measured) — never blind.
  const undoExact = async (n, target) => {
    for (let i = 0; i < n; i++) {
      await page.keyboard.press("Control+z");
      await sleep(400);
      if ((await model()) === target) break;
    }
    return (await model()) === target;
  };
  const repairSeed = async () => {
    // last-resort doc restoration with real keys: retype the seed prose
    await page.keyboard.press("Control+a");
    await sleep(250);
    await page.keyboard.type("Probe sentence alpha beta gamma delta epsilon. " + SEED_TEXT + " ", { delay: 4 });
    await sleep(800);
  };

  const measured = [];
  for (const combo of COMBOS) {
    const canon = canonCombo(combo);
    const key = "shortcut:" + canon;
    const prev = results[key];
    // same tie-break as the merge below: an UNtagged dialog entry is
    // stale provenance — re-measure it so the current keyboard probe's
    // tag lands (build.py's promotion guard requires it)
    const prevTagged = prev && (String(prev.via || "") + String(prev.evidence || "")).includes(PROBE_TAG);
    if (prev && (prev.mutated || (prev.dialog && prevTagged))) {
      console.log("  [=] " + combo.padEnd(18) + key + " already has an acting entry — preserved, not re-measured");
      continue;
    }
    const isMeta = combo.split("+").includes("Meta");
    const isAlt = combo.split("+").includes("Alt");

    // ---- per-combo prep (all real keys/clicks; each mutation counted)
    let prepNote = "";
    let prepMutations = 0;
    if (COPY_FORMAT.has(combo)) {
      // give copy-format something real to copy: bold the whole seed run
      await page.keyboard.press("Control+a"); await sleep(250);
      await page.keyboard.press("Control+b"); await sleep(500);
      prepMutations += 1;
      prepNote = "doc bolded first (format to copy)";
    }
    if (combo === "F9") {
      // update-fields deserves a doc that HAS a field: insert the real
      // page-number field via its ribbon control (undone after the probe)
      await page.evaluate(() => {
        const b = document.getElementById("insert-page-number");
        if (b) b.click();
      });
      await sleep(600);
      const hasField = (await model()).includes('"field"');
      if (hasField) { prepMutations += 1; prepNote = "page-number field present"; }
      else prepNote = "no field could be inserted";
    }

    const { m1, c1 } = await settle();
    if (NEEDS_SELECTION.has(combo) || COPY_FORMAT.has(combo)) {
      await page.keyboard.press("Control+a"); // real select-all, immediately before
      await sleep(250);
    }
    let pressErr = null;
    try {
      await page.keyboard.press(toPW(combo));
    } catch (e) {
      pressErr = String(e).slice(0, 60);
      console.log("  [!] " + combo + " press failed: " + pressErr);
    }
    let entry = null;
    if (!pressErr) {
      await sleep(750); // reflow settle (scheduleReflow debounce)
      const m2 = await model(); const c2 = await chrome(); const s2 = await status();
      const mutated = m2 !== m1;
      const dialog = !mutated && c2 !== c1;

      let evidence;
      if (mutated) {
        evidence = PROBE_TAG + ": trusted key " + combo + " mutated the document" +
          (prepNote ? " (" + prepNote + ")" : "") + " — woProbe('model') changed, status '" + s2 + "'";
      } else if (dialog) {
        const opened = await page.evaluate(() => {
          const fresh = [];
          for (const e of document.querySelectorAll("body *")) {
            const cls = typeof e.className === "string" ? e.className : "";
            const r = e.getBoundingClientRect();
            if (r.width && r.height &&
                (e.id || /dialog|panel|overlay|rail|popover|bar/i.test(cls + " " + e.id)))
              fresh.push(e.id || cls || e.tagName);
          }
          return fresh.slice(0, 5).join(", ");
        });
        evidence = PROBE_TAG + ": trusted key " + combo + " opened a surface (no doc mutation): " + opened;
      } else if (isMeta) {
        evidence = "OO mac-only binding (Meta), not reproducible on the linux probe surface — census verdict kept" +
          " (keyboard probe on prod ribbon-leptos: pressed anyway, model byte-unchanged, chrome unchanged, status '" + s2 + "')";
      } else {
        const st = prev && prev.dialog && !prevTagged
          ? " — an earlier untagged capture recorded a dialog on a pre-rebuild surface; superseded by this measurement"
          : "";
        evidence = PROBE_TAG + ": trusted key " + combo + " on the focused #ime-bridge — no keydown" +
          " binding ships for it (engine Ctrl set A/Z/Y/B/I/U + nav keys" +
          (isAlt ? "; Alt combos return to the browser" : "") + ")" +
          (prepNote ? "; " + prepNote : "") +
          " — model byte-unchanged, chrome unchanged, status '" + s2 + "'" + st;
      }
      entry = {
        mutated,
        dialog: mutated ? false : dialog,
        evidence: evidence.slice(0, 300),
        via: PROBE_TAG,
      };
    }

    // ---- restore prod for its users (EXACT undo budget, then verify)
    const comboMutation = entry && entry.mutated ? 1 : 0;
    const undone = await undoExact(comboMutation + prepMutations, m1);
    let repaired = false;
    if (!undone && !(await seedIntact())) {
      await repairSeed();
      repaired = true;
    }
    // clear any selection overlay the prep left (measured: a canvas click
    // restores the pre-selection chrome) without closing a fresh dialog
    if ((await chrome()) !== c1 && !(entry && entry.dialog)) {
      await page.locator(".page canvas").first().click({ position: { x: 130, y: 240 } });
      await sleep(400);
    }
    const restored = (await model()) === m1 || (await seedIntact());

    // monotone merge — tagged truth is never downgraded; stale untagged
    // evidence loses to ANY fresh measurement (a pre-rebuild surface's
    // dialog claim must not outlive a verified noop on the current build)
    // prev.mutated (tagged or not) always wins: auditing covered keys is
    // out of this probe's scope
    if (entry && !(prev && (prev.mutated || (prev.dialog && prevTagged)))) results[key] = entry;
    measured.push({ combo, key, mutated: entry ? entry.mutated : null, dialog: entry ? entry.dialog : null,
      undone, repaired, restored, status: entry ? "measured" : "press-failed" });
    console.log("  [" + (entry ? (entry.mutated ? "M" : entry.dialog ? "D" : "-") : "!") + "] " +
      combo.padEnd(18) + key.padEnd(24) +
      " mutated=" + (entry ? entry.mutated : "?") + " dialog=" + (entry ? entry.dialog : "?") +
      " undone=" + undone + " repaired=" + repaired + " restored=" + restored);
  }

  // provenance: the fresh keyboard truth for EVERY targeted combo lives in
  // the capture even where an older acting entry is preserved.
  capture.keyboardProbe = {
    at: new Date().toISOString(),
    url: WO_URL,
    surface: "ribbon-leptos prod editor (canvas + #ime-bridge); serialization = woProbe('model')",
    combos: measured,
  };
  let mutated = 0, dialog = 0, noop = 0;
  for (const r of Object.values(results)) {
    if (r.mutated) mutated++; else if (r.dialog) dialog++; else noop++;
  }
  capture.totals = { probed: Object.keys(results).length, mutated, dialog, noop };

  await browser.close();
  fs.mkdirSync(path.dirname(ACTS), { recursive: true });
  fs.writeFileSync(ACTS, JSON.stringify(capture, null, 1));
  console.log("census-wo-shortcuts: measured=" + measured.length +
    " -> totals mutated=" + mutated + " dialog=" + dialog + " noop=" + noop);
})().catch((e) => { console.error("SHORTCUTS PROBE FAIL", String(e).slice(0, 300)); process.exit(1); });
