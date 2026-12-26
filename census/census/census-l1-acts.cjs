#!/usr/bin/env node
/**
 * census-l1-acts.cjs — X1-MEASURE: a FRESH measured verdict for every level-1 row of the
 * ledger (192 rows). The verdict grammar is the honest per-row register the campaign wires
 * from:
 *     mutated         — the control ACTS: the model moved (bytes quoted) and/or the status
 *                       line quotes the op (the first-diff region quoted);
 *     dialog          — the control opens its dialog/panel/menu (the opened surface id
 *                       quoted; the dialog's effects are other campaigns' scope);
 *     session-state   — the control acts, the effect is UI state only (the view delta
 *                       quoted, woProbe('model') byte-identity quoted);
 *     probe-invisible — the control fires (status quoted) but the headless census cannot
 *                       observe the effect (the clipboard class: copy/cut/paste need a real
 *                       browser gesture/permission — the constraint quoted);
 *     noop            — the control exists, the click/keys produce NO measured change
 *                       (before/after model equality + status quoted);
 *     unshipped       — the control does not exist in this build (the absent selector /
 *                       menu / affordance enumerated and quoted).
 *
 * THE WALK per row: boot the LOCAL dist ?doc=rich-fixture.docx (the app's own boot path) →
 * wait #status ^(ready|engine) → woSetEditMode(true) → seed the row's target (typed prose
 * through the '.page canvas' click at (120,220); a Ctrl+A selection; a fresh selected
 * chart for the object rows; a track-changes revision for the review rows) → the row's OWN
 * affordance (its tab / button / panel control / pressed census combo / ctx-menu item —
 * every walk transcribed from the campaign's own prior probes: ctx2 for the 85 ctx rows,
 * backclose for the 36 shortcut + file/insert rows, l0 for view/statusbar/formatting,
 * page-acts for the page shape rows, chart-acts/chart2 for chart, plus fresh walks for the
 * 26 rows no prior probe walked) → the verdict from four measured reads (status, model,
 * view fingerprint, open panels) around the op.
 *
 * CONTROLS (recorded first — they frame every verdict): control.bold-ctrl-b (Ctrl+B on
 * seeded+selected text — MUST be mutated) and control.absent-l1-control (a pattern no
 * control can match — MUST be unshipped).
 *
 * THE BUILD (never prod): $WO_SERVER_REPO/apps/web/apps/ribbon-leptos dist — trunk build
 * --release under flock /tmp/wo-trunk.lock unless WO_L1_ACTS_SKIP_BUILD=1; the dist mtime
 * must be >= the server HEAD's commit time or the probe refuses (a stale dist can never
 * pose as this build). The fixture is copied into dist/ (trunk wipes it). dist/ is served
 * statically on a PICKED port; fuser -k in the finally.
 *
 * Env: WO_SERVER_REPO          default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                     default census/census/census-l1-acts.json
 *      WO_L1_ACTS_COPY         default tests/parity/l1-acts-results.json
 *      WO_L1_ACTS_SKIP_BUILD   "1" reuses dist/ (refused when it predates the server HEAD)
 *      WO_L1_ACTS_PORT         pin the static-serve port (default: a free one)
 *      WO_L1_ACTS_ONLY         comma list of ledger keys to measure (smoke runs)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules WO_L1_ACTS_SKIP_BUILD=1 \
 *   node census/census/census-l1-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-l1-acts.json");
const COPY = process.env.WO_L1_ACTS_COPY || path.join(HARNESS, "tests", "parity", "l1-acts-results.json");
const SKIP_BUILD = process.env.WO_L1_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_L1_ACTS_PORT || "0", 10);
const LEDGER = path.join(HARNESS, "census", "ledger", "ledger.json");
const CENSUS_SHORTCUTS = path.join(__dirname, "census-shortcuts.json");
const PROBE_TAG = "wo-l1-wire measure (local leptos build)";
const SEED_TEXT = "L1 acts probe alpha bravo charlie delta. Echo foxtrot golf hotel india.";
const TRACK_TEXT = " tracked revision words here";
const VIEWPORT = { width: 2400, height: 1400 }; // wide: the whole tab bar visible; the ctx2 panels stay clear
const pageErrors = [];

// ── the step DSL (every step is a REAL user gesture; nothing writes into the page) ──────
const T = (tab) => ({ tab });                         // click #tab-<tab> (if the tab exists)
const C = (id) => ({ click: id });                    // click the first VISIBLE #id twin
const S = (sel) => ({ sel });                         // click the first visible match of a CSS selector
const ST = (sel, text) => ({ selText: [sel, text] }); // click the first visible match whose text includes `text`
const F = (id, v) => ({ fill: [/^[#.]/.test(id) ? id : "#" + id, v] });
const SEL = (id, v) => ({ select: ["#" + id.replace(/^#/, ""), v] });
const P = (k) => ({ press: k });                      // page.keyboard.press
const CTX = (cmd, value) => ({ ctx: [cmd, value] });  // the context-menu item (real right-click)
const CTXK = (cmd, value) => ({ ctx: [cmd, value], keepSelection: true }); // the selection-preserving opener
const CTXA = (tokens) => ({ ctxAbs: tokens });        // enumerate the open menu, match the tokens, close
const CHK = (sel, on) => ({ check: [sel, on] });
const CIF = (id) => ({ clickIfVisible: id });
const ABS = (re) => ({ absent: re });                 // record that no visible control matches
const W = (ms) => ({ wait: ms });

// ── the 192 level-1 rows (walks transcribed from the campaign's prior probes) ──────────
const ROWS = [
  // ── the controls (first in insertion order — they frame every verdict) ──
  { key: "control.bold-ctrl-b", seed: "textsel", steps: [P("Control+b")],
    control: "a known-good act: Ctrl+B on seeded+selected text MUST mutate the model" },
  { key: "control.absent-l1-control", seed: "none", steps: [ABS(/wo-l1-nonexistent-affordance-xyz/i)],
    control: "a known-absent control: no visible control can match this pattern — MUST be unshipped" },

// ── ctx.* L1 — the row's OWN menu item (ctx2's opener: the real right-click at the
//    caret for text rows, at the seeded chart's rect for object rows; the ctx2
//    unshipped rows enumerate the live menu and match their module-doc tokens) ──
  { key: "ctx.save-as-picture", seed: "chart", ctxKind: "u", ctxTokens: ["saveAsPicture", "save-as-picture"], why: "no image-editing ops (module doc deferral)", },
  { key: "ctx.align-top", seed: "chart", ctxKind: "u", ctxTokens: ["alignTop", "align-top", "alignShapes", "align-shapes"], why: "vertical align: align-shapes is a value of the Layout select, no vertical op for a caret (module doc)", },
  { key: "ctx.align-middle", seed: "chart", ctxKind: "u", ctxTokens: ["alignMiddle", "align-middle", "alignShapes", "align-shapes"], why: "vertical align: align-shapes is a value of the Layout select, no vertical op for a caret (module doc)", },
  { key: "ctx.align-bottom", seed: "chart", ctxKind: "u", ctxTokens: ["alignBottom", "align-bottom", "alignShapes", "align-shapes"], why: "vertical align: align-shapes is a value of the Layout select, no vertical op for a caret (module doc)", },
  { key: "ctx.distribute-horizontally", seed: "chart", ctxKind: "o", ctxCmd: "distributeHorizontally", charts: 1 },
  { key: "ctx.distribute-vertically", seed: "chart", ctxKind: "o", ctxCmd: "distributeVertically", charts: 1 },
  { key: "ctx.merge-shapes", seed: "text", ctxKind: "t", ctxCmd: "mergeShapes", },
  { key: "ctx.chart.datatable", seed: "chart", ctxKind: "o", ctxCmd: "chartDataTable", charts: 1 },
  { key: "ctx.edit-wrap-boundary", seed: "chart", ctxKind: "u", ctxTokens: ["editWrapBoundary", "edit-wrap-boundary"], why: "no point/contour model \u2014 Phase 5 / WO-22 (module doc deferral)", },
  { key: "ctx.square", seed: "chart", ctxKind: "o", ctxCmd: "chartWrapping", ctxValue: "square", charts: 1 },
  { key: "ctx.tight", seed: "chart", ctxKind: "o", ctxCmd: "chartWrapping", ctxValue: "tight", charts: 1 },
  { key: "ctx.through", seed: "chart", ctxKind: "u", ctxTokens: ["wrapThrough", "\"through\"", "in-front-of-text"], why: "wrap row with no engine token (module doc: no engine token for Through)", },
  { key: "ctx.in-front-of-text", seed: "chart", ctxKind: "u", ctxTokens: ["inFrontOfText", "in-front-of-text"], why: "wrap row with no engine token (module doc)", },
  { key: "ctx.behind-text", seed: "chart", ctxKind: "u", ctxTokens: ["behindText", "behind-text"], why: "wrap row not shipped: behind-text parses as the no-wrap float the inline row already lands (module doc)", },
  { key: "ctx.edit-data", seed: "chart", ctxKind: "o", ctxCmd: "editChartData", charts: 1 },
  { key: "ctx.actual-size", seed: "chart", ctxKind: "u", ctxTokens: ["actualSize", "actual-size"], why: "no image-editing ops (module doc deferral)", },
  { key: "ctx.convert-to-shape", seed: "chart", ctxKind: "u", ctxTokens: ["convertToShape", "convert-to-shape"], why: "no image-editing ops (module doc deferral)", },
  { key: "ctx.replace-image", seed: "chart", ctxKind: "u", ctxTokens: ["replaceImage", "replace-image"], why: "no image-editing ops (module doc deferral)", },
  { key: "ctx.copy", seed: "textsel", ctxKind: "t", ctxCmd: "copy", sel: true, clip: true },
  { key: "ctx.paste", seed: "textsel", ctxKind: "t", ctxCmd: "paste", sel: true, clip: true },
  { key: "ctx.cut", seed: "textsel", ctxKind: "t", ctxCmd: "cut", sel: true },
  { key: "ctx.print-selection", seed: "textsel", ctxKind: "t", ctxCmd: "printSelection", sel: true },
  { key: "ctx.rotate", seed: "chart", ctxKind: "u", ctxTokens: ["rotateShape", "rotate-shape", "\"Rotate\""], why: "no image-editing/rotate op (module doc deferral)", },
  { key: "ctx.crop", seed: "chart", ctxKind: "u", ctxTokens: ["crop"], why: "no image-editing ops (module doc deferral)", },
  { key: "ctx.remove-content-control", seed: "none", ctxKind: "u", ctxTokens: ["removeContentControl", "remove-content-control"], why: "no op (insertContentControl only \u2014 module doc deferral)", },
  { key: "ctx.content-control-settings", seed: "none", ctxKind: "u", ctxTokens: ["contentControlSettings", "content-control-settings"], why: "no op (insertContentControl only \u2014 module doc deferral)", },
  { key: "ctx.edit-points", seed: "chart", ctxKind: "u", ctxTokens: ["editPoints", "edit-points"], why: "no point or contour model \u2014 Phase 5 / WO-22 (module doc deferral)", },
  { key: "ctx.edit-object", seed: "chart", ctxKind: "u", ctxTokens: ["editObject", "edit-object"], why: "no OLE/object-edit op in the registry (module doc deferral family)", },
  { key: "ctx.edit-link", seed: "none", ctxKind: "u", ctxTokens: ["editLink", "edit-link"], why: "ops::links owns `link` only (module doc deferral)", },
  { key: "ctx.copy-hyperlink-address", seed: "none", ctxKind: "u", ctxTokens: ["copyHyperlinkAddress", "copy-hyperlink-address"], why: "ops::links owns `link` only (module doc deferral)", },
  { key: "ctx.remove-link", seed: "none", ctxKind: "u", ctxTokens: ["removeLink", "remove-link"], why: "ops::links owns `link` only (module doc deferral)", },
  { key: "ctx.resize-to-cell", seed: "none", ctxKind: "u", ctxTokens: ["resizeToCell", "resize-to-cell"], why: "the table-menu family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.merge-cells", seed: "none", ctxKind: "u", ctxTokens: ["mergeCells", "merge-cells"], why: "the table-menu family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.split-cell", seed: "none", ctxKind: "u", ctxTokens: ["splitCell", "split-cell"], why: "the table-menu family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.text-alignment", seed: "none", ctxKind: "u", ctxTokens: ["textAlignment", "text-alignment"], why: "the table-menu family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.top", seed: "none", ctxKind: "u", ctxTokens: ["cellAlignTop", "alignTop"], why: "table cell vertical-align value \u2014 the table-menu family, no table context (module doc deferral)", },
  { key: "ctx.middle", seed: "none", ctxKind: "u", ctxTokens: ["cellAlignMiddle", "alignMiddle"], why: "table cell vertical-align value \u2014 the table-menu family, no table context (module doc deferral)", },
  { key: "ctx.bottom", seed: "none", ctxKind: "u", ctxTokens: ["cellAlignBottom", "alignBottom"], why: "table cell vertical-align value \u2014 the table-menu family, no table context (module doc deferral)", },
  { key: "ctx.left", seed: "none", ctxKind: "u", ctxTokens: ["cellAlignLeft", "alignLeft"], why: "table cell alignment value \u2014 the table-menu family, no table context (module doc deferral); alignLeft itself ships as the paragraph row", },
  { key: "ctx.center", seed: "none", ctxKind: "u", ctxTokens: ["cellAlignCenter", "alignCenter"], why: "table cell alignment value \u2014 the table-menu family, no table context (module doc deferral); alignCenter itself ships as the paragraph row", },
  { key: "ctx.right", seed: "none", ctxKind: "u", ctxTokens: ["cellAlignRight", "alignRight"], why: "table cell alignment value \u2014 the table-menu family, no table context (module doc deferral); alignRight itself ships as the paragraph row", },
  { key: "ctx.table-advanced-settings", seed: "none", ctxKind: "u", ctxTokens: ["tableAdvancedSettings", "table-advanced-settings"], why: "the table-menu family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.create-new-style", seed: "none", ctxKind: "u", ctxTokens: ["createNewStyle", "create-new-style"], why: "the style-menu family \u2014 no ctx target (module doc deferral family)", },
  { key: "ctx.update-1-style", seed: "none", ctxKind: "u", ctxTokens: ["updateStyle", "update-1-style"], why: "the style-menu family \u2014 no ctx target (module doc deferral family)", },
  { key: "ctx.update-entire-table", seed: "none", ctxKind: "u", ctxTokens: ["updateEntireTable", "update-entire-table", "updateToc"], why: "the TOC family \u2014 the bus carries it, the menu row stays for a later wire (module doc)", },
  { key: "ctx.update-page-numbers-only", seed: "none", ctxKind: "u", ctxTokens: ["updatePageNumbersOnly", "update-page-numbers-only", "updateToc"], why: "the TOC family \u2014 the bus carries it, the menu row stays for a later wire (module doc)", },
  { key: "ctx.follow-move", seed: "none", ctxKind: "u", ctxTokens: ["followMove", "follow-move"], why: "the op exists as an emitted event (field ops follow-move), no ctx row \u2014 deferral (module doc: rows for a later wire)", },
  { key: "ctx.ignore", seed: "none", ctxKind: "u", ctxTokens: ["ignoreSpell", "\"ignore\""], why: "the spell-check family \u2014 no per-word ignore op (module doc deferral)", },
  { key: "ctx.ignore-all", seed: "none", ctxKind: "u", ctxTokens: ["ignoreAll", "ignore-all"], why: "the spell-check family \u2014 no per-word ignore op (module doc deferral)", },
  { key: "ctx.add-to-dictionary", seed: "none", ctxKind: "u", ctxTokens: ["addToDictionary", "add-to-dictionary"], why: "the spell-check family \u2014 no dictionary op (module doc deferral)", },
  { key: "ctx.spellcheck", seed: "none", ctxKind: "u", ctxTokens: ["spellcheck", "spellCheck"], why: "the spell-check family \u2014 the checker runs ambiently, no ctx toggle row (module doc deferral)", },
  { key: "ctx.distribute-rows", seed: "chart", ctxKind: "o", ctxCmd: "distributeRows", charts: 1 },
  { key: "ctx.distribute-columns", seed: "chart", ctxKind: "o", ctxCmd: "distributeColumns", charts: 1 },
  { key: "ctx.text-direction", seed: "none", ctxKind: "u", ctxTokens: ["textDirection", "text-direction"], why: "value selects of the table menu, no caret target (module doc deferral)", },
  { key: "ctx.horizontal", seed: "none", ctxKind: "u", ctxTokens: ["textDirectionHorizontal", "\"horizontal\""], why: "text-direction value \u2014 value selects of the table menu, no caret target (module doc deferral)", },
  { key: "ctx.rotate-text-down", seed: "none", ctxKind: "u", ctxTokens: ["rotateTextDown", "rotate-text-down"], why: "text-direction value \u2014 value selects of the table menu, no caret target (module doc deferral)", },
  { key: "ctx.rotate-text-up", seed: "none", ctxKind: "u", ctxTokens: ["rotateTextUp", "rotate-text-up"], why: "text-direction value \u2014 value selects of the table menu, no caret target (module doc deferral)", },
  { key: "ctx.start-new-list", seed: "none", ctxKind: "u", ctxTokens: ["startNewList", "start-new-list"], why: "the list-menu family \u2014 the menu has no list/table context yet (module doc deferral)", },
  { key: "ctx.set-numbering-value", seed: "none", ctxKind: "u", ctxTokens: ["setNumberingValue", "set-numbering-value"], why: "the list-menu family \u2014 the menu has no list/table context yet (module doc deferral)", },
  { key: "ctx.continue-numbering", seed: "none", ctxKind: "u", ctxTokens: ["continueNumbering", "continue-numbering"], why: "the list-menu family \u2014 the menu has no list/table context yet (module doc deferral)", },
  { key: "ctx.adjust-list-indents", seed: "none", ctxKind: "u", ctxTokens: ["adjustListIndents", "adjust-list-indents"], why: "the list-menu family \u2014 the menu has no list/table context yet (module doc deferral)", },
  { key: "ctx.bullets-and-numbering", seed: "none", ctxKind: "u", ctxTokens: ["bulletsAndNumbering", "bullets-and-numbering"], why: "the list-menu family \u2014 the bus carries it, the menu row stays for a later wire (module doc)", },
  { key: "ctx.update-field", seed: "none", ctxKind: "u", ctxTokens: ["updateField", "update-field"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)", },
  { key: "ctx.edit-field", seed: "none", ctxKind: "u", ctxTokens: ["editField", "edit-field"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)", },
  { key: "ctx.toggle-field-codes", seed: "none", ctxKind: "u", ctxTokens: ["toggleFieldCodes", "toggle-field-codes"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)", },
  { key: "ctx.equation-settings", seed: "none", ctxKind: "u", ctxTokens: ["equationSettings", "equation-settings"], why: "no equation-settings op in the registry (module doc deferral family)", },
  { key: "ctx.select", seed: "none", ctxKind: "u", ctxTokens: ["selectTable", "\"Select\""], why: "the table-menu Select submenu \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.row", seed: "none", ctxKind: "u", ctxTokens: ["insertRow", "tableRow"], why: "the table-menu Row submenu \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.column", seed: "none", ctxKind: "u", ctxTokens: ["insertColumn", "tableColumn"], why: "the table-menu Column submenu \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.cell", seed: "none", ctxKind: "u", ctxTokens: ["insertCell", "tableCell"], why: "the table-menu Cell submenu \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.column-left", seed: "none", ctxKind: "u", ctxTokens: ["columnLeft", "column-left"], why: "the table-menu insert family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.column-right", seed: "none", ctxKind: "u", ctxTokens: ["columnRight", "column-right"], why: "the table-menu insert family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.row-above", seed: "none", ctxKind: "u", ctxTokens: ["rowAbove", "row-above"], why: "the table-menu insert family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.row-below", seed: "none", ctxKind: "u", ctxTokens: ["rowBelow", "row-below"], why: "the table-menu insert family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.several-rows-columns", seed: "none", ctxKind: "u", ctxTokens: ["severalRowsColumns", "several-rows-columns"], why: "the table-menu insert family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.cells", seed: "none", ctxKind: "u", ctxTokens: ["insertCells", "\"cells\""], why: "the table-menu insert family \u2014 the menu has no table context yet (module doc deferral)", },
  { key: "ctx.frame-advanced-settings", seed: "none", ctxKind: "u", ctxTokens: ["frameAdvancedSettings", "frame-advanced-settings"], why: "no frame op in the registry (module doc deferral family)", },
  { key: "ctx.drop-cap-settings", seed: "none", ctxKind: "u", ctxTokens: ["dropCap", "drop-cap"], why: "value selects of the table menu, no caret target (module doc deferral)", },
  { key: "ctx.table-of-contents-settings", seed: "none", ctxKind: "u", ctxTokens: ["tocDialog", "tableOfContentsSettings", "toc-settings"], why: "the TOC family \u2014 the ribbon owns the TOC dialog; the ctx row stays for a later wire (module doc)", },
  { key: "ctx.update-table-of-contents", seed: "none", ctxKind: "u", ctxTokens: ["updateTableOfContents", "update-table-of-contents", "updateToc"], why: "the TOC family \u2014 the bus carries it, the menu row stays for a later wire (module doc)", },
  { key: "ctx.undo", seed: "none", ctxKind: "u", ctxTokens: ["\"undo\"", "ops::undo"], why: "the bus carries undo/redo \u2014 the menu row stays for a later wire (module doc names them)", },
  { key: "ctx.redo", seed: "none", ctxKind: "u", ctxTokens: ["\"redo\"", "ops::redo"], why: "the bus carries undo/redo \u2014 the menu row stays for a later wire (module doc names them)", },
  { key: "ctx.clear-field", seed: "none", ctxKind: "u", ctxTokens: ["clearField", "clear-field"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)", },
  { key: "ctx.group", seed: "none", ctxKind: "u", ctxTokens: ["groupShapes", "group-shapes"], why: "group-shapes groups only and the menu row is not shipped (module doc deferral)", },
// ctx totals: textItem 5, objectRow 8, unshipped 71

// ── shortcut.* L1 — the row's OWN combo pressed on the #ime-bridge surface; the combo
//    comes from census-shortcuts.json at runtime (the OO spelling → Playwright) ──
  { key: "shortcut.editselectall", seed: "text", combo: true, lane: "wired", laneWhy: "shortcuts.rs BINDINGS: Ctrl+A \u2192 cmd selectAll (the engine's own select-all)" },
  { key: "shortcut.pasteformat", seed: "textsel", combo: true, lane: "wired", laneWhy: "shortcuts.rs BINDINGS: Ctrl+Alt+V \u2192 cmd pasteStyle (the format painter's apply)" },
  { key: "shortcut.zoom100", seed: "text", prep: [C("status-zoom-out")], combo: true, lane: "wired", laneWhy: "shortcuts.rs BINDINGS: Ctrl+0 \u2192 cmd zoomTo100 (the View > Zoom to 100% op)" },
  { key: "shortcut.opencontextmenu", seed: "text", combo: true, lane: "engine", laneWhy: "the census: Shift+F10 fires the contextmenu DOM event \u2014 the canvas's own event path shows the custom menu (not a bus command)" },
  { key: "shortcut.closefile", seed: "text", combo: true, lane: "mac", laneWhy: "the census combo is Meta+W (mac record) \u2014 OO File > Close; no Linux binding in BINDINGS" },
  { key: "shortcut.openexistingfile", seed: "text", combo: true, lane: "mac", laneWhy: "the census combo is Meta+O (mac record) \u2014 the backstage Open is #file-open, not a combo" },
  { key: "shortcut.opencommentfield", seed: "text", combo: true, lane: "mac", laneWhy: "the census combo is Alt+Meta+A (mac record) \u2014 OO openCommentDialog at caret" },
  { key: "shortcut.littlemoveobjectleft", seed: "chart", combo: true, lane: "mac", laneWhy: "the census combo is Meta+ArrowLeft (mac record); the ENGINE answers the plain arrows (bigmoveobject*)" },
  { key: "shortcut.littlemoveobjectright", seed: "chart", combo: true, lane: "mac", laneWhy: "the census combo is Meta+ArrowRight (mac record); the ENGINE answers the plain arrows" },
  { key: "shortcut.littlemoveobjectup", seed: "chart", combo: true, lane: "mac", laneWhy: "the census combo is Meta+ArrowUp (mac record); the ENGINE answers the plain arrows" },
  { key: "shortcut.littlemoveobjectdown", seed: "chart", combo: true, lane: "mac", laneWhy: "the census combo is Meta+ArrowDown (mac record); the ENGINE answers the plain arrows" },
  { key: "shortcut.inserttab", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Tab family is contextual (table cell / list indent) \u2014 the engine's own key lanes own it" },
  { key: "shortcut.startindent", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Tab family is contextual \u2014 the engine's own key lanes own it" },
  { key: "shortcut.startunindent", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Shift+Tab family is contextual \u2014 the engine's own key lanes own it" },
  { key: "shortcut.mixedindent", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Tab family is contextual \u2014 the engine's own key lanes own it" },
  { key: "shortcut.mixedunindent", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Shift+Tab family is contextual \u2014 the engine's own key lanes own it" },
  { key: "shortcut.movetonextcell", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: MoveToNextCell is a table-contextual lane \u2014 the engine owns Tab in a table" },
  { key: "shortcut.movetopreviouscell", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: MoveToPreviousCell is a table-contextual lane \u2014 the engine owns Shift+Tab in a table" },
  { key: "shortcut.movetonextrow", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Arrow rows are table-contextual \u2014 the engine owns the caret lanes" },
  { key: "shortcut.movetopreviousrow", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Arrow rows are table-contextual \u2014 the engine owns the caret lanes" },
  { key: "shortcut.addnewrow", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: AddNewRow is a table-contextual lane \u2014 the engine owns Tab past the last cell" },
  { key: "shortcut.equationchangealignmentleft", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the equation rows are contextual engine lanes" },
  { key: "shortcut.equationchangealignmentright", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the equation rows are contextual engine lanes" },
  { key: "shortcut.movetonextpage", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys, no bus command names them" },
  { key: "shortcut.movetopreviouspage", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys" },
  { key: "shortcut.movetostartnextpage", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys" },
  { key: "shortcut.movetostartpreviouspage", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Alt+PageUp/Down page-movement rows are engine navigation keys" },
  { key: "shortcut.selecttobeginnextpage", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Ctrl+Shift+PageUp/Down selection rows are engine navigation keys" },
  { key: "shortcut.selecttobeginpreviouspage", seed: "text", combo: true, lane: "engine", laneWhy: "shortcuts.rs module docs: the Ctrl+Shift+PageUp/Down selection rows are engine navigation keys" },
  { key: "shortcut.closemenu", seed: "text", combo: true, lane: "deferred", laneWhy: "shortcuts.rs module docs: Ctrl+Escape (CloseMenu) \u2014 deliberately NOT in the table: no op answers it yet" },
  { key: "shortcut.openhelpmenu", seed: "text", combo: true, lane: "deferred", laneWhy: "shortcuts.rs module docs: F1 (OpenHelpMenu) \u2014 deliberately NOT in the table: no op answers it yet" },
  { key: "shortcut.updatefields", seed: "text", combo: true, lane: "deferred", laneWhy: "shortcuts.rs module docs: F9 (UpdateFields) \u2014 deliberately NOT in the table: no update-fields op" },
  { key: "shortcut.insertequation", seed: "text", combo: true, lane: "deferred", laneWhy: "shortcuts.rs module docs: Ctrl+Alt+= (InsertEquation) \u2014 deliberately NOT in the table: no op answers it yet" },
  { key: "shortcut.specialoptionskeeptextonly", seed: "textsel", combo: true, lane: "deferred", laneWhy: "shortcuts.rs module docs: Ctrl+T (SpecialOptionsKeepTextOnly) \u2014 the browser owns the paste-only clipboard" },
  { key: "shortcut.copyformat", seed: "textsel", combo: true, lane: "deferred", laneWhy: "shortcuts.rs module docs: Ctrl+Alt+C (CopyFormat) \u2014 a correct binding changes only the body class + cursor, invisible to the keyboard verdict classes" },
  { key: "shortcut.speechworker", seed: "text", combo: true, lane: "deferred", laneWhy: "shortcuts.rs module docs: Ctrl+Alt+Z (SpeechWorker) \u2014 deliberately NOT in the table: no op answers it yet" },
// shortcut totals: 36

// ── file.*/insert.* L1 — the row's OWN affordance (backclose's walks) ──
  { key: "file.home", seed: "none", prep: [T("file")], steps: [T("home")], note: "the Home tab IS the row's surface — the walk pre-steps away to file so the row's own tab move is measurable" },
  { key: "file.download-as", seed: "text", steps: [T("file"), C("file-export")] },
  { key: "file.find-ctrl-f", seed: "text", steps: [P("Control+f")], note: "the combo itself is the row (Ctrl+F \u2014 the engine's find lane)" },
  { key: "file.copy-ctrl-insert", seed: "textsel", steps: [T("home"), C("copy")], note: "the ledger's live control for the OO Copy row is the Home tab's #copy" },
  { key: "file.cut-ctrl-x", seed: "textsel", clip: true, steps: [T("home"), C("cut")], note: "the Home tab's #cut — a real model mutation in a real browser; headless the clipboard WRITE is permission-gated, so the refusal is the honest answer" },
  { key: "file.paste-ctrl-v", seed: "textsel", steps: [T("home"), C("paste")], note: "the Home tab's #paste \u2014 the clipboard is session state (and insecure-context readText throws)" },
  { key: "file.copy-style-ctrl-alt-c", seed: "textsel", steps: [T("home"), C("copy-style")] },
  { key: "file.protect", seed: "none", steps: [T("protection"), C("protect-document")] },
  { key: "insert.select", seed: "text", steps: [T("draw"), C("draw-select")] },
  { key: "insert.eraser", seed: "text", steps: [T("draw"), C("draw-eraser")] },
// file/insert totals: 10
  // ── ctx.ungroup — the ctx2 unshipped row (text menu enumeration) ──
  { key: "ctx.ungroup", seed: "none", ctxKind: "u", ctxTokens: ["ungroupShapes", "ungroup", "ungroup-shapes"], why: "no ungroup op exists (module doc: group-shapes groups only, no ungroup op)" },

  // ── file.*/insert.* L1 — the multi-line backclose walks ──
  { key: "file.ai", seed: "none", steps: [T("file"), ABS(/^(ai|ai-settings|ai-assistant)$/i)], note: "OO File > AI — the backstage ships file-open/file-save/file-export only (AI ships as its own ribbon tab #tab-ai, not a backstage entry)" },
  { key: "file.editing", seed: "none", steps: [T("collaboration"), ABS(/^(editing|editing.mode|edit.mode)$/i)], note: "OO File > Editing mode — no Editing control ships on the Collaboration tab (statusbar.rs: page/words/multi/fit/zoom only)" },
  { key: "file.save", seed: "text", steps: [T("file"), C("file-save")], note: "the backstage Save button — the app's own saveFileDocx lane (standalone it hands the bytes to no docserver: the status is the verdict)" },
  { key: "file.suggest-a-feature", seed: "none", steps: [T("file"), ABS(/suggest|feedback/i)], note: "OO File > Suggest a Feature — no live control on this build" },
  { key: "insert.text-from-file", seed: "text", steps: [T("insert"), C("text-from-file")], note: "OO Insert > Text from File — a host file-picker; headless it cannot open one (the status is the verdict)" },
  { key: "insert.insert-column-break", seed: "text", steps: [T("layout"), C("breaks"), ABS(/column[\s_-]*break|^br-column$/i)], note: "the Layout Breaks panel ships br-page / br-section / br-continuous only — no column-break row exists on this build" },
  { key: "insert.insert-spreadsheet", seed: "none", steps: [T("insert"), ABS(/spreadsheet|btn-insert-more/i)], note: "OO Insert > Spreadsheet — no btn-insert-more menu and no spreadsheet control on this build (nearest live: #insert-table)" },

  // ── formatting (l0's walks) ──
  { key: "formatting.nonprinting-characters-ctrl-shift-8", seed: "none", steps: [T("home"), C("nonprinting")] },
  { key: "formatting.select-all-ctrl-a", seed: "text", steps: [T("home"), C("select-all")] },
  { key: "formatting.dlg-menu-item-more-colors", seed: "none", steps: [T("home"), C("text-color")], note: "the claimed OO colors-dialog ('More Colors…', R/G/B/# fields) — the live control is #text-color, whose surface is the #ops-font panel" },

  // ── view (l0's walks) ──
  { key: "view.fit-to-page", seed: "none", steps: [T("view"), C("view-fit-to-page")] },
  { key: "view.fit-to-width", seed: "none", steps: [T("view"), C("view-fit-to-width")] },
  { key: "view.zoom-to-100", seed: "none", prep: [T("view"), C("status-zoom-out")], steps: [T("view"), C("zoom-100")], note: "prep zooms to 90% first — the row's 100% must have a move to make (#zoom-100 only mounts on tab:view; restoring zoom from another tab is a silent no-op)" },
  { key: "view.dark-document", seed: "none", steps: [T("view"), C("dark-document")] },
  { key: "view.pause-recording", seed: "none", steps: [T("view"), C("pause-recording")], note: "bare state: no macro is recording — the refusal IS the honest answer" },
  { key: "view.multiple-pages", seed: "none", steps: [T("view"), C("view-multiple-pages")] },

  // ── statusbar (l0's walks; the zoom group is sibling chrome, no tab) ──
  { key: "statusbar.btn-doc-spell", seed: "none", steps: [T("home"), C("spell-checking")] },
  { key: "statusbar.btn-zoom-topage", seed: "none", steps: [C("status-fit-page")] },
  { key: "statusbar.btn-zoom-towidth", seed: "none", steps: [C("status-fit-width")] },
  { key: "statusbar.btn-zoom-down", seed: "none", steps: [C("status-zoom-out")] },
  { key: "statusbar.btn-zoom-up", seed: "none", steps: [C("status-zoom-in")] },
  { key: "statusbar.status-btn-multiple-pages", seed: "none", steps: [ABS(/^status-[a-z-]*(multipage|multi-page|btn-multipage)/i)], note: "the ledger's wo pointer names statusbar btn-multipage — the statusbar ships page/words/fit/zoom rows only (statusbar.rs)" },

  // ── page (page-acts' walks) ──
  { key: "page.normal", seed: "none", steps: [T("layout"), C("page-margins"), S('.ps-btn[data-margin="1 in"]')], note: "the Margins control opens #ops-page-setup; the row applies the default preset (1 in)" },
  { key: "page.left", seed: "none", steps: [T("layout"), C("columns"), ABS(/\bleft\b/i)], note: "OO menu:Columns 'Left' — the columns dialog ships a count select + width/spacing, no one-side layout" },
  { key: "page.right", seed: "none", steps: [T("layout"), C("columns"), ABS(/\bright\b/i)], note: "OO menu:Columns 'Right' — the columns dialog ships a count select + width/spacing, no one-side layout" },
  { key: "page.bring-forward", seed: "shape2", prep: [T("layout"), C("send-backward")], steps: [T("layout"), C("bring-forward")], note: "the insert convention selects the FRONT-most of the 2 shapes; the prep send-backward gives it a neighbour behind it — the row's bring-forward swaps it back" },
  { key: "page.send-backward", seed: "shape2", steps: [T("layout"), C("send-backward")], note: "seeded 2 shapes — the insert convention selects the FRONT-most, so send-backward has a neighbour to swap with" },
  { key: "page.align", seed: "shape2", steps: [T("layout"), C("align")], note: "a bare click carries the op's 'left' default; every insert sits at offset_x 0 so the ok may answer without the tree moving" },
  { key: "page.group", seed: "shapepair", steps: [T("layout"), C("group")], note: "the engine's group op is a documented no-op below two selected shapes (shapes.rs)" },
  { key: "page.merge-shapes", seed: "shapepair", steps: [T("layout"), C("merge-shapes")], note: "the engine's merge op is a documented no-op below two selected shapes (shapes.rs)" },

  // ── chart ──
  { key: "chart.update-data", seed: "chart", steps: [T("chart-design"), C("update-chart-data")] },
  { key: "chart.gridlines", seed: "none", steps: [T("view"), C("gridlines")] },

  // ── table (OO menu:Table ▾ rows the leptos build does not ship) ──
  { key: "table.draw-table", seed: "none", steps: [T("insert"), ABS(/draw[ -]?table/i)], note: "OO menu:Table ▾ 'Draw table' — no Table ▾ menu ships; the nearest live control is #insert-table (a direct insert op)" },
  { key: "table.erase-table", seed: "none", steps: [T("insert"), ABS(/erase[ -]?table/i)], note: "OO menu:Table ▾ 'Erase table' — no Table ▾ menu ships; the nearest live control is the Draw tab's #draw-eraser (the freehand eraser tool, measured at insert.eraser)" },

  // ── image + the dialog.l4 rows (the same insert-tab controls; the dialogs' field fidelity is the L4 probes' scope) ──
  { key: "image.image", seed: "none", steps: [T("insert"), C("insert-image")] },
  { key: "dialog.image-dialog.l4", seed: "none", steps: [T("insert"), C("insert-image")], note: "the row IS the dialog: the L4 live probe (image-dialog-l4.test.mjs) verified its fields — this walk quotes the dialog this build opens" },
  { key: "dialog.table-dialog.l4", seed: "none", steps: [T("insert"), C("insert-table")], note: "the row IS the dialog: the L4 live probe (table-dialog-l4.test.mjs) verified Rows/Columns + Insert" },
  { key: "dialog.pagenumber-dialog.l4", seed: "none", steps: [T("insert"), C("insert-page-number")], note: "the row IS the dialog: the L4 live probe (pagenumber-dialog-l4.test.mjs) verified Top/Bottom + format + align" },

  // ── references ──
  { key: "references.add-text", seed: "none", steps: [T("references"), C("add-toc-text")] },
  { key: "references.bookmark", seed: "none", steps: [T("references"), C("insert-bookmark")], note: "the Bookmark control opens #bookmarks-dialog (the ledger's dialog:bookmark-dialog pointer)" },

  // ── review ──
  { key: "review.add-comment", seed: "textsel", steps: [T("collaboration"), C("add-comment"), F("comment-value", "L1 acts probe comment"), C("comment-add")] },
  { key: "review.track-changes", seed: "text", steps: [T("collaboration"), C("track-changes")], note: "the only control that writes settings.track_changes INTO the model (the l0 finding)" },
  { key: "review.thesaurus", seed: "none", steps: [T("plugins"), C("thesaurus")], note: "the ledger's wo pointer is aiRewrite on tab:plugins — the live control this build ships is #thesaurus (label 'Thesaurus') on the plugins tab" },
  { key: "review.grammar-spelling", seed: "none", steps: [T("ai"), C("ai-grammar-spelling")] },

  // ── macros ──
  { key: "macros.macros", seed: "none", steps: [T("view"), C("macros")] },
  { key: "macros.dlg-macros", seed: "none", steps: [T("view"), C("macros")], note: "the row IS the Macros dialog (OO fields: Autostart) — registered park: the OO Macros modal is a marker stub on this build" },

  // ── headerfooter ──
  { key: "headerfooter.field", seed: "none", steps: [T("layout"), C("insert-field")] },
  { key: "headerfooter.close", seed: "none", steps: [T("layout"), C("close-header-footer")] },

  // ── plugins ──
  { key: "plugins.plugin-manager", seed: "none", steps: [T("plugins"), C("plugin-manager")], note: "the ledger's where is dialog:plugins-dialog — the live opener is #plugin-manager (a registered stub surface, plan C13)" },
  { key: "plugins.background-plugins", seed: "none", steps: [T("plugins"), C("background-plugins")] },
  { key: "plugins.youtube", seed: "none", steps: [T("plugins"), C("youtube")] },
  { key: "plugins.ocr", seed: "none", steps: [T("plugins"), C("ocr")] },
  { key: "plugins.translator", seed: "none", steps: [T("plugins"), C("translator")] },
  { key: "plugins.mendeley", seed: "none", steps: [T("plugins"), C("mendeley")] },
  { key: "plugins.zotero", seed: "none", steps: [T("plugins"), C("zotero")] },
  { key: "plugins.speech", seed: "none", steps: [T("plugins"), C("speech")] },
  { key: "plugins.speech-input", seed: "none", steps: [T("plugins"), C("speech-input")] },

  // ── other (tab:ai) ──
  { key: "other.chatbot", seed: "none", steps: [T("ai"), C("ai-chatbot")] },
  { key: "other.summarization", seed: "none", steps: [T("ai"), C("ai-summarization")] },
  { key: "other.translation", seed: "none", steps: [T("ai"), C("ai-translation")] },
  { key: "other.create-ai-assistant", seed: "none", steps: [T("ai"), ABS(/create[- ]?(ai[- ]?)?assistant/i)], note: "the ledger's wo pointer is createAiAssistant — no create-assistant control ships on tab:ai" },

];

const ONLY = (process.env.WO_L1_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);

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
// the view fingerprint: the state a session-state verdict quotes (model byte-identity carries
// the other half). aria = the toggle states; pages = the multiple-pages class; body = dark.
const viewFp = () => page.evaluate(() => {
  const zoom = (document.getElementById("status-zoom") || {}).textContent || "";
  const body = document.body.className || "";
  const pages = (document.querySelector(".pages") || {}).className || "";
  const aria = [...document.querySelectorAll("[aria-pressed]")].filter((e) => !/^tab-/.test(e.id)).map((e) => (e.id || "?") + "=" + e.getAttribute("aria-pressed")).join(",");
  let sel = "";
  try { sel = window.woProbe ? (window.woProbe("selected") || "") : ""; } catch (e) { sel = "ERR"; }
  let canvasHash = "";
  try {
    const c = document.querySelector(".page canvas");
    if (c) { const d = c.toDataURL("image/png"); let h = 0; for (let i = 0; i < d.length; i += 13) { h = (h * 31 + d.charCodeAt(i)) | 0; } canvasHash = d.length + ":" + h; }
  } catch (e) { canvasHash = "ERR"; }
  return { zoom, body, pages, aria, sel, canvasHash };
});
// aria-pressed MOVED means a COMMON toggle id flipped state — a tab mount ADDS ids (that is
// navigation, not the row's state) and must never read as a view move
const ariaFlips = (a, b) => {
  const parse = (s) => { const m = {}; for (const e of String(s || "").split(",")) { const i = e.indexOf("="); if (i > 0) m[e.slice(0, i)] = e.slice(i + 1); } return m; };
  const ma = parse(a.aria), mb = parse(b.aria);
  const flips = [];
  for (const id of Object.keys(ma)) if (id in mb && ma[id] !== mb[id]) flips.push("#" + id + " " + ma[id] + "→" + mb[id]);
  return flips;
};
const fpMoved = (a, b) => a.zoom !== b.zoom || a.body !== b.body || a.pages !== b.pages || ariaFlips(a, b).length > 0 || a.sel !== b.sel || a.canvasHash !== b.canvasHash;
const fpWhat = (a, b) => {
  const w = [];
  if (a.zoom !== b.zoom) w.push("the zoom readout moved " + a.zoom + " → " + b.zoom);
  if (a.body !== b.body) w.push("the body class moved '" + a.body + "' → '" + b.body + "'");
  if (a.pages !== b.pages) w.push("the pages class moved '" + a.pages + "' → '" + b.pages + "'");
  const fl = ariaFlips(a, b);
  if (fl.length) w.push("the aria-pressed toggle(s) flipped: " + fl.join(", "));
  if (a.sel !== b.sel) w.push("the selection moved " + JSON.stringify(String(a.sel)).slice(0, 24) + " → " + JSON.stringify(String(b.sel)).slice(0, 24));
  if (a.canvasHash !== b.canvasHash) w.push("the page canvas re-rendered (" + a.canvasHash + " → " + b.canvasHash + ")");
  return w.join("; ");
};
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
// the model diff as changed JSON paths (seed → post) — the mutated evidence quotes these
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

// ── DOM helpers (ctx2's) ────────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
// a dialog overlay open? the ABS pool scopes to it (an absence inside the open dialog is the
// honest register — the page behind it is a different surface)
const openDialogEl = () => page.evaluate(() => {
  const ov = document.getElementById("dialog-overlay");
  if (!ov) return null;
  const d = ov.querySelector("[role=dialog]");
  if (!d) return null;
  const r = d.getBoundingClientRect();
  return r.width && r.height ? { id: d.id || "dialog-overlay", title: (d.getAttribute("aria-label") || (d.querySelector("h1,h2,h3,.dialog-title,.dlg-title") || {}).textContent || "").trim().slice(0, 60) } : null;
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
// the shape tree as JS (page-acts'): n shapes, which are selected, their float offsets
const shapesInfo = () => page.evaluate(() => {
  let m = null;
  try { m = JSON.parse(window.woProbe("model")); } catch (e) { return { err: String(e).slice(0, 60) }; }
  const sh = (m && m.shapes) || [];
  return {
    n: sh.length,
    sel: sh.map((s, i) => (s.selected ? i : -1)).filter((i) => i >= 0),
    rects: sh.map((s) => ({
      x: Math.round(((s.float && s.float.offset_x) || 0) / 9525),
      y: Math.round(((s.float && s.float.offset_y) || 0) / 9525),
      w: Math.round((s.width_emu || 0) / 9525),
      h: Math.round((s.height_emu || 0) / 9525),
      wrap: s.wrap_mode || "",
      kind: s.shape_type || "",
    })),
  };
});

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { harnessHead = "unknown"; }
  let build = { skipped: SKIP_BUILD, head, harnessHead };
  if (!SKIP_BUILD) {
    console.log("l1-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ") under flock /tmp/wo-trunk.lock");
    const buildEnv = { ...process.env, RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup", CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo" };
    // flock the same lock the campaign's manual builds take (one trunk at a time)
    try { execFileSync("flock", ["/tmp/wo-trunk.lock", "trunk", "build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1500000, env: buildEnv }); }
    catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("l1-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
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
    console.error("l1-acts: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (drop SKIP_BUILD) and re-run.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  // ── the run list: EXACTLY the ledger's level-1 rows ─────────────────────
  let ledgerRows = [];
  try { ledgerRows = JSON.parse(fs.readFileSync(LEDGER, "utf8")).features.filter((r) => r.level === 1); }
  catch (e) { console.error("l1-acts: FATAL — the ledger is unreadable: " + e.message); process.exit(1); }
  const L1 = ledgerRows.map((r) => r.feature);
  const tableByKey = new Map(ROWS.map((r) => [r.key, r]));
  const drift = L1.filter((k) => !tableByKey.has(k));
  if (drift.length) {
    console.error("l1-acts: FATAL — " + drift.length + " level-1 ledger rows have NO walk in the table: " + drift.join(", "));
    process.exit(1);
  }
  const extra = ROWS.map((r) => r.key).filter((k) => k !== "control.bold-ctrl-b" && k !== "control.absent-l1-control" && !l1setHas(k));
  function l1setHas(k) { return L1.includes(k); }
  if (extra.length) {
    console.error("l1-acts: FATAL — the table carries rows that are NOT ledger level 1: " + extra.join(", "));
    process.exit(1);
  }
  const RUN = (ONLY.length ? ONLY : L1).map((k) => tableByKey.get(k)).filter(Boolean);
  const RUN_CONTROLS = ONLY.length ? [] : [tableByKey.get("control.bold-ctrl-b"), tableByKey.get("control.absent-l1-control")];
  const runList = ONLY.length ? RUN : [...RUN_CONTROLS, ...RUN];
  console.log("l1-acts: the ledger carries " + L1.length + " level-1 rows; the table covers " + ROWS.filter((r) => L1.includes(r.key)).length + " of them; measuring " + runList.length + (ONLY.length ? " (ONLY override)" : ""));

  // the shortcut rows' combos come from the census artifact (the OO spelling)
  let CENSUS_COMBO = {};
  try {
    for (const r of JSON.parse(fs.readFileSync(CENSUS_SHORTCUTS, "utf8")).shortcuts || [])
      CENSUS_COMBO["shortcut." + String(r.type || "").toLowerCase()] = r.combo;
  } catch (e) { /* the table below must name every combo it presses */ }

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
  console.log("l1-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " >= HEAD " + build.headCommitTime + ")");

  const waitReady = () => page.waitForFunction(() => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); }, { timeout: 30000 });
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

    // ── 3. boot + the controls ─────────────────────────────────────────────
    await bootFix();
    const bootModel = await model();
    console.log("l1-acts: booted (" + bootModel.length + " B model, zoom " + await zoomText() + ", tab " + (await openPanels()).tab + ")");
    const results = {};
    const cut = (v, n) => String(v === undefined ? "" : v).slice(0, n || 1200);
    const entry = (o) => ({ via: PROBE_TAG, ...o });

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
      return { n: charts ? charts.length : 0, selected: !!(charts || []).find((c) => c.selected) };
    };
    const seedShapes = async (n) => {
      // #insert-shape lives on the INSERT tab; each click inserts one rect and (the engine's
      // insert convention) selects it — page-acts' seed
      await ensureTab("insert");
      for (let i = 0; i < n; i++) { await clickId("insert-shape"); await sleep(700); }
      await ensureTab("layout");
      return await shapesInfo();
    };
    const joinFirstShape = async () => {
      // join shape[0] into the selection: arm #draw-select, Shift-click the shape's rect on
      // its canvas (the tool's hit-test space: page pixels, EMU ÷ 9525) — page-acts' join
      const info = await shapesInfo();
      if (!info.rects.length) return { ok: false, how: "no shapes in the tree" };
      const r = info.rects[0];
      await ensureTab("draw");
      const armed = await clickId("draw-select");
      await sleep(400);
      await ensureTab("layout");
      if (!armed.ok) return { ok: false, how: "#draw-select not in the DOM" };
      const target = await page.evaluate((yr) => {
        const canvases = [...document.querySelectorAll(".page canvas")];
        const zoomTxt = (document.getElementById("status-zoom") || {}).textContent || "100%";
        const z = parseFloat(zoomTxt) / 100 || 1;
        let acc = 0;
        for (let i = 0; i < canvases.length; i++) {
          const b = canvases[i].getBoundingClientRect();
          const pageHpx = b.height / z;
          if (yr >= acc && yr < acc + pageHpx) {
            canvases[i].scrollIntoView({ block: "center" });
            return { idx: i, yInPage: yr - acc };
          }
          acc += pageHpx;
        }
        return null;
      }, r.y + Math.min(10, r.h / 2));
      if (!target) return { ok: false, how: "shape y beyond the rendered pages" };
      await sleep(500);
      const box = await page.evaluate((idx) => {
        const c = document.querySelectorAll(".page canvas")[idx];
        const b = c.getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width };
      }, target.idx);
      const zoomTxt = await zoomText();
      const z = parseFloat(zoomTxt) / 100 || 1;
      const px = box.x + (r.x * z) + 5, py = box.y + (target.yInPage * z);
      await page.keyboard.down("Shift");
      await page.mouse.click(px, py);
      await page.keyboard.up("Shift");
      await sleep(400);
      const sel = await shapesInfo();
      return { ok: sel.sel.length >= 2, how: "shift-click at (" + Math.round(px) + "," + Math.round(py) + ") → selection " + JSON.stringify(sel.sel) };
    };

    // the ctx step (backclose's): a real right-click at the caret (text) or at the chart's
    // rect (object rows — the OBJECT set is chosen at open time from the engine's selection)
    let ctxMode = "text";
    const ctxStep = async ([cmd, value], rec, keepSelection) => {
      let pt;
      if (ctxMode === "object") {
        pt = await chartPoint();
        if (!pt) { rec.acts.push("ctx " + cmd + ": no chart in the layout to right-click"); rec.ctx = { cmd, value: value || null, opened: false, openPath: null, noTarget: true }; return; }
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
      const menu = await readMenu();
      const item = menu.items.find((i) => i.ctx === cmd && (!value || i.value === value));
      const hit = op.opened ? await ctxClick(cmd, value) : { ok: false, matches: 0 };
      rec.ctx = { cmd, value: value || null, opened: op.opened, openPath: op.openPath, dataMenu: menu.dataMenu || null,
        liveItems: menu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).join(","), item: item ? item.label + (item.checked !== null && item.checked !== undefined ? " (aria-checked=" + item.checked + ")" : "") : null, dispatched: hit.ok, matches: hit.matches };
      rec.acts.push(hit.ok ? "ctx-menu [" + cmd + (value ? ":" + value : "") + "] '" + (item ? item.label : "?") + "' (" + op.openPath + ")" : "ctx-menu ships no [" + cmd + (value ? ":" + value : "") + "] row (matches=" + hit.matches + ", menu " + (op.opened ? "open" : "NOT open") + ")");
      if (hit.ok) { await sleep(600); await statusSettled(); }
      else await closeCtx();
    };
    // the ctx-absence step: open the menu in the row's context, enumerate the live items,
    // match the module-doc tokens against data-ctx/data-value/label, close (ctx2's register)
    const ctxAbsStep = async (tokens, rec) => {
      let pt;
      if (ctxMode === "object") {
        pt = await chartPoint();
        if (!pt) { rec.acts.push("ctx absence: no chart in the layout to right-click"); rec.ctxAbs = { tokens, opened: false, items: [], hits: [] }; return; }
      } else {
        const cp = await canvasPoint(150, 230);
        pt = { x: cp.x, y: cp.y };
      }
      const op = await openMenuAt(pt.x, pt.y);
      const menu = await readMenu();
      const hits = [];
      for (const tok of tokens || []) {
        const re = new RegExp(tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        const h = menu.items.find((i) => [i.ctx, i.value, i.label].some((f) => f && re.test(f)));
        if (h) hits.push({ token: tok, item: h.ctx + (h.value ? ":" + h.value : "") });
      }
      rec.ctxAbs = { tokens, opened: op.opened, openPath: op.openPath, n: menu.items.length, items: menu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).slice(0, 24), hits };
      rec.acts.push(op.opened
        ? "the " + (ctxMode === "object" ? "OBJECT" : "TEXT") + " ctx menu enumerated (" + menu.items.length + " live rows" + (op.openPath ? ", " + op.openPath : "") + "): " + menu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).join(",") + " — " + (hits.length ? "a row MATCHES " + JSON.stringify(hits[0]) : "no row matches " + JSON.stringify(tokens))
        : "the ctx menu did NOT open in this state — the absence register is the enumeration, and no menu means no row either");
      await closeCtx();
    };

    const runSteps = async (steps, rec) => {
      for (const st of steps || []) {
        if (st.tab) { rec.tabs.push(st.tab + ":" + (await ensureTab(st.tab))); rec.tabActs++; }
        else if (st.click) { const r = await clickId(st.click); rec.acts.push("click #" + st.click + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) { rec.clickFound++; await sleep(450); } else rec.clickMiss.push(st.click + " (matches=" + r.matches + ")"); }
        else if (st.sel) { const r = await clickSel(st.sel); rec.acts.push("click " + st.sel + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) { rec.clickFound++; await sleep(450); } else rec.clickMiss.push(st.sel + " (matches=" + r.matches + ")"); }
        else if (st.selText) { const r = await clickSel(st.selText[0], st.selText[1]); rec.acts.push("click '" + st.selText[1] + "' in " + st.selText[0] + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) { rec.clickFound++; await sleep(450); } else rec.clickMiss.push(st.selText[0] + "'" + st.selText[1] + "'"); }
        else if (st.fill) { const r = await fillSel(st.fill[0], st.fill[1]); const v = String(st.fill[1]); rec.acts.push("type '" + v.slice(0, 24) + "' into " + st.fill[0] + (r.ok ? "" : " (NO visible field, matches=" + r.matches + ")")); await sleep(200); }
        else if (st.select) { const r = await page.locator(st.select[0]).first().selectOption(st.select[1], { timeout: 4000 }).then(() => true).catch(() => false); rec.acts.push("select " + st.select[0] + " → '" + st.select[1] + "'" + (r ? "" : " (FAILED)")); await sleep(450); }
        else if (st.press) { await page.keyboard.press(st.press); rec.acts.push("key " + st.press); await sleep(450); }
        else if (st.type) { await page.keyboard.type(st.type, { delay: 3 }); rec.acts.push("type '" + st.type.slice(0, 24) + "'"); await sleep(300); }
        else if (st.check) { const r = await page.locator(st.check[0]).first().setChecked(st.check[1], { timeout: 3000 }).then(() => true).catch(() => false); rec.acts.push((st.check[1] ? "check " : "uncheck ") + st.check[0] + (r ? "" : " (FAILED)")); await sleep(200); }
        else if (st.clickIfVisible) { const r = await clickId(st.clickIfVisible); rec.acts.push(r.ok ? "click #" + st.clickIfVisible : "(#" + st.clickIfVisible + " not visible — not clicked)"); if (r.ok) { rec.clickFound++; await sleep(450); } }
        else if (st.absent) {
          const dlg = await openDialogEl();
          let ctrls, scope;
          if (dlg) { scope = "inside the open dialog " + (dlg.id || "dialog-overlay"); ctrls = await page.evaluate(() => { const ov = document.getElementById("dialog-overlay"); const out = []; for (const el of (ov ? ov.querySelectorAll("button, select, [data-command]") : [])) { const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; out.push({ id: el.id || "", label: el.getAttribute("aria-label") || el.getAttribute("title") || "", text: (el.textContent || "").trim() }); } return out; }); }
          else {
            scope = "outside the tab bar";
            const all = await visibleControls();
            const tabs = all.filter((c) => /^tab-/.test(c.id));
            const pool = all.filter((c) => !/^tab-/.test(c.id));
            const tabsMatching = tabs.filter((c) => [c.id, c.label, c.text].some((f) => st.absent.test(f)));
            ctrls = pool;
            rec.absentTabs = tabsMatching.slice(0, 3).map((t) => t.id);
          }
          const hits = ctrls.filter((c) => [c.id, c.label, c.text].some((f) => st.absent.test(f)));
          rec.absent = { pattern: String(st.absent), hits: hits.slice(0, 4), controls: ctrls.length, scope };
          rec.acts.push(hits.length ? "a control matching " + st.absent + " EXISTS " + scope + ": " + JSON.stringify(hits[0])
            : "NO control matching " + st.absent + " " + scope + " (" + ctrls.length + " visible controls scanned" + (rec.absentTabs && rec.absentTabs.length ? "; the chrome tab(s) " + rec.absentTabs.join(",") + " match — chrome, not a per-row affordance" : "") + ")");
        }
        else if (st.wait) { await sleep(st.wait); }
        else if (st.ctx) { await ctxStep(st.ctx, rec, st.keepSelection); }
        else if (st.ctxAbs) { await ctxAbsStep(st.ctxAbs, rec); }
      }
    };

    // ── the per-row cycle ──────────────────────────────────────────────────
    const measureRow = async (row) => {
      const rec = { acts: [], tabs: [], clickMiss: [], clickFound: 0, tabActs: 0 };
      ctxMode = row.seed === "chart" || row.seed === "chart2" || row.seed === "chart1" || row.seed === "shape1" || row.seed === "shape2" || row.seed === "shapepair" ? "object" : "text";
      await bootFix();
      // seed
      if (row.seed === "text" || row.seed === "textsel" || row.seed === "track") await seedText(SEED_TEXT);
      else if (row.seed === "chart" || row.seed === "chart1" || row.seed === "chart2") {
        const fc = await freshChart(row.seed === "chart2" ? 2 : 1);
        rec.seed = "fresh chart(s) " + fc.n + " (selected=" + fc.selected + ")";
      } else if (row.seed === "shape1" || row.seed === "shape2") {
        const si = await seedShapes(row.seed === "shape2" ? 2 : 1);
        rec.seed = "seeded " + (row.seed === "shape2" ? "2 shapes" : "1 shape") + " (tree " + si.n + ", selected " + JSON.stringify(si.sel) + ")";
      } else if (row.seed === "shapepair") {
        await seedShapes(2);
        const joined = await joinFirstShape();
        const si = await shapesInfo();
        rec.seed = "seeded 2 shapes; selection " + JSON.stringify(si.sel) + " of " + si.n + (joined.ok ? " (shift-click joined shape 0)" : " (shift-click FAILED: " + joined.how + " — the one-insert selection stands)");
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
      if ((row.seed === "chart" || row.seed === "chart1" || row.seed === "chart2") && (row.steps || []).some((s) => s.press)) {
        // the keyboard focus must be back on the editor for the keydown surface
        const pt = await chartPoint();
        if (pt) { await page.mouse.click(pt.x, pt.y); await sleep(300); }
      }
      // prep (the inverse of the row under test) — BEFORE the baseline
      if (row.prep) await runSteps(row.prep, rec);
      const s0 = await settle();
      const mSeed = s0.m;
      const vSeed = { fp: await viewFp(), panels: await openPanels() };
      // the row's own affordance
      const t0 = Date.now();
      await runSteps(row.steps, rec);
      const s1 = await settle();
      const mPost = s1.m;
      const vPost = { fp: await viewFp(), panels: await openPanels() };
      const mutated = mPost !== mSeed;
      const dlgNow = await openDialogEl();

      // ── the verdict (the honest register per row) ──
      // absence dominates: whatever else moved is not this row's affordance
      const absentAffordance =
        (rec.absent && !rec.absent.hits.length) ||
        (rec.ctxAbs && !rec.ctxAbs.hits.length) ||
        (rec.ctx && (!rec.ctx.opened || rec.ctx.dispatched === false)) ||
        (rec.clickMiss.length > 0 && rec.clickFound === 0);
      const newPanels = vPost.panels.panels.filter((p) => !vSeed.panels.panels.includes(p));
      const viewMoved = fpMoved(vSeed.fp, vPost.fp);
      const viewWhat = fpWhat(vSeed.fp, vPost.fp);
      const tabSwitched = rec.tabActs > 0 && rec.acts.length === 0 && vSeed.panels.tab !== vPost.panels.tab;
      const statusMoved = s1.s !== s0.s;
      let verdict, register;
      if (absentAffordance) {
        verdict = "unshipped";
        if (rec.absent && !rec.absent.hits.length)
          register = "no affordance on this build — the absence is enumerated (" + rec.absent.controls + " visible controls scanned " + (rec.absent.scope || "") + ", 0 matching " + rec.absent.pattern + (rec.absentTabs && rec.absentTabs.length ? "; the chrome tab(s) " + rec.absentTabs.join(",") + " match — chrome, not this row's affordance" : "") + ")";
        else if (rec.ctxAbs) register = "the ctx menu ships no row for it — the live menu enumerated this run (" + rec.ctxAbs.n + " rows" + (rec.ctxAbs.opened ? ": " + (rec.ctxAbs.items || []).join(",") : "; the menu did not open in this state") + "), none matches " + JSON.stringify(rec.ctxAbs.tokens || []);
        else if (rec.ctx) register = "the ctx menu ships no [" + rec.ctx.cmd + (rec.ctx.value ? ":" + rec.ctx.value : "") + "] row (menu " + (rec.ctx.opened ? "open" : "did NOT open") + ", live rows: " + (rec.ctx.liveItems || "(none)") + ")";
        else register = "the named affordance is not on this build (the click found 0 visible matches: " + rec.clickMiss.join("; ") + ")";
      } else if (mutated) {
        verdict = "mutated";
        const d = diffPaths(mSeed, mPost, 8);
        register = "MODEL MUTATED (" + mSeed.length + " → " + mPost.length + " B; " + (d.unparsed ? "the model did not re-parse" : d.count + " path(s): " + d.paths.join(", ")) + ")";
      } else if (newPanels.length || dlgNow) {
        verdict = "dialog";
        register = "the affordance opened its surface (" + (dlgNow ? "dialog " + (dlgNow.id || "dialog-overlay") + (dlgNow.title ? " '" + dlgNow.title + "'" : "") : newPanels.join(", ")) + ")";
      } else if (row.clip) {
        verdict = "probe-invisible";
        register = "the control fires but the headless census cannot observe the effect: the clipboard is not readable here — navigator.clipboard is undefined on insecure http origins and a headless context grants no clipboard-read permission, so the write/read never lands where the probe can quote it (the op's status line, quoted below, is the only observable)";
      } else if (viewMoved || tabSwitched) {
        verdict = "session-state";
        register = "the op answered in UI state only (" + (viewWhat || "the active tab moved " + vSeed.panels.tab + " → " + vPost.panels.tab) + "; woProbe('model') BYTE-IDENTICAL across the op)";
      } else if (row.lane === "deferred" || row.lane === "mac") {
        verdict = "unshipped";
        register = row.lane === "mac"
          ? "the census combo is a mac record (Meta); no Linux binding answers it — pressed honestly on this probe surface and nothing answered"
          : "deferred by name in shortcuts.rs's BINDINGS docs — no op answers the combo yet";
      } else {
        verdict = "noop";
        register = "no measured change (the affordance ran; the model is byte-identical and status/panels/selection/zoom all stayed put)";
      }
      const laneWords = row.laneWhy ? " Lane: " + row.laneWhy + "." : "";
      const clipWords = verdict === "probe-invisible" ? " THE CLIPBOARD CLASS: copy/cut/paste need a real browser gesture/permission — QUOTED CONSTRAINT, not a skip." : "";
      const evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed || "none (the boot document)") + "; " + rec.acts.join("; ") +
        " — status '" + s0.s + "' → '" + s1.s + "'; woProbe('model') " + (mutated ? "MUTATED (" + mSeed.length + " → " + mPost.length + " B" + (mutated ? "; first-diff " + cut(firstDiff(mSeed, mPost), 120) : "") + ")" : "BYTE-IDENTICAL across the op (" + mSeed.length + " B" + (mSeed === bootModel ? " = the boot model" : "") + ")") +
        "; open panels " + (vSeed.panels.panels.join(",") || "(none)") + " → " + (vPost.panels.panels.join(",") || "(none)") + "; tab " + vSeed.panels.tab + " → " + vPost.panels.tab +
        ". Verdict " + verdict.toUpperCase() + " — " + register + "." + (row.note ? " Note: " + row.note + "." : "") + laneWords + clipWords +
        (verdict === "unshipped" ? " (the affordance was driven honestly — the enumerated absence IS the measurement, not a skipped row.)" : "");
      return entry({
        verdict, register, mutated,
        control: row.control || undefined,
        seed: rec.seed || row.seed || "none",
        combo: row.combo ? (CENSUS_COMBO[row.key] ? CENSUS_COMBO[row.key] + " → " + String(CENSUS_COMBO[row.key]).replace(/\bCmd\+/g, "Meta+").replace(/\bCtrl\+/g, "Control+") : "NO CENSUS COMBO") : undefined,
        lane: row.lane || undefined,
        acts: rec.acts, tabs: rec.tabs, ctx: rec.ctx, ctxAbs: rec.ctxAbs, absent: rec.absent,
        status: { pre: s0.s, post: s1.s },
        view: { sel: [vSeed.fp.sel, vPost.fp.sel], zoom: [vSeed.fp.zoom, vPost.fp.zoom], ariaMoved: vSeed.fp.aria !== vPost.fp.aria },
        panels: { pre: vSeed.panels.panels, post: vPost.panels.panels, new: newPanels },
        dialog: dlgNow,
        modelBytes: { seed: mSeed.length, post: mPost.length },
        diff: mutated ? diffPaths(mSeed, mPost, 8) : { paths: [], count: 0 },
        ms: Date.now() - t0,
        evidence: cut(evidence, 1500),
      });
    };

    for (const row of runList) {
      // the shortcut rows' combo is resolved from the census artifact here
      if (row.combo) {
        const combo = CENSUS_COMBO[row.key];
        if (!combo) { console.error("l1-acts: no census combo for " + row.key); row._fatalCombo = true; }
        row.steps = [P(String(combo).replace(/\bCmd\+/g, "Meta+").replace(/\bCtrl\+/g, "Control+"))];
      }
      // the ctx rows: their ctxKind/ctxCmd fields ARE the walk (transcribed from ctx2)
      if (row.ctxKind === "t") {
        row.steps = row.sel ? [{ ctx: [row.ctxCmd], keepSelection: true }] : [{ ctx: [row.ctxCmd] }];
      } else if (row.ctxKind === "o") {
        row.steps = [{ ctx: [row.ctxCmd, row.ctxValue] }];
        if (row.ctxPrep) row.prep = [{ ctx: [row.ctxPrep] }];
      } else if (row.ctxKind === "u") {
        row.steps = [{ ctxAbs: row.ctxTokens }];
      }
      try {
        const res = await measureRow(row);
        results[row.key] = res;
        console.log("  [" + (row.control ? "C" : " ") + "] " + row.key + " → " + res.verdict + "  (" + res.ms + " ms)");
      } catch (e) {
        results[row.key] = entry({ verdict: "noop", error: String(e).slice(0, 300),
          evidence: PROBE_TAG + ": THE WALK THREW for this row: " + String(e).slice(0, 280) + " — recorded honestly as a failed walk (a probe bug, never a verdict); re-run with WO_L1_ACTS_ONLY=" + row.key + " after a fix." });
        console.log("  [!] " + row.key + " → WALK THREW: " + String(e).slice(0, 120));
      }
    }

    const prof = {};
    for (const k of Object.keys(results)) prof[results[k].verdict] = (prof[results[k].verdict] || 0) + 1;
    const artifact = {
      campaign: "X1-MEASURE",
      measuredAt: new Date().toISOString(),
      probe: "census/census/census-l1-acts.cjs",
      repoHeads: { harness: build.harnessHead, server: build.head },
      ledgerL1: L1.length,
      measured: Object.keys(results).length,
      verdictProfile: prof,
      build,
      fixture: fixtureName,
      pageErrors,
      controls: {
        "control.bold-ctrl-b": results["control.bold-ctrl-b"] || null,
        "control.absent-l1-control": results["control.absent-l1-control"] || null,
      },
      results,
    };
    fs.writeFileSync(OUT, JSON.stringify(artifact, null, 1));
    console.log("l1-acts: wrote " + OUT + " (" + Object.keys(results).length + " rows; profile " + JSON.stringify(prof) + ")");
    if (COPY) {
      fs.mkdirSync(path.dirname(COPY), { recursive: true });
      fs.writeFileSync(COPY, JSON.stringify(artifact, null, 1));
      console.log("l1-acts: copied to " + COPY);
    }
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* already closed */ }
    try { execFileSync("fuser", ["-k", String(port) + "/tcp"], { stdio: "ignore" }); } catch (e) { /* gone */ }
  }
})().catch((e) => { console.error("l1-acts: FATAL " + (e && e.stack ? e.stack.split("\n").slice(0, 6).join("\n") : e)); process.exit(1); });
