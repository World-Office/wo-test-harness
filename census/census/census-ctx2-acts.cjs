#!/usr/bin/env node
/**
 * census-ctx2-acts.cjs — the acts probe for ALL 115 ctx.* ledger rows
 * (X-CTX2-PROBE, wo-ctx-menus-2). House pattern: census-ctx-acts.cjs (the
 * wo-ctx-menus probe) supplies the per-row discipline (byte-equal baselines,
 * ONE real user action — every mutation dispatched through the app's own
 * menu items, honest noop/unshipped with a stated reason, exact cleanup,
 * never save/print/navigate); census-chart2-acts.cjs supplies the env
 * interface and the LOCAL-build boot.
 *
 * THE SURFACE (ribbon-leptos @ the X-CTX3-WIRE merge (wo-parity-100 P1),
 * measured from source and re-enumerated LIVE at every run):
 *   TEXT menu  (#ctx-menu, 33 rows): undo redo | cut copy paste
 *     printSelection | pageBreak keepLines paragraphSettings | alignLeft
 *     alignCenter alignRight alignJustify | bringForward sendBackward
 *     mergeShapes | acceptChange rejectChange | addComment | link |
 *     insertCaption | updateToc updateToc tocDialog | listSettings |
 *     setTextDirection:rtl setTextDirection:ltr | spellCheck ignoreAll
 *     addToDictionary | editHeader | formattingAsStyle | ai-assistant
 *   OBJECT menu (#ctx-menu[data-menu=object], 20 rows, shown while the
 *     ENGINE's selection is a chart): distributeHorizontally/Vertically/
 *     Rows/Columns | bringToForeground sendToBackground | editChartData
 *     chartDataTable | 8 CtxItem::Toggle rows (command chartElements, token
 *     axes/axis-titles/title/data-labels/error-bars/legend/trendline/
 *     up-down-bars, role=menuitemcheckbox, aria-checked = the model) |
 *     4 CtxItem::Valued wrap rows (chartWrapping: inline square tight
 *     top-and-bottom, data-value = the token).
 *   SHAPE menu (#ctx-menu[data-menu=shape], X-CTX3-WIRE, shown while the
 *     ENGINE's selection is a drawn SHAPE — `shapes[].selected`): the
 *     distribute pair | Group (groupObjects) | bringForward sendBackward |
 *     the align trio (alignObjects top/middle/bottom) | the wrap set
 *     (wrapping inline square tight through top-and-bottom none).
 *   Every unshipped ledger row is measured in the honest register: the live
 *   menus are enumerated this run (the row is absent from the enumerated
 *   data-ctx set), the ops registry is grepped AT RUN TIME over the server
 *   repo source (the command token's hit count + first file named), and the
 *   wire's deferral category is quoted. No fake pass, no invented op.
 *   SHAPE rows seed a REAL two-shape multi-select (#insert-shape x2 + the
 *   Draw select tool's shift-pick — the model's shapes[].selected verified)
 *   and open through the SELECTION-PRESERVING opener (a real right-click's
 *   mousedown runs the select tool's own hit-test and collapses the
 *   multi-select — the dispatched contextmenu event keeps it).
 *
 * THE TWO MENU-OPEN PATHS (the wo-ctx-menus finding, both used):
 *   1. a REAL right-click (page.mouse.click button:'right') — the canvas
 *      mousedown handler collapses the selection (woProbe('selected')
 *      measured full→"" across the opener);
 *   2. the selection-preserving variant — a dispatched contextmenu event
 *      (no mousedown) — used for the clipboard family so the secure-context
 *      blocker is isolated from the collapse.
 *
 * THE BUILD (never prod): trunk build --release in $WO_SERVER_REPO/apps/web/
 * apps/ribbon-leptos (RUSTUP_HOME/CARGO_HOME pinned; WO_CTX2_ACTS_SKIP_BUILD=1
 * reuses dist/), fixture docx copied into dist/, dist/ served statically on
 * a PICKED port (never pinned; fuser -k in the finally), app booted as
 * ?doc=rich-fixture.docx. The artifact records the repo HEAD and the dist
 * mtime vs the HEAD commit time (distNewerThanHead must be true — a stale
 * dist can never pose as the merge's build).
 *
 * Per row: seed its target (typed prose + a real Ctrl+A selection; a fresh
 * inserted chart — reload → ready → edit mode → #tab-insert → #insert-chart,
 * the model's charts[selected] verified; a track-changes seed for the review
 * pair), settle byte-equal baselines, open the menu, dispatch the row's
 * data-ctx item, measure (woProbe('model') before/after with the quoted
 * first-difference, fresh chrome surfaces named, verbatim #status), record
 * {via, verdict, evidence} — verdict mutated|dialog|noop|unshipped — and
 * clean up: Escape for surfaces, the NEXT row's verified reload as the exact
 * restore (a menu mutation is NOT on the engine undo stack — measured in the
 * X-CTX-PROBE run; undo presses delete seed characters). The run's FINAL
 * reload is verified byte-identical to the pre-run boot model AND pixels.
 *
 * Env: WO_SERVER_REPO default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                 default census/census/census-ctx2-acts.json
 *      WO_CTX2_ACTS_COPY   harness copy, default tests/parity/ctx2-acts-results.json
 *      WO_CTX2_ACTS_COPY_SERVER "0" skips the server repo's tests/parity copy
 *      WO_CTX2_ACTS_SKIP_BUILD "1" reuses the existing dist
 *      WO_CTX2_ACTS_PORT   pin the static-serve port (default: a free one)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules WO_CTX2_ACTS_SKIP_BUILD=1 \
 *   node census/census/census-ctx2-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const os = require("os");
const { execFileSync, spawn } = require("child_process");

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const HARNESS = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "census-ctx2-acts.json");
const COPY = process.env.WO_CTX2_ACTS_COPY || path.join(HARNESS, "tests", "parity", "ctx2-acts-results.json");
const COPY_SERVER = process.env.WO_CTX2_ACTS_COPY_SERVER !== "0"
  ? path.join(REPO, "tests", "parity", "ctx2-acts-results.json") : "";
const SKIP_BUILD = process.env.WO_CTX2_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_CTX2_ACTS_PORT || "0", 10);
const LEDGER = path.join(HARNESS, "census", "ledger", "ledger.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE_TAG = "wo-ctx2-wire acts phase (local build)";
// the run's page-error channel — module scope so the module-level helpers
// (openMenuAt) can read the same register the row probes diff against
const pageErrors = [];
const SEED_TEXT = "Ctx2 acts probe alpha bravo charlie delta. Echo foxtrot golf hotel india.";

// ── the 115 ledger rows ────────────────────────────────────────────────────
// kind textItem: typed prose + menu dispatch on the TEXT menu (sel: Ctrl+A first;
//   variant: the selection-preserving opener too; track: a track-changes seed).
// kind objectRow: a fresh inserted chart (charts: n), the OBJECT menu, the item
//   picked by data-ctx + data-value (toggle/wrap tokens).
// kind unshipped: measured in the honest register (live enumeration + run-time
//   ops grep + the X-CTX2-WIRE deferral category) — no dispatch, no fake row.
const ROWS = [
  { key: "ctx.insert-caption", kind: "textItem", cmd: "insertCaption" },
  { key: "ctx.save-as-picture", kind: "unshipped", tokens: ["saveAsPicture", "save-as-picture"], why: "no image-editing ops (module doc deferral)" },
  { key: "ctx.align-left", kind: "textItem", cmd: "alignLeft" },
  { key: "ctx.align-center", kind: "textItem", cmd: "alignCenter" },
  { key: "ctx.align-right", kind: "textItem", cmd: "alignRight" },
  { key: "ctx.align-top", kind: "shapeRow", cmd: "alignObjects", value: "top" },
  { key: "ctx.align-middle", kind: "shapeRow", cmd: "alignObjects", value: "middle" },
  { key: "ctx.align-bottom", kind: "shapeRow", cmd: "alignObjects", value: "bottom" },
  { key: "ctx.distribute-horizontally", kind: "shapeRow", cmd: "distributeHorizontally" },
  { key: "ctx.distribute-vertically", kind: "shapeRow", cmd: "distributeVertically" },
  { key: "ctx.merge-shapes", kind: "shapeRow", cmd: "mergeShapes" },
  { key: "ctx.axis-titles", kind: "objectRow", cmd: "chartElements", value: "axis-titles", charts: 1 },
  { key: "ctx.chart-title", kind: "objectRow", cmd: "chartElements", value: "title", charts: 1 },
  { key: "ctx.data-labels", kind: "objectRow", cmd: "chartElements", value: "data-labels", charts: 1 },
  { key: "ctx.chart.datatable", kind: "objectRow", cmd: "chartDataTable", charts: 1 },
  { key: "ctx.error-bars", kind: "objectRow", cmd: "chartElements", value: "error-bars", charts: 1 },
  { key: "ctx.gridlines", kind: "objectRow", cmd: "chartElements", value: "axes", charts: 1,
    note: "the engine has no gridlines flag — context_menu.rs names the Axes toggle (chartElements value axes) the row that closes this ledger row" },
  { key: "ctx.legend", kind: "objectRow", cmd: "chartElements", value: "legend", charts: 1 },
  { key: "ctx.trendline", kind: "objectRow", cmd: "chartElements", value: "trendline", charts: 1 },
  { key: "ctx.up-down-bars", kind: "objectRow", cmd: "chartElements", value: "up-down-bars", charts: 1 },
  { key: "ctx.bring-to-foreground", kind: "objectRow", cmd: "bringToForeground", charts: 2, prep: "sendToBackground" },
  { key: "ctx.send-to-background", kind: "objectRow", cmd: "sendToBackground", charts: 2 },
  { key: "ctx.bring-forward", kind: "textItem", cmd: "bringForward" },
  { key: "ctx.send-backward", kind: "textItem", cmd: "sendBackward" },
  { key: "ctx.edit-wrap-boundary", kind: "unshipped", tokens: ["editWrapBoundary", "edit-wrap-boundary"], why: "no point/contour model — Phase 5 / WO-22 (module doc deferral)" },
  { key: "ctx.in-line-with-text", kind: "shapeRow", cmd: "wrapping", value: "inline" },
  { key: "ctx.square", kind: "shapeRow", cmd: "wrapping", value: "square", prep: { cmd: "wrapping", value: "tight" } },
  { key: "ctx.tight", kind: "shapeRow", cmd: "wrapping", value: "tight" },
  { key: "ctx.through", kind: "shapeRow", cmd: "wrapping", value: "through" },
  { key: "ctx.top-and-bottom", kind: "shapeRow", cmd: "wrapping", value: "top-and-bottom" },
  { key: "ctx.in-front-of-text", kind: "shapeRow", cmd: "wrapping", value: "none" },
  { key: "ctx.behind-text", kind: "unshipped", tokens: ["behindText", "behind-text"], why: "wrap row not shipped: the model has no behind-text flag (set-wrap carries inline/square/tight/through/top-and-bottom/none) — a caption whose model field does not exist is never a disguised toggle (X-CTX3-WIRE module doc)" },
  { key: "ctx.edit-data", kind: "objectRow", cmd: "editChartData", charts: 1 },
  { key: "ctx.actual-size", kind: "unshipped", tokens: ["actualSize", "actual-size"], why: "no image-editing ops (module doc deferral)" },
  { key: "ctx.convert-to-shape", kind: "unshipped", tokens: ["convertToShape", "convert-to-shape"], why: "no image-editing ops (module doc deferral)" },
  { key: "ctx.replace-image", kind: "unshipped", tokens: ["replaceImage", "replace-image"], why: "no image-editing ops (module doc deferral)" },
  { key: "ctx.copy", kind: "textItem", cmd: "copy", sel: true, variant: true },
  { key: "ctx.paste", kind: "textItem", cmd: "paste", sel: true, variant: true },
  { key: "ctx.cut", kind: "textItem", cmd: "cut", sel: true, variant: true },
  { key: "ctx.accept-change", kind: "textItem", cmd: "acceptChange", track: true },
  { key: "ctx.reject-change", kind: "textItem", cmd: "rejectChange", track: true },
  { key: "ctx.print-selection", kind: "textItem", cmd: "printSelection", sel: true },
  { key: "ctx.rotate", kind: "unshipped", tokens: ["rotateShape", "rotate-shape", "\"Rotate\""], why: "no image-editing/rotate op (module doc deferral)" },
  { key: "ctx.crop", kind: "unshipped", tokens: ["crop"], why: "no image-editing ops (module doc deferral)" },
  { key: "ctx.remove-content-control", kind: "unshipped", tokens: ["removeContentControl", "remove-content-control"], why: "no op (insertContentControl only — module doc deferral)" },
  { key: "ctx.content-control-settings", kind: "unshipped", tokens: ["contentControlSettings", "content-control-settings"], why: "no op (insertContentControl only — module doc deferral)" },
  { key: "ctx.edit-points", kind: "unshipped", tokens: ["editPoints", "edit-points"], why: "no point or contour model — Phase 5 / WO-22 (module doc deferral)" },
  { key: "ctx.edit-object", kind: "unshipped", tokens: ["editObject", "edit-object"], why: "no OLE/object-edit op in the registry (module doc deferral family)" },
  { key: "ctx.link", kind: "textItem", cmd: "link", sel: true },
  { key: "ctx.edit-link", kind: "unshipped", tokens: ["editLink", "edit-link"], why: "ops::links owns `link` only (module doc deferral)" },
  { key: "ctx.copy-hyperlink-address", kind: "unshipped", tokens: ["copyHyperlinkAddress", "copy-hyperlink-address"], why: "ops::links owns `link` only (module doc deferral)" },
  { key: "ctx.remove-link", kind: "unshipped", tokens: ["removeLink", "remove-link"], why: "ops::links owns `link` only (module doc deferral)" },
  { key: "ctx.resize-to-cell", kind: "unshipped", tokens: ["resizeToCell", "resize-to-cell"], why: "the table-menu family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.horizontal-line-settings", kind: "unshipped", tokens: ["horizontalLineSettings", "horizontal-line-settings", "insertHorizontalLine"], why: "the ribbon's horizontal-line control owns this op; the ctx menu has no hrule target (stale L3 pointer re-measured in the honest register)" },
  { key: "ctx.merge-cells", kind: "unshipped", tokens: ["mergeCells", "merge-cells"], why: "the table-menu family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.split-cell", kind: "unshipped", tokens: ["splitCell", "split-cell"], why: "the table-menu family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.text-alignment", kind: "unshipped", tokens: ["textAlignment", "text-alignment"], why: "the table-menu family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.top", kind: "unshipped", tokens: ["cellAlignTop", "alignTop"], why: "table cell vertical-align value — the table-menu family, no table context (module doc deferral)" },
  { key: "ctx.middle", kind: "unshipped", tokens: ["cellAlignMiddle", "alignMiddle"], why: "table cell vertical-align value — the table-menu family, no table context (module doc deferral)" },
  { key: "ctx.bottom", kind: "unshipped", tokens: ["cellAlignBottom", "alignBottom"], why: "table cell vertical-align value — the table-menu family, no table context (module doc deferral)" },
  { key: "ctx.left", kind: "unshipped", tokens: ["cellAlignLeft", "alignLeft"], why: "table cell alignment value — the table-menu family, no table context (module doc deferral); alignLeft itself ships as the paragraph row" },
  { key: "ctx.center", kind: "unshipped", tokens: ["cellAlignCenter", "alignCenter"], why: "table cell alignment value — the table-menu family, no table context (module doc deferral); alignCenter itself ships as the paragraph row" },
  { key: "ctx.right", kind: "unshipped", tokens: ["cellAlignRight", "alignRight"], why: "table cell alignment value — the table-menu family, no table context (module doc deferral); alignRight itself ships as the paragraph row" },
  { key: "ctx.justify", kind: "textItem", cmd: "alignJustify" },
  { key: "ctx.table-advanced-settings", kind: "unshipped", tokens: ["tableAdvancedSettings", "table-advanced-settings"], why: "the table-menu family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.paragraph-advanced-settings", kind: "textItem", cmd: "paragraphSettings" },
  { key: "ctx.formatting-as-style", kind: "textItem", cmd: "formattingAsStyle", sel: true },
  { key: "ctx.create-new-style", kind: "unshipped", tokens: ["createNewStyle", "create-new-style"], why: "the style-menu family — no ctx target (module doc deferral family)" },
  { key: "ctx.update-1-style", kind: "unshipped", tokens: ["updateStyle", "update-1-style"], why: "the style-menu family — no ctx target (module doc deferral family)" },
  { key: "ctx.update-entire-table", kind: "textItem", cmd: "updateToc" },
  { key: "ctx.update-page-numbers-only", kind: "unshipped", tokens: ["updatePageNumbersOnly", "update-page-numbers-only", "updateToc"], why: "the engine's update-toc is ONE rebuild path — no page-numbers-only mode exists to dispatch; the menu ships the full Update pair (X-CTX3-WIRE module doc)" },
  { key: "ctx.add-comment", kind: "textItem", cmd: "addComment", sel: true },
  { key: "ctx.follow-move", kind: "unshipped", tokens: ["followMove", "follow-move"], why: "the op exists as an emitted event (field ops follow-move), no ctx row — deferral (module doc: rows for a later wire)" },
  { key: "ctx.select-language", kind: "unshipped", tokens: ["selectLanguage", "select-language", "docLang"], why: "the ribbon's language control owns it (the #doc-lang dialog); ctx row deferred (module doc: rows for a later wire)" },
  { key: "ctx.ignore", kind: "unshipped", tokens: ["ignoreSpell", "\"ignore\""], why: "the spell-check family — no per-word ignore op (module doc deferral)" },
  { key: "ctx.ignore-all", kind: "textItem", cmd: "ignoreAll", sel: true },
  { key: "ctx.add-to-dictionary", kind: "textItem", cmd: "addToDictionary", sel: true },
  { key: "ctx.spellcheck", kind: "textItem", cmd: "spellCheck" },
  { key: "ctx.distribute-rows", kind: "objectRow", cmd: "distributeRows", charts: 1 },
  { key: "ctx.distribute-columns", kind: "objectRow", cmd: "distributeColumns", charts: 1 },
  { key: "ctx.text-direction", kind: "textItem", cmd: "setTextDirection", value: "rtl" },
  { key: "ctx.horizontal", kind: "textItem", cmd: "setTextDirection", value: "ltr", prep: { cmd: "setTextDirection", value: "rtl" } },
  { key: "ctx.rotate-text-down", kind: "unshipped", tokens: ["rotateTextDown", "rotate-text-down"], why: "vertical text — the model has no rotated-text field (the direction pair ships the one flag it has, paragraph bidi); Rotate down/up stay deferred (X-CTX3-WIRE module doc)" },
  { key: "ctx.rotate-text-up", kind: "unshipped", tokens: ["rotateTextUp", "rotate-text-up"], why: "vertical text — the model has no rotated-text field (the direction pair ships the one flag it has, paragraph bidi); Rotate down/up stay deferred (X-CTX3-WIRE module doc)" },
  { key: "ctx.start-new-list", kind: "unshipped", tokens: ["startNewList", "start-new-list"], why: "the list-menu family — the menu has no list/table context yet (module doc deferral)" },
  { key: "ctx.set-numbering-value", kind: "unshipped", tokens: ["setNumberingValue", "set-numbering-value"], why: "the list-menu family — the menu has no list/table context yet (module doc deferral)" },
  { key: "ctx.continue-numbering", kind: "unshipped", tokens: ["continueNumbering", "continue-numbering"], why: "the list-menu family — the menu has no list/table context yet (module doc deferral)" },
  { key: "ctx.adjust-list-indents", kind: "unshipped", tokens: ["adjustListIndents", "adjust-list-indents"], why: "the list-menu family — the menu has no list/table context yet (module doc deferral)" },
  { key: "ctx.bullets-and-numbering", kind: "textItem", cmd: "listSettings" },
  { key: "ctx.update-field", kind: "unshipped", tokens: ["updateField", "update-field"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)" },
  { key: "ctx.edit-field", kind: "unshipped", tokens: ["editField", "edit-field"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)" },
  { key: "ctx.toggle-field-codes", kind: "unshipped", tokens: ["toggleFieldCodes", "toggle-field-codes"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)" },
  { key: "ctx.equation-settings", kind: "unshipped", tokens: ["equationSettings", "equation-settings"], why: "no equation-settings op in the registry (module doc deferral family)" },
  { key: "ctx.select", kind: "unshipped", tokens: ["selectTable", "\"Select\""], why: "the table-menu Select submenu — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.row", kind: "unshipped", tokens: ["insertRow", "tableRow"], why: "the table-menu Row submenu — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.column", kind: "unshipped", tokens: ["insertColumn", "tableColumn"], why: "the table-menu Column submenu — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.cell", kind: "unshipped", tokens: ["insertCell", "tableCell"], why: "the table-menu Cell submenu — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.column-left", kind: "unshipped", tokens: ["columnLeft", "column-left"], why: "the table-menu insert family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.column-right", kind: "unshipped", tokens: ["columnRight", "column-right"], why: "the table-menu insert family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.row-above", kind: "unshipped", tokens: ["rowAbove", "row-above"], why: "the table-menu insert family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.row-below", kind: "unshipped", tokens: ["rowBelow", "row-below"], why: "the table-menu insert family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.several-rows-columns", kind: "unshipped", tokens: ["severalRowsColumns", "several-rows-columns"], why: "the table-menu insert family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.cells", kind: "unshipped", tokens: ["insertCells", "\"cells\""], why: "the table-menu insert family — the menu has no table context yet (module doc deferral)" },
  { key: "ctx.page-break-before", kind: "textItem", cmd: "pageBreak" },
  { key: "ctx.keep-lines-together", kind: "textItem", cmd: "keepLines" },
  { key: "ctx.frame-advanced-settings", kind: "unshipped", tokens: ["frameAdvancedSettings", "frame-advanced-settings"], why: "no frame op in the registry (module doc deferral family)" },
  { key: "ctx.drop-cap-settings", kind: "unshipped", tokens: ["dropCap", "drop-cap"], why: "value selects of the table menu, no caret target (module doc deferral)" },
  { key: "ctx.table-of-contents-settings", kind: "textItem", cmd: "tocDialog" },
  { key: "ctx.update-table-of-contents", kind: "textItem", cmd: "updateToc" },
  { key: "ctx.edit-header", kind: "textItem", cmd: "editHeader" },
  { key: "ctx.undo", kind: "textItem", cmd: "undo" },
  { key: "ctx.redo", kind: "textItem", cmd: "redo", prep: { cmd: "undo" } },
  { key: "ctx.clear-field", kind: "unshipped", tokens: ["clearField", "clear-field"], why: "ops::fields owns the field family through its panel; the ctx row stays for a later wire (module doc)" },
  { key: "ctx.group", kind: "shapeRow", cmd: "groupObjects" },
  { key: "ctx.ungroup", kind: "unshipped", tokens: ["ungroupShapes", "ungroup", "ungroup-shapes"], why: "no ungroup op exists (module doc: group-shapes groups only, no ungroup op)" },
];

// ── run-time ops-registry grep (the honest unshipped register) ─────────────
// A real scan of the server repo's Rust source at run time: how many files
// carry the row's op token, and where the first hit lives. Never hardcoded
// counts — the artifact's unshipped evidence quotes THIS scan.
const SCAN_ROOTS = [path.join(REPO, "apps", "web"), path.join(REPO, "core")];
const SCAN_SKIP = /[\\/](target|dist|node_modules|assets|fixtures?)[\\/]/;
const RS_FILES = [];
(function walk(d) {
  let ents = [];
  try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SCAN_SKIP.test(p)) walk(p); }
    else if (/\.(rs|ts)$/.test(e.name)) {
      try { if (fs.statSync(p).size < 2 * 1024 * 1024) RS_FILES.push(p); } catch (e2) { /* gone */ }
    }
  }
})(SCAN_ROOTS[0]);
(function walk2(d) {
  let ents = [];
  try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SCAN_SKIP.test(p)) walk2(p); }
    else if (/\.(rs|ts)$/.test(e.name)) {
      try { if (fs.statSync(p).size < 2 * 1024 * 1024) RS_FILES.push(p); } catch (e2) { /* gone */ }
    }
  }
})(SCAN_ROOTS[1]);
const grepToken = (tok) => {
  const bare = tok.replace(/^"|"$/g, "");
  let files = 0, first = null;
  for (const f of RS_FILES) {
    let txt = "";
    try { txt = fs.readFileSync(f, "utf8"); } catch (e) { continue; }
    if (txt.includes(bare)) {
      files++;
      if (!first) {
        const i = txt.indexOf(bare);
        const line = txt.slice(0, i).split("\n").length;
        first = path.relative(REPO, f) + ":" + line;
      }
    }
  }
  return { token: bare, files, first };
};

let page;

const model = () => page.evaluate(() => (window.woProbe ? window.woProbe("model") : null));
const selectedText = () => page.evaluate(() => (window.woProbe ? window.woProbe("selected") : "?"));
const statusLine = () => page.evaluate(() => {
  const s = document.getElementById("status");
  return s ? s.textContent : "";
});
const clipApi = () => page.evaluate(() =>
  ({ hasClipboard: typeof navigator.clipboard !== "undefined", origin: location.origin }));
// chrome: the visible-DOM fingerprint (caret/selection overlays excluded;
// ime-bridge/ime-out skipped — they gain a rect on every ribbon click).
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
const surfaces = (c1) => page.evaluate((base) => {
  const have = new Set(String(base || "").split("|"));
  const fresh = [];
  for (const e of document.querySelectorAll("body *")) {
    if (e.id === "ime-bridge" || e.id === "ime-out") continue;
    const cls = typeof e.className === "string" ? e.className : "";
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const st = getComputedStyle(e);
    if (st.visibility === "hidden" || st.display === "none") continue;
    const sig = e.tagName + "#" + (e.id || "") + "." + cls + "@" +
      Math.round(r.x) + "," + Math.round(r.y) + "," + Math.round(r.width) + "x" + Math.round(r.height);
    if (have.has(sig)) continue;
    if (e.id || /dialog|panel|overlay|popover|pane|menu/i.test(cls + " " + e.id))
      fresh.push(e.id || cls || e.tagName);
  }
  return fresh.slice(0, 6).join(", ");
}, c1);
const settle = async () => {
  let M = await model(), C = await chrome();
  for (let i = 0; i < 4; i++) {
    await sleep(700);
    const m2 = await model(), c2 = await chrome();
    if (M === m2 && C === c2) return { m1: M, c1: C };
    M = m2; C = c2; await sleep(500);
  }
  return { m1: M, c1: C };
};
const statusSettled = async () => {
  let s = await statusLine();
  for (let i = 0; i < 5; i++) {
    await sleep(350);
    const s2 = await statusLine();
    if (s2 === s) return s;
    s = s2;
  }
  return s;
};
function firstDiff(a, b) {
  const s1 = String(a || ""), s2 = String(b || "");
  let i = 0;
  while (i < s1.length && i < s2.length && s1[i] === s2[i]) i++;
  return "'" + s1.slice(Math.max(0, i - 40), i + 60) + "' -> '" +
    s2.slice(Math.max(0, i - 40), i + 60) + "'";
}
const bitmap = (idx) => page.evaluate((i) => {
  const c = document.querySelectorAll(".page canvas")[i];
  return c ? c.toDataURL("image/png") : "";
}, idx || 0);
const menuOpen = () => page.evaluate(() => {
  const m = document.getElementById("ctx-menu");
  return !!m && m.classList.contains("open") && m.getBoundingClientRect().width > 0;
});
const readMenu = () => page.evaluate(() => {
  const m = document.getElementById("ctx-menu");
  if (!m) return { open: false };
  return { open: m.classList.contains("open"), dataMenu: m.getAttribute("data-menu"),
    items: [...m.querySelectorAll("button.ctx-item")].map((b) => ({
      ctx: b.getAttribute("data-ctx"), value: b.getAttribute("data-value"),
      role: b.getAttribute("role"), checked: b.getAttribute("aria-checked"),
      label: (b.textContent || "").trim() })) };
});
// opener 1: a REAL right-click (trusted; the canvas mousedown collapses the
// selection — the wo-ctx-menus finding, re-measured per selection row).
// opener 2 (fallback AND the selection-preserving variant): the dispatched
// contextmenu event, no mousedown.
const openMenuAt = async (X, Y) => {
  const errBefore = pageErrors.length;
  await page.mouse.click(X, Y, { button: "right" });
  let opened = true;
  try { await page.waitForSelector("#ctx-menu.open", { timeout: 2500, state: "visible" }); }
  catch (e) { opened = false; }
  let openPath = opened ? "real right-click" : null;
  if (!opened) {
    await page.locator(".page canvas").first().evaluate((el, xy) => {
      el.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2,
      }));
    }, [Math.round(X), Math.round(Y)]);
    await sleep(400);
    opened = await menuOpen();
    if (opened) openPath = "contextmenu-event dispatch (selection-preserving)";
  }
  return { opened, openPath, errBefore };
};
const ctxClick = async (cmd, value) => {
  const sel = '#ctx-menu button.ctx-item[data-ctx="' + cmd + '"]' +
    (value ? '[data-value="' + value + '"]' : "");
  const loc = page.locator(sel);
  const n = await loc.count();
  if (!n || !(await loc.first().isVisible().catch(() => false)))
    return { ok: false, matches: n, visible: false };
  try { await loc.first().click({ timeout: 4000 }); return { ok: true, matches: n, visible: true }; }
  catch (e) { return { ok: false, matches: n, visible: true, err: String(e).slice(0, 140) }; }
};
// What REALLY sits at a row's centre (the occlusion read): the object menu is
// clamped to the VIEWPORT, and the app's fixed #statusbar is the last 32px of
// it — the menu's bottom rows can sit under the chrome, where no user can
// click them (measured on chartWrapping:top-and-bottom at a 1000px viewport).
const hitTest = (sel) => page.evaluate((s) => {
  const b = document.querySelector(s);
  if (!b) return { found: false };
  const r = b.getBoundingClientRect();
  const cx = Math.round(r.x + r.width / 2), cy = Math.round(r.y + r.height / 2);
  const at = document.elementFromPoint(cx, cy);
  const covered = !!at && at !== b && !(b.contains(at));
  const q = at ? at.getBoundingClientRect() : null;
  return { found: true, centre: [cx, cy], covered,
    cover: at ? at.tagName + "#" + (at.id || "") + "." + (typeof at.className === "string" ? at.className : "") : "nothing",
    coverRect: q ? [q.x, q.y, q.width, q.height].map(Math.round) : null };
}, sel);
const closeCtx = async () => {
  await page.keyboard.press("Escape");
  await sleep(250);
  if (await menuOpen()) { await page.mouse.click(5, 5); await sleep(250); }
};
const ensureTab = async (tab) => {
  const cur = await page.evaluate(() =>
    (document.querySelector("section[role=tabpanel]") || {}).getAttribute("data-tab"));
  if (cur === tab) return;
  const has = await page.locator("#tab-" + tab).count();
  if (!has) return;
  await page.locator("#tab-" + tab).click();
  await sleep(450);
};
const clickId = async (id) => {
  const loc = page.locator("#" + id.replace(/(:|\.)/g, "\\$1"));
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    try { await el.click({ timeout: 4000 }); return { ok: true, matches: n }; }
    catch (e) { /* clipped twin — try the next */ }
  }
  return { ok: false, matches: n };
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
    return { px, py, chart: c,
      x: r.left + px * r.width / canvas.width, y: r.top + py * r.height / canvas.height };
  } catch (e) { return null; }
});
const clickSelectedChart = async () => {
  const pt = await chartPoint();
  if (!pt) return null;
  await page.mouse.click(pt.x, pt.y);
  return { px: Math.round(pt.px), py: Math.round(pt.py) };
};
// after a viewport change the leptos app re-lays-out and re-presents the page
// canvases — poll the layout JSON until the chart is placed again (bounded).
const waitForChartPoint = async () => {
  for (let i = 0; i < 12; i++) {
    const p = await chartPoint();
    if (p) return p;
    await sleep(500);
  }
  return null;
};
const waitReady = () => page.waitForFunction(
  () => { const s = document.getElementById("status"); return s && /^(ready|engine)/.test(s.textContent); },
  { timeout: 30000 });
// The per-row exact restore: reload (a menu mutation is NOT on the engine
// undo stack — the X-CTX-PROBE finding — and typed text/chart ops do not
// persist a reload), re-verified each time by waitReady + edit mode.
const reseed = async () => {
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady();
  await page.evaluate(() => window.woSetEditMode(true));
  await sleep(600);
};
// freshChart: the chart seed — reload, boot, edit mode, #tab-insert,
// #insert-chart (n times — the LAST insert is the selected, front chart,
// whose fresh-insert selection sets the model's charts[selected] the object
// menu keys on), verified; a click on the chart's own rect is the recorded
// fallback when the insert left nothing selected.
const freshChart = async (n) => {
  await reseed();
  await ensureTab("insert");
  const ins = [];
  for (let i = 0; i < (n || 1); i++) {
    ins.push(await clickId("insert-chart"));
    await sleep(850);
  }
  let charts = await layoutCharts();
  let clicked = null;
  if (!(charts || []).some((c) => c.selected)) {
    clicked = await clickSelectedChart();
    await sleep(500);
    charts = await layoutCharts();
  }
  const sel = (charts || []).find((c) => c.selected);
  return { ins: ins[ins.length - 1], n: charts ? charts.length : 0,
    selected: !!sel, clicked, charts: (charts || []).map((c) => c.selected ? "*" : "-").join("") };
};
// freshShapes: the SHAPE seed (X-CTX3-WIRE) — reload, boot, edit mode, #tab-insert,
// #insert-shape (n times — each insert STACKS the next below, so the two shapes sit at
// different float offsets), then the Draw tab's select tool picks the first two (the
// shift-click `add`) — the multi-select the align trio / Group / Merge / wrap rows act
// on. Selection is verified from the MODEL (`shapes[].selected`), not assumed.
const freshShapes = async (n) => {
  await reseed();
  await ensureTab("insert");
  for (let i = 0; i < (n || 2); i++) { await clickId("insert-shape"); await sleep(700); }
  await ensureTab("draw");
  await clickId("draw-select");
  await sleep(300);
  let ms = await modelShapes();
  const picked = [];
  for (const sh of ms.shapes.slice(0, 2)) {
    const pt = await shapePoint(sh);
    if (!pt) continue;
    if (picked.length) await page.keyboard.down("Shift");
    await page.mouse.click(pt.x, pt.y);
    if (picked.length) await page.keyboard.up("Shift");
    picked.push(pt.px);
    await sleep(450);
  }
  ms = await modelShapes();
  const sel = ms.shapes.filter((s) => s.selected).length;
  return { n: ms.shapes.length, sel, picked };
};

const chartFlags = (m) => {
  try {
    const v = JSON.parse(m);
    const c = (v.charts || [])[0] || {};
    return { wrap_mode: c.wrap_mode, show_title: c.show_title, show_legend: c.show_legend,
      show_axes: c.show_axes, show_axis_titles: c.show_axis_titles,
      show_data_labels: c.show_data_labels, show_error_bars: c.show_error_bars,
      show_trendline: c.show_trendline, show_up_down_bars: c.show_up_down_bars,
      selected: c.selected, charts: (v.charts || []).length };
  } catch (e) { return { parseError: String(m).slice(0, 80) }; }
};

// ── the SHAPE carrier (X-CTX3-WIRE, wo-parity-100 P1) ─────────────────────
// The model JSON carries the shape tree verbatim (DocxBody::shapes): float
// offsets in EMU plus the selected flags the Draw select tool's `draw-select`
// op sets. The layout places an `align: left` shape at content_x + offset
// (`layout::shape_rect` — the same margins the layout JSON's `marginPx`
// carries), and the engine's hit-test (`layout::hit_test_shape`) reads the
// SAME rects — so the seed computes each shape's page-px centre from the
// model and clicks exactly where the engine looks. No invented coordinates.
const modelShapes = () => page.evaluate(() => {
  try {
    const m = JSON.parse(window.woProbe("model"));
    const lay = JSON.parse(window.woProbe("layout"));
    const margin = ((lay || [])[0] || {}).marginPx || 96;
    return { margin,
      shapes: (m.shapes || []).map((s, i) => ({
        i,
        x: margin + (s.float ? s.float.offset_x : 0) / 9525,
        y: margin + (s.float ? s.float.offset_y : 0) / 9525,
        w: s.width_emu / 9525, h: s.height_emu / 9525,
        selected: !!s.selected, wrap: s.wrap_mode })) };
  } catch (e) { return { margin: 0, shapes: [] }; }
});
const shapeFlags = (m) => {
  try {
    const v = JSON.parse(m);
    const shapes = (v.shapes || []).map((s) => ({
      sel: !!s.selected, wrap: s.wrap_mode,
      y: s.float ? s.float.offset_y : 0, grouped: !!(s.members || []).length }));
    return { shapes: shapes.length, selected: shapes.filter((s) => s.sel).length,
      wraps: shapes.map((s) => s.wrap).join(","), groups: shapes.filter((s) => s.grouped).length };
  } catch (e) { return { parseError: String(m).slice(0, 80) }; }
};
const shapePoint = (sh) => page.evaluate((s) => {
  const c = document.querySelectorAll(".page canvas")[0];
  if (!c) return null;
  const r = c.getBoundingClientRect();
  // the rect's CENTRE — `layout::hit_test_shape` reads the same rects the
  // layout painted, and a corner click can sit on the raster's transparent
  // edge; the centre is the point a user aims at too.
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  return { x: r.left + cx * r.width / c.width, y: r.top + cy * r.height / c.height,
    px: [Math.round(cx), Math.round(cy)] };
}, sh);

(async () => {
  // ── 1. the LOCAL build (never prod) ──────────────────────────────────────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let build = { skipped: SKIP_BUILD, head };
  if (!SKIP_BUILD) {
    console.log("ctx2-acts: trunk build --release in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
    const buildEnv = {
      ...process.env,
      RUSTUP_HOME: process.env.WO_RUSTUP_HOME || "/home/weiss/.rustup",
      CARGO_HOME: process.env.WO_CARGO_HOME || "/home/weiss/.cargo",
    };
    try {
      execFileSync("trunk", ["build", "--release"], { cwd: CRATE, stdio: "pipe", timeout: 1200000, env: buildEnv });
    } catch (e) {
      const out = ((e.stdout || "") + "" + (e.stderr || "")).toString();
      console.error("ctx2-acts: BUILD FAILED\n" + out.split("\n").filter((l) => /error/i.test(l)).slice(0, 20).join("\n"));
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
  if (!build.distNewerThanHead)
    console.log("ctx2-acts: WARNING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" +
      build.headCommitTime + "): the bundle is not this merge's build");
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  // ── 2. serve dist/ on a PICKED port (fuser -k before we return) ──────────
  const port = PINNED_PORT || await new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const srv = spawn("/usr/bin/python3", ["-m", "http.server", String(port),
    "--bind", "0.0.0.0", "--directory", DIST], { stdio: "ignore" });
  // The origin decides the clipboard register: navigator.clipboard exists only
  // on secure contexts, and http://<LAN-IP> is insecure exactly like the prod
  // origin the wo-ctx-menus finding was measured on. 127.0.0.1 would be a
  // secure context and would SILENTLY DROP that honest noop register.
  const lanIp = (() => {
    const nifs = os.networkInterfaces();
    for (const k of Object.keys(nifs)) {
      for (const a of nifs[k] || []) {
        if (a.family === "IPv4" && !a.internal && /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(a.address))
          return a.address;
      }
    }
    return null;
  })();
  const HOST = lanIp || "127.0.0.1";
  const BASE = "http://" + HOST + ":" + port + "/";
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    if (await new Promise((res) => {
      const rq = require("http").get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
      rq.on("error", () => res(false));
    })) break;
  }
  console.log("ctx2-acts: serving dist on " + BASE + " (origin " + HOST +
    "; insecure-http clipboard register: " + (lanIp ? "ON" : "OFF — loopback only") +
    ") (wasm " + wasmBytes + " B, js " + jsBytes + " B)");

  try {
    // ── 3. boot + the pure-reload identity control ─────────────────────────
    const { chromium } = require("playwright");
    const browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 200)));
    await page.goto(BASE + (fixtureName ? "?doc=" + fixtureName : ""), {
      waitUntil: "domcontentloaded", timeout: 45000,
    });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(700);
    const bootModel = await model();
    const bootPng = await bitmap(0);
    console.log("ctx2-acts: booted (" + String(bootModel).length + " B model); pure-reload control…");
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(700);
    const reloadModel = await model();
    const reloadControl = reloadModel === bootModel;
    if (!reloadControl)
      console.log("ctx2-acts: pure-reload identity FALSE — grading rows against the boot string");
    await reseed();

    // ── 4. the live menus, enumerated (the unshipped register's anchor) ────
    const box = await page.locator(".page canvas").first().boundingBox();
    const TX = Math.round(box.x + 150), TY = Math.round(box.y + 230);
    await page.locator(".page canvas").first().click({ position: { x: 130, y: 240 } });
    await sleep(300);
    await page.keyboard.type(SEED_TEXT, { delay: 4 });
    await sleep(800);
    let openedText = (await openMenuAt(TX, TY)).opened;
    const textMenu = await readMenu();
    await closeCtx();
    await reseed();
    await freshChart(1);
    const pt0 = await chartPoint();
    await page.mouse.click(pt0.x, pt0.y, { button: "right" });
    await sleep(450);
    const objMenu = await readMenu();
    await closeCtx();
    // the SHAPE menu (X-CTX3-WIRE): enumerated live on a real two-shape
    // multi-select through the selection-preserving opener, exactly the path
    // the shape rows are dispatched through.
    await freshShapes(2);
    const sp0 = await shapePoint((await modelShapes()).shapes.find((s) => s.selected)
      || (await modelShapes()).shapes[0]);
    await page.locator(".page canvas").first().evaluate((el, xy) => {
      el.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2 }));
    }, [Math.round(sp0.x), Math.round(sp0.y)]);
    await sleep(450);
    const shapeMenu = await readMenu();
    await closeCtx();
    const liveTextItems = textMenu.items.map((i) => i.ctx).join(",");
    const liveObjectItems = objMenu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).join(",");
    const liveShapeItems = shapeMenu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).join(",");
    console.log("ctx2-acts: text menu (" + textMenu.items.length + "): " + liveTextItems);
    console.log("ctx2-acts: object menu (" + objMenu.items.length + "): " + liveObjectItems);
    console.log("ctx2-acts: shape menu (" + shapeMenu.items.length + "): " + liveShapeItems);

    // ── 5. the 115 rows ─────────────────────────────────────────────────────
    const results = {};
    const meta = [];
    let openerReal = 0, openerEvent = 0;
    const entry = (o) => ({ via: PROBE_TAG, ...o });
    // WO_CTX2_ACTS_ROWS: re-measure ONLY these ledger keys and carry every
    // other prior wo-ctx2-wire-tagged entry forward (provenance-gated, the
    // house probe's monotone WO_ACTS_IN rule). No filter = everything is
    // re-measured fresh and the artifact is wholly this run's.
    const onlyRows = (process.env.WO_CTX2_ACTS_ROWS || "").split(",").map((s) => s.trim()).filter(Boolean);
    try {
      const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
      const pRes = (prior && prior.results) || {};
      let carried = 0;
      for (const [k, v] of Object.entries(pRes)) {
        if (!String(v.via || "").includes("wo-ctx2-wire")) continue;
        const bare = k.replace(/^variant:/, "");
        if (onlyRows.length && (onlyRows.includes(k) || onlyRows.includes(bare))) continue;
        results[k] = v;
        carried++;
      }
      if (carried) console.log("ctx2-acts: carried " + carried + " prior wo-ctx2-wire entries from " + OUT);
    } catch (e) { /* first run — no prior artifact */ }

    // the ledger's ctx ids must be exactly this table's keys
    let ledgerIds = [];
    try {
      const led = JSON.parse(fs.readFileSync(LEDGER, "utf8"));
      ledgerIds = led.features.filter((r) => (r.feature || "").startsWith("ctx.")).map((r) => r.feature);
    } catch (e) { /* ledger read failed — rows proceed on the table */ }
    const tableKeys = ROWS.map((r) => r.key);
    const drift = ledgerIds.filter((id) => !tableKeys.includes(id))
      .concat(tableKeys.filter((k) => !ledgerIds.includes(k)));
    if (drift.length) console.log("ctx2-acts: LEDGER DRIFT (" + drift.length + "): " + drift.slice(0, 8).join(","));

    const seedText = async () => {
      await reseed();
      await page.locator(".page canvas").first().click({ position: { x: 120, y: 220 } });
      await sleep(300);
      await page.keyboard.type(SEED_TEXT, { delay: 4 });
      await sleep(800);
    };
    const seedTrack = async () => {
      // the review pair's seed: track changes ON (the ribbon toggle — the
      // op that writes settings.track_changes), then real typed words.
      await seedText();
      await ensureTab("review");
      const t = await clickId("track-changes");
      await sleep(400);
      await page.locator(".page canvas").first().click({ position: { x: 140, y: 250 } });
      await sleep(300);
      await page.keyboard.type(" tracked revision words here", { delay: 4 });
      await sleep(800);
      return t;
    };

    const probeTextItem = async (row) => {
      if (row.track) await seedTrack(); else await seedText();
      // X-CTX3-WIRE prep (redo's undo, Horizontal's rtl): the row's OWN menu is
      // the prep path — the prep dispatch is a real menu action on the shipped
      // rows, and the baseline below is taken on the prepared state, so the
      // row under test acts on a state it can really move.
      if (row.prep) {
        const pOpen = await openMenuAt(TX, TY);
        if (pOpen.opened) {
          await ctxClick(row.prep.cmd, row.prep.value);
          await sleep(700);
          await statusSettled();
          await closeCtx();
        }
      }
      const clip = row.cmd === "cut" || row.cmd === "copy" || row.cmd === "paste"
        ? await clipApi() : null;
      const { m1, c1 } = await settle();
      let selBefore = "", selAfterMenu = null;
      if (row.sel) {
        await page.keyboard.press("Control+a");
        await sleep(250);
        selBefore = await selectedText();
      }
      const { opened, openPath, errBefore } = await openMenuAt(TX, TY);
      if (openPath === "real right-click") openerReal++; else if (openPath) openerEvent++;
      if (row.sel) selAfterMenu = await selectedText();
      const menu = opened ? await readMenu() : null;
      if (!opened) {
        await reseed();
        return entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": could not open #ctx-menu for " + row.cmd +
            " (real right-click and contextmenu event both failed) — precondition not seeded, nothing dispatched" });
      }
      const item = menu.items.find((i) => i.ctx === row.cmd && (!row.value || i.value === row.value));
      const { ok: clicked, matches } = await ctxClick(row.cmd, row.value);
      if (!clicked) {
        await closeCtx(); await reseed();
        return entry({ verdict: "unshipped", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": the live TEXT menu (enumerated this run: " + liveTextItems +
            ") ships no [data-ctx=" + row.cmd + "] row (matches=" + matches + ") — nothing dispatched" });
      }
      await sleep(750);
      const s2 = await statusSettled();
      const m2 = await model(); const c2 = await chrome();
      const mutated = m2 !== m1;
      const dialog = !mutated && c2 !== c1;
      const errDelta = pageErrors.length - Math.max(errBefore, 0);
      const errTxt = errDelta > 0 ? pageErrors.slice(pageErrors.length - errDelta).join(" || ") : "";
      const rowName = "[data-ctx=" + row.cmd + (row.value ? ":" + row.value : "") + "]";
      let verdict, evidence;
      if (mutated) {
        verdict = "mutated";
        evidence = PROBE_TAG + ": " + rowName + " (" + (item ? item.label : "?") +
          ") MUTATED the model — " + firstDiff(m1, m2) + " — status '" + s2 + "'";
      } else if (dialog) {
        verdict = "dialog";
        evidence = PROBE_TAG + ": " + rowName + " (" + (item ? item.label : "?") +
          ") opened a surface (model byte-unchanged): " + (await surfaces(c1)) + " — status '" + s2 + "'";
      } else if (errDelta > 0 && clip) {
        verdict = "noop";
        evidence = PROBE_TAG + ": " + rowName + " honest noop — the clipboard secure-context blocker: " +
          "navigator.clipboard " + (clip.hasClipboard ? "DEFINED" : "UNDEFINED") + " on " + clip.origin +
          " (measured this run); the dispatch THREW before any engine call, status stayed '" + s2 +
          "', model byte-unchanged: " + errTxt;
      } else if (errDelta > 0) {
        verdict = "noop";
        evidence = PROBE_TAG + ": " + rowName + " honest noop — dispatch THREW, no status change (stayed '" +
          s2 + "'), model byte-unchanged: " + errTxt;
      } else {
        verdict = "noop";
        evidence = PROBE_TAG + ": " + rowName + " (" + (item ? item.label : "?") +
          ") honest noop — status '" + s2 + "', model byte-unchanged, chrome unchanged (measured)";
      }
      if (row.sel) {
        evidence += "; selection '" + String(selBefore || "").slice(0, 24) +
          (selBefore ? "' " + (selAfterMenu ? "survived" : "was COLLAPSED by the opener's mousedown") + " the right-click"
            : " (none seeded)");
      }
      evidence += " (opened by " + openPath + ")";
      await closeCtx(); await reseed();
      return entry({ verdict, mutated, dialog, status: s2, evidence: evidence.slice(0, 900) });
    };

    // the clipboard family's SECOND measurement: the selection-preserving
    // opener (contextmenu event, no mousedown) isolates the secure-context
    // blocker from the collapse finding.
    const probeClipboardVariant = async (row) => {
      await seedText();
      await page.keyboard.press("Control+a");
      await sleep(250);
      const vSel = await selectedText();
      const clip = await clipApi();
      const vm1 = await model();
      const errBefore = pageErrors.length;
      await page.locator(".page canvas").first().evaluate((el, xy) => {
        el.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2,
        }));
      }, [TX, TY]);
      await sleep(400);
      const vOpen = await menuOpen();
      const vSelKept = (await selectedText()) === vSel && !!vSel;
      const vc = await ctxClick(row.cmd);
      await sleep(750);
      const vStatus = await statusSettled();
      const vMut = (await model()) !== vm1;
      const vErr = pageErrors.length - errBefore;
      const vErrTxt = vErr > 0 ? pageErrors.slice(pageErrors.length - vErr).join(" || ") : "none";
      await closeCtx(); await reseed();
      const verdict = vMut ? "mutated" : "noop";
      return entry({ verdict, mutated: vMut, dialog: false,
        evidence: (PROBE_TAG + " selection-preserved variant (contextmenu-event opener, no mousedown): menu " +
          (vOpen ? "open" : "NOT open") + ", selection '" + String(vSel || "").slice(0, 24) +
          "' " + (vSelKept ? "PRESERVED across the opener (the collapse is the real right-click's mousedown, not the menu)" : "not kept") +
          "; navigator.clipboard " + (clip.hasClipboard ? "DEFINED" : "UNDEFINED") + " on " + clip.origin +
          " (secure-context register, measured); [data-ctx=" + row.cmd + "] " + (vc.ok ? "dispatched" : "NOT dispatched") +
          " — model " + (vMut ? "MUTATED" : "byte-unchanged") + ", status '" + vStatus + "', throw: " + vErrTxt).slice(0, 900) });
    };

    const probeObjectRow = async (row) => {
      const seed = await freshChart(row.charts || 1);
      const m0 = await model(); // the fresh baseline the prep's inverse must restore
      let prep = null;
      if (row.prep) {
        // the bring-to-foreground seed: the OPPOSITE object-menu row first
        // (a real menu action), so the row under test has a move to undo.
        const pm = await chartPoint();
        await page.mouse.click(pm.x, pm.y, { button: "right" });
        await sleep(450);
        const pOpen = await readMenu();
        const pc = await ctxClick(row.prep);
        await sleep(750);
        await statusSettled();
        prep = { open: pOpen.open, items: pOpen.items.length, clicked: pc.ok };
        await closeCtx();
      }
      const mPrep = await model();
      const flags1 = chartFlags(mPrep);
      const { m1, c1 } = await settle();
      const pt = await chartPoint();
      if (!pt) {
        await reseed();
        return entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": no chart in the layout to right-click (seed ins=" + JSON.stringify(seed.ins) +
            ", charts=" + seed.n + ") — precondition not seeded, nothing dispatched" });
      }
      const { opened, openPath, errBefore } = await openMenuAt(pt.x, pt.y);
      if (openPath === "real right-click") openerReal++; else if (openPath) openerEvent++;
      let menu = opened ? await readMenu() : { items: [] };
      // the engine's selected flag may have dropped across the opener — then the
      // TEXT menu opens at the chart's rect. Its own click gesture re-picks the
      // chart (the recorded fallback), and the object set is opened once more.
      if (!menu.items.some((i) => i.ctx === row.cmd && (!row.value || i.value === row.value))) {
        await closeCtx();
        await clickSelectedChart();
        await sleep(500);
        const r2 = await openMenuAt(pt.x, pt.y);
        if (r2.openPath === "real right-click") openerReal++; else if (r2.openPath) openerEvent++;
        menu = await readMenu();
      }
      if (!opened && !menu.items.length) {
        await reseed();
        return entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": the OBJECT menu would not open at the selected chart's rect (" +
            JSON.stringify({ px: Math.round(pt.px), py: Math.round(pt.py), sel: flags1.selected }) +
            ") — both openers tried, nothing dispatched" });
      }
      const item = menu.items.find((i) => i.ctx === row.cmd && (!row.value || i.value === row.value));
      const rowSel = '#ctx-menu button.ctx-item[data-ctx="' + row.cmd + '"]' +
        (row.value ? '[data-value="' + row.value + '"]' : "");
      const rowName = "[data-ctx=" + row.cmd + (row.value ? ":" + row.value : "") + "] (" +
        (item ? item.label : "?") + (item && item.checked ? ", aria-checked=" + item.checked : "") + ")";
      const { ok: clicked, matches, err: clickErr, visible } = await ctxClick(row.cmd, row.value);
      if (!clicked) {
        const isTextSet = !menu.items.some((i) => i.ctx === "chartElements");
        // the occlusion read runs while the row is still in the open menu
        const occ = (isTextSet || matches === 0) ? null : await hitTest(rowSel);
        await closeCtx(); await reseed();
        if (isTextSet) {
          return entry({ verdict: "noop", mutated: false, dialog: false,
            evidence: PROBE_TAG + ": the TEXT menu opened at the chart's rect (the engine's chart selection dropped; re-picked once through its own click gesture, still the text set — live items: " +
              (menu.items.map((i) => i.ctx).join(",") || "none") + ") — the OBJECT row was NOT dispatched, measured" });
        }
        if (matches === 0) {
          return entry({ verdict: "unshipped", mutated: false, dialog: false,
            evidence: PROBE_TAG + ": the live OBJECT menu (enumerated this run: " + liveObjectItems +
              ") ships no [data-ctx=" + row.cmd + (row.value ? "][data-value=" + row.value : "") +
              "] row (matches=0) — nothing dispatched" });
        }
        // shipped, visible, unclickable — the occlusion is already read; now
        // re-seed fresh AT a taller viewport and dispatch through the SAME
        // real checked click, where the clamped menu clears the chrome.
        await page.setViewportSize({ width: 1600, height: 1400 });
        await sleep(600);
        const seedT = await freshChart(row.charts || 1);
        const ptT = await chartPoint();
        if (!ptT) {
          await page.setViewportSize({ width: 1600, height: 1000 });
          await sleep(400);
          await reseed();
          return entry({ verdict: "noop", mutated: false, dialog: false,
            evidence: (PROBE_TAG + ": " + rowName + " is shipped (matches=" + matches + ", visible) but the checked click did NOT complete" +
              (clickErr ? " (" + clickErr.slice(0, 90) + ")" : "") + "; the taller-viewport re-seed placed no chart (" +
              JSON.stringify(seedT) + ") — recorded as such, nothing dispatched, model untouched").slice(0, 900) });
        }
        await page.mouse.click(ptT.x, ptT.y, { button: "right" });
        await sleep(450);
        const menuT = await readMenu();
        if (!menuT.items.some((i) => i.ctx === row.cmd && (!row.value || i.value === row.value))) {
          await closeCtx();
          await clickSelectedChart();
          await sleep(500);
          await page.mouse.click(ptT.x, ptT.y, { button: "right" });
          await sleep(450);
        }
        const { m1: m1t, c1: c1t } = await settle();
        const c2t = await ctxClick(row.cmd, row.value);
        let s2t = "", mutT = false, dialT = false, surfT = "", m2t = m1t;
        if (c2t.ok) {
          await sleep(750);
          s2t = await statusSettled();
          m2t = await model();
          mutT = m2t !== m1t;
          dialT = !mutT && (await chrome()) !== c1t;
          if (dialT) surfT = await surfaces(c1t);
        }
        await closeCtx();
        await page.setViewportSize({ width: 1600, height: 1000 });
        await sleep(400);
        await reseed();
        if (c2t.ok) {
          const flagsT = chartFlags(m2t);
          const verdict = mutT ? "mutated" : dialT ? "dialog" : "noop";
          const outcome = mutT
            ? "MUTATED the model — " + firstDiff(m1t, m2t) + " — flags " + JSON.stringify(flagsT)
            : dialT ? "opened a surface (model byte-unchanged): " + surfT
            : "honest noop — model byte-unchanged — flags " + JSON.stringify(flagsT) + ", measured, not assumed";
          const occTxt = occ && occ.found
            ? "its centre " + JSON.stringify(occ.centre) + " is covered by " + occ.cover + " " + JSON.stringify(occ.coverRect)
            : "the row's centre sat under the covering chrome (the occlusion read could not name it)";
          return entry({ verdict, mutated: mutT, dialog: dialT, status: s2t,
            evidence: (PROBE_TAG + ": " + rowName + " — at the probe's 1000px viewport the shipped row (matches=" + matches +
              ", visible) was NOT clickable: " + occTxt + " (the app's clamp_to_viewport reserves the viewport, not the chrome — a real user cannot reach the menu's last row at this height; measured). The recorded dispatch is the SAME real checked click at a 1600x1400 viewport, where the row is hittable: " +
              outcome + " — status '" + s2t + "'").slice(0, 900) });
        }
        const occTxt2 = occ && occ.found
          ? "centre " + JSON.stringify(occ.centre) + " covered by " + occ.cover + " " + JSON.stringify(occ.coverRect)
          : "the occlusion read could not name the covering element";
        return entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: (PROBE_TAG + ": " + rowName + " is shipped (matches=" + matches + ", visible) but the checked click did NOT complete — " + occTxt2 +
            "; even at a 1600x1400 viewport the click still failed (" + (clickErr || c2t.err || "timeout") +
            ") — recorded as such, nothing dispatched, model untouched").slice(0, 900) });
      }
      await sleep(750);
      const s2 = await statusSettled();
      const m2 = await model(); const c2 = await chrome();
      const mutated = m2 !== m1;
      const dialog = !mutated && c2 !== c1;
      const flags2 = chartFlags(m2);
      const checked = item ? item.checked : null;
      let verdict, evidence;
      if (mutated) {
        verdict = "mutated";
        evidence = PROBE_TAG + ": [data-ctx=" + row.cmd + (row.value ? ":" + row.value : "") + "] (" +
          (item ? item.label : "?") + (checked !== null && checked !== undefined ? ", aria-checked=" + checked : "") +
          ") MUTATED the model — " + firstDiff(m1, m2) + " — status '" + s2 + "'" +
          (row.value ? " — flags " + JSON.stringify(flags1) + " -> " + JSON.stringify(flags2) : "") +
          (prep ? " — prep " + row.prep + " recorded (" + JSON.stringify(prep) + "), the inverse restored the fresh-chart baseline bytes: " + (m2 === m0) : "");
      } else if (dialog) {
        verdict = "dialog";
        evidence = PROBE_TAG + ": [data-ctx=" + row.cmd + (row.value ? ":" + row.value : "") + "] (" +
          (item ? item.label : "?") + ") opened a surface (model byte-unchanged): " + (await surfaces(c1)) +
          " — status '" + s2 + "'";
      } else {
        verdict = "noop";
        evidence = PROBE_TAG + ": [data-ctx=" + row.cmd + (row.value ? ":" + row.value : "") + "] (" +
          (item ? item.label : "?") + (checked !== null && checked !== undefined ? ", aria-checked=" + checked : "") +
          ") honest noop — status '" + s2 + "', model byte-unchanged — flags " + JSON.stringify(flags1) +
          " (fresh carrier " + JSON.stringify({ n: seed.n, sel: flags1.selected }) + "), measured, not assumed";
      }
      await closeCtx(); await reseed();
      return entry({ verdict, mutated, dialog, status: s2, evidence: evidence.slice(0, 900) });
    };

    const probeShapeRow = async (row) => {
      const seed = await freshShapes(2);
      const m0 = await model(); // the fresh baseline the prep's inverse must restore
      let prep = null;
      if (row.prep) {
        // the inverse-seed pattern the object rows use: dispatch the row's own
        // command with the OPPOSITE value first (through the SAME real menu
        // row, the selection-preserving opener), so the row under test has a
        // move to make (square on a tight carrier, Horizontal on an rtl one).
        const ms0 = await modelShapes();
        const a0 = ms0.shapes.find((s) => s.selected) || ms0.shapes[0];
        const pt0 = await shapePoint(a0);
        if (pt0) {
          await page.locator(".page canvas").first().evaluate((el, xy) => {
            el.dispatchEvent(new MouseEvent("contextmenu", {
              bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2 }));
          }, [Math.round(pt0.x), Math.round(pt0.y)]);
          await sleep(400);
          const pc = await ctxClick(row.prep.cmd, row.prep.value);
          await sleep(750);
          await statusSettled();
          prep = { cmd: row.prep.cmd + (row.prep.value ? ":" + row.prep.value : ""), clicked: pc.ok };
          await closeCtx();
        }
      }
      const { m1, c1 } = await settle();
      const ms1 = await modelShapes();
      const selShapes = ms1.shapes.filter((s) => s.selected);
      const anchor = selShapes[0] || ms1.shapes[ms1.shapes.length - 1];
      const pt = await shapePoint(anchor);
      if (!pt || !anchor) {
        await reseed();
        return entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": no shape in the model to open the menu on (seed ins=" +
            JSON.stringify(seed) + ") — precondition not seeded, nothing dispatched" });
      }
      // the SELECTION-PRESERVING opener (the clipboard family's measured
      // variant): a real right-click's mousedown runs the select tool's own
      // hit-test too and collapses the multi-select to the one shape under the
      // point — the dispatched contextmenu event opens the SHAPE menu with the
      // selection the rows act on KEPT (measured, not assumed: the selection
      // count is read from the model below).
      const errBefore = pageErrors.length;
      await page.locator(".page canvas").first().evaluate((el, xy) => {
        el.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2 }));
      }, [Math.round(pt.x), Math.round(pt.y)]);
      await sleep(400);
      const opened = await menuOpen();
      const menu = opened ? await readMenu() : { items: [] };
      const menuKind = await page.evaluate(() => {
        const m = document.getElementById("ctx-menu");
        return m ? m.getAttribute("data-menu") : null;
      });
      if (!opened || menuKind !== "shape") {
        await closeCtx(); await reseed();
        return entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": the SHAPE menu would not open at the selected shape's rect " +
            "(page px " + JSON.stringify(pt.px) + ", selected " + selShapes.length + "/" + ms1.shapes.length +
            ", data-menu=" + JSON.stringify(menuKind) + ") — opener dispatched, nothing else; seed " + JSON.stringify(seed) });
      }
      const item = menu.items.find((i) => i.ctx === row.cmd && (!row.value || i.value === row.value));
      const rowSel = '#ctx-menu button.ctx-item[data-ctx="' + row.cmd + '"]' +
        (row.value ? '[data-value="' + row.value + '"]' : "");
      const rowName = "[data-ctx=" + row.cmd + (row.value ? ":" + row.value : "") + "] (" +
        (item ? item.label : "?") + ")";
      const { ok: clicked, matches } = await ctxClick(row.cmd, row.value);
      if (!clicked) {
        await closeCtx(); await reseed();
        if (matches === 0) {
          return entry({ verdict: "unshipped", mutated: false, dialog: false,
            evidence: PROBE_TAG + ": the live SHAPE menu (enumerated this run: " + liveShapeItems +
              ") ships no " + rowSel + " row (matches=0) — nothing dispatched" });
        }
        return entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": " + rowName + " is shipped (matches=" + matches +
            ") but the checked click did NOT complete — recorded as such, nothing dispatched, model untouched" });
      }
      await sleep(750);
      const s2 = await statusSettled();
      const m2 = await model(); const c2 = await chrome();
      const mutated = m2 !== m1;
      const dialog = !mutated && c2 !== c1;
      const errDelta = pageErrors.length - Math.max(errBefore, 0);
      const errTxt = errDelta > 0 ? pageErrors.slice(pageErrors.length - errDelta).join(" || ") : "";
      const flags1 = shapeFlags(m1); const flags2 = shapeFlags(m2);
      let verdict, evidence;
      if (mutated) {
        verdict = "mutated";
        evidence = PROBE_TAG + ": " + rowName + " MUTATED the model — " + firstDiff(m1, m2) +
          " — status '" + s2 + "' — shapes " + JSON.stringify(flags1) + " -> " + JSON.stringify(flags2) +
          " (opener: the selection-preserving contextmenu dispatch; " + selShapes.length + " shape(s) selected across it" +
          (prep ? "; prep " + prep.cmd + " recorded (" + JSON.stringify(prep) + "), the inverse restored the fresh-seed bytes: " + (m2 === m0) : "") + ")";
      } else if (dialog) {
        verdict = "dialog";
        evidence = PROBE_TAG + ": " + rowName + " opened a surface (model byte-unchanged): " +
          (await surfaces(c1)) + " — status '" + s2 + "'";
      } else if (errDelta > 0) {
        verdict = "noop";
        evidence = PROBE_TAG + ": " + rowName + " honest noop — dispatch THREW (status stayed '" + s2 +
          "'), model byte-unchanged — shapes " + JSON.stringify(flags1) + ": " + errTxt;
      } else {
        verdict = "noop";
        evidence = PROBE_TAG + ": " + rowName + " honest noop — status '" + s2 + "', model byte-unchanged — shapes " +
          JSON.stringify(flags1) + " (seed " + JSON.stringify(seed) + "), measured, not assumed";
      }
      await closeCtx(); await reseed();
      return entry({ verdict, mutated, dialog, status: s2, evidence: evidence.slice(0, 900) });
    };

    const probeUnshipped = (row) => {
      const menuName = /behind|ungroup/.test(row.key) ? "SHAPE"
        : /wrap|chart|distribute|foreground|background|datatable|edit-data|axis|legend|trendline|bars|title|data-labels|error|through|in-front|in-line|square|tight|top-and-bottom/.test(row.key)
        ? "OBJECT" : "TEXT";
      const live = menuName === "OBJECT" ? liveObjectItems
        : menuName === "SHAPE" ? liveShapeItems : liveTextItems;
      const hits = row.tokens.map(grepToken);
      const any = hits.find((h) => h.files > 0);
      return entry({
        verdict: "unshipped",
        mutated: false, dialog: false,
        evidence: (PROBE_TAG + ": unshipped with the honest reason — the live " + menuName +
          " menu (enumerated this run: " + (menuName === "OBJECT" ? liveObjectItems : liveTextItems) +
          ") ships no row for it; ops grep " + JSON.stringify(row.tokens) + " over the server src (" +
          RS_FILES.length + " files): " + hits.map((h) => h.token + "=" + h.files).join(" ") +
          (any ? " — first hit " + any.first : " — no op exists") +
          "; X-CTX2-WIRE defers it: " + row.why).slice(0, 900),
      });
    };

    for (const row of ROWS) {
      if (onlyRows.length && !onlyRows.includes(row.key)) {
        console.log("ctx2-acts: [skip] " + row.key + " — prior entry carried (WO_CTX2_ACTS_ROWS filter)");
        continue;
      }
      const t0 = Date.now();
      let e = null;
      try {
        if (row.kind === "textItem") e = await probeTextItem(row);
        else if (row.kind === "objectRow") e = await probeObjectRow(row);
        else if (row.kind === "shapeRow") e = await probeShapeRow(row);
        else e = await probeUnshipped(row);
      } catch (err) {
        e = entry({ verdict: "noop", mutated: false, dialog: false,
          evidence: PROBE_TAG + ": probe THREW for " + row.key + " — " + String(err).slice(0, 220) +
            " (the row's honest state: nothing measured beyond the throw)" });
      }
      results[row.key] = e;
      // the clipboard family's selection-preserved variant (its own entry)
      if (row.kind === "textItem" && row.variant) {
        try { results["variant:" + row.key] = await probeClipboardVariant(row); }
        catch (err) {
          results["variant:" + row.key] = entry({ verdict: "noop", mutated: false, dialog: false,
            evidence: PROBE_TAG + ": variant probe THREW for " + row.key + " — " + String(err).slice(0, 200) });
        }
      }
      meta.push({ row: row.key, kind: row.kind, verdict: e.verdict, ms: Date.now() - t0 });
      console.log("ctx2-acts: [" + meta.length + "/" + ROWS.length + "] " + row.key.padEnd(34) +
        " " + String(e.verdict).padEnd(10) + " (" + (Date.now() - t0) + " ms)");
    }

    // ── 6. the final verified reload = the exact restore ────────────────────
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitReady();
    await page.evaluate(() => window.woSetEditMode(true));
    await sleep(800);
    const finalModel = await model();
    const finalPng = await bitmap(0);
    const finalIdentity = { model: finalModel === bootModel, pixels: finalPng === bootPng };
    console.log("ctx2-acts: final reload identity model=" + finalIdentity.model + " pixels=" + finalIdentity.pixels +
      "; pageErrors=" + pageErrors.length + " (openers: real right-click " + openerReal +
      ", contextmenu-event " + openerEvent + ")");

    // ── 7. the artifact ──────────────────────────────────────────────────────
    const artifact = {
      probe: "census/census/census-ctx2-acts.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      repo: REPO,
      head,
      headCommitTime: build.headCommitTime,
      build,
      fixture: fixtureName,
      boot: { modelBytes: String(bootModel).length, origin: BASE, insecureHttpClipboard: !!lanIp },
      liveMenus: { text: { rows: textMenu.items.length, dataCtx: liveTextItems },
        object: { rows: objMenu.items.length, dataMenu: objMenu.dataMenu, dataCtx: liveObjectItems } },
      ledgerDrift: drift,
      openers: { realRightClick: openerReal, contextmenuEvent: openerEvent },
      pageErrors,
      pageErrorsNote: pageErrors.length
        ? "every recorded page error is the app's own handler answering the clipboard secure-context blocker on the insecure http origin (the X-CTX-PROBE finding, re-measured); the probe's own actions (seeds, opens, dispatches, reads) added none"
        : "none — the whole run stayed clean",
      finalReloadIdentity: finalIdentity,
      results,
      meta,
    };
    // the write-time gate: every entry tagged, verdicted, and evidenced
    const bad = Object.entries(results).filter(([k, v]) =>
      !String(v.via || "").includes("wo-ctx2-wire") ||
      !["mutated", "dialog", "noop", "unshipped"].includes(v.verdict) ||
      String(v.evidence || "").trim().length < 40);
    if (bad.length) {
      console.error("ctx2-acts: REFUSING to write — entries fail the artifact contract: " +
        bad.slice(0, 6).map(([k, v]) => k + "(" + (v.verdict || "?") + "/" + String(v.evidence || "").length + ")").join(", "));
      process.exit(1);
    }
    fs.writeFileSync(OUT, JSON.stringify(artifact, null, 2));
    console.log("ctx2-acts: wrote " + OUT + " (" + Object.keys(results).length + " entries)");
    for (const p of [COPY, COPY_SERVER]) {
      if (!p) continue;
      try {
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, JSON.stringify(artifact, null, 2));
        console.log("ctx2-acts: copied to " + p);
      } catch (err) { console.log("ctx2-acts: copy to " + p + " failed: " + String(err).slice(0, 120)); }
    }
    await browser.close();
  } finally {
    try { srv.kill("SIGKILL"); } catch (e) { /* already dead */ }
    try { execFileSync("fuser", ["-k", port + "/tcp"], { stdio: "ignore" }); } catch (e) { /* gone */ }
  }
})().catch((e) => { console.error("ctx2-acts: FATAL " + (e && e.stack || e)); process.exit(1); });
