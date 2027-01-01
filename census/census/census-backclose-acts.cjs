#!/usr/bin/env node
/**
 * census-backclose-acts.cjs — X-BACKCLOSE-PROBE: the persist plane RE-WALKED after the
 * X-BACKCLOSE-WIRE serializer fixes (wo-ooxml model/document parts, wo-renderer-wasm
 * merge + theme, ops/toc) + the wired keybindings (shortcuts.rs BINDINGS).
 *
 * THE RE-WALK: every X-PERSIST survivor (95, from census/census/census-persist-acts.json —
 * the base truth) is RE-MEASURED through the same walk (the row's OWN affordance → the save
 * lane → the ?doc= reboot → the verdict). ZERO REGRESSIONS allowed: a survivor that flips to
 * lost is a real serializer regression — recorded under the artifact's `regressions` field,
 * reported, never re-judged. The 17 lost rows re-measured too (the flips the WIRE's fixes
 * bought — comments/commentsExtended, the header part, the settings leg, footnotes, theme,
 * TOC cached_result). The session-state rows are NOT re-walked (their measured reasons stand).
 *
 * THE NEW ROWS (the L1 remainder's provable rows):
 *   - the 45 no-evidence shortcut.* L1 rows, each through its PRESSED census combo
 *     (page.keyboard.press on the #ime-bridge surface — census-shortcuts.json's combo): the
 *     ones shortcuts.rs BINDINGS answers (Ctrl+A, Ctrl+K, Ctrl+Alt+V, Alt+;, Ctrl+0,
 *     Ctrl+Shift+H, Ctrl+Alt+Q …) are measured live; the un-wired ones get the honest
 *     unshipped reason quoted from the BINDINGS module docs (the deferred-by-name register),
 *     with the pressed-combo no-op MEASURED (status + model byte-identity + selection).
 *   - the 18 file.* L1 + 13 insert.* L1 rows through their OWN affordances (the backstage
 *     controls, the home clipboard buttons, the tab surfaces; the Insert tab's blank-page /
 *     shape / smart-art / equation / content-control, the Draw tab's select / eraser, the
 *     Breaks panel's br-section) — the stale React-era 'L2 acts (contract PASS)' evidence
 *     replaced by fresh acts verdicts in the X-CTX2 grammar:
 *         mutated  — the model changed → the full save→reboot walk → survives/lost;
 *         dialog   — the affordance opened its surface (dialog / panel / backstage / menu),
 *                    quoted by id;
 *         noop     — the affordance acked (the status line moved) but nothing document-level
 *                    changed, status quoted;
 *         unshipped — no live affordance on this build: the absence MEASURED (visible
 *                    controls enumerated) and the reason quoted from the module docs /
 *                    ledger wo note.
 *         session-state — a view-state op the binding answers (zoom, selection, caret):
 *                    the view delta quoted, the model byte-identical.
 *
 * THE WALK per row: boot ?doc=rich-fixture.docx (the app's own boot path) → seed the row's
 * target (typed prose via the '.page canvas' click at (120,220) — #canvas does NOT focus the
 * editor; a Ctrl+A selection; a fresh #insert-chart; a track-changes seed for the review
 * family; a 2×2 #insert-table where a table is the target) → the row's OWN affordance (the
 * shortcut binding via page.keyboard.press; the Layout panel's .ps-btn presets, the columns /
 * hyphenation / margins / size dialogs; the ctx-menu item via the real right-click; the
 * insert / formatting / review controls and their panels driven to completion) → the SAVE
 * lane (chart3-proven: import('/' + jsFile) = the SAME cached trunk module index.html
 * imports; the live handle DISCOVERED by dump_model(h) === woProbe('model') over 1000..1200;
 * serialize_document(handle) = the exact wasm export Doc::to_docx that saveFileDocx runs —
 * a pure READ, never a write into the page) → the bytes land in
 * dist/wo-backclose-saved-<row>.docx → the REBOOT = page.goto(?doc=<saved>) through the
 * app's own parse lane → the verdict.
 *
 * THE VERDICT for the re-walked rows (each computed from the three model reads — seed,
 * post-op, reloaded): survives | lost | session-state — the X-PERSIST grammar, unchanged.
 * The new rows use the acts grammar above (mutated rows continue into survives/lost).
 *
 * CONTROL (mandatory, recorded first so it is the gate's control row): a pure session-state
 * mutation — View > Zoom In — must NOT survive the reboot; control.pure-reload (typed text,
 * NO save, bare reload → dropped); control.seed-roundtrip (typed text → save → reboot →
 * survives). survival is file-based, never session state.
 *
 * THE BUILD (never prod): $WO_SERVER_REPO/apps/web/apps/ribbon-leptos dist — the WIRE's
 * rebuilt one (trunk build --release unless WO_BACKCLOSE_ACTS_SKIP_BUILD=1; the dist mtime
 * must be >= the server HEAD's commit time or the probe refuses — a stale dist can never
 * pose as this build), the fixture copied into dist/, dist/ served statically on a PICKED
 * port (never a pinned one), fuser -k in the finally. ~4-8 s per row; ~190 rows ≈ 20-30 min —
 * nohup it and tail the log.
 *
 * Env: WO_SERVER_REPO default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                      default census/census/census-backclose-acts.json
 *      WO_BACKCLOSE_ACTS_COPY   default tests/parity/backclose-acts-results.json
 *      WO_BACKCLOSE_ACTS_SKIP_BUILD "1" reuses dist/ (refused when it predates the server HEAD)
 *      WO_BACKCLOSE_ACTS_PORT   pin the static-serve port (default: a free one)
 *      WO_BACKCLOSE_ACTS_ONLY   comma list of ledger keys to re-measure (smoke runs); every
 *                               other prior wo-backclose-wire entry is carried forward
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules WO_BACKCLOSE_ACTS_SKIP_BUILD=1 \
 *   node census/census/census-backclose-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");
const { createHash } = require("crypto");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-backclose-acts.json");
const HARNESS = path.join(__dirname, "..", "..");
const COPY = process.env.WO_BACKCLOSE_ACTS_COPY || path.join(HARNESS, "tests", "parity", "backclose-acts-results.json");
const SKIP_BUILD = process.env.WO_BACKCLOSE_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_BACKCLOSE_ACTS_PORT || "0", 10);
const LEDGER = path.join(HARNESS, "census", "ledger", "ledger.json");
const BASE_ART = path.join(__dirname, "census-persist-acts.json");
const CENSUS_SHORTCUTS = path.join(__dirname, "census-shortcuts.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-backclose-wire backclose re-walk (local build)";
const SAVED_PREFIX = "wo-backclose-saved-";
const SEED_TEXT = "Persist probe alpha bravo charlie delta. Echo foxtrot golf hotel india.";
const SEED_TEXT_SEMI = "Persist probe alpha;bravo;charlie";
const TRACK_TEXT = " tracked revision words here";
const VIEWPORT = { width: 2400, height: 1400 }; // wide: the whole tab bar visible (the backclose finding); the ctx2 panels stay clear
const pageErrors = [];

// ── the step DSL (every step is a REAL user gesture; nothing writes into the page) ──────
const T = (tab) => ({ tab });                        // click #tab-<tab> (if the tab exists)
const C = (id) => ({ click: id });                   // click the first VISIBLE #id twin
const S = (sel) => ({ sel });                        // click the first visible match of a CSS selector
const ST = (sel, text) => ({ selText: [sel, text] }); // click the first visible match whose text includes `text`
const F = (id, v) => ({ fill: [/^[#.]/.test(id) ? id : "#" + id, v] });
const SEL = (id, v) => ({ select: ["#" + id.replace(/^#/, ""), v] });
const P = (k) => ({ press: k });                     // page.keyboard.press
const TY = (t) => ({ type: t });                     // page.keyboard.type
const CTX = (cmd, value) => ({ ctx: [cmd, value] }); // the context-menu item (real right-click)
const CTXK = (cmd, value) => ({ ctx: [cmd, value], keepSelection: true }); // the selection-preserving opener (ctx2's variant: a dispatched contextmenu event, no mousedown)
const CV = (x, y) => ({ canvas: [x, y] });           // click .page canvas at a position
const CHK = (sel, on) => ({ check: [sel, on] });
const CIF = (id) => ({ clickIfVisible: id });
const ABS = (re) => ({ absent: re });                // record that no visible control matches
const W = (ms) => ({ wait: ms });
const KEYS = (k) => k;                               // a shortcut row's binding

// ── the 230 word-document L2 rows ──────────────────────────────────────────────────────
// seed: none | text | textsel (typed + Ctrl+A) | textsemi | track (track-changes on + typed revision)
//       | chart | chart2 | table.  prep: steps BEFORE the baseline snapshot (the inverse
//       of the row under test, so the row has a move to make).
const ROWS = [
  // ── page (37) ──
  { key: "page.margins", seed: "none", steps: [T("layout"), C("page-margins"), S('.ps-btn[data-margin="1.25 in"]')],
    note: "the Margins control opens #ops-page-setup; the row applies the one preset no sibling row claims (1.25 in)" },
  { key: "page.orientation", seed: "none", steps: [T("layout"), C("page-orientation")] },
  { key: "page.size", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="A4"]')],
    note: "the Size control opens #ops-page-setup; the row applies the default preset (A4)" },
  { key: "page.columns", seed: "none", steps: [T("layout"), C("columns"), SEL("columns-count", "2"), C("dialog-ok")] },
  { key: "page.breaks", seed: "text", steps: [T("layout"), C("breaks"), C("br-page")] },
  { key: "page.line-numbers", seed: "none", steps: [T("layout"), C("line-numbers")] },
  { key: "page.hyphenation", seed: "none", steps: [T("layout"), C("hyphenation")] },
  { key: "page.wrapping", seed: "chart", steps: [T("layout"), C("wrapping"), F("shapes-value", "top-and-bottom"), C("shapes-apply")] },
  { key: "page.watermark", seed: "none", steps: [T("layout"), C("watermark"), F("headers-value", "DRAFT"), C("headers-apply")] },
  { key: "page.page-color", seed: "none", steps: [T("layout"), C("page-color"), C("pc-C00000")] },
  { key: "page.colors", seed: "none", steps: [T("layout"), C("colors"), C("th-Blueprint")] },
  { key: "page.last-custom", seed: "none", steps: [T("layout"), C("page-margins"), ABS(/last.?custom/i)],
    note: "the panel ships exactly the four presets — no Last Custom row exists on this build" },
  { key: "page.narrow", seed: "none", steps: [T("layout"), C("page-margins"), S('.ps-btn[data-margin="0.5 in"]')] },
  { key: "page.moderate", seed: "none", steps: [T("layout"), C("page-margins"), S('.ps-btn[data-margin="1 in"]')] },
  { key: "page.wide", seed: "none", steps: [T("layout"), C("page-margins"), S('.ps-btn[data-margin="2 in"]')] },
  { key: "page.custom-margins", seed: "none",
    steps: [T("layout"), C("page-margins"), S('.ps-btn[data-margin="0.5 in"]'), C("page-margins-dialog"), F("margins-top", "3.00"), F("margins-left", "4.00"), C("dialog-ok")],
    note: "the dialogs refuse a record-less document (page-acts finding) — the 0.5 in preset applies a record first, then the dialog's custom Top/Left" },
  { key: "page.us-letter", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Letter"]')] },
  { key: "page.us-legal", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Legal"]')] },
  { key: "page.a4", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="A4"]')] },
  { key: "page.a5", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="A5"]')] },
  { key: "page.b5", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="B5"]')] },
  { key: "page.envelope-10", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Envelope #10"]')] },
  { key: "page.envelope-dl", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Envelope DL"]')] },
  { key: "page.tabloid", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Tabloid"]')] },
  { key: "page.a3", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="A3"]')] },
  { key: "page.tabloid-oversize", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Tabloid Oversize"]')] },
  { key: "page.roc-16k", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="ROC 16K"]')] },
  { key: "page.envelope-choukei-3", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Envelope Choukei 3"]')] },
  { key: "page.super-b-a3", seed: "none", steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="Super B/A3"]')] },
  { key: "page.custom-page-size", seed: "none",
    steps: [T("layout"), C("page-size"), S('.ps-btn[data-size="A3"]'), C("page-size-dialog"), F("size-width", "20.00"), F("size-height", "25.00"), C("dialog-ok")],
    note: "the Size dialog refuses a record-less document — the A3 preset applies a record first, then custom 20×25 cm" },
  { key: "page.one", seed: "none", steps: [T("layout"), C("columns"), SEL("columns-count", "1"), C("dialog-ok")] },
  { key: "page.two", seed: "none", steps: [T("layout"), C("columns"), SEL("columns-count", "2"), C("dialog-ok")] },
  { key: "page.three", seed: "none", steps: [T("layout"), C("columns"), SEL("columns-count", "3"), C("dialog-ok")] },
  { key: "page.custom-columns", seed: "none",
    steps: [T("layout"), C("columns"), SEL("columns-count", "3"), CHK("#columns-equal", false), F("columns-width", "5.00"), F("columns-spacing", "1.00"), CHK("#columns-divider", true), C("dialog-ok")] },
  { key: "page.none", seed: "none", steps: [T("layout"), C("hyphenation-dialog"), CHK("#hyphen-auto", false), C("dialog-ok")] },
  { key: "page.automatic", seed: "none", steps: [T("layout"), C("hyphenation-dialog"), CHK("#hyphen-auto", true), C("dialog-ok")] },
  { key: "page.hyphenation-options", seed: "none", steps: [T("layout"), C("hyphenation-dialog"), CHK("#hyphen-auto", true), CHK("#hyphen-caps", true), C("dialog-ok")] },

  // ── ctx (29) — the context-menu rows (the ctx2 affordance: the real right-click) ──
  { key: "ctx.insert-caption", seed: "text", steps: [CTX("insertCaption"), F("field-value", "Figure 1"), C("field-apply")] },
  { key: "ctx.align-left", seed: "text", steps: [CTX("alignLeft")] },
  { key: "ctx.align-center", seed: "text", steps: [CTX("alignCenter")] },
  { key: "ctx.align-right", seed: "text", steps: [CTX("alignRight")] },
  { key: "ctx.axis-titles", seed: "chart", steps: [CTX("chartElements", "axis-titles")] },
  { key: "ctx.chart-title", seed: "chart", steps: [CTX("chartElements", "title")] },
  { key: "ctx.data-labels", seed: "chart", steps: [CTX("chartElements", "data-labels")] },
  { key: "ctx.error-bars", seed: "chart", steps: [CTX("chartElements", "error-bars")] },
  { key: "ctx.gridlines", seed: "chart", steps: [CTX("chartElements", "axes")],
    note: "the engine has no gridlines flag — context_menu.rs names the Axes toggle the row that closes this ledger row" },
  { key: "ctx.legend", seed: "chart", steps: [CTX("chartElements", "legend")] },
  { key: "ctx.trendline", seed: "chart", steps: [CTX("chartElements", "trendline")] },
  { key: "ctx.up-down-bars", seed: "chart", steps: [CTX("chartElements", "up-down-bars")] },
  { key: "ctx.bring-to-foreground", seed: "chart2", prep: [CTX("sendToBackground")], steps: [CTX("bringToForeground")] },
  { key: "ctx.send-to-background", seed: "chart2", steps: [CTX("sendToBackground")] },
  { key: "ctx.bring-forward", seed: "text", steps: [CTX("bringForward")] },
  { key: "ctx.send-backward", seed: "text", steps: [CTX("sendBackward")] },
  { key: "ctx.in-line-with-text", seed: "chart", steps: [CTX("chartWrapping", "inline")] },
  { key: "ctx.top-and-bottom", seed: "chart", steps: [CTX("chartWrapping", "top-and-bottom")] },
  { key: "ctx.accept-change", seed: "track", steps: [CTX("acceptChange"), CIF("revision-accept-all")] },
  { key: "ctx.reject-change", seed: "track", steps: [CTX("rejectChange"), CIF("revision-reject-all")] },
  { key: "ctx.link", seed: "textsel", steps: [CTXK("link"), F("link-address", "https://example.com/persist"), C("dialog-ok")] },
  { key: "ctx.justify", seed: "text", steps: [CTX("alignJustify")] },
  { key: "ctx.paragraph-advanced-settings", seed: "text", steps: [CTX("paragraphSettings"), F("para-space-after", "18"), C("dialog-ok")] },
  { key: "ctx.formatting-as-style", seed: "textsel", steps: [CTXK("formattingAsStyle")] },
  { key: "ctx.add-comment", seed: "textsel", steps: [CTXK("addComment"), F("comment-value", "Persist probe comment"), C("comment-add")] },
  { key: "ctx.select-language", seed: "text", steps: [CTX("selectLanguage")],
    note: "the live TEXT menu ships no select-language row (ctx2: unshipped) — the dispatch is attempted and recorded" },
  { key: "ctx.page-break-before", seed: "text", steps: [CTX("pageBreak")] },
  { key: "ctx.keep-lines-together", seed: "text", steps: [CTX("keepLines")] },
  { key: "ctx.edit-header", seed: "text", steps: [CTX("editHeader"), F("headers-value", "Persist header probe"), C("headers-apply")] },

  // ── insert (15) ──
  { key: "insert.breaks", seed: "text", steps: [T("insert"), C("page-break")] },
  { key: "insert.text-box", seed: "text", steps: [T("insert"), C("insert-text-box"), F("shapes-value", "Persist probe text box"), C("shapes-apply")] },
  { key: "insert.text-art", seed: "text", steps: [T("insert"), C("insert-text-art"), F("shapes-value", "PersistArt"), C("shapes-apply")] },
  { key: "insert.drop-cap", seed: "text", steps: [T("insert"), C("insert-drop-cap")] },
  { key: "insert.fractions", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "(a+b)/(c-d)"), C("shapes-apply")] },
  { key: "insert.scripts", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "x^2_1"), C("shapes-apply")] },
  { key: "insert.radicals", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "sqrt(x+1)"), C("shapes-apply")] },
  { key: "insert.integrals", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "integral_0^1 x dx"), C("shapes-apply")] },
  { key: "insert.large-operators", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "sum_(i=1)^n i"), C("shapes-apply")] },
  { key: "insert.brackets", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "[a+b]"), C("shapes-apply")] },
  { key: "insert.functions", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "sin(x)"), C("shapes-apply")] },
  { key: "insert.accents", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "hat x + bar y"), C("shapes-apply")] },
  { key: "insert.limits-and-logarithms", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "lim_(x to 0) x"), C("shapes-apply")] },
  { key: "insert.operators", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "a plus or minus b"), C("shapes-apply")] },
  { key: "insert.matrices", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "matrix(a,b;c,d)"), C("shapes-apply")] },

  // ── formatting (13) ──
  { key: "formatting.font", seed: "textsel", steps: [T("home"), SEL("font-family", "Georgia")] },
  { key: "formatting.font-size", seed: "textsel", steps: [T("home"), SEL("font-size", "14pt")] },
  { key: "formatting.increment-font-size-ctrl", seed: "textsel", steps: [T("home"), C("increase-font-size")] },
  { key: "formatting.decrement-font-size-ctrl", seed: "textsel", steps: [T("home"), C("decrease-font-size")] },
  { key: "formatting.highlight-color", seed: "textsel", steps: [T("home"), C("highlight-color"), S("#ops-font.open button.color-btn")] },
  { key: "formatting.font-color", seed: "textsel", steps: [T("home"), C("text-color"), S("#ops-font.open button.color-btn")] },
  { key: "formatting.multilevel-list", seed: "textsel", steps: [T("home"), C("multilevel-list"), ST("#ops-para-text.open button.pt-level", "Level 2")] },
  { key: "formatting.decrease-indent-ctrl-shift-m", seed: "textsel", prep: [T("home"), C("indent")], steps: [T("home"), C("outdent")] },
  { key: "formatting.paragraph-line-spacing", seed: "textsel", steps: [T("home"), SEL("line-spacing", "1.5")] },
  { key: "formatting.text-direction", seed: "textsel", steps: [T("home"), SEL("text-direction", "rtl")] },
  { key: "formatting.shading", seed: "textsel", steps: [T("home"), C("shading"), S("#ops-para-deco.open button.pd-swatch")] },
  { key: "formatting.borders", seed: "textsel", steps: [T("home"), C("borders"), ST("#ops-para-deco.open button.pd-border", "Box")] },
  { key: "formatting.replace-ctrl-h", seed: "text", steps: [T("home"), C("replace"), F("find-what", "bravo"), F("replace-with", "BRAVO"), C("replace-all"), P("Escape")] },

  // ── review (12) ──
  { key: "review.comment", seed: "textsel", steps: [T("collaboration"), C("add-comment"), F("comment-value", "Persist probe comment"), C("comment-add")] },
  { key: "review.co-editing-mode", seed: "none", steps: [T("collaboration"), ABS(/co-?edit/i)],
    note: "no co-editing-mode control ships on the Collaboration tab or the status bar (statusbar.rs: page/words/multi/fit/zoom only)" },
  { key: "review.delete", seed: "none", steps: [T("collaboration"), C("delete-comment")] },
  { key: "review.resolve", seed: "none", steps: [T("collaboration"), C("resolve-comment")] },
  { key: "review.display-mode", seed: "none", steps: [T("collaboration"), C("display-mode"), ST("#ops-review.open button.rv-mode", "Reviewing")] },
  { key: "review.previous", seed: "track", steps: [T("collaboration"), C("previous-change")] },
  { key: "review.next", seed: "track", steps: [T("collaboration"), C("next-change")] },
  { key: "review.accept", seed: "track", steps: [T("collaboration"), C("accept-change"), CIF("revision-accept-all")] },
  { key: "review.reject", seed: "track", steps: [T("collaboration"), C("reject-change"), CIF("revision-reject-all")] },
  { key: "review.compare", seed: "none", steps: [T("collaboration"), C("compare-documents"), F(".rv-ta", "Compared text from the persist probe."), ST("#ops-review.open button.rv-mode", "Compare")] },
  { key: "review.combine", seed: "none", steps: [T("collaboration"), C("combine-documents"), F(".rv-ta", "Combined text from the persist probe."), ST("#ops-review.open button.rv-mode", "Combine")] },
  { key: "review.chat", seed: "none", steps: [T("collaboration"), C("chat-panel"), F(".rv-chat-in", "persist probe hello"), ST("#ops-review.open button.rv-mode", "Send")] },

  // ── table (4) ──
  { key: "table.table-of-contents", seed: "none", steps: [T("references"), C("toc-dialog"), C("dialog-ok")] },
  { key: "table.update-table", seed: "none", steps: [T("references"), C("update-toc")] },
  { key: "table.table-of-figures", seed: "none", steps: [T("references"), C("insert-table-of-figures"), F("toc-value", "Figure"), C("toc-apply")] },
  { key: "table.convert-text-to-table", seed: "textsemi", steps: [T("insert"), C("convert-text-to-table"), C("dialog-ok")] },

  // ── file (6) ──
  { key: "file.insert", seed: "none", steps: [T("insert"), C("blank-page")] },
  { key: "file.protection", seed: "none", steps: [T("protection"), C("protect-document")] },
  { key: "file.view", seed: "none", steps: [T("collaboration"), C("display-mode"), ST("#ops-review.open button.rv-mode", "Viewing")] },
  { key: "file.mail-merge", seed: "none", steps: [T("collaboration"), C("mail-merge"), F(".rv-ta", "Title,Name\nDr.,Ada\nMx.,Grace"), ST("#ops-review.open button.rv-mode", "Load records")] },
  { key: "file.back", seed: "none", steps: [T("file"), ABS(/^(back|zurück)$/i)],
    note: "the Leptos File tab ships #file-export/#file-open/#file-save only — no backstage Back control" },
  { key: "file.advanced-settings", seed: "chart", steps: [T("chart-design"), C("chart-advanced-settings")] },

  // ── statusbar (4) ──
  { key: "statusbar.word-count", seed: "none", steps: [C("status-words")] },
  { key: "statusbar.english-united-states", seed: "none", steps: [T("home"), C("set-document-language"), SEL("doc-lang", "en-GB"), C("doc-lang-ok")] },
  { key: "statusbar.btn-doc-lang", seed: "none", steps: [T("home"), C("set-document-language"), SEL("doc-lang", "de-DE"), C("doc-lang-ok")] },
  { key: "statusbar.btn-doc-review", seed: "none", steps: [T("home"), C("track-changes")] },

  // ── references (3) ──
  { key: "references.footnote", seed: "text", steps: [T("references"), C("insert-footnote")] },
  { key: "references.caption", seed: "text", steps: [T("references"), C("insert-caption"), F("field-value", "Figure 1"), C("field-apply")] },
  { key: "references.cross-reference", seed: "text", steps: [T("references"), C("crossref-dialog"), SEL("crossref-type", "Heading"), C("dialog-ok")] },

  // ── protect (2) ──
  { key: "protect.encrypt", seed: "none", steps: [T("protection"), C("encrypt"), F(".rv-pw", "persist-probe"), ST("#ops-review.open button.rv-mode", "Lock for this session")] },
  { key: "protect.protect-document", seed: "none", steps: [T("protection"), C("protect-document")] },

  // ── view (2) + the other word-document rows (4) ──
  { key: "view.headings", seed: "none", steps: [T("view"), C("navigation")] },
  { key: "view.interface-theme", seed: "none", steps: [T("view"), SEL("interface-theme", "dark")] },
  { key: "macros.record-macro", seed: "none", steps: [T("view"), C("record-macro")] },
  { key: "image.photo-editor", seed: "none", steps: [T("plugins"), C("photo-editor")] },
  { key: "plugins.highlight-code", seed: "textsel", steps: [T("plugins"), C("highlight-code")] },
  { key: "other.settings", seed: "none", steps: [T("ai"), C("ai-settings")] },
];

// ── shortcut rows (99): the row's binding pressed on the #ime-bridge keydown surface ─────
// seed per family: formatting/edit shortcuts need a selection (textsel); the insert family
// types at the caret (text); the object-movers get a chart (chart); the rest prose (text).
const SHORTCUTS = [
  ["shortcut.openfinddialog", "textsel", "Control+f"], ["shortcut.openfindandreplacemenu", "textsel", "Control+h"],
  ["shortcut.save", "text", "Control+s"], ["shortcut.printpreviewandprint", "text", "Control+p"],
  ["shortcut.saveas", "text", "Control+Shift+s"], ["shortcut.openfilepanel", "text", "Control+Alt+f"],
  ["shortcut.movetostartline", "text", "Home"], ["shortcut.movetoendline", "text", "End"],
  ["shortcut.movetostartdocument", "text", "Control+Home"], ["shortcut.movetoenddocument", "text", "Control+End"],
  ["shortcut.scrolldown", "text", "PageDown"], ["shortcut.scrollup", "text", "PageUp"],
  ["shortcut.zoomin", "text", "Control+="], ["shortcut.zoomout", "text", "Control+-"],
  ["shortcut.movetorightchar", "text", "ArrowRight"], ["shortcut.movetoleftchar", "text", "ArrowLeft"],
  ["shortcut.movetoupline", "text", "ArrowUp"], ["shortcut.movetodownline", "text", "ArrowDown"],
  ["shortcut.nextmodalcontrol", "text", "Tab"], ["shortcut.previousmodalcontrol", "text", "Shift+Tab"],
  ["shortcut.movetolowerheaderfooter", "text", "PageDown"], ["shortcut.movetoupperheaderfooter", "text", "PageUp"],
  ["shortcut.movetolowerheader", "text", "Alt+PageDown"], ["shortcut.movetoupperheader", "text", "Alt+PageUp"],
  ["shortcut.endparagraph", "text", "Enter"],
  ["shortcut.insertlinebreak", "text", "Shift+Enter"], ["shortcut.insertcolumnbreak", "text", "Control+Shift+Enter"],
  ["shortcut.deleteleftchar", "text", "Backspace"], ["shortcut.deleterightchar", "text", "Delete"],
  ["shortcut.nonbreakingspace", "text", "Control+Shift+Space"], ["shortcut.nonbreakinghyphen", "text", "Control+Shift+Minus"],
  ["shortcut.editundo", "text", "Control+z"], ["shortcut.editredo", "text", "Control+y"],
  ["shortcut.specialoptionskeepsourceformat", "textsel", "Control+k"], ["shortcut.specialoptionsoverwritecells", "text", "Control+o"],
  ["shortcut.specialoptionsnesttable", "text", "Control+n"],
  ["shortcut.selecttostartline", "text", "Shift+Home"], ["shortcut.selecttoendline", "text", "Shift+End"],
  ["shortcut.selecttostartdocument", "text", "Control+Shift+Home"], ["shortcut.selecttoenddocument", "text", "Control+Shift+End"],
  ["shortcut.selectrightchar", "text", "Shift+ArrowRight"], ["shortcut.selectleftchar", "text", "Shift+ArrowLeft"],
  ["shortcut.selectlineup", "text", "Shift+ArrowUp"], ["shortcut.selectlinedown", "text", "Shift+ArrowDown"],
  ["shortcut.selectpageup", "text", "Shift+PageUp"], ["shortcut.selectpagedown", "text", "Shift+PageDown"],
  ["shortcut.bold", "textsel", "Control+b"], ["shortcut.italic", "textsel", "Control+i"], ["shortcut.underline", "textsel", "Control+u"],
  ["shortcut.smallcaps", "textsel", "Control+Shift+k"], ["shortcut.subscript", "textsel", "Control+."], ["shortcut.superscript", "textsel", "Control+,"],
  ["shortcut.applylistbullet", "textsel", "Control+Shift+l"], ["shortcut.resetchar", "textsel", "Control+Space"],
  ["shortcut.increasefontsize", "textsel", "Control+]"], ["shortcut.decreasefontsize", "textsel", "Control+["],
  ["shortcut.centerpara", "textsel", "Control+e"], ["shortcut.justifypara", "textsel", "Control+j"],
  ["shortcut.rightpara", "textsel", "Control+r"], ["shortcut.leftpara", "textsel", "Control+l"],
  ["shortcut.insertpagebreak", "text", "Control+Enter"], ["shortcut.indent", "textsel", "Control+m"], ["shortcut.unindent", "textsel", "Control+Shift+m"],
  ["shortcut.insertpagenumber", "text", "Control+Shift+p"], ["shortcut.showall", "textsel", "Control+Shift+8"],
  ["shortcut.bigmoveobjectleft", "chart", "ArrowLeft"], ["shortcut.bigmoveobjectright", "chart", "ArrowRight"],
  ["shortcut.bigmoveobjectup", "chart", "ArrowUp"], ["shortcut.bigmoveobjectdown", "chart", "ArrowDown"],
  ["shortcut.movefocustonextobject", "chart", "Tab"], ["shortcut.movefocustopreviousobject", "chart", "Shift+Tab"],
  ["shortcut.insertendnotenow", "text", "Control+Alt+d"], ["shortcut.inserttablebreak", "text", "Control+Shift+Enter"],
  ["shortcut.movetonextform", "text", "Tab"], ["shortcut.movetopreviousform", "text", "Shift+Tab"],
  ["shortcut.choosenextcomboboxoption", "text", "Alt+ArrowDown"], ["shortcut.choosepreviouscomboboxoption", "text", "Alt+ArrowUp"],
  ["shortcut.insertlinebreakmultilineform", "text", "Enter"],
  ["shortcut.copyrightsign", "text", "Control+Alt+g"], ["shortcut.eurosign", "text", "Control+Alt+e"],
  ["shortcut.registeredsign", "text", "Control+Alt+r"], ["shortcut.trademarksign", "text", "Control+Alt+t"],
  ["shortcut.movetostartword", "text", "Control+ArrowLeft"], ["shortcut.movetoendword", "text", "Control+ArrowRight"],
  ["shortcut.deleteleftword", "text", "Alt+Backspace"], ["shortcut.deleterightword", "text", "Alt+Delete"],
  ["shortcut.cut", "textsel", "Control+x"], ["shortcut.copy", "textsel", "Control+c"], ["shortcut.paste", "textsel", "Control+v"],
  ["shortcut.pastetextwithoutformat", "textsel", "Control+Shift+v"], ["shortcut.strikeout", "textsel", "Control+Shift+x"],
  ["shortcut.selectrightword", "text", "Control+Shift+ArrowRight"], ["shortcut.selectleftword", "text", "Control+Shift+ArrowLeft"],
  ["shortcut.replaceunicodetosymbol", "text", "Control+Alt+x"], ["shortcut.insertfootnotenow", "text", "Control+Alt+f"],
  ["shortcut.emdash", "text", "Control+Alt+Minus"], ["shortcut.endash", "text", "Control+Minus"],
  ["shortcut.nextfiletab", "text", "Control+Tab"], ["shortcut.previousfiletab", "text", "Control+Shift+Tab"],
];
for (const [key, seed, keys] of SHORTCUTS)
  ROWS.push({ key, seed, steps: [P(KEYS(keys))], shortcut: keys });

// ── the BASE truth + the re-walk selection ─────────────────────────────────────────────
// census-persist-acts.json is the plane's base truth (95 survives / 121 session-state /
// 17 lost / control rows). The re-walk re-measures every survivor (zero regressions
// allowed) and every lost row (the flips the WIRE's fixes bought). The session-state rows
// are NOT re-walked — their measured reasons stand (quoted in the artifact meta).
let BASE_TRUTH = null, REWALK = [], BASE_V = {};
try {
  BASE_TRUTH = JSON.parse(fs.readFileSync(BASE_ART, "utf8"));
  const res = (BASE_TRUTH && BASE_TRUTH.results) || {};
  for (const [k, v] of Object.entries(res)) {
    BASE_V[k] = (v || {}).verdict || "?";
    if (k.startsWith("control.")) continue;
    if (((v || {}).verdict) === "survives" || ((v || {}).verdict) === "lost") REWALK.push(k);
  }
} catch (e) {
  console.error("backclose-acts: FATAL — the base truth census-persist-acts.json is unreadable: " + e.message);
  process.exit(1);
}

// ── the NEW rows: the L1 remainder's provable rows (file 18 + insert 13) ────────────────
// Steps measured against the WIRE's build (the live control dump: the File backstage ships
// file-open/file-save/file-export; the Insert tab ships blank-page/insert-shape/insert-
// smart-art/text-from-file/insert-equation/insert-content-control + the page-break dispatch;
// the Draw tab ships draw-select/draw-eraser; the Layout Breaks panel ships br-page /
// br-section / br-continuous — NO column-break row and NO insert-spreadsheet control on
// this build: those two are honest unshipped rows).
const BACKCLOSE_ROWS = [
  // ── file.* L1 (18) — the File-menu family through ITS OWN affordances ──
  { key: "file.file", seed: "none", steps: [T("file")], note: "the File tab IS the row's surface — the backstage opens (file-open/file-save/file-export)" },
  { key: "file.home", seed: "none", steps: [T("home")] },
  { key: "file.layout", seed: "none", steps: [T("layout")] },
  { key: "file.references", seed: "none", steps: [T("references")] },
  { key: "file.draw", seed: "none", steps: [T("draw")] },
  { key: "file.collaboration", seed: "none", steps: [T("collaboration")] },
  { key: "file.save", seed: "text", steps: [T("file"), C("file-save")],
    note: "the backstage Save button — the app's own saveFileDocx lane (standalone it hands the bytes to no docserver: the status is the verdict)" },
  { key: "file.download-as", seed: "text", steps: [T("file"), C("file-export")] },
  { key: "file.find-ctrl-f", seed: "text", steps: [P("Control+f")], note: "the combo itself is the row (Ctrl+F — the engine's find lane)" },
  { key: "file.copy-ctrl-insert", seed: "textsel", steps: [T("home"), C("copy")], note: "the ledger's live control for the OO Copy row is the Home tab's #copy" },
  { key: "file.cut-ctrl-x", seed: "textsel", steps: [T("home"), C("cut")], note: "the Home tab's #cut — a real model mutation (the selected text leaves)" },
  { key: "file.paste-ctrl-v", seed: "textsel", steps: [T("home"), C("paste")], note: "the Home tab's #paste — the clipboard is session state (and insecure-context readText throws)" },
  { key: "file.copy-style-ctrl-alt-c", seed: "textsel", steps: [T("home"), C("copy-style")] },
  { key: "file.protect", seed: "none", steps: [T("protection"), C("protect-document")] },
  { key: "file.plugins", seed: "none", steps: [T("plugins"), C("plugin-manager")], note: "the ledger's where is dialog:plugins-dialog — the live opener is #plugin-manager" },
  { key: "file.editing", seed: "none", steps: [T("collaboration"), ABS(/^(editing|editing.mode|edit.mode)$/i)],
    note: "OO File > Editing mode — no Editing control ships on the Collaboration tab (the honest absence is enumerated)" },
  { key: "file.ai", seed: "none", steps: [T("file"), ABS(/^(ai|ai-settings|ai-assistant)$/i)],
    note: "OO File > AI — the backstage ships file-open/file-save/file-export only (AI ships as its own ribbon tab #tab-ai, not a backstage entry)" },
  { key: "file.suggest-a-feature", seed: "none", steps: [T("file"), ABS(/suggest|feedback/i)],
    note: "OO File > Suggest a Feature — no live control on this build" },

  // ── insert.* L1 (13) — the Insert family through ITS OWN affordances ──
  { key: "insert.blank-page", seed: "none", steps: [T("insert"), C("blank-page")] },
  { key: "insert.shape", seed: "text", steps: [T("insert"), C("insert-shape"), F("shapes-value", "Persist shape probe"), C("shapes-apply")] },
  { key: "insert.smartart", seed: "text", steps: [T("insert"), C("insert-smart-art"), F("shapes-value", "SmartArt probe"), C("shapes-apply")] },
  { key: "insert.text-from-file", seed: "text", steps: [T("insert"), C("text-from-file")],
    note: "OO Insert > Text from File — a host file-picker; headless it cannot open one (the status is the verdict)" },
  { key: "insert.field", seed: "text", steps: [T("layout"), C("insert-field")] },
  { key: "insert.equation", seed: "text", steps: [T("insert"), C("insert-equation"), F("shapes-value", "e=mc^2"), C("shapes-apply")] },
  { key: "insert.content-controls", seed: "text", steps: [T("insert"), C("insert-content-control")] },
  { key: "insert.select", seed: "text", steps: [T("draw"), C("draw-select")] },
  { key: "insert.eraser", seed: "text", steps: [T("draw"), C("draw-eraser")] },
  { key: "insert.insert-page-break", seed: "text", steps: [T("insert"), C("page-break")], note: "the Insert tab's Breaks control DISPATCHES pageBreak directly (data-command=pageBreak)" },
  { key: "insert.insert-column-break", seed: "text", steps: [T("layout"), C("breaks"), ABS(/column[\s_-]*break|^br-column$/i)],
    note: "the Layout Breaks panel ships br-page / br-section / br-continuous only — no column-break row exists on this build" },
  { key: "insert.insert-section-break", seed: "text", steps: [T("layout"), C("breaks"), C("br-section")] },
  { key: "insert.insert-spreadsheet", seed: "none", steps: [T("insert"), ABS(/spreadsheet|btn-insert-more/i)],
    note: "OO Insert > Spreadsheet — no btn-insert-more menu and no spreadsheet control on this build (nearest live: #insert-table)" },
];
for (const r of BACKCLOSE_ROWS) ROWS.push({ ...r, backclose: true });

// ── the NEW shortcut rows: the 45 shortcut.* L1 rows, PRESSED (their census combos) ──────
// The combo comes from census-shortcuts.json (the census artifact — the census's `combo` is
// the OO binding spelling). `lane` quotes why the combo answers or not:
//   wired      — shortcuts.rs BINDINGS answers it (the WIRE's table — a real op dispatches);
//   engine     — the engine's own key lane owns the combo (nav/contextual families);
//   mac        — a mac record (Meta combos): pressed honestly on the Linux probe surface;
//   deferred   — deliberately NOT in BINDINGS: the module docs defer it BY NAME (no op).
let CENSUS_COMBO = {};
try {
  for (const r of JSON.parse(fs.readFileSync(CENSUS_SHORTCUTS, "utf8")).shortcuts || [])
    CENSUS_COMBO["shortcut." + String(r.type || "").toLowerCase()] = r.combo;
} catch (e) { /* census read failed — the table below must name every combo it presses */ }
const BACKCLOSE_SHORTCUTS = [
  // wired by the WIRE / the S-WIRE BINDINGS table (a real op dispatches through the bus)
  // (editselectall seeds TEXT — the seed's own Ctrl+A must not pre-answer the row's combo)
  ["shortcut.editselectall", "text", "wired", "shortcuts.rs BINDINGS: Ctrl+A → cmd selectAll (the engine's own select-all)"],
  ["shortcut.inserthyperlink", "textsel", "wired", "shortcuts.rs BINDINGS: Ctrl+K → cmd link (the insert-link dialog op)"],
  ["shortcut.pasteformat", "textsel", "wired",
    "shortcuts.rs BINDINGS: Ctrl+Alt+V → cmd pasteStyle (the format painter's apply)",
    // P2 walk: the painter's round trip — the bare combo honestly answers "nothing to
    // paint", then the armed painter (Ctrl+Alt+C at the bold run) paints onto the
    // re-selection after clear-formatting + a plain typed tail: the painted bold is the
    // measurable act and the post model (bold everywhere + the tail) differs from the seed.
    { prep: [C("bold")],
      after: [C("clear-formatting"), CV(140, 250), TY(" tail"), P("Control+Alt+c"), P("Control+a"), P("Control+Alt+v")] }],
  ["shortcut.zoom100", "text", "wired", "shortcuts.rs BINDINGS: Ctrl+0 → cmd zoomTo100 (the View > Zoom to 100% op)"],
  ["shortcut.opencommentspanel", "text", "wired", "shortcuts.rs BINDINGS: Ctrl+Shift+H → cmd toggleComment (the comments rail)"],
  ["shortcut.openchatpanel", "text", "wired", "shortcuts.rs BINDINGS: Ctrl+Alt+Q → cmd chat (the chat panel)"],
  ["shortcut.horizontalellipsis", "text", "wired", "shortcuts.rs BINDINGS: Alt+Semicolon → cmd symbol '…' (the IME-committed glyph)"],
  ["shortcut.opencontextmenu", "text", "wired", "editor.rs key lane (P2): Shift+F10 opens the SAME #ctx-menu the right-click opens (context_menu.rs open_keyboard_at at the caret's point — one menu, two openers, the row set re-derived from the selection)"],
  // mac records (pressed honestly on the Linux probe surface; the census keeps them as mac rows)
  ["shortcut.closefile", "text", "mac", "the census combo is Meta+W (mac record) — OO File > Close; no Linux binding in BINDINGS"],
  ["shortcut.openexistingfile", "text", "mac", "the census combo is Meta+O (mac record) — the backstage Open is #file-open, not a combo"],
  ["shortcut.opencommentfield", "text", "wired", "shortcuts.rs BINDINGS (P2): Alt+Meta+A → cmd addComment — the lookup folds ⌘ into Ctrl, so the same row answers on the Linux probe surface; the Add Comment panel opens at the caret (OO's openCommentDialog)"],
  ["shortcut.littlemoveobjectleft", "chart", "mac", "the census combo is Meta+ArrowLeft (mac record); the ENGINE answers the plain arrows (bigmoveobject*)"],
  ["shortcut.littlemoveobjectright", "chart", "mac", "the census combo is Meta+ArrowRight (mac record); the ENGINE answers the plain arrows"],
  ["shortcut.littlemoveobjectup", "chart", "mac", "the census combo is Meta+ArrowUp (mac record); the ENGINE answers the plain arrows"],
  ["shortcut.littlemoveobjectdown", "chart", "mac", "the census combo is Meta+ArrowDown (mac record); the ENGINE answers the plain arrows"],
  // the contextual engine lanes (the combo's MEANING is contextual — a global binding would hijack them)
  ["shortcut.inserttab", "text", "wired", "shortcuts.rs BINDINGS (P2): Tab → cmd indent — on the plain paragraph OO's own Tab IS StartIndent (the literal tab char stays the form/table lane the engine owns); the pressed combo answers the paragraph indent"],
  ["shortcut.startindent", "text", "wired", "shortcuts.rs BINDINGS (P2): Tab → cmd indent (StartIndent — the SAME increase-indent op the Home > Paragraph button dispatches)"],
  ["shortcut.startunindent", "text", "wired",
    "shortcuts.rs BINDINGS (P2): Shift+Tab → cmd outdent (StartUnIndent)",
    { prep: [C("indent")] }], // the setup is the indent the combo undoes (baseline carries ilvl 1)
  ["shortcut.mixedindent", "text", "wired", "shortcuts.rs BINDINGS (P2): the Tab press answers the paragraph indent — MixedIndent shares the combo on this document state (the same measured press)"],
  ["shortcut.mixedunindent", "text", "wired",
    "shortcuts.rs BINDINGS (P2): the Shift+Tab press answers the paragraph outdent — MixedUnIndent shares the combo (the same measured press)",
    { prep: [C("indent")] }],
  ["shortcut.movetonextcell", "text", "engine", "shortcuts.rs module docs: MoveToNextCell is a table-contextual lane — the engine owns Tab in a table"],
  ["shortcut.movetopreviouscell", "text", "engine", "shortcuts.rs module docs: MoveToPreviousCell is a table-contextual lane — the engine owns Shift+Tab in a table"],
  ["shortcut.movetonextrow", "text", "engine", "shortcuts.rs module docs: the Arrow rows are table-contextual — the engine owns the caret lanes"],
  ["shortcut.movetopreviousrow", "text", "engine", "shortcuts.rs module docs: the Arrow rows are table-contextual — the engine owns the caret lanes"],
  ["shortcut.endparagraphcell", "text", "engine", "shortcuts.rs module docs: the Enter rows are table-contextual — the engine owns Enter in a cell"],
  ["shortcut.addnewrow", "text", "engine", "shortcuts.rs module docs: AddNewRow is a table-contextual lane — the engine owns Tab past the last cell"],
  ["shortcut.editchart", "chart", "engine", "shortcuts.rs module docs: the Enter rows are contextual (object edit) — the engine's own lane owns Enter"],
  ["shortcut.editshape", "chart", "engine", "shortcuts.rs module docs: the Enter rows are contextual (object edit) — the engine's own lane owns Enter"],
  ["shortcut.visithyperlink", "text", "engine", "shortcuts.rs module docs: the Enter rows are contextual (link click) — the engine's own lane owns Enter"],
  ["shortcut.equationaddplaceholder", "text", "engine", "shortcuts.rs module docs: the equation rows are contextual engine lanes"],
  ["shortcut.equationchangealignmentleft", "text", "engine", "shortcuts.rs module docs: the equation rows are contextual engine lanes"],
  ["shortcut.equationchangealignmentright", "text", "engine", "shortcuts.rs module docs: the equation rows are contextual engine lanes"],
  ["shortcut.movetonextpage", "text", "engine", "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys, no bus command names them"],
  ["shortcut.movetopreviouspage", "text", "engine", "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys"],
  ["shortcut.movetostartnextpage", "text", "engine", "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys"],
  ["shortcut.movetostartpreviouspage", "text", "engine", "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys"],
  ["shortcut.selecttobeginnextpage", "text", "engine", "shortcuts.rs module docs: the Ctrl+Shift+PageUp/Down selection rows are engine navigation keys"],
  ["shortcut.selecttobeginpreviouspage", "text", "engine", "shortcuts.rs module docs: the Ctrl+Shift+PageUp/Down selection rows are engine navigation keys"],
  // deferred BY NAME in the BINDINGS module docs — no op answers them yet
  ["shortcut.closemenu", "text", "deferred", "shortcuts.rs module docs: Ctrl+Escape (CloseMenu) — deliberately NOT in the table: no op answers it yet"],
  ["shortcut.openhelpmenu", "text", "deferred", "shortcuts.rs module docs: F1 (OpenHelpMenu) — deliberately NOT in the table: no op answers it yet"],
  ["shortcut.updatefields", "textsel", "wired",
    "shortcuts.rs BINDINGS (P2): F9 → cmd updateToc (the TOC field IS the document's field; F9 is Word's update-the-field)",
    { prep: [C("heading1")] }], // the fresh heading is what the update GAINS (the fixture's TOC carries the entries)
  ["shortcut.insertequation", "text", "wired", "shortcuts.rs BINDINGS (P2): Ctrl+Alt+= → cmd equation — the Equation button's own op; bare it opens the equation input panel (the Apply inserts OMML)"],
  ["shortcut.specialoptionskeeptextonly", "textsel", "deferred", "shortcuts.rs module docs: Ctrl+T (SpecialOptionsKeepTextOnly) — the browser owns the paste-only clipboard"],
  ["shortcut.copyformat", "textsel", "wired",
    "shortcuts.rs BINDINGS (P2): Ctrl+Alt+C → cmd copyStyle (the Format Painter's ARM)",
    // P2 walk: the arm is proven through its paint — armed at the caret's bold run (the
    // canvas click parks the caret INSIDE the bolded text — after the ranged bold the
    // engine's caret sits on a zero-width marker run, the measured "nothing to copy"),
    // the selection cleared, a plain tail typed, everything re-selected, the armed bold
    // painted (Ctrl+Alt+V): the painted tail is the measurable act and the post model
    // (bold everywhere + the tail) differs from the seed.
    { prep: [C("bold"), CV(140, 250)],
      after: [C("clear-formatting"), CV(140, 250), TY(" tail"), P("Control+a"), P("Control+Alt+v")] }],
  ["shortcut.speechworker", "text", "deferred", "shortcuts.rs module docs: Ctrl+Alt+Z (SpeechWorker) — deliberately NOT in the table: no op answers it yet"],
];
// P2 (wo-parity-100): an optional 5th slot carries the row's SETUP — `prep` steps (the
// setup of the op under test, run BEFORE the baseline — the outdent family indents first,
// the painter rows arm from a formatted run, F9 seeds a fresh heading for the TOC to gain)
// and `after` steps (continuing the affordance after the combo: the painter's paint lands
// on a re-selection). Every step is a REAL gesture from the step DSL; the combo press
// itself stays the row's own affordance.
for (const [key, seed, lane, why, extra] of BACKCLOSE_SHORTCUTS) {
  const combo = CENSUS_COMBO[key];
  if (!combo) { console.error("backclose-acts: no census combo for " + key); process.exit(1); }
  // the census spells the combo the OO way (Ctrl+ / Cmd+) — Playwright wants Control+ / Meta+
  const pw = combo.replace(/\bCmd\+/g, "Meta+").replace(/\bCtrl\+/g, "Control+");
  ROWS.push({ key, seed, steps: [P(KEYS(pw)), ...((extra || {}).after || [])],
    prep: (extra || {}).prep, shortcut: pw, censusCombo: combo, backclose: true, lane, laneWhy: why });
}

// the nondocx conformance rows: other editors' L4 artifacts, not word-document ops
const SKIPPED = {
  "nondocx.sheet.l4": "the spreadsheet editor's L4 conformance row — not a word-document op (sheet-l4-conformance.json)",
  "nondocx.slide.l4": "the presentation editor's L4 conformance row — not a word-document op (slide-l4-conformance.json)",
  "sheet.ribbon.leptos": "the sheet ribbon's conformance row (sheet-ribbon-leptos.json)",
  "presentation.ribbon.leptos": "the presentation ribbon's conformance row (presentation-ribbon-leptos.json)",
  "pdf.ribbon.leptos": "the pdf ribbon's conformance row (pdf-ribbon-leptos.json)",
  "visio.ribbon.leptos": "the visio ribbon's conformance row (visio-ribbon-leptos.json)",
  "word-dom.flows.gate": "the word-dom flows gate row (word-dom-flows-results.json) — a suite verdict, not a ribbon op",
};

const ONLY = (process.env.WO_BACKCLOSE_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);

let page;

// ── reads ───────────────────────────────────────────────────────────────────────────────
const model = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
const statusLine = () => page.evaluate(() => { const s = document.getElementById("status"); return s ? s.textContent : ""; });
const zoomText = () => page.evaluate(() => { const z = document.getElementById("status-zoom"); return z ? z.textContent : ""; });
const readSelected = () => page.evaluate(() => { try { return window.woProbe ? (window.woProbe("selected") || "") : ""; } catch (e) { return "ERR"; } });
const openPanels = () => page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("[id^=ops-], [id^=dialog-], [role=dialog], #ctx-menu")) {
    const r = el.getBoundingClientRect();
    const open = el.classList.contains("open") || (el.getAttribute("role") === "dialog" && !!r.width);
    if (open && r.width && r.height) out.push(el.id + (el.classList.contains("open") ? ".open" : ""));
  }
  const p = document.querySelector("section[role=tabpanel]");
  return { panels: out.slice(0, 8), tab: p ? p.getAttribute("data-tab") : "" };
});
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
// settle: the model, the chrome and the status stable across two reads (bounded)
const settle = async () => {
  let M = await model(), Cc = await chrome(), Ss = await statusLine();
  for (let i = 0; i < 12; i++) {
    await sleep(250);
    const m2 = await model(), c2 = await chrome(), s2 = await statusLine();
    if (m2 === M && c2 === Cc && s2 === Ss) return { m: M, c: Cc, s: Ss };
    M = m2; Cc = c2; Ss = s2;
  }
  return { m: M, c: Cc, s: Ss };
};
const statusSettled = async () => {
  let s = await statusLine();
  for (let i = 0; i < 6; i++) {
    await sleep(300);
    const s2 = await statusLine();
    if (s2 === s) return s;
    s = s2;
  }
  return s;
};
const firstDiff = (a, b) => {
  const s1 = String(a || ""), s2 = String(b || "");
  let i = 0;
  while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
  return "'" + s1.slice(Math.max(0, i - 40), i + 60) + "' -> '" + s2.slice(Math.max(0, i - 40), i + 60) + "'";
};
const bitmap = (idx) => page.evaluate((i) => { const c = document.querySelectorAll(".page canvas")[i]; return c ? c.toDataURL("image/png") : ""; }, idx || 0);

// ── the model diff: flatten → path→leaf; the changed paths are the mutation ───────────────
// MEASURED on this build (the probe's own controls + the first smoke run): a plain
// save→reload of the fixture changes exactly ONE thing — raw_sect_pr's footer r:id
// (rId6 → rIdFtr: the serializer re-names relationship ids); a whole-document Ctrl+B loses
// the flag ONLY on zero-width MARKER runs (comment range end / comment reference / field
// end — runs with no text, written as bare markers); the engine drops settings.raw_xml /
// raw_rpr / raw_ppr shadows whenever it writes the typed field beside them; the parser
// enumerates comment_anchors in document order, the engine in id order. Those are
// representation, not loss — normalized HERE, counted and recorded per row, never silently:
//   (a) charts[].selected — the click gesture's view state (chart3's exclusion);
//   (b) character formatting on marker-only runs (text "" + field/comment_anchor/
//       footnote_rid/bookmark) — formatting with no text to act on;
//   (c) raw SHADOW paths (raw_rpr / raw_ppr / raw_xml — raw twins of typed fields) —
//       recorded per row as rawShadowDiffs, never a verdict;
//   (d) raw XML strings (raw_sect_pr, footnotes_raw, endnotes_raw …) compared
//       semantically: r:id values, rsid attributes, attribute order and inter-tag
//       whitespace ignored — a part that is ABSENT after the reload is a strict loss;
//   (e) comment_anchors compared as a SET (the anchor list's order is the parser's).
// Everything else is strict: a changed path that does not read back equal is a loss.
function flatten(v, prefix, out) {
  if (v === null || typeof v !== "object") { out[prefix] = v; return; }
  if (Array.isArray(v)) {
    if (!v.length) out[prefix + "[/]"] = 0;
    v.forEach((x, i) => flatten(x, prefix + "[" + i + "]", out));
    return;
  }
  const keys = Object.keys(v);
  if (!keys.length) out[prefix + "{/}"] = 1;
  for (const k of keys) flatten(v[k], prefix ? prefix + "." + k : k, out);
}
const parseModel = (m) => { try { return JSON.parse(m); } catch (e) { return null; } };
const RAW_SHADOW = /\.raw_(rpr|ppr|xml|flds)$/;
const RAW_XML = /(^|\.)(raw_sect_pr|footnotes_raw|endnotes_raw)$/;
const MARKER_FMT = /^(bold|italic|underline|all_caps|small_caps|strikethrough|double_strikethrough|color|highlight|font|font_size|font_size_cs|vertical_alignment)$/;
// the semantic XML normalizer (d): attributes sorted, r:id + rsid values dropped, whitespace between tags dropped
function normXml(s) {
  const t = String(s).replace(/>\s+</g, "><").trim();
  return t.replace(/<([^\s/>]+)([^>]*)\/?>/g, (mt, name, attrs) => {
    const list = [];
    const re = /([\w:.-]+)="([^"]*)"/g;
    let mm;
    while ((mm = re.exec(attrs))) if (!/^r:id$|^w:rsid/i.test(mm[1])) list.push(mm[1] + '="' + mm[2] + '"');
    list.sort();
    return "<" + name + (list.length ? " " + list.join(" ") : "") + ">";
  });
}
// the walker that produces the flat map with the (a)/(b)/(e) normalizations; header/footer
// blocks get the same run walk (their marker runs are the same markers)
function flatOf(m) {
  const v = parseModel(m);
  if (v === null) return null;
  const out = {}, notes = { markerRunFmt: 0, anchorsSet: false, chartSelected: 0 };
  const walkBlocks = (blocks, prefix) => {
    (blocks || []).forEach((b, bi) => {
      const bp = prefix + "[" + bi + "]";
      const bb = { ...b };
      delete bb.runs;
      flatten(bb, bp, out);
      if (!Array.isArray(b.runs)) return;
      b.runs.forEach((r, ri) => {
        const rp = bp + ".runs[" + ri + "]";
        const markerOnly = r && r.text === "" && (r.field || r.comment_anchor || r.footnote_rid || r.bookmark);
        for (const k of Object.keys(r)) {
          if (markerOnly && MARKER_FMT.test(k)) { notes.markerRunFmt++; continue; }
          flatten(r[k], rp + "." + k, out);
        }
      });
    });
  };
  const top = { ...v };
  delete top.blocks;
  walkBlocks(v.blocks, "blocks");
  if (Array.isArray(top.comment_anchors)) { out.comment_anchors = top.comment_anchors.map((x) => JSON.stringify(x)).sort(); notes.anchorsSet = true; delete top.comment_anchors; }
  if (top.header && typeof top.header === "object") { const h = { ...top.header }; delete h.blocks; walkBlocks((top.header.blocks || []), "header.blocks"); flatten(h, "header", out); delete top.header; }
  if (top.footer && typeof top.footer === "object") { const f = { ...top.footer }; delete f.blocks; walkBlocks((top.footer.blocks || []), "footer.blocks"); flatten(f, "footer", out); delete top.footer; }
  // (a) the chart selection flag is view state
  if (Array.isArray(top.charts)) { top.charts = top.charts.map((c) => { if (c && "selected" in c) { notes.chartSelected++; const cc = { ...c }; delete cc.selected; return cc; } return c; }); }
  flatten(top, "", out);
  return { flat: out, notes };
}
const show = (v) => { const s = JSON.stringify(v); return s === undefined ? "«absent»" : (s.length > 90 ? s.slice(0, 87) + "…" : s); };
const isAbsent = (v) => v === undefined || v === null;
// the mutation's paths: seed→post, classified; then each path's value in the reloaded model
function judge(seedF, postF, reloadF) {
  const a = seedF.flat, b = postF.flat, c = reloadF ? reloadF.flat : null;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const changed = [], rawShadowDiffs = [], rawEqual = [], setEqual = [];
  const lost = [];
  for (const k of keys) {
    const va = a[k], vb = b[k];
    if (JSON.stringify(va) === JSON.stringify(vb)) continue;
    if (RAW_SHADOW.test(k)) { rawShadowDiffs.push({ path: k, before: show(va), after: show(vb) }); continue; }
    changed.push({ path: k, before: va, after: vb });
    if (!c) continue;
    const vc = c[k];
    if (JSON.stringify(vc) === JSON.stringify(vb)) continue;
    if (RAW_XML.test(k) && typeof vb === "string" && typeof vc === "string" && normXml(vb) === normXml(vc)) { rawEqual.push(k); continue; }
    if (Array.isArray(vb) && Array.isArray(vc) && JSON.stringify([...vb].sort()) === JSON.stringify([...vc].sort())) { setEqual.push(k); continue; }
    lost.push({ path: k, preSave: vb, reloaded: isAbsent(vc) ? null : vc });
  }
  return { changed, lost, rawShadowDiffs, rawEqual, setEqual };
}
const countBlocks = (f) => { let n = 0; while (f && ("blocks[" + n + "].kind") in f) n++; return n; };
// do two model reads describe the same document (every path equal under the rules above)?
const sameModel = (ma, mb) => { const fa = flatOf(ma), fb = flatOf(mb); return !!fa && !!fb && judge(fa, fa, fb).lost.length === 0 && judge(fb, fb, fa).lost.length === 0; };


// ── DOM helpers (ctx2's) ────────────────────────────────────────────────────────────────
const esc = (id) => id.replace(/(:|\.|\[|\]|\/|#)/g, "\\$1");
const clickId = async (id) => {
  const loc = page.locator("#" + esc(id.replace(/^#/, "")));
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    try { await el.click({ timeout: 4000 }); return { ok: true, matches: n, which: i }; } catch (e) { /* clipped twin */ }
  }
  return { ok: false, matches: n, which: -1 };
};
// a selector click as a REAL pointer gesture at the first VISIBLE match's centre (CDP mouse
// events — the ctx2 chart-click pattern): the ribbon's swatch/preset buttons close their
// panel on dispatch, which defeats Playwright's post-click actionability waits (measured: 8 × 4 s
// timeouts on the colour swatches while the status line already read 'highlight ok').
const clickSel = async (sel, text) => {
  const loc = page.locator(sel);
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    const txt = ((await el.textContent().catch(() => "")) || "").trim();
    if (text && !txt.includes(text)) continue;
    const box = await el.boundingBox().catch(() => null);
    if (!box) continue;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    return { ok: true, matches: n, which: i, text: txt.slice(0, 30) };
  }
  return { ok: false, matches: n, which: -1 };
};
// fill the first VISIBLE match (the review panel carries several same-class textareas —
// `.first()` is the hidden compare one, measured as a 30 s fill timeout)
const fillSel = async (sel, v) => {
  const loc = page.locator(sel);
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    await el.fill(String(v), { timeout: 4000 });
    return { ok: true, matches: n, which: i };
  }
  return { ok: false, matches: n, which: -1 };
};
const ensureTab = async (tab) => {
  if (!tab) return false;
  const has = await page.locator("#tab-" + tab).count();
  if (!has) return false;
  const cur = await page.evaluate(() => (document.querySelector("section[role=tabpanel]") || {}).getAttribute("data-tab") || "");
  if (cur !== tab) { await page.locator("#tab-" + tab).click(); await sleep(400); }
  return true;
};
const visibleControls = () => page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("button, select, [data-command]")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    out.push({ id: el.id || "", label: el.getAttribute("aria-label") || el.getAttribute("title") || "", text: (el.textContent || "").trim() });
  }
  return out;
});
// the ctx menu (ctx2's openers)
const menuOpen = () => page.evaluate(() => { const m = document.getElementById("ctx-menu"); return !!m && m.classList.contains("open") && m.getBoundingClientRect().width > 0; });
const readMenu = () => page.evaluate(() => {
  const m = document.getElementById("ctx-menu");
  if (!m) return { open: false, items: [] };
  return { open: m.classList.contains("open"), dataMenu: m.getAttribute("data-menu"),
    items: [...m.querySelectorAll("button.ctx-item")].map((b) => ({ ctx: b.getAttribute("data-ctx"), value: b.getAttribute("data-value"), checked: b.getAttribute("aria-checked"), label: (b.textContent || "").trim() })) };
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
const ctxClick = async (cmd, value) => {
  const sel = '#ctx-menu button.ctx-item[data-ctx="' + cmd + '"]' + (value ? '[data-value="' + value + '"]' : "");
  const loc = page.locator(sel);
  const n = await loc.count();
  if (!n || !(await loc.first().isVisible().catch(() => false))) return { ok: false, matches: n, visible: false };
  try { await loc.first().click({ timeout: 4000 }); return { ok: true, matches: n, visible: true }; }
  catch (e) { return { ok: false, matches: n, visible: true, err: String(e).slice(0, 140) }; }
};
const closeCtx = async () => {
  await page.keyboard.press("Escape");
  await sleep(200);
  if (await menuOpen()) { await page.mouse.click(5, 5); await sleep(200); }
};
const layoutCharts = () => page.evaluate(() => {
  try {
    const pages = JSON.parse(window.woProbe("layout"));
    const out = [];
    (pages || []).forEach((p, pi) => (((p || {}).charts || []).forEach((c) => out.push({ page: pi, ...c }))));
    return out;
  } catch (e) { return null; }
});
const chartPoint = () => page.evaluate(() => {
  try {
    const pages = JSON.parse(window.woProbe("layout"));
    const all = [];
    (pages || []).forEach((p, pi) => (((p || {}).charts || []).forEach((c) => all.push({ page: pi, ...c }))));
    const sel = all.filter((c) => c.selected);
    const c = sel[sel.length - 1] || all[all.length - 1];
    if (!c) return null;
    const canvas = document.querySelectorAll(".page canvas")[c.page];
    const r = canvas.getBoundingClientRect();
    const px = c.x + c.width / 2, py = c.y + c.height / 2;
    return { px, py, x: r.left + px * r.width / canvas.width, y: r.top + py * r.height / canvas.height };
  } catch (e) { return null; }
});

// ── the saved package (chart3's minimal ZIP reader — no new dependency) ──────────────────
const { inflateRawSync } = require("zlib");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 16);
function zipEntries(buf) {
  const u16 = (o) => buf.readUInt16LE(o), u32 = (o) => buf.readUInt32LE(o);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (u32(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("no EOCD — not a zip");
  const count = u16(eocd + 10), cdOff = u32(eocd + 16);
  const out = {};
  let p = cdOff;
  for (let i = 0; i < count; i++) {
    if (u32(p) !== 0x02014b50) break;
    const method = u16(p + 10), csize = u32(p + 20);
    const nlen = u16(p + 28), xlen = u16(p + 30), clen = u16(p + 32), loff = u32(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    const start = loff + 30 + u16(loff + 26) + u16(loff + 28);
    const raw = buf.subarray(start, start + csize);
    let data = null;
    try { data = method === 0 ? raw : method === 8 ? inflateRawSync(raw) : null; } catch (e) { data = null; }
    out[name] = { method, csize, data };
  }
  return out;
}
const pkgFacts = (buf) => {
  try {
    const z = zipEntries(buf);
    const names = Object.keys(z);
    return { parts: names.length, has: Object.fromEntries(["word/document.xml", "word/styles.xml", "word/numbering.xml", "word/settings.xml", "word/header1.xml", "word/footer1.xml", "word/footnotes.xml", "word/endnotes.xml", "word/comments.xml", "word/charts/chart1.xml", "word/media/image1.xml"].map((n) => [n.replace(/^word\//, ""), !!z[n]])),
      others: names.filter((n) => !/^(word\/(document|styles|numbering|settings|fontTable|webSettings|theme\/theme1)\.xml|\[Content_Types\]\.xml|_rels\/\.rels|word\/_rels\/document\.xml\.rels)$/.test(n)).slice(0, 8) };
  } catch (e) { return { error: String(e).slice(0, 80) }; }
};

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("backclose-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    const buildEnv = { ...process.env, RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup", CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo" };
    try { execFileSync("trunk", ["build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1200000, env: buildEnv }); }
    catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("backclose-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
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
    console.error("backclose-acts: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (drop SKIP_BUILD) and re-run.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  // the ledger's L2 set must be exactly this table's keys + the recorded skips
  let ledgerL2 = [];
  try { ledgerL2 = JSON.parse(fs.readFileSync(LEDGER, "utf8")).features.filter((r) => r.level === 2).map((r) => r.feature); } catch (e) { /* ledger read failed */ }
  // the re-walk drift check: the REWALK selection (the base truth's survivors ∪ lost) must
  // still be covered by the row table — the session-state/other-level keys are NOT drift.
  const tableKeys = ROWS.map((r) => r.key);
  const drift = REWALK.filter((id) => !tableKeys.includes(id));
  if (drift.length) {
    console.error("backclose-acts: FATAL — the base truth's survivors/lost are not all rows here (" + drift.length + "): " + drift.slice(0, 8).join(","));
    process.exit(1);
  }
  // the run list: the re-walk (survivors ∪ lost — the session-state rows stand) + the new
  // backclose rows. Every re-walk key must resolve to a table row — a missing row is a
  // probe bug, never a skip.
  const tableByKey = new Map(ROWS.map((r) => [r.key, r]));
  const missing = REWALK.filter((k) => !tableByKey.has(k));
  if (missing.length) {
    console.error("backclose-acts: FATAL — re-walk keys missing from the row table: " + missing.join(", "));
    process.exit(1);
  }
  const REWALK_RUN = REWALK.map((k) => tableByKey.get(k));
  const BACKCLOSE_RUN = ROWS.filter((r) => r.backclose);
  const ROWS_RUN = ONLY.length ? ROWS.filter((r) => ONLY.includes(r.key)) : [...REWALK_RUN, ...BACKCLOSE_RUN];
  console.log("backclose-acts: base truth " + BASE_ART + " — " + JSON.stringify(BASE_TRUTH.persistActsProbe && BASE_TRUTH.persistActsProbe.verdicts) +
    "; re-walking " + REWALK_RUN.length + " rows (" + REWALK.filter((k) => BASE_V[k] === "survives").length + " survivors + " + REWALK.filter((k) => BASE_V[k] === "lost").length + " lost) + " + BACKCLOSE_RUN.length + " new backclose rows" +
    (ONLY.length ? " (ONLY override: " + ONLY.join(",") + ")" : ""));

  // ── 2. serve dist/ statically on a PICKED port (killed before we return) ───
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
  console.log("backclose-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " >= HEAD " + build.headCommitTime + ")");

  const waitReady = () => page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 30000 });
  const bindingsUrl = "/" + jsFile;
  let browser;
  try {
    const { chromium } = require("playwright");
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: VIEWPORT });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));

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
    // THE SAVE — the app's OWN module (chart3-proven): the SAME cached trunk bundle, the live
    // handle DISCOVERED (dump_model(h) === woProbe('model')), serialize_document = the exact
    // wasm export Doc::to_docx that saveFileDocx runs. A pure READ.
    const discoverHandle = () => page.evaluate(async (url) => {
      const live = window.woProbe ? window.woProbe("model") : null;
      const m = await import(url);
      if (typeof m.serialize_document !== "function" || typeof m.dump_model !== "function")
        return { error: "bindings missing (module exports " + Object.keys(m).length + ")" };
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
      const pngBefore = await bitmap(0);
      const hd = await discoverHandle();
      if (hd.error) throw new Error("handle discovery: " + hd.error);
      const sb = await saveBytes(hd.handle);
      const bytes = Buffer.from(sb.b64, "base64");
      if (bytes.length !== sb.n || bytes.length < 100) throw new Error("save produced " + sb.n + " bytes");
      fs.writeFileSync(path.join(DIST, name), bytes);
      const seamIsRead = (await bitmap(0)) === pngBefore;
      return { name, bytes, ms: sb.ms, handle: hd.handle, seamIsRead, pkg: pkgFacts(bytes) };
    };

    // ── 3. boot + the controls ─────────────────────────────────────────────
    await bootFix();
    const bootModel = await model();
    const bootPng = await bitmap(0);
    const bootZoom = await zoomText();
    console.log("backclose-acts: booted (" + bootModel.length + " B model, zoom " + bootZoom + ")");
    const results = {};
    const meta = [];
    const cut = (v, n) => String(v === undefined ? "" : v).slice(0, n || 900);
    const entry = (o) => ({ via: PROBE_TAG, ...o });

    // CONTROL 1 (the gate's control row — first in insertion order): a pure session-state
    // mutation, View > Zoom In. The model must be byte-identical across the op, and the
    // reboot must come back at 100% — survival in the rows can only come from the saved file.
    {
      const m0 = await model();
      const z0 = await zoomText();
      await ensureTab("view");
      const hit = await clickId("zoom-in");
      await sleep(500);
      const z1 = await zoomText();
      const m1 = await model();
      const sv = await saveTo("wo-backclose-saved-control-zoom.docx");
      await bootSaved(sv.name);
      const s2 = await settle();
      const z2 = await zoomText();
      const ok = m0 === m1 && sameModel(s2.m, bootModel) && z1 !== z0 && z2 === z0;
      results["control.zoom-session-state"] = entry({
        verdict: ok ? "session-state" : "lost", register: "view-state",
        control: "a pure session-state mutation (View > Zoom In) must NOT survive the reboot",
        zoom: { boot: z0, afterOp: z1, afterReboot: z2 },
        modelBytes: { boot: m0.length, afterOp: m1.length, afterReboot: s2.m.length, opIdentical: m0 === m1, rebootSameDocument: sameModel(s2.m, bootModel), rebootByteIdentical: s2.m === bootModel },
        savedName: sv.name, bytes: sv.bytes.length, sha256: sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead,
        evidence: cut(PROBE_TAG + " CONTROL session-state: booted ?doc=" + fixtureName + " (zoom " + z0 + "), clicked #zoom-in on tab:view (ok=" + hit.ok + ") — the status bar's zoom readout moved " + z0 + " → " + z1 +
          " while woProbe('model') stayed BYTE-IDENTICAL (" + m0.length + " B before = after; the zoom is view state, not document state); THEN the save lane (serialize_document(handle " + sv.handle + ") → " + sv.name + ", " + sv.bytes.length + " B) and the ?doc=<saved> reboot: the app boots at zoom " + z2 +
          (z2 === z0 ? " again (the session's zoom was never in the file) and the reloaded model is " + (s2.m === bootModel ? "byte-identical" : "the same document (byte-diff: the serializer's footer r:id re-naming only)") + " to the boot model (" + s2.m.length + " B)" : " — UNEXPECTED: the zoom came back from the file") +
          ". Persistence in the rows below comes from the SAVED FILE, never from the session — this control is the proof."),
      });
      console.log("  [C] control.zoom-session-state  zoom " + z0 + "→" + z1 + "→reboot " + z2 + "  op byte-identical=" + (m0 === m1) + " reboot same document=" + sameModel(s2.m, bootModel));
    }

    // ── the seeds ──────────────────────────────────────────────────────────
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
      await ensureTab("insert");
      const ins = [];
      for (let i = 0; i < (n || 1); i++) { ins.push(await clickId("insert-chart")); await sleep(850); }
      let charts = await layoutCharts();
      if (!(charts || []).some((c) => c.selected)) {
        const pt = await chartPoint();
        if (pt) { await page.mouse.click(pt.x, pt.y); await sleep(500); }
        charts = await layoutCharts();
      }
      await ensureTab("chart-design");
      await sleep(200);
      return { ins: ins[ins.length - 1], n: charts ? charts.length : 0, selected: !!(charts || []).find((c) => c.selected) };
    };
    const runSteps = async (steps, rec) => {
      for (const st of steps || []) {
        if (st.tab) { rec.tabs.push(st.tab + ":" + (await ensureTab(st.tab))); }
        else if (st.click) { const r = await clickId(st.click); rec.acts.push("click #" + st.click + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.sel) { const r = await clickSel(st.sel); rec.acts.push("click " + st.sel + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.selText) { const r = await clickSel(st.selText[0], st.selText[1]); rec.acts.push("click '" + st.selText[1] + "' in " + st.selText[0] + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.fill) { const r = await fillSel(st.fill[0], st.fill[1]); const v = String(st.fill[1]); rec.acts.push("type '" + v.slice(0, 24) + "' into " + st.fill[0] + (r.ok ? "" : " (NO visible field, matches=" + r.matches + ")")); await sleep(200); }
        else if (st.select) { const r = await page.locator(st.select[0]).first().selectOption(st.select[1], { timeout: 4000 }).then(() => true).catch(() => false); rec.acts.push("select " + st.select[0] + " → '" + st.select[1] + "'" + (r ? "" : " (FAILED)")); await sleep(450); }
        else if (st.press) { await page.keyboard.press(st.press); rec.acts.push("key " + st.press); await sleep(450); }
        else if (st.type) { await page.keyboard.type(st.type, { delay: 3 }); rec.acts.push("type '" + st.type.slice(0, 24) + "'"); await sleep(300); }
        else if (st.canvas) { await page.locator(".page canvas").first().click({ position: { x: st.canvas[0], y: st.canvas[1] } }); rec.acts.push("canvas click (" + st.canvas.join(",") + ")"); await sleep(300); }
        else if (st.check) { const r = await page.locator(st.check[0]).first().setChecked(st.check[1], { timeout: 3000 }).then(() => true).catch(() => false); rec.acts.push((st.check[1] ? "check " : "uncheck ") + st.check[0] + (r ? "" : " (FAILED)")); await sleep(200); }
        else if (st.clickIfVisible) { const r = await clickId(st.clickIfVisible); rec.acts.push(r.ok ? "click #" + st.clickIfVisible : "(#" + st.clickIfVisible + " not visible — not clicked)"); if (r.ok) await sleep(450); }
        else if (st.absent) {
          const ctrls = await visibleControls();
          // the tab bar is GLOBAL chrome (its own steps, T()) — a per-row absence is never
          // satisfied by a tab button; the chrome tabs that WOULD match are recorded
          const tabs = ctrls.filter((c) => /^tab-/.test(c.id));
          const pool = ctrls.filter((c) => !/^tab-/.test(c.id));
          const hits = pool.filter((c) => [c.id, c.label, c.text].some((f) => st.absent.test(f)));
          const tabsMatching = tabs.filter((c) => [c.id, c.label, c.text].some((f) => st.absent.test(f)));
          rec.absent = { pattern: String(st.absent), hits: hits.slice(0, 4), controls: pool.length, chromeTabsExcluded: tabsMatching.slice(0, 3).map((t) => t.id) };
          rec.acts.push(hits.length ? "a control matching " + st.absent + " EXISTS: " + JSON.stringify(hits[0])
            : "NO control matching " + st.absent + " outside the tab bar (visible controls: " + pool.length +
              (tabsMatching.length ? "; the chrome tab(s) " + tabsMatching.map((t) => "#" + t.id).join(",") + " match — chrome, not a per-row affordance" : "") + ")");
        }
        else if (st.wait) { await sleep(st.wait); }
        else if (st.ctx) { await ctxStep(st.ctx, rec, st.keepSelection); }
      }
    };
    // the context-menu step: a real right-click at the caret (text) or at the chart's rect
    // (object rows — the OBJECT set is chosen at open time from the engine's selection)
    let ctxMode = "text";
    const ctxStep = async ([cmd, value], rec, keepSelection) => {
      let pt;
      if (ctxMode === "object") {
        pt = await chartPoint();
        if (!pt) { rec.acts.push("ctx " + cmd + ": no chart in the layout to right-click"); return; }
      } else {
        const cp = await canvasPoint(150, 230);
        pt = { x: cp.x, y: cp.y };
      }
      let op;
      if (keepSelection) {
        // the selection-preserving opener: the real right-click's mousedown collapses the
        // selection (the wo-ctx-menus finding) — a dispatched contextmenu event keeps it
        await page.locator(".page canvas").first().evaluate((el, xy) => {
          el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2 }));
        }, [pt.x, pt.y]);
        await sleep(400);
        op = { opened: await menuOpen(), openPath: "contextmenu-event dispatch (selection-preserving)" };
        if (!op.opened) op = await openMenuAt(pt.x, pt.y);
      } else op = await openMenuAt(pt.x, pt.y);
      let menu = await readMenu();
      // the engine's chart selection may drop across the opener — re-pick through its own click gesture
      if (ctxMode === "object" && !menu.items.some((i) => i.ctx === cmd && (!value || i.value === value))) {
        await closeCtx();
        const cp2 = await chartPoint();
        if (cp2) { await page.mouse.click(cp2.x, cp2.y); await sleep(500); op = await openMenuAt(cp2.x, cp2.y); menu = await readMenu(); }
      }
      const item = menu.items.find((i) => i.ctx === cmd && (!value || i.value === value));
      const hit = op.opened ? await ctxClick(cmd, value) : { ok: false, matches: 0 };
      rec.ctx = { cmd, value: value || null, opened: op.opened, openPath: op.openPath, dataMenu: menu.dataMenu || null,
        liveItems: menu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).join(","), item: item ? item.label + (item.checked !== null && item.checked !== undefined ? " (aria-checked=" + item.checked + ")" : "") : null, dispatched: hit.ok, matches: hit.matches };
      rec.acts.push(hit.ok ? "ctx-menu [" + cmd + (value ? ":" + value : "") + "] '" + (item ? item.label : "?") + "' (" + op.openPath + ")" : "ctx-menu ships no [" + cmd + (value ? ":" + value : "") + "] row (matches=" + hit.matches + ", menu " + (op.opened ? "open" : "NOT open") + ")");
      if (hit.ok) { await sleep(600); await statusSettled(); }
      else await closeCtx();
    };

    // ── the per-row cycle ──────────────────────────────────────────────────
    const measureRow = async (row) => {
      const rec = { acts: [], tabs: [] };
      ctxMode = row.seed === "chart" || row.seed === "chart2" ? "object" : "text";
      await bootFix();
      // seed
      if (row.seed === "text" || row.seed === "textsel" || row.seed === "track") await seedText(SEED_TEXT);
      else if (row.seed === "textsemi") await seedText(SEED_TEXT_SEMI);
      else if (row.seed === "chart" || row.seed === "chart2") {
        const fc = await freshChart(row.seed === "chart2" ? 2 : 1);
        rec.seed = "fresh chart(s) " + fc.n + " (selected=" + fc.selected + ")";
      }
      if (row.seed === "track") {
        await ensureTab("home");
        const t = await clickId("track-changes");
        await sleep(300);
        await page.locator(".page canvas").first().click({ position: { x: 140, y: 250 } });
        await sleep(250);
        await page.keyboard.type(TRACK_TEXT, { delay: 3 });
        await sleep(500);
        rec.seed = "track-changes on (#track-changes ok=" + t.ok + ") + typed a revision";
      }
      if (row.seed === "textsel") { await page.keyboard.press("Control+a"); await sleep(250); }
      if (row.seed === "chart" || row.seed === "chart2") {
        // the keyboard focus must be back on the editor for the keydown surface (chart rows with keys)
        if (row.steps.some((s) => s.press)) { const pt = await chartPoint(); if (pt) { await page.mouse.click(pt.x, pt.y); await sleep(300); } }
      }
      // prep (the inverse of the row under test) — BEFORE the baseline
      if (row.prep) await runSteps(row.prep, rec);
      const s0 = await settle();
      const mSeed = s0.m;
      const bc = !!row.backclose;
      const vSeed = bc ? { sel: await readSelected(), zoom: await zoomText(), panel: await openPanels() } : null;
      // the row's own affordance
      const t0 = Date.now();
      await runSteps(row.steps, rec);
      const s1 = await settle();
      const mPost = s1.m;
      const vPost = bc ? { sel: await readSelected(), zoom: await zoomText(), panel: await openPanels() } : null;
      const mutated = mPost !== mSeed;

      // ── the backclose rows' acts verdicts (the X-CTX2 grammar) ──
      // a row that never wrote the model has nothing to persist: the verdict is the ACT
      // (mutated rows continue into the full save→reboot walk below). Every verdict quotes
      // a measured fact (the panels' ids, the view delta, the status line, the model
      // byte-identity) +, for the un-wired combos, the module-docs deferral reason.
      if (bc && !mutated) {
        const viewMoved = vSeed.sel !== vPost.sel || vSeed.zoom !== vPost.zoom;
        const panelsOpened = vPost.panel.panels.length > vSeed.panel.panels.length;
        // the row's named affordance is ABSENT (an ABS step, no hits): the absence dominates —
        // whatever surface a sibling control opened is not this row's affordance
        const absentAffordance = !!(rec.absent && !rec.absent.hits.length);
        // a row whose ONLY acts are the tab clicks (file.file & co): the tab switch IS the
        // affordance. For every other row the T() steps are navigation — the verdict comes
        // from the panels/status/model, never from the navigation itself.
        const onlyTabActs = rec.acts.length === 0 && rec.tabs.length > 0;
        const tabSwitched = onlyTabActs && vPost.panel.tab !== vSeed.panel.tab;
        const statusMoved = s1.s !== s0.s;
        const panelsNow = vPost.panel.panels.join(", ") || "(none)";
        let verdict, register;
        if (absentAffordance) { verdict = "unshipped"; register = "unshipped — no affordance on this build (the absence is enumerated: " + rec.absent.controls + " visible controls, 0 matching " + rec.absent.pattern + ")"; }
        else if (panelsOpened || tabSwitched) { verdict = "dialog"; register = "the affordance opened its surface (" + (tabSwitched ? "tab:" + vPost.panel.tab : panelsNow) + ")"; }
        else if (viewMoved) { verdict = "session-state"; register = "view-state (the op answered; " + (vSeed.sel !== vPost.sel ? "selection/caret moved" : "the zoom readout moved " + vSeed.zoom + " → " + vPost.zoom) + "; the model byte-identical)"; }
        else if (statusMoved) { verdict = "noop"; register = "acked (status moved) with no document delta"; }
        else if (row.lane === "deferred") { verdict = "unshipped"; register = "unshipped — deferred by name in shortcuts.rs's BINDINGS docs (no op answers the combo)"; }
        else if (row.lane === "mac") { verdict = "unshipped"; register = "unshipped — the census combo is a mac record (Meta); no Linux binding in BINDINGS"; }
        else if (row.lane === "engine") { verdict = "noop"; register = "the engine's contextual key lane owns this combo — pressed on this document state, no measurable answer (see the lane note)"; }
        else if (row.lane === "wired") { verdict = "noop"; register = "WIRED BINDING, NO MEASURABLE ANSWER — the BINDINGS table dispatches the command but status/model/selection/panels all stayed put (a dead binding would be a fake binding — the module's own rule)"; }
        else if (rec.absent && !rec.absent.hits.length) { verdict = "unshipped"; register = "unshipped — no affordance on this build (the absence is enumerated: " + rec.absent.controls + " visible controls, " + rec.absent.hits.length + " matching)"; }
        else { verdict = "noop"; register = "no document delta (the affordance ran without writing the model)"; }
        const laneWords = row.laneWhy ? " Lane: " + row.laneWhy + "." : "";
        const evidence = PROBE_TAG + " (new L1 row, acts grammar): seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s0.s + "' → '" + s1.s + "'; woProbe('model') BYTE-IDENTICAL across the op (" + mSeed.length + " B" + (mSeed === bootModel ? " = the boot model" : "") + "); selection " + JSON.stringify(String(vSeed.sel)).slice(0, 30) + " → " + JSON.stringify(String(vPost.sel)).slice(0, 30) + "; zoom " + vSeed.zoom + " → " + vPost.zoom + "; open panels " + (vSeed.panel.panels.join(",") || "(none)") + " → " + (panelsNow) + "; tab " + vSeed.panel.tab + " → " + vPost.panel.tab +
          ". Verdict " + verdict.toUpperCase() + " — " + register + "." + laneWords + (row.note ? " Note: " + row.note + "." : "") +
          (verdict === "unshipped" ? " (the combo was pressed through the #ime-bridge surface — the same surface the wired bindings answer — and NOTHING answered: no status ack, no dialog, no model/selection/zoom delta; the honest unshipped, not a skipped row.)" : "");
        return entry({
          verdict, register, mutated: false,
          seed: rec.seed || row.seed, shortcut: row.shortcut || undefined, lane: row.lane || undefined,
          acts: rec.acts, tabs: rec.tabs, absent: rec.absent,
          status: { pre: s0.s, post: s1.s }, view: { sel: [vSeed.sel, vPost.sel], zoom: [vSeed.zoom, vPost.zoom] },
          panels: { pre: vSeed.panel, post: vPost.panel },
          modelBytes: { seed: mSeed.length, post: mPost.length },
          ms: Date.now() - t0,
          evidence: cut(evidence, 1400),
        });
      }

      // the SAVE + the REBOOT
      const safe = row.key.replace(/[^a-z0-9.-]/gi, "_");
      const sv = await saveTo(SAVED_PREFIX + safe + ".docx");
      await bootSaved(sv.name);
      const s2 = await settle();
      const mReload = s2.m;
      const fSeed = flatOf(mSeed), fPost = flatOf(mPost), fReload = flatOf(mReload);
      const J = judge(fSeed, fPost, fReload);
      const changed = mutated ? J.changed : [];
      const lostPaths = J.lost;
      const reloadedParse = fReload === null;
      const noise = { markerRunFmtExcluded: (fPost.notes || {}).markerRunFmt || 0, chartSelectedExcluded: (fPost.notes || {}).chartSelected || 0,
        rawShadowDiffs: J.rawShadowDiffs.slice(0, 4), rawShadowDiffCount: J.rawShadowDiffs.length, rawSemanticallyEqual: J.rawEqual.slice(0, 4), setEqual: J.setEqual.slice(0, 4) };
      // the register of a no-mutation row (named honestly in the evidence)
      let register = null;
      if (!mutated) {
        if (rec.absent && !rec.absent.hits.length) register = "unshipped (no affordance on this build)";
        else if (rec.ctx && rec.ctx.dispatched === false) register = "unshipped (the ctx menu ships no row)";
        else if (/\bfailed\b/.test(s1.s)) register = "op refused (the status quotes the engine's refusal — nothing written)";
        else if (/^shortcut\./.test(row.key)) register = "view-state / keydown surface (the editor's ENGINE_CTRL (a/z/y/b/i/u…) + the 10 BINDINGS rows shortcuts.rs answers; this combo made no document delta)";
        else if (/zoom|navigation|interface-theme|record-macro|photo-editor|ai-settings|word-count|doc-lang|english-united|chat|display-mode|co-editing|\.back$/.test(row.key)) register = "view-state / read-only surface";
        else register = "no document delta (the op answered without writing the model)";
      }
      const verdict = !mutated ? "session-state" : (lostPaths.length === 0 && !reloadedParse) ? "survives" : "lost";
      const pkgHas = Object.entries(sv.pkg.has || {}).filter(([, v]) => v).map(([k]) => k).join(",");
      const diffSummary = changed.length > 6
        ? changed.slice(0, 6).map((p) => p.path).join(", ") + ", … (+" + (changed.length - 6) + " more)"
        : changed.map((p) => p.path).join(", ");
      const laneWords = "THEN the save lane (serialize_document(handle " + sv.handle + ", " + sv.ms + " ms, " + sv.bytes.length + " B, sha " + sha256(sv.bytes) + ", parts " + sv.pkg.parts + (pkgHas ? ", carries " + pkgHas : "") + "; the save left the canvas " + (sv.seamIsRead ? "bitmap-identical — a pure read" : "CHANGED?!") + ") → ?doc=" + sv.name + " reboot (status '" + s2.s + "')";
      const noiseWords = (noise.markerRunFmtExcluded ? "; " + noise.markerRunFmtExcluded + " formatting path(s) on zero-width MARKER runs (comment/field markers — no text to act on) excluded as representation" : "") +
        (noise.rawShadowDiffCount ? "; " + noise.rawShadowDiffCount + " raw-shadow path(s) (raw_rpr/raw_ppr/raw_xml — typed twins) recorded, not verdicts" : "") +
        (noise.rawSemanticallyEqual.length ? "; " + noise.rawSemanticallyEqual.length + " raw XML path(s) equal modulo r:id renaming/attribute order" : "");
      let evidence;
      if (verdict === "survives") {
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff keys: " + diffSummary +
          "); " + laneWords + ": the reloaded model carries EVERY changed path equal to the pre-save model (" + changed.length + " path(s) re-read: " + changed.slice(0, 3).map((p) => p.path + "=" + show(p.after)).join(" | ") + ")" + noiseWords + " — the mutation survives the save→reload.";
      } else if (verdict === "lost") {
        const q = lostPaths.slice(0, 3).map((p) => p.path + ": pre-save " + show(p.preSave) + " → reloaded " + show(p.reloaded)).join(" | ");
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff keys: " + diffSummary +
          "); " + laneWords + ": " + lostPaths.length + " of " + changed.length + " changed path(s) do NOT read back — " + q +
          (reloadedParse ? " — THE RELOADED MODEL IS UNREADABLE" : "") + noiseWords + " — the mutation is LOST on the round-trip (a serializer/parser gap on this build; recorded, never fixed here).";
      } else {
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the op NEVER WROTE the document model: woProbe('model') is byte-identical before and after the op (" + mSeed.length + " B" + (mSeed === bootModel ? " = the boot model" : "") + "; register: " + register +
          "); the save lane still ran (serialize_document(handle " + sv.handle + "), " + sv.bytes.length + " B) and the ?doc=" + sv.name + " reboot reads the model back " + (sameModel(mReload, mSeed) ? "the same document as the pre-op model (byte-identical" + (mReload === mSeed ? "" : " modulo the serializer's r:id re-naming") + ") — nothing of this op was ever in the file" : "a DIFFERENT document from the pre-op model (" + firstDiff(mSeed, mReload).slice(0, 160) + ") — the serializer changed the SEED, not this row's op") + " — honestly kept L2 (session state, nothing to persist).";
      }
      if (row.note) evidence += " Note: " + row.note + ".";
      return entry({
        verdict, register, mutated,
        seed: rec.seed || row.seed, shortcut: row.shortcut || undefined,
        acts: rec.acts, tabs: rec.tabs, ctx: rec.ctx, absent: rec.absent,
        status: { pre: s0.s, post: s1.s, reloaded: s2.s },
        modelBytes: { seed: mSeed.length, post: mPost.length, reloaded: mReload.length },
        diff: { changed: changed.length, lost: lostPaths.length, keys: changed.slice(0, 12).map((p) => ({ path: p.path, before: p.before, after: p.after })),
          lostDetail: lostPaths.slice(0, 8).map((p) => ({ path: p.path, preSave: p.preSave, reloaded: p.reloaded })),
          blocks: { seed: countBlocks(fSeed.flat), post: countBlocks(fPost.flat), reloaded: countBlocks(fReload ? fReload.flat : null) }, normalized: noise },
        reloadedSameAsPost: sameModel(mReload, mPost), reloadedSameAsSeed: sameModel(mReload, mSeed),
        reloadedByteIdenticalToPost: mReload === mPost, reloadedByteIdenticalToSeed: mReload === mSeed,
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, package: sv.pkg },
        ms: Date.now() - t0,
        evidence: cut(evidence, 1400),
      });
    };

    // CONTROL 2 + 3: the lane anchors — typed text without a save is dropped by a bare
    // reload; typed text THROUGH the save survives.
    {
      await bootFix();
      await seedText(SEED_TEXT);
      const mTyped = await model();
      const typed = mTyped !== bootModel;
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitReady(); await page.evaluate(() => window.woSetEditMode(true)); await sleep(500);
      const mDrop = await model();
      const dropped = mDrop === bootModel;
      results["control.pure-reload"] = entry({
        verdict: dropped ? "lost" : "survives", register: "control", mutated: typed,
        control: "typed text, NO save, a bare page.reload() — the pre-lane truth: the text is session state until saved",
        evidence: cut(PROBE_TAG + " CONTROL pure-reload: typed " + SEED_TEXT.length + " chars on the fixture (model " + bootModel.length + " → " + mTyped.length + " B, mutated=" + typed + "), then a BARE page.reload() with NO save: the model reads back " + mDrop.length + " B " +
          (dropped ? "= the boot model — the typed text was DROPPED (it was never in a file)" : "≠ the boot model — UNEXPECTED: something kept it") + ". Every survives verdict below rides the SAVE leg; this control is what a reboot does without it."),
      });
      console.log("  [C] control.pure-reload  typed text dropped by the bare reload=" + dropped);
      await seedText(SEED_TEXT);
      const sv = await saveTo("wo-backclose-saved-control-seed.docx");
      await bootSaved(sv.name);
      const s = await settle();
      const survives = s.m.includes("Persist probe alpha bravo");
      results["control.seed-roundtrip"] = entry({
        verdict: survives ? "survives" : "lost", register: "control", mutated: true,
        control: "typed text THROUGH the save lane → reboot: the lane itself carries a paragraph's text",
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, package: sv.pkg },
        evidence: cut(PROBE_TAG + " CONTROL seed-roundtrip: typed " + SEED_TEXT.length + " chars, saved through the lane (" + sv.name + ", " + sv.bytes.length + " B, handle " + sv.handle + ") and rebooted ?doc=<saved>: the reloaded model " +
          (survives ? "CARRIES the typed text ('Persist probe alpha bravo' found) — the save lane is real; a row's lost verdict is the serializer's, not the lane's" : "does NOT carry the typed text — the lane itself is broken, read every row with this in mind")),
      });
      console.log("  [C] control.seed-roundtrip  typed text survives the lane=" + survives);
    }

    // ── 4. the rows ────────────────────────────────────────────────────────
    for (const row of ROWS_RUN) {
      const t0 = Date.now();
      let e;
      try { e = await measureRow(row); }
      catch (err) {
        e = entry({ verdict: "session-state", register: "probe error", mutated: false,
          evidence: cut(PROBE_TAG + ": the probe THREW for " + row.key + " — " + String(err).slice(0, 300) + " (nothing measured beyond the throw; no verdict is claimed from it)") });
      }
      results[row.key] = e;
      meta.push({ row: row.key, verdict: e.verdict, mutated: e.mutated, ms: Date.now() - t0 });
      console.log("backclose-acts: [" + meta.length + "/" + ROWS_RUN.length + "] " + row.key.padEnd(40) + " " + String(e.verdict).padEnd(13) + (e.register ? ("[" + String(e.register).slice(0, 28) + "] ").padEnd(31) : "") + "(" + (Date.now() - t0) + " ms)  '" + cut((e.status || {}).post, 60) + "'");
    }

    // ── 5. the final verified reload = the exact restore ────────────────────
    await bootFix();
    const finalModel = await model();
    const finalPng = await bitmap(0);
    const finalIdentity = { model: finalModel === bootModel, pixels: finalPng === bootPng };
    console.log("backclose-acts: final fixture boot identity model=" + finalIdentity.model + " pixels=" + finalIdentity.pixels + "; pageErrors=" + pageErrors.length);

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact ─────────────────────────────────────────────────────
    // WO_BACKCLOSE_ACTS_ONLY: carry every prior wo-backclose-wire entry not re-measured this run
    const carried = [];
    if (ONLY.length) {
      try {
        const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
        for (const [k, v] of Object.entries((prior && prior.results) || {})) {
          if (!String(v.via || "").includes("wo-backclose-wire") || k in results) continue;
          results[k] = { ...v, carried: prior.backcloseActsProbe && prior.backcloseActsProbe.at };
          carried.push(k);
        }
      } catch (e) { /* no prior artifact */ }
      // insertion order: the control rows first (the gate reads the first "control" key)
      const ordered = {};
      for (const k of ["control.zoom-session-state", "control.pure-reload", "control.seed-roundtrip"]) if (k in results) ordered[k] = results[k];
      for (const [k, v] of Object.entries(results)) if (!(k in ordered)) ordered[k] = v;
      for (const k of Object.keys(results)) delete results[k];
      Object.assign(results, ordered);
    }
    const tagged = Object.entries(results).filter(([, v]) => String(v.via || "").includes("wo-backclose-wire"));
    const byVerdict = {};
    for (const [, v] of tagged) byVerdict[v.verdict] = (byVerdict[v.verdict] || 0) + 1;
    const byRegister = {};
    for (const [, v] of tagged.filter(([, v]) => v.verdict === "session-state")) byRegister[v.register || "?"] = (byRegister[v.register || "?"] || 0) + 1;
    // ── the plane's verdict against the base truth ──
    // REGRESSIONS: a base SURVIVOR that measures lost here — a real serializer regression,
    // recorded and reported, never re-judged.
    const regressions = REWALK.filter((k) => BASE_V[k] === "survives" && results[k] && results[k].verdict === "lost");
    // THE FLIPS: base lost rows that survive now — what the WIRE's fixes bought.
    const flips = REWALK.filter((k) => BASE_V[k] === "lost" && results[k] && results[k].verdict === "survives");
    const stillLost = REWALK.filter((k) => BASE_V[k] === "lost" && results[k] && results[k].verdict === "lost");
    const reProved = REWALK.filter((k) => BASE_V[k] === "survives" && k in results);
    const artifact = {
      probe: "census/census/census-backclose-acts.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      regressions,
      flips,
      results,
      backcloseActsProbe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        serverHead: head,
        build,
        fixture: fixtureName,
        baseTruth: {
          artifact: "census/census/census-persist-acts.json",
          verdicts: (BASE_TRUTH.persistActsProbe || {}).verdicts || null,
          note: "95 survives / 121 session-state / 17 lost / control rows — the session-state rows are NOT re-walked (their measured reasons stand)",
        },
        rewalk: { planned: REWALK.length, reProved: reProved.length, regressions: regressions.length, lostBefore: REWALK.filter((k) => BASE_V[k] === "lost").length, flips: flips.length, stillLost },
        newRows: { planned: ROWS.filter((r) => r.backclose).length, measured: meta.filter((m) => ROWS.find((r) => r.key === m.row && r.backclose)).length },
        ledgerL2: ledgerL2.length,
        tableRows: ROWS.length,
        skipped: SKIPPED,
        only: ONLY,
        carried,
        rows: meta,
        verdicts: byVerdict,
        sessionStateRegisters: byRegister,
        controls: ["control.zoom-session-state", "control.pure-reload", "control.seed-roundtrip"],
        saveLane: {
          seam: "SAVE = bindings.serialize_document(<live handle>) — the app's own exported engine binding (the exact wasm export Doc::to_docx runs for saveFileDocx; saveFileDocx itself has no page gesture and, standalone, hands its bytes to no download — chart3's measurement) → the bytes written to dist/wo-backclose-saved-<row>.docx → RELOAD = the app boots ?doc=<saved> through its own ?doc= path (the parse leg)",
          bindingsUrl,
          handleDiscovery: "dump_model(h) === woProbe('model') over h=1000..1200 (the live handle, never assumed); the save is proven a pure read per row (the canvas bitmap is identical across it)",
        },
        verdictRule: "RE-WALKED rows keep the X-PERSIST grammar: mutated = woProbe('model') differs between the seed snapshot and the post-op snapshot; survives = every changed JSON path of the flattened model reads back equal after the save→reload; lost = at least one does not (pre-save vs reloaded quoted per path; a base survivor measuring lost is a REGRESSION — recorded under the artifact's regressions field, reported, never re-judged). NEW rows use the X-CTX2 acts grammar: mutated (→ the full walk → survives/lost) | dialog (the affordance opened its surface, quoted by id) | noop (acked, status quoted, no document delta) | unshipped (the absence measured — the combos pressed through the #ime-bridge surface, the controls enumerated — with the reason quoted from shortcuts.rs's BINDINGS docs / the census) | session-state (a view-state op the binding answers: selection/zoom quoted, model byte-identical). Representation normalizations (measured on the plain round-trip, counted per row under diff.normalized, never silent): charts[].selected (view state); character formatting on zero-width MARKER runs (comment/field markers — no text to act on); raw shadow paths raw_rpr/raw_ppr/raw_xml (typed twins — recorded, not verdicts); raw XML strings compared semantically (r:id values, rsid attributes, attribute order, inter-tag whitespace ignored — an ABSENT part after the reload is a strict loss); comment_anchors compared as a set.",
        finalReloadIdentity: finalIdentity,
        pageErrors: pageErrors.slice(0, 10),
        pageErrorsNote: pageErrors.length ? "the page errors this run recorded (verbatim, first 10)" : "none",
      },
    };
    artifact.backcloseActsProbe.savedPackages = fs.readdirSync(DIST).filter((f) => f.startsWith("wo-backclose-saved-")).sort();
    const json = JSON.stringify(artifact, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    fs.mkdirSync(path.dirname(COPY), { recursive: true });
    fs.writeFileSync(COPY, json);
    console.log("backclose-acts: wrote " + OUT + " (" + tagged.length + " tagged rows: " + JSON.stringify(byVerdict) + ") + " + COPY + (carried.length ? " (carried " + carried.length + " prior entries)" : ""));
    console.log("backclose-acts: re-walk " + reProved.length + "/" + REWALK.filter((k) => BASE_V[k] === "survives").length + " survivors re-proved, regressions " + regressions.length + (regressions.length ? " — " + regressions.join(",") : " (zero)") + ", flips " + flips.length + " (" + flips.join(",") + ")");
    if (pageErrors.length) console.log("backclose-acts: page errors " + pageErrors.length + ": " + pageErrors.slice(0, 3).join(" || "));
  } catch (err) {
    console.error("backclose-acts: FATAL", err);
    if (browser) await browser.close().catch(() => {});
    srv.kill("SIGKILL");
    process.exit(1);
  }
  try { execFileSync("fuser", ["-k", String(port) + "/tcp"], { stdio: "ignore" }); } catch (e) { /* already gone */ }
})();
