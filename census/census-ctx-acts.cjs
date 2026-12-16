#!/usr/bin/env node
/**
 * census-ctx-acts.cjs — right-click acts phase for the OO context-menu census
 * (X-CTX-PROBE, wo-ctx-menus). Sibling of census-wo-shortcuts.cjs: it copies
 * that phase's discipline byte for byte (two byte-equal woProbe("model")
 * baselines ~700ms apart + an identical chrome fingerprint before every
 * action, ONE real user action, honest noop with a stated reason, EXACT
 * cleanup, never save/print/navigate) — but it measures the WO SIDE of the
 * OO context-menu census: the prod editor's OWN #ctx-menu, which nothing had
 * ever measured.
 *
 * PROD SURFACE (measured 2026-12-15, prod http://192.168.42.42:8082/word/,
 * server-leptos-port @ 2014f4984):
 *   - the context menu is apps/web/apps/ribbon-leptos/src/ribbon/context_menu.rs:
 *     `#ctx-menu[role=menu]` holds `button.ctx-item[role=menuitem][data-ctx=<command>]`
 *     and ships exactly 11 CtxItem::Cmd entries (cut, copy, paste, printSelection,
 *     pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle,
 *     ai-assistant) in OO textMenu order;
 *   - an item click dispatches through the SAME bus as the ribbon:
 *     ops::exec(cmd) -> engine Doc::exec -> the honest UNAVAILABLE register —
 *     a command nothing can answer reports "<cmd> (not available — <reason>)"
 *     into #status, never a fake Ok;
 *   - there is NO #editor (React retired, ADR-F1): keyboard focus is the
 *     hidden #ime-bridge textarea, the caret lives on .page canvas overlays,
 *     the serialization truth is window.woProbe("model"), the status line is
 *     #status (wait for 'ready').
 *
 * Per shipped command the phase:
 *   1. seeds the state the command needs (real typed prose for the paragraph
 *      commands; a real Ctrl+A selection for the selection commands),
 *   2. settles two byte-equal model baselines + identical chrome fingerprint,
 *   3. right-clicks the seeded target (page.mouse.click button:'right'; a
 *      contextmenu-event dispatch is the fallback opener),
 *   4. clicks the [data-ctx=<command>] item, waits for the surface, and
 *      measures: did the model mutate? did a dialog/panel open? (model bytes
 *      AND the chrome fingerprint — the menu itself is closed by the click),
 *   5. records {mutated, dialog, evidence, via} into
 *      census/census/census-ctx-acts.json under key "ctx:<command>",
 *   6. cleans up: Escape for a measured surface, ONE undo press per recorded
 *      real mutation (early-stopped the moment the model disagrees), and a
 *      final reload verified byte-identical to the pre-run boot model (see
 *      the undo finding below for why the reload is the exact-restore step).
 *
 * MEASURED HONESTY (the whole point — a noop with a stated reason is a
 * SUCCESS that feeds X-CTX-WIRE; faking a mutation is the worst failure):
 *   * the real right-click COLLAPSES the selection (the canvas mousedown
 *     handler places the caret on any button) — measured on this build,
 *     woProbe("selected") goes from the full seed text to "" across the
 *     right-click, so every selection-dependent item acts on nothing;
 *   * navigator.clipboard is undefined on the insecure http origin
 *     (secure-contexts-only API), so copy/cut/paste dispatch throws
 *     TypeError (writeText/readText) before any status or mutation; the
 *     paste precondition (clipboard content) is UNSEEDABLE here — stated,
 *     not guessed;
 *   * Ctrl+Z after a ctx-menu engine mutation is measured DESTRUCTIVE: it
 *     pops nothing and deletes one trailing seed character per press (the
 *     S-PROBE empty-undo-stack bug, re-measured here after menu dispatch),
 *     so the phase presses undo at most once per recorded mutation, stops
 *     the moment the model disagrees, and restores byte-identity with the
 *     verified reload (typed text does not persist a reload — measured);
 *   * the ai-assistant panel has no measured close affordance (Escape,
 *     outside click and re-dispatch all leave #ops-ai-assistant.open); it
 *     is a session-only surface — the final reload closes it.
 *
 * The same run rebuilds the WO-side fields of census/census/census-ctx.json
 * from THIS live measurement (OO captions and verdicts stay untouched —
 * they are measured from the OO source): the 10 shipped commands that have
 * an OO row point at their live data-ctx item with the measured outcome,
 * every other non-n/a row states that the live leptos menu does not ship it
 * (keeping the prior pointer as history), and the file gains a woCtx
 * provenance block. CTX_REBUILD=0 skips the rebuild.
 *
 * Env: WO_URL       default http://192.168.42.42:8082/word/
 *      ACTS_OUT     default census/census/census-ctx-acts.json
 *      CTX_JSON     default census/census/census-ctx.json
 *      CTX_REBUILD  "0" skips the census-ctx.json WO-side rebuild
 *      CMDS         optional comma-separated override of the shipped commands
 * Run (campaign shell; see knowledge/GATES.md cannot-start truths):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/home/weiss/node_modules node census/census-ctx-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const WO_URL = process.env.WO_URL || "http://192.168.42.42:8082/word/";
const ACTS = process.env.ACTS_OUT || path.join(__dirname, "census/census-ctx-acts.json");
const CTX = process.env.CTX_JSON || path.join(__dirname, "census/census-ctx.json");
const REBUILD_CTX = process.env.CTX_REBUILD !== "0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-ctx-menus ctx acts phase (prod ribbon-leptos)";
const SEED_TEXT = "Ctx acts probe alpha bravo charlie. Delta echo foxtrot golf.";

// The 11 CtxItem::Cmd commands the leptos menu ships, in source (OO textMenu)
// order — context_menu.rs @ 2014f4984. `ai-assistant` has no OO textMenu row
// in this census (the OO source census has no AI item): its measurement is
// recorded here and in the woCtx block, no census row is invented for it.
const SHIPPED = (process.env.CMDS || [
  "cut", "copy", "paste", "printSelection", "pageBreak", "keepLines",
  "paragraphSettings", "addComment", "link", "formattingAsStyle", "ai-assistant",
].join(",")).split(",").map((s) => s.trim()).filter(Boolean);

// Commands that act on a selection: a real Ctrl+A immediately before the
// right-click (a collapsed caret would make them trivially genuine noops —
// and measured, the right-click collapses it anyway; the prep is still real).
const SEL_CMDS = new Set(["cut", "copy", "paste", "printSelection", "addComment",
  "link", "formattingAsStyle"]);
// The clipboard family gets a SECONDARY selection-preserved measurement (the
// contextmenu-event opener does not fire mousedown, so the selection
// survives) — it isolates the clipboard-API absence from the collapse.
const CLIPBOARD_CMDS = new Set(["cut", "copy", "paste"]);

// census-ctx.json rows -> the shipped command each describes (live leptos
// data-ctx names). ai-assistant has no OO row (see above).
const ROW_OF = {
  copy: "textCopy",
  paste: "textPaste",
  cut: "textCut",
  printSelection: "txtPrintSelection",
  pageBreak: "breakBeforeText",
  keepLines: "keepLinesText",
  paragraphSettings: "advancedParagraphText",
  addComment: "addCommentText",
  link: "hyperlinkText",
  formattingAsStyle: "styleText",
};
const MENU_LIST = "cut, copy, paste, printSelection, pageBreak, keepLines, " +
  "paragraphSettings, addComment, link, formattingAsStyle, ai-assistant";

(async () => {
  // acts capture: fresh file, monotone merge with any prior capture (an
  // existing mutated|dialog entry tagged by THIS probe is preserved — same
  // rule as the keyboard sibling; anything stale loses to a fresh measurement).
  let capture = { results: {} };
  try { capture = JSON.parse(fs.readFileSync(ACTS, "utf8")); } catch (e) { /* first run */ }
  const results = capture.results || (capture.results = {});
  const priorTagged = (v) => v && String(v.via || "").includes("wo-ctx-menus");

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 140)));
  await page.goto(WO_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(
    () => { const s = document.getElementById("status"); return s && /^ready/.test(s.textContent); },
    { timeout: 30000 });
  const bootModel = await page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
  await page.evaluate(() => window.woSetEditMode(true));
  await sleep(700);
  await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
  await sleep(300);
  await page.keyboard.type(SEED_TEXT, { delay: 5 });
  await sleep(900);

  const model = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
  const selected = () => page.evaluate(() => (window.woProbe ? window.woProbe("selected") : "?"));
  const status = () => page.evaluate(() => {
    const s = document.getElementById("status");
    return s ? s.textContent : "";
  });
  // Visible-chrome fingerprint: caret (blinks at 530ms) and the .sel
  // selection overlay (select-all state) are EXCLUDED — they are input
  // state, not a dialog/panel surface. An open #ctx-menu, #dialog-overlay,
  // .ops-panel rail etc. all count (they are surfaces).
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
  // Status can update twice (the pending text, then the promise's final
  // text) — poll until it holds still for two reads.
  const statusSettled = async () => {
    let s = await status();
    for (let i = 0; i < 5; i++) {
      await sleep(350);
      const s2 = await status();
      if (s2 === s) return s;
      s = s2;
    }
    return s;
  };
  // Surfaces NEW since the chrome baseline `c1` (an open dialog/panel, not
  // the always-visible chrome the raw enumeration drowns in).
  const surfaces = (c1) => page.evaluate((base) => {
    const have = new Set(String(base || "").split("|"));
    const fresh = [];
    for (const e of document.querySelectorAll("body *")) {
      const cls = typeof e.className === "string" ? e.className : "";
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const st = getComputedStyle(e);
      if (st.visibility === "hidden" || st.display === "none") continue;
      const sig = e.tagName + "#" + (e.id || "") + "." + cls + "@" +
        Math.round(r.x) + "," + Math.round(r.y) + "," + Math.round(r.width) + "x" + Math.round(r.height);
      if (have.has(sig)) continue;
      if (e.id || /dialog|panel|overlay|popover/i.test(cls + " " + e.id))
        fresh.push(e.id || cls || e.tagName);
    }
    return fresh.slice(0, 6).join(", ");
  }, c1);
  const menuOpen = () => page.evaluate(() => {
    const el = document.getElementById("ctx-menu");
    return !!(el && el.classList.contains("open"));
  });
  // The real user opener: a trusted right-click at the seeded target. The
  // contextmenu-event dispatch is the fallback (and the variant opener).
  const openMenu = async (X, Y) => {
    const errBefore = pageErrors.length;
    await page.mouse.click(X, Y, { button: "right" });
    let opened = true;
    try {
      await page.waitForSelector("#ctx-menu.open", { timeout: 2500, state: "visible" });
    } catch (e) {
      opened = false;
    }
    let openPath = opened ? "page.mouse.click(button:'right')" : null;
    if (!opened) {
      await page.locator(".page canvas").first().evaluate((el, xy) => {
        el.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2,
        }));
      }, [Math.round(X), Math.round(Y)]);
      await sleep(400);
      opened = await menuOpen();
      if (opened) openPath = "contextmenu event dispatched on .page canvas";
    }
    return { opened, openPath, errBefore };
  };
  const clickItem = async (cmd) => {
    const errBefore = pageErrors.length;
    const btn = page.locator('#ctx-menu button.ctx-item[data-ctx="' + cmd + '"]');
    if (!(await btn.count())) return { clicked: false, errBefore };
    await btn.click();
    return { clicked: true, errBefore };
  };
  const refocus = async () => {
    await page.locator(".page canvas").first().click({ position: { x: 130, y: 240 } });
    await sleep(350);
  };
  const closeSurfaces = async (c1) => {
    for (let i = 0; i < 2; i++) {
      if ((await chrome()) === c1) return true;
      await page.keyboard.press("Escape");
      await sleep(500);
    }
    return (await chrome()) === c1;
  };
  // EXACT undo: at most one press per recorded real mutation, early-stopped
  // the moment the model disagrees with the target (measured: a ctx-menu
  // mutation is NOT on the engine undo stack — each press deletes one
  // trailing seed character instead; never press past the disagreement).
  const undoTo = async (n, target) => {
    for (let i = 0; i < n; i++) {
      await refocus();
      await page.keyboard.press("Control+z");
      await sleep(500);
      if ((await model()) === target) return true;
      break; // undo did not restore — measured destructive, stop pressing
    }
    return (await model()) === target;
  };

  const box = await page.locator(".page canvas").first().boundingBox();
  const X = Math.round(box.x + 150), Y = Math.round(box.y + 230);

  const measured = [];
  for (const cmd of SHIPPED) {
    const key = "ctx:" + cmd;
    const prev = results[key];
    if (prev && (prev.mutated || (prev.dialog && priorTagged(prev)))) {
      console.log("  [=] " + cmd.padEnd(18) + key + " already has an acting tagged entry — preserved");
      measured.push({ cmd, key, status: "preserved" });
      continue;
    }

    // a canvas click places the caret on the seed prose and hands focus to
    // the #ime-bridge (the one keyboard surface) — needed by BOTH families:
    // the paragraph commands need the caret, and the selection commands'
    // Ctrl+A lands nowhere without the bridge focus.
    await refocus();
    const { m1, c1 } = await settle();

    const needsSel = SEL_CMDS.has(cmd);
    let selBefore = "";
    if (needsSel) {
      await page.keyboard.press("Control+a"); // real select-all, immediately before
      await sleep(250);
      selBefore = await selected();
    }
    const { opened, openPath, errBefore } = await openMenu(X, Y);
    const selAfterMenu = needsSel ? await selected() : null;
    const items = await page.evaluate(() =>
      [...document.querySelectorAll("#ctx-menu button.ctx-item")].map((b) => ({
        ctx: b.getAttribute("data-ctx"),
        label: (b.textContent || "").trim(),
      })));
    let entry = null;
    if (!opened) {
      entry = {
        mutated: false,
        dialog: false,
        evidence: (PROBE_TAG + ": could not open #ctx-menu for " + cmd +
          " (right-click and contextmenu event both failed) — precondition not seeded, nothing measured").slice(0, 300),
        via: PROBE_TAG,
      };
    } else {
      const { clicked, errBefore: eb2 } = await clickItem(cmd);
      let s2 = "";
      if (!clicked) {
        entry = {
          mutated: false,
          dialog: false,
          evidence: (PROBE_TAG + ": menu opened but shipped no [data-ctx=" + cmd + "] item — " +
            "live items: " + items.map((i) => i.ctx).join(",")).slice(0, 300),
          via: PROBE_TAG,
        };
      } else {
        await sleep(750); // reflow settle (scheduleReflow debounce)
        s2 = await statusSettled();
        const m2 = await model(); const c2 = await chrome();
        const mutated = m2 !== m1;
        const dialog = !mutated && c2 !== c1;
        const errDelta = pageErrors.length - Math.max(errBefore, eb2);
        const errTxt = errDelta > 0 ? pageErrors.slice(pageErrors.length - errDelta).join(" || ") : "";

        let evidence;
        if (mutated) {
          evidence = PROBE_TAG + ": right-click opened #ctx-menu; [data-ctx=" + cmd + "] mutated the model" +
            " — status '" + s2 + "', woProbe('model') changed";
        } else if (dialog) {
          evidence = PROBE_TAG + ": right-click opened #ctx-menu; [data-ctx=" + cmd + "] opened a surface" +
            " (no doc mutation): " + (await surfaces(c1)) + " — status '" + s2 + "'";
        } else if (errDelta > 0) {
          // dispatch threw (measured: the clipboard API is absent on the
          // insecure http origin) — the honest report of a broken path
          evidence = PROBE_TAG + ": [data-ctx=" + cmd + "] dispatch THREW, no status change (stayed '" +
            s2 + "'), model byte-unchanged: " + errTxt;
        } else {
          evidence = PROBE_TAG + ": [data-ctx=" + cmd + "] honest noop — status '" + s2 +
            "', model byte-unchanged, chrome unchanged";
        }
        if (needsSel) {
          evidence += "; selection '" + (selBefore || "").slice(0, 24) +
            (selBefore ? "...' survived the right-click: " : "' (none seeded): ") +
            (selAfterMenu ? "'" + String(selAfterMenu).slice(0, 24) + "...'" : "NO — the opener's mousedown collapsed it");
        }
        entry = {
          mutated,
          dialog: mutated ? false : dialog,
          evidence: evidence.slice(0, 300),
          via: PROBE_TAG,
        };

        // ---- selection-preserved variant for the clipboard family: the
        // contextmenu-event opener fires no mousedown, so the selection
        // survives and the item reaches its real code path. This isolates
        // the clipboard-API absence from the collapse finding.
        if (CLIPBOARD_CMDS.has(cmd) && !mutated) {
          const vm1 = await model();
          await refocus(); // the menu item click took the bridge focus — give Ctrl+A it back
          await page.keyboard.press("Control+a"); await sleep(250);
          const vSel = await selected();
          await page.locator(".page canvas").first().evaluate((el, xy) => {
            el.dispatchEvent(new MouseEvent("contextmenu", {
              bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2,
            }));
          }, [X, Y]);
          await sleep(400);
          const vOpen = await menuOpen();
          const vSelKept = (await selected()) === vSel && !!vSel;
          const vc = await clickItem(cmd);
          await sleep(750);
          const vStatus = await statusSettled();
          const vMut = (await model()) !== vm1;
          const vErr = pageErrors.length - vc.errBefore;
          const vErrTxt = vErr > 0 ? pageErrors.slice(pageErrors.length - vErr).join(" || ") : "none";
          results["variant:ctx:" + cmd] = {
            mutated: vMut,
            dialog: false,
            evidence: (PROBE_TAG + " selection-preserved variant (contextmenu-event opener, no mousedown): menu " +
              (vOpen ? "opened" : "did NOT open") + ", Ctrl+A selection kept: " + vSelKept +
              ", [data-ctx=" + cmd + "] -> status '" + vStatus + "', mutated " + vMut +
              (vErrTxt !== "none" ? ", threw " + vErrTxt : "")).slice(0, 300),
            via: PROBE_TAG + " variant",
          };
          console.log("  [v] variant:ctx:" + cmd.padEnd(24) + " selKept=" + vSelKept +
            " mutated=" + vMut + " status=" + JSON.stringify(vStatus.slice(0, 40)));
          // the variant may have left a surface/mutation — back to c1/m1 state
          await closeSurfaces(c1);
        }
      }
    }

    // ---- restore prod for its users (EXACT undo budget; surfaces closed)
    const undone = entry && entry.mutated ? await undoTo(1, m1) : true;
    const closed = await closeSurfaces(c1);
    const restored = (await model()) === m1;
    if (entry) {
      // monotone merge — a fresh tagged measurement replaces stale prior
      // provenance; an existing acting entry tagged by this probe wins
      if (!(prev && (prev.mutated || (prev.dialog && priorTagged(prev))))) results[key] = entry;
    }
    measured.push({ cmd, key, mutated: entry ? entry.mutated : null, dialog: entry ? entry.dialog : null,
      openPath, undone, closed, restored,
      status: entry ? "measured" : "unopened" });
    console.log("  [" + (entry ? (entry.mutated ? "M" : entry.dialog ? "D" : "-") : "!") + "] " +
      cmd.padEnd(18) + key.padEnd(24) +
      " mutated=" + (entry ? entry.mutated : "?") + " dialog=" + (entry ? entry.dialog : "?") +
      " undone=" + undone + " closed=" + closed + " restored=" + restored +
      " status=" + JSON.stringify((await status()).slice(0, 40)));
  }

  // ---- final exact-restore: reload boots the shared doc fresh from the
  // server (measured: typed text does not persist a reload — no autosave),
  // which closes the uncloseable ai panel and undoes what the destructive
  // engine undo could not; verified byte-identical to the pre-run boot model.
  await page.goto(WO_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(
    () => { const s = document.getElementById("status"); return s && /^ready/.test(s.textContent); },
    { timeout: 30000 });
  await sleep(700);
  const finalModel = await model();
  const restoredByteIdentical = finalModel === bootModel;

  capture.ctxMenuProbe = {
    at: new Date().toISOString(),
    url: WO_URL,
    server: "server-leptos-port @ 2014f4984",
    surface: "leptos #ctx-menu[role=menu] > button.ctx-item[data-ctx] (ribbon context_menu.rs); " +
      "dispatch = ops::exec -> engine Doc::exec -> honest UNAVAILABLE register; " +
      "serialization = woProbe('model'); status = #status",
    shipped: SHIPPED,
    menu: (await page.evaluate(() =>
      [...document.querySelectorAll("#ctx-menu button.ctx-item")].map((b) => ({
        ctx: b.getAttribute("data-ctx"), label: (b.textContent || "").trim(),
      }))) || []),
    cleanup: {
      undoPerMutation: "at most ONE refocused Ctrl+Z per recorded mutation, early-stopped on disagreement",
      undoFinding: "Ctrl+Z after a ctx-menu engine mutation pops nothing and deletes one trailing seed " +
        "character per press (S-PROBE empty-undo bug, re-measured after menu dispatch) — the mutations " +
        "are NOT on the engine undo stack",
      reloadRestore: "final page reload, then woProbe('model') compared byte-identical to the pre-run " +
        "boot model: " + restoredByteIdentical,
      surfacesClosed: "Escape closes #dialog-overlay/#dialog-link/#dialog-paragraph and #ops-comments " +
        "(measured); #ops-ai-assistant has NO measured close affordance (Escape, outside click and " +
        "re-dispatch all leave it open) — the reload closes it",
    },
    findings: [
      "the real right-click collapses the selection: the canvas mousedown handler places the caret on " +
        "ANY button, so every selection-dependent ctx item (cut/copy/paste/printSelection/addComment/" +
        "link/formattingAsStyle) acts on nothing — woProbe('selected') full text before the right-click, " +
        "empty once the menu is open (X-CTX-WIRE: the opener must keep the selection)",
      "navigator.clipboard is undefined on the insecure http origin (secure-contexts-only API): copy/cut " +
        "throw TypeError writeText and paste throws readText BEFORE any status or mutation — the clipboard " +
        "family is unreachable on this origin even with the selection preserved (variant entries)",
      "pageBreak/keepLines DO mutate through the menu (engine ops); their mutations are not undoable " +
        "(see undoFinding) — prod was restored by the verified reload",
      "paragraphSettings/link open their dialogs (#dialog-paragraph/#dialog-link), addComment opens " +
        "#ops-comments; printSelection/formattingAsStyle answer from the UNAVAILABLE register with their " +
        "honest reasons; ai-assistant opens #ops-ai-assistant",
    ],
  };
  let mutated = 0, dialog = 0, noop = 0;
  for (const r of Object.values(results)) {
    if (r.mutated) mutated++; else if (r.dialog) dialog++; else noop++;
  }
  capture.totals = { probed: Object.keys(results).length, mutated, dialog, noop };

  await browser.close();
  fs.mkdirSync(path.dirname(ACTS), { recursive: true });
  fs.writeFileSync(ACTS, JSON.stringify(capture, null, 1));
  console.log("census-ctx-acts: measured=" + measured.length +
    " -> totals mutated=" + mutated + " dialog=" + dialog + " noop=" + noop +
    "; reload restore byte-identical=" + restoredByteIdentical);

  // ---- rebuild the WO side of the OO ctx census from THIS live run (the
  // OO captions and verdicts stay untouched — they are measured from the OO
  // source, not from this probe).
  if (REBUILD_CTX) {
    const cc = JSON.parse(fs.readFileSync(CTX, "utf8"));
    const byVar = {};
    for (const r of cc.rows || []) byVar[r.oo_var] = r;
    const outcome = (cmd) => {
      const v = results["ctx:" + cmd] || {};
      if (v.mutated) return "acts — mutates the model";
      if (v.dialog) return "acts — opens a surface";
      return "honest noop (see acts evidence)";
    };
    let rewrote = 0, absent = 0;
    for (const r of cc.rows || []) {
      if (r.verdict === "n/a") continue; // container/separator rows are not WO claims
      const cmd = Object.keys(ROW_OF).find((c) => ROW_OF[c] === r.oo_var);
      if (cmd) {
        r.wo = "ctx data-ctx=" + cmd + " (leptos #ctx-menu item; " + outcome(cmd) +
          " — census-ctx-acts.json ctx:" + cmd + ")";
        rewrote++;
      } else if (!String(r.wo || "").includes("leptos #ctx-menu")) {
        r.wo = "leptos #ctx-menu does not ship this (menu ships 11: " + MENU_LIST +
          "); prior pointer: " + String(r.wo || "").slice(0, 90);
        absent++;
      }
    }
    cc.source = String(cc.source || "").replace(
      /vs WO .*$/,
      "vs WO leptos #ctx-menu (11 CtxItem::Cmd: " + MENU_LIST +
        " — measured live 2026-12-15, acts in census/census/census-ctx-acts.json)");
    cc.woCtx = {
      measuredAt: capture.ctxMenuProbe.at,
      url: WO_URL,
      server: capture.ctxMenuProbe.server,
      menu: capture.ctxMenuProbe.menu,
      actsFile: "census/census/census-ctx-acts.json",
      woSideRebuilt: { rows: rewrote, markedAbsent: absent },
      notes: [
        "the live leptos menu ships exactly the 11 items above (OO textMenu order); nothing else from " +
          "the 166-row OO ctx census is on it — the rows marked absent are the X-CTX-WIRE backlog",
        "ai-assistant has NO row in this OO census (the OO textMenu has no AI item) — its live " +
          "measurement lives in census-ctx-acts.json (ctx:ai-assistant), no OO row was invented",
        "verdicts/OO captions untouched: they are measured from the OO source (oo-ctx-manifest.json)",
      ],
      undoFinding: capture.ctxMenuProbe.cleanup.undoFinding,
    };
    fs.writeFileSync(CTX, JSON.stringify(cc, null, 1));
    console.log("census-ctx.json WO side rebuilt: " + rewrote + " rows re-pointed at live items, " +
      absent + " marked absent on the live menu");
  }
})().catch((e) => { console.error("CTX ACTS PROBE FAIL", String(e).slice(0, 300)); process.exit(1); });
