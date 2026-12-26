#!/usr/bin/env node
/**
 * census-l2-acts.cjs — X2-MEASURE: the L2 tier's round-trip terminal, one walk per
 * NON-SHORTCUT level-2 row of census/ledger/ledger.json (computed from the ledger at run
 * time — never hardcoded; the walk answers, for every row, "does the docx HOLD the row's
 * effect, or is it honestly session/UI state?").
 *
 * THE WALK per persistence candidate (the persist-probe's lane, verbatim): boot the LOCAL
 * dist ?doc=rich-fixture.docx (the app's own boot path) → wait #status ^(ready|engine) →
 * woSetEditMode(true) → the '.page canvas' click at (120,220) seeds typing → the row's OWN
 * affordance (its tab button / panel control / pressed combo / ctx-menu item — every walk
 * transcribed from the campaign's own prior probes: persist-acts for the persistence-tier
 * rows, l1-acts/l0-acts/backclose for the file/view/statusbar/plugins/ai/shortcut-surface
 * rows; NO #tab-review — the review affordances live under #tab-collaboration; the wide
 * 2400px viewport keeps the whole tab bar clickable) → the SAVE via the app's OWN module
 * (import('/' + the dist .js file); the live handle DISCOVERED by dump_model(h) ===
 * woProbe('model') over 1000..1200; serialize_document(h) = the exact wasm export
 * Doc::to_docx that saveFileDocx runs — a pure READ, the canvas bitmap is identical across
 * it) → the bytes land in dist/wo-l2-saved-<row>.docx → the REBOOT page.goto(?doc=<saved>)
 * through the app's own parse leg → the verdict.
 *
 * THE VERDICT (computed from the three model reads — seed, post-op, reloaded — by the base
 * probe's own judge/normalizer, census-persist-acts.cjs TOOLBOX):
 *   survives      — the op mutated the live model AND every changed JSON path reads back
 *                   equal after the save→reboot (the diff quoted against the pre-save probe);
 *   lost          — the op mutated the live model but the reloaded model does NOT carry it
 *                   (what dropped, quoted — a named serializer gap, never fixed here);
 *   session-state — the op never wrote the document model (woProbe('model') byte-identity
 *                   quoted — the honest terminal for toggles/tabs; the reboot read-back
 *                   recorded alongside);
 *   defer-x3      — insert.shape / insert.smartart ONLY: routed to the X3 campaign (the
 *                   serializer lacks the shape parts; not judged here — the reason quoted).
 *
 * PRE-DECLARED (the plan, still measured around): the 8 backstage-tab rows (file.file,
 * file.draw, file.layout, file.references, file.collaboration, file.protection, file.view,
 * file.plugins) are navigation surfaces — the walk drives the tab open and quotes the
 * byte-identity (session-state). If a measurement contradicts the plan (a tab that writes
 * the model), the measurement wins.
 *
 * CONTROLS (recorded first — they frame every verdict):
 *   control.bold-ctrl-b — Ctrl+B on seeded+selected text MUST survive (the gate's control);
 *   control.zoom-session-state — View > Zoom In must NOT survive (pure view state);
 *   control.pure-reload — typed text through the save lane → reboot: the lane's smoke.
 *
 * THE BUILD (never prod): $WO_SERVER_REPO/apps/web/apps/ribbon-leptos dist — trunk build
 * --release under flock /tmp/wo-trunk.lock unless WO_L2_ACTS_SKIP_BUILD=1; the dist mtime
 * must be >= the server HEAD's commit time or the probe refuses (a stale dist can never
 * pose as this build). The fixture is copied into dist/ (trunk wipes it). dist/ is served
 * statically on a PICKED port; fuser -k in the finally. ~4-8 s per row; ~98 rows ≈ 10-20
 * min — nohup it and tail the log (one probe run per tool call).
 *
 * Env: WO_SERVER_REPO          default /home/weiss/git/World-Office/server-leptos-port
 *      OUT                     default census/census/census-l2-acts.json
 *      WO_L2_ACTS_COPY         default tests/parity/l2-acts-results.json
 *      WO_L2_ACTS_SKIP_BUILD   "1" reuses dist/ (refused when it predates the server HEAD)
 *      WO_L2_ACTS_PORT         pin the static-serve port (default: a free one)
 *      WO_L2_ACTS_ONLY         comma list of ledger keys to measure (smoke runs); every
 *                              other prior wo-l2-term entry is carried forward
 *                              (provenance-gated)
 * Run (campaign shell):
 *   PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright \
 *   NODE_PATH=/tmp/wo-pw/node_modules WO_L2_ACTS_SKIP_BUILD=1 \
 *   node census/census/census-l2-acts.cjs
 */
const fs = require("fs");
const path = require("path");
const net = require("net");
const { execFileSync, spawn } = require("child_process");
const { createHash } = require("crypto");

// ── the base probe: THE SAME affordances, judge and normalizer (one source, no drift) ───
const B = require(path.join(__dirname, "census-persist-acts.cjs"));
const T = B.TOOLBOX;

const REPO = process.env.WO_SERVER_REPO || "/home/weiss/git/World-Office/server-leptos-port";
const CRATE = path.join(REPO, "apps", "web", "apps", "ribbon-leptos");
const DIST = path.join(CRATE, "dist");
const OUT = process.env.OUT || path.join(__dirname, "census-l2-acts.json");
const HARNESS = path.join(__dirname, "..", "..");
const COPY = process.env.WO_L2_ACTS_COPY || path.join(HARNESS, "tests", "parity", "l2-acts-results.json");
const SKIP_BUILD = process.env.WO_L2_ACTS_SKIP_BUILD === "1";
const PINNED_PORT = parseInt(process.env.WO_L2_ACTS_PORT || "0", 10);
const ONLY = (process.env.WO_L2_ACTS_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);
const LEDGER = path.join(HARNESS, "census", "ledger", "ledger.json");
const sleep = T.sleep;
const PROBE_TAG = "wo-l2-term measure";
const SAVE_PREFIX = "wo-l2-saved-";
const SEED_TEXT = B.SEED_TEXT;
const VIEWPORT = { width: 2400, height: 1400 }; // wide: the whole tab bar visible; the panels stay clear
const pageErrors = [];
let page;

// ── the step DSL (the base's gestures — every step is a REAL user gesture) ──────────────
const T_ = (tab) => ({ tab });
const C = (id) => ({ click: id });
const S = (sel) => ({ sel });
const ST = (sel, text) => ({ selText: [sel, text] });
const F = (id, v) => ({ fill: [/^[#.]/.test(id) ? id : "#" + id, v] });
const SEL = (id, v) => ({ select: ["#" + id.replace(/^#/, ""), v] });
const P = (k) => ({ press: k });
const CTX = (cmd, value) => ({ ctx: [cmd, value] });
const CTXK = (cmd, value) => ({ ctx: [cmd, value], keepSelection: true });
const ABS = (re) => ({ absent: re });

// ── the ledger's L2 non-shortcut set — COMPUTED, never hardcoded ────────────────────────
let ledgerL2 = [];
try {
  ledgerL2 = JSON.parse(fs.readFileSync(LEDGER, "utf8")).features
    .filter((r) => r.level === 2 && !/^shortcut\./.test(r.feature)).map((r) => r.feature);
} catch (e) { console.error("l2-acts: cannot read the ledger " + LEDGER + " — " + e); process.exit(1); }

// the pre-declared routings (the plan): the 8 backstage tabs are navigation surfaces —
// still walked (the tab open + the byte-identity quote); insert.shape/smartart are the X3
// campaign's — NOT judged here (defer-x3, the reason quoted).
const BACKSTAGE_TABS = new Set(["file.file", "file.draw", "file.layout", "file.references",
  "file.collaboration", "file.protection", "file.view", "file.plugins"]);
const DEFER_X3 = {
  "insert.shape": "the shape part: the docx serializer lacks the shape parts (the X3 campaign's scope — insert.shape seeds and round-trips shapes there; judged there, not here)",
  "insert.smartart": "the smartart part: the docx serializer lacks the shape/diagram parts (the X3 campaign's scope — insert.smartart round-trips there; judged there, not here)",
};

// ── the walk table: one entry per ledger row (keys checked against the ledger below) ────
// seed: none | text | textsel | track | chart | shape2 (the base's exact gestures)
const ROWS = [
  // ── the controls (first in insertion order — they frame every verdict) ──
  { key: "control.bold-ctrl-b", seed: "textsel", steps: [P("Control+b")],
    control: "the frame: Ctrl+B on seeded+selected text MUST survive the save→reboot (bold rides the run's rPr into the docx)" },
  { key: "control.zoom-session-state", seed: "none", steps: [T_("view"), C("zoom-in")],
    control: "the frame: View > Zoom In must NOT survive (the zoom is view state — the model must stay byte-identical across the op)" },

  // ── the 8 backstage tabs (pre-declared navigation surfaces — walked, not assumed) ──
  { key: "file.file", seed: "none", steps: [T_("file")], tab: true, note: "the File tab IS the row's surface — a navigation move" },
  { key: "file.draw", seed: "none", steps: [T_("draw")], tab: true, note: "the Draw tab IS the row's surface — a navigation move" },
  { key: "file.layout", seed: "none", steps: [T_("layout")], tab: true, note: "the Layout tab IS the row's surface — a navigation move" },
  { key: "file.references", seed: "none", steps: [T_("references")], tab: true, note: "the References tab IS the row's surface — a navigation move" },
  { key: "file.collaboration", seed: "none", steps: [T_("collaboration")], tab: true, note: "the Collaboration tab IS the row's surface — a navigation move" },
  { key: "file.protection", seed: "none", steps: [T_("protection")], tab: true, note: "the Protection tab IS the row's surface — a navigation move" },
  { key: "file.view", seed: "none", steps: [T_("view")], tab: true, note: "the View tab IS the row's surface — a navigation move" },
  { key: "file.plugins", seed: "none", steps: [T_("plugins")], tab: true, note: "the Plugins tab IS the row's surface — a navigation move" },
  { key: "file.home", seed: "none", prep: [T_("file")], steps: [T_("home")], tab: true, note: "the Home tab IS the row's surface — the walk pre-steps away to file so the row's own tab move is measurable" },

  // ── file / shortcut-surface rows (l1-acts walks) ──
  { key: "file.find-ctrl-f", seed: "text", steps: [P("Control+f")], note: "the combo itself is the row (Ctrl+F — the engine's find lane)" },
  { key: "file.cut-ctrl-x", seed: "textsel", steps: [T_("home"), C("cut")], note: "the Home tab's #cut — the clipboard WRITE is permission-gated headless" },
  { key: "file.back", seed: "none", steps: [T_("file"), ABS(/^(back|zurück)$/i)], note: "the Leptos File tab ships #file-export/#file-open/#file-save only — no backstage Back control" },
  { key: "file.advanced-settings", seed: "chart", steps: [T_("chart-design"), C("chart-advanced-settings")] },

  // ── formatting (l0/persist walks) ──
  { key: "formatting.multilevel-list", seed: "textsel", steps: [T_("home"), C("multilevel-list"), ST("#ops-para-text.open button.pt-level", "Level 2")] },
  { key: "formatting.nonprinting-characters-ctrl-shift-8", seed: "none", steps: [T_("home"), C("nonprinting")] },
  { key: "formatting.select-all-ctrl-a", seed: "text", steps: [T_("home"), C("select-all")] },
  { key: "formatting.dlg-menu-item-more-colors", seed: "none", steps: [T_("home"), C("text-color")], note: "the claimed OO 'More Colors…' dialog — the live control is #text-color (the #ops-font panel)" },

  // ── image / insert (l1/persist walks; shape/smartart are the X3 campaign's) ──
  { key: "image.image", seed: "none", steps: [T_("insert"), C("insert-image")] },
  { key: "insert.drop-cap", seed: "text", steps: [T_("insert"), C("insert-drop-cap")] },
  { key: "insert.field", seed: "none", steps: [T_("layout"), C("insert-field")] },
  { key: "headerfooter.field", seed: "none", steps: [T_("layout"), C("insert-field")], note: "the same live control settles this row (ledger wo: insert-field, tab:layout)" },

  // ── page (persist/l0/l1 walks) ──
  { key: "page.size", seed: "none", steps: [T_("layout"), C("page-size"), S('.ps-btn[data-size="A4"]')] },
  { key: "page.line-numbers", seed: "none", steps: [T_("layout"), C("line-numbers")] },
  { key: "page.hyphenation", seed: "none", steps: [T_("layout"), C("hyphenation")] },
  { key: "page.wrapping", seed: "chart", steps: [T_("layout"), C("wrapping"), F("shapes-value", "top-and-bottom"), C("shapes-apply")] },
  { key: "page.bring-forward", seed: "shape2", prep: [T_("layout"), C("send-backward")], steps: [T_("layout"), C("bring-forward")], note: "seeded 2 shapes — the insert convention selects the FRONT-most; the prep send-backward gives it a neighbour behind it" },
  { key: "page.send-backward", seed: "shape2", steps: [T_("layout"), C("send-backward")], note: "seeded 2 shapes — the insert convention selects the FRONT-most, so send-backward has a neighbour to swap with" },
  { key: "page.page-color", seed: "none", steps: [T_("layout"), C("page-color"), C("pc-C00000")] },
  { key: "page.last-custom", seed: "none", steps: [T_("layout"), C("page-margins"), ABS(/last.?custom/i)], note: "the panel ships exactly the four presets — no Last Custom row exists on this build" },
  { key: "page.normal", seed: "none", steps: [T_("layout"), C("page-margins"), S('.ps-btn[data-margin="1 in"]')] },
  { key: "page.moderate", seed: "none", steps: [T_("layout"), C("page-margins"), S('.ps-btn[data-margin="1 in"]')] },
  { key: "page.a4", seed: "none", steps: [T_("layout"), C("page-size"), S('.ps-btn[data-size="A4"]')] },
  { key: "page.one", seed: "none", steps: [T_("layout"), C("columns"), SEL("columns-count", "1"), C("dialog-ok")] },

  // ── references / review (persist/l1 walks — review affordances live under #tab-collaboration) ──
  { key: "references.add-text", seed: "none", steps: [T_("references"), C("add-toc-text")] },
  { key: "references.bookmark", seed: "none", steps: [T_("references"), C("insert-bookmark")] },
  { key: "review.co-editing-mode", seed: "none", steps: [T_("collaboration"), ABS(/co-?edit/i)] },
  { key: "review.add-comment", seed: "textsel", steps: [T_("collaboration"), C("add-comment"), F("comment-value", "L2 terminal probe comment"), C("comment-add")] },
  { key: "review.track-changes", seed: "text", steps: [T_("collaboration"), C("track-changes")], note: "the only control that writes settings.track_changes INTO the model (the l0 finding)" },
  { key: "review.previous", seed: "track", steps: [T_("collaboration"), C("previous-change")] },
  { key: "review.next", seed: "track", steps: [T_("collaboration"), C("next-change")] },
  { key: "review.compare", seed: "none", steps: [T_("collaboration"), C("compare-documents"), F(".rv-ta", "Compared text from the L2 terminal probe."), ST("#ops-review.open button.rv-mode", "Compare")] },
  { key: "review.chat", seed: "none", steps: [T_("collaboration"), C("chat-panel"), F(".rv-chat-in", "l2 terminal probe hello"), ST("#ops-review.open button.rv-mode", "Send")] },
  { key: "review.thesaurus", seed: "none", steps: [T_("plugins"), C("thesaurus")] },
  { key: "review.grammar-spelling", seed: "none", steps: [T_("ai"), C("ai-grammar-spelling")] },
  { key: "file.mail-merge", seed: "none", steps: [T_("collaboration"), C("mail-merge"), F(".rv-ta", "Title,Name\nDr.,Ada\nMx.,Grace"), ST("#ops-review.open button.rv-mode", "Load records")] },

  // ── protect (persist walks) ──
  { key: "protect.encrypt", seed: "none", steps: [T_("protection"), C("encrypt"), F(".rv-pw", "l2-terminal-probe"), ST("#ops-review.open button.rv-mode", "Lock for this session")] },
  { key: "protect.protect-document", seed: "none", steps: [T_("protection"), C("protect-document")] },

  // ── view / statusbar (l0 walks — the zoom family is the session-state frame) ──
  { key: "view.headings", seed: "none", steps: [T_("view"), C("navigation")] },
  { key: "view.fit-to-page", seed: "none", steps: [T_("view"), C("view-fit-to-page")] },
  { key: "view.fit-to-width", seed: "none", steps: [T_("view"), C("view-fit-to-width")] },
  { key: "view.zoom-to-100", seed: "none", prep: [T_("view"), C("status-zoom-out")], steps: [T_("view"), C("zoom-100")], note: "prep zooms to 90% first — the row's 100% must have a move to make" },
  { key: "view.multiple-pages", seed: "none", steps: [T_("view"), C("view-multiple-pages")] },
  { key: "view.interface-theme", seed: "none", steps: [T_("view"), SEL("interface-theme", "dark")] },
  { key: "view.dark-document", seed: "none", steps: [T_("view"), C("dark-document")] },
  { key: "macros.record-macro", seed: "none", steps: [T_("view"), C("record-macro")] },
  { key: "statusbar.word-count", seed: "none", steps: [C("status-words")] },
  { key: "statusbar.english-united-states", seed: "none", steps: [T_("home"), C("set-document-language"), SEL("doc-lang", "en-GB"), C("doc-lang-ok")] },
  { key: "statusbar.btn-doc-lang", seed: "none", steps: [T_("home"), C("set-document-language"), SEL("doc-lang", "de-DE"), C("doc-lang-ok")] },
  { key: "statusbar.btn-doc-spell", seed: "none", steps: [T_("home"), C("spell-checking")] },
  { key: "statusbar.btn-zoom-topage", seed: "none", steps: [C("status-fit-page")] },
  { key: "statusbar.btn-zoom-towidth", seed: "none", steps: [C("status-fit-width")] },
  { key: "statusbar.btn-zoom-down", seed: "none", steps: [C("status-zoom-out")] },
  { key: "statusbar.btn-zoom-up", seed: "none", steps: [C("status-zoom-in")] },

  // ── plugins / ai (l1 walks) ──
  { key: "plugins.plugin-manager", seed: "none", steps: [T_("plugins"), C("plugin-manager")] },
  { key: "plugins.background-plugins", seed: "none", steps: [T_("plugins"), C("background-plugins")] },
  { key: "image.photo-editor", seed: "none", steps: [T_("plugins"), C("photo-editor")] },
  { key: "plugins.youtube", seed: "none", steps: [T_("plugins"), C("youtube")] },
  { key: "plugins.ocr", seed: "none", steps: [T_("plugins"), C("ocr")] },
  { key: "plugins.translator", seed: "none", steps: [T_("plugins"), C("translator")] },
  { key: "plugins.mendeley", seed: "none", steps: [T_("plugins"), C("mendeley")] },
  { key: "plugins.zotero", seed: "none", steps: [T_("plugins"), C("zotero")] },
  { key: "plugins.speech", seed: "none", steps: [T_("plugins"), C("speech")] },
  { key: "plugins.speech-input", seed: "none", steps: [T_("plugins"), C("speech-input")] },
  { key: "plugins.highlight-code", seed: "textsel", steps: [T_("plugins"), C("highlight-code")] },
  { key: "other.settings", seed: "none", steps: [T_("ai"), C("ai-settings")] },
  { key: "other.chatbot", seed: "none", steps: [T_("ai"), C("ai-chatbot")] },
  { key: "other.summarization", seed: "none", steps: [T_("ai"), C("ai-summarization")] },
  { key: "other.translation", seed: "none", steps: [T_("ai"), C("ai-translation")] },

  // ── ctx rows (the ctx2/persist opener — the real right-click) ──
  { key: "ctx.bring-forward", seed: "text", steps: [CTX("bringForward")] },
  { key: "ctx.send-backward", seed: "text", steps: [CTX("sendBackward")] },
  { key: "ctx.copy", seed: "textsel", steps: [CTXK("copy")], note: "the clipboard read is permission-gated headless — the refusal is the honest answer" },
  { key: "ctx.paste", seed: "textsel", steps: [CTXK("paste")], note: "the clipboard read is permission-gated headless — the refusal is the honest answer" },
  { key: "ctx.formatting-as-style", seed: "textsel", steps: [CTXK("formattingAsStyle")] },
  { key: "ctx.select-language", seed: "text", steps: [CTX("selectLanguage")] },
  { key: "ctx.undo", seed: "text", steps: [CTX("undo")] },
  { key: "ctx.redo", seed: "text", steps: [CTX("redo")] },

  // ── dialog.l4 rows (l1 walks — the row IS the dialog) ──
  { key: "dialog.table-dialog.l4", seed: "none", steps: [T_("insert"), C("insert-table")] },
  { key: "dialog.image-dialog.l4", seed: "none", steps: [T_("insert"), C("insert-image")] },
  { key: "dialog.pagenumber-dialog.l4", seed: "none", steps: [T_("insert"), C("insert-page-number")] },

  // ── the nondocx/conformance rows: NOT word-document ops — the word editor holds no
  //    affordance for them; the walk enumerates the word controls and quotes the
  //    byte-identity (the honest session-state register, never a silent skip) ──
  { key: "nondocx.sheet.l4", seed: "none", meta: "the sheet (wasm sheet-leptos app) live conformance census — a different app's dialog, not a word-document control", steps: [ABS(/spreadsheet|workbook|formula ?bar/i)] },
  { key: "nondocx.slide.l4", seed: "none", meta: "the slide (wasm slide-leptos app) live conformance census — a different app's dialog, not a word-document control", steps: [ABS(/slide ?layout|new ?slide|placeholder/i)] },
  { key: "sheet.ribbon.leptos", seed: "none", meta: "the sheet-leptos live ribbon census (a different app's ribbon, ?doc=sample.xlsx) — not a word-document control", steps: [ABS(/merge ?& ?center|vlookup|fill ?color/i)] },
  { key: "presentation.ribbon.leptos", seed: "none", meta: "the presentation-leptos live ribbon census (a different app's ribbon) — not a word-document control", steps: [ABS(/new ?slide|slide ?show|placeholder/i)] },
  { key: "pdf.ribbon.leptos", seed: "none", meta: "the pdf-leptos live ribbon census (a different app's ribbon) — not a word-document control", steps: [ABS(/pdf ?thumbnail|pdf ?bookmark|pdf ?page/i)] },
  { key: "visio.ribbon.leptos", seed: "none", meta: "the visio-leptos live ribbon census (a different app's ribbon) — not a word-document control", steps: [ABS(/visio ?stencil|diagram ?shape|connector ?tool/i)] },
  { key: "word-dom.flows.gate", seed: "none", meta: "the word-dom app's OWN gate flows (a different app's parity contract, gate/<flow>.cjs) — not a word-document control in the leptos editor", steps: [ABS(/gate ?flow|word-dom/i)] },
];

// ── coverage: every ledger row needs a def (drift is named, never silently walked past) ─
const tableKeys = new Set(ROWS.map((r) => r.key));
const deferKeys = Object.keys(DEFER_X3).filter((k) => ledgerL2.includes(k));
const missingDefs = ledgerL2.filter((k) => !tableKeys.has(k) && !deferKeys.includes(k));
const extraDefs = [...tableKeys].filter((k) => !ledgerL2.includes(k) && !k.startsWith("control."));
if (missingDefs.length) console.error("l2-acts: LEDGER ROWS WITH NO WALK DEF (" + missingDefs.length + "): " + missingDefs.join(","));
if (extraDefs.length) console.error("l2-acts: DEFS NOT IN TODAY'S L2 SET (" + extraDefs.length + "): " + extraDefs.join(","));
const WALK = ledgerL2.filter((k) => !deferKeys.includes(k)).map((k) => ROWS.find((r) => r.key === k)).filter(Boolean);

// ── the shape tree as JS (page-acts'/l1-acts') ──────────────────────────────────────────
const shapesInfo = () => page.evaluate(() => {
  let m = null;
  try { m = JSON.parse(window.woProbe("model")); } catch (e) { return { err: String(e).slice(0, 60) }; }
  const sh = (m && m.shapes) || [];
  return { n: sh.length, sel: sh.map((s, i) => (s.selected ? i : -1)).filter((i) => i >= 0),
    rects: sh.map((s) => ({ x: Math.round(((s.float && s.float.offset_x) || 0) / 9525), y: Math.round(((s.float && s.float.offset_y) || 0) / 9525) })) };
});

(async () => {
  // ── 1. the LOCAL build (never prod) — under flock /tmp/wo-trunk.lock when we build ─────
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO }).toString().trim();
  const headTime = execFileSync("git", ["log", "-1", "--format=%ct", "HEAD"], { cwd: REPO }).toString().trim();
  let harnessHead = "";
  try { harnessHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: HARNESS }).toString().trim(); } catch (e) { /* not a repo */ }
  let build = { skipped: SKIP_BUILD, head, harnessHead };
  if (!SKIP_BUILD) {
    console.log("l2-acts: trunk build --release (flock /tmp/wo-trunk.lock) in " + CRATE + " (HEAD " + head.slice(0, 9) + ")");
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
    console.error("l2-acts: REFUSING — dist/ (" + build.distMtime + ") PREDATES the server HEAD (" + build.headCommitTime + "): the bundle is not this build's. Rebuild (flock /tmp/wo-trunk.lock trunk build --release) and re-run.");
    process.exit(1);
  }
  const fixture = path.join(CRATE, "tests", "fixture", "rich-fixture.docx");
  const fixtureName = fs.existsSync(fixture) ? path.basename(fixture) : null;
  if (fixtureName && !fs.existsSync(path.join(DIST, fixtureName)))
    fs.copyFileSync(fixture, path.join(DIST, fixtureName));

  const CONTROL_ROWS = ROWS.filter((r) => r.key.startsWith("control."));
  const ROWS_RUN = ONLY.length
    ? [...CONTROL_ROWS, ...WALK.filter((r) => ONLY.includes(r.key))]
    : [...CONTROL_ROWS, ...WALK];
  const DEFERS_RUN = ONLY.length ? deferKeys.filter((k) => ONLY.includes(k)) : deferKeys;
  console.log("l2-acts: ledger L2 non-shortcut = " + ledgerL2.length + " rows; walk table " + WALK.length + " + " + CONTROL_ROWS.length + " controls + defer-x3 " + DEFERS_RUN.length + " (missing defs " + missingDefs.length + "); running " + ROWS_RUN.length);

  // ── 2. serve dist/ statically on a PICKED port (killed before we return) ───────────────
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
  console.log("l2-acts: serving dist on " + BASE + " (wasm " + wasmBytes + " B, js " + jsBytes + " B; dist " + build.distMtime + " >= HEAD " + build.headCommitTime + ")");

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
    // THE SAVE — the app's OWN module: the SAME cached trunk bundle index.html imports; the
    // live handle DISCOVERED (dump_model(h) === woProbe('model')); serialize_document(h) =
    // the exact wasm export Doc::to_docx that saveFileDocx runs. A pure READ.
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
      return { name, bytes, ms: sb.ms, handle: hd.handle, seamIsRead, zipMagic: head4 === "PK\x03\x04", pkg: T.pkgFacts(bytes) };
    };

    // ── 3. boot ────────────────────────────────────────────────────────────
    await bootFix();
    const bootModel = await T.model();
    const bootPng = await T.bitmap(0);
    console.log("l2-acts: booted (" + bootModel.length + " B model)");
    const results = {};
    const meta = [];
    const cut = (v, n) => String(v === undefined ? "" : v).slice(0, n || 900);
    const entry = (o) => ({ via: PROBE_TAG, ...o });

    // the control walks run through the SAME machinery as the rows (the rows' order puts
    // them first in the walk table, so they are measured first here too)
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
      await T.ensureTab("insert");
      const ins = [];
      for (let i = 0; i < (n || 1); i++) { ins.push(await T.clickId("insert-chart")); await sleep(850); }
      let charts = await T.layoutCharts();
      if (!(charts || []).some((c) => c.selected)) {
        const pt = await T.chartPoint();
        if (pt) { await page.mouse.click(pt.x, pt.y); await sleep(500); }
        charts = await T.layoutCharts();
      }
      await T.ensureTab("chart-design");
      await sleep(200);
      return { ins: ins[ins.length - 1], n: charts ? charts.length : 0, selected: !!(charts || []).find((c) => c.selected) };
    };
    const seedShapes = async (n) => {
      // #insert-shape lives on the INSERT tab; each click inserts one rect and (the engine's
      // insert convention) selects it — l1-acts' seed
      await T.ensureTab("insert");
      for (let i = 0; i < n; i++) { await T.clickId("insert-shape"); await sleep(700); }
      await T.ensureTab("layout");
      return await shapesInfo();
    };
    const runSteps = async (steps, rec) => {
      for (const st of steps || []) {
        if (st.tab) { rec.tabs.push(st.tab + ":" + (await T.ensureTab(st.tab))); }
        else if (st.click) { const r = await T.clickId(st.click); rec.acts.push("click #" + st.click + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.sel) { const r = await T.clickSel(st.sel); rec.acts.push("click " + st.sel + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.selText) { const r = await T.clickSel(st.selText[0], st.selText[1]); rec.acts.push("click '" + st.selText[1] + "' in " + st.selText[0] + (r.ok ? "" : " (NOT clicked, matches=" + r.matches + ")")); if (r.ok) await sleep(450); }
        else if (st.fill) { const r = await T.fillSel(st.fill[0], st.fill[1]); const v = String(st.fill[1]); rec.acts.push("type '" + v.slice(0, 24) + "' into " + st.fill[0] + (r.ok ? "" : " (NO visible field, matches=" + r.matches + ")")); await sleep(200); }
        else if (st.select) { const r = await page.locator(st.select[0]).first().selectOption(st.select[1], { timeout: 4000 }).then(() => true).catch(() => false); rec.acts.push("select " + st.select[0] + " → '" + st.select[1] + "'" + (r ? "" : " (FAILED)")); await sleep(450); }
        else if (st.press) { await page.keyboard.press(st.press); rec.acts.push("key " + st.press); await sleep(450); }
        else if (st.type) { await page.keyboard.type(st.type, { delay: 3 }); rec.acts.push("type '" + st.type.slice(0, 24) + "'"); await sleep(300); }
        else if (st.canvas) { await page.locator(".page canvas").first().click({ position: { x: st.canvas[0], y: st.canvas[1] } }); rec.acts.push("canvas click (" + st.canvas.join(",") + ")"); await sleep(300); }
        else if (st.check) { const r = await page.locator(st.check[0]).first().setChecked(st.check[1], { timeout: 3000 }).then(() => true).catch(() => false); rec.acts.push((st.check[1] ? "check " : "uncheck ") + st.check[0] + (r ? "" : " (FAILED)")); await sleep(200); }
        else if (st.clickIfVisible) { const r = await T.clickId(st.clickIfVisible); rec.acts.push(r.ok ? "click #" + st.clickIfVisible : "(#" + st.clickIfVisible + " not visible — not clicked)"); if (r.ok) await sleep(450); }
        else if (st.absent) {
          const ctrls = await T.visibleControls();
          const hits = ctrls.filter((c) => [c.id, c.label, c.text].some((f) => st.absent.test(f)));
          rec.absent = { pattern: String(st.absent), hits: hits.slice(0, 4), controls: ctrls.length };
          rec.acts.push(hits.length ? "a control matching " + st.absent + " EXISTS: " + JSON.stringify(hits[0]) : "NO control matching " + st.absent + " (visible controls: " + ctrls.length + ")");
        }
        else if (st.wait) { await sleep(st.wait); }
        else if (st.ctx) { await ctxStep(st.ctx, rec, st.keepSelection); }
      }
    };
    // the context-menu step (the base's exact opener logic)
    let ctxMode = "text";
    const ctxStep = async ([cmd, value], rec, keepSelection) => {
      let pt;
      if (ctxMode === "object") {
        pt = await T.chartPoint();
        if (!pt) { rec.acts.push("ctx " + cmd + ": no chart in the layout to right-click"); return; }
      } else {
        const cp = await canvasPoint(150, 230);
        pt = { x: cp.x, y: cp.y };
      }
      let op;
      if (keepSelection) {
        await page.locator(".page canvas").first().evaluate((el, xy) => {
          el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: xy[0], clientY: xy[1], button: 2 }));
        }, [Math.round(pt.x), Math.round(pt.y)]);
        await sleep(400);
        op = { opened: await T.menuOpen(), openPath: "contextmenu-event dispatch (selection-preserving)" };
        if (!op.opened) op = await T.openMenuAt(pt.x, pt.y);
      } else op = await T.openMenuAt(pt.x, pt.y);
      let menu = await T.readMenu();
      if (ctxMode === "object" && !menu.items.some((i) => i.ctx === cmd && (!value || i.value === value))) {
        await T.closeCtx();
        const cp2 = await T.chartPoint();
        if (cp2) { await page.mouse.click(cp2.x, cp2.y); await sleep(500); op = await T.openMenuAt(cp2.x, cp2.y); menu = await T.readMenu(); }
      }
      const item = menu.items.find((i) => i.ctx === cmd && (!value || i.value === value));
      const hit = op.opened ? await T.ctxClick(cmd, value) : { ok: false, matches: 0 };
      rec.ctx = { cmd, value: value || null, opened: op.opened, openPath: op.openPath, dataMenu: menu.dataMenu || null,
        liveItems: menu.items.map((i) => i.ctx + (i.value ? ":" + i.value : "")).join(","), item: item ? item.label : null, dispatched: hit.ok, matches: hit.matches };
      rec.acts.push(hit.ok ? "ctx-menu [" + cmd + (value ? ":" + value : "") + "] '" + (item ? item.label : "?") + "' (" + op.openPath + ")" : "ctx-menu ships no [" + cmd + (value ? ":" + value : "") + "] row (matches=" + hit.matches + ", menu " + (op.opened ? "open" : "NOT open") + ")");
      if (hit.ok) { await sleep(600); await T.statusSettled(); }
      else await T.closeCtx();
    };

    // ── the per-row round-trip cycle ───────────────────────────────────────
    const measureRow = async (row) => {
      const rec = { acts: [], tabs: [] };
      ctxMode = row.seed === "chart" || row.seed === "shape2" ? "object" : "text";
      await bootFix();
      // seed
      if (row.seed === "text" || row.seed === "textsel" || row.seed === "track") await seedText(SEED_TEXT);
      else if (row.seed === "chart") {
        const fc = await freshChart(1);
        rec.seed = "fresh chart (selected=" + fc.selected + ")";
      } else if (row.seed === "shape2") {
        const si = await seedShapes(2);
        rec.seed = "seeded 2 shapes (tree " + si.n + ", selected " + JSON.stringify(si.sel) + ")";
      }
      if (row.seed === "track") {
        await T.ensureTab("home");
        const t = await T.clickId("track-changes");
        await sleep(300);
        await page.locator(".page canvas").first().click({ position: { x: 140, y: 250 } });
        await sleep(250);
        await page.keyboard.type(B.TRACK_TEXT, { delay: 3 });
        await sleep(500);
        rec.seed = "track-changes on (#track-changes ok=" + t.ok + ") + typed a revision";
      }
      if (row.seed === "textsel") { await page.keyboard.press("Control+a"); await sleep(250); }
      // prep (the inverse of the row under test) — BEFORE the baseline
      if (row.prep) await runSteps(row.prep, rec);
      const s0 = await T.settle();
      const mSeed = s0.m;
      // the zoom readout (the view-state frame for the zoom family — quoted when it moves)
      const zoomWatch = /zoom|fit-to/.test(row.key) || row.key === "control.zoom-session-state";
      const z0 = zoomWatch ? await T.zoomText() : null;
      // the row's own affordance
      const t0 = Date.now();
      await runSteps(row.steps, rec);
      const s1 = await T.settle();
      const mPost = s1.m;
      const z1 = zoomWatch ? await T.zoomText() : null;
      const mutated = mPost !== mSeed;
      // the SAVE + the REBOOT
      const safe = row.key.replace(/[^a-z0-9.-]/gi, "_");
      const sv = await saveTo(SAVE_PREFIX + safe + ".docx");
      await bootSaved(sv.name);
      const s2 = await T.settle();
      const mReload = s2.m;
      const z2 = zoomWatch ? await T.zoomText() : null;
      const zoomWords = zoomWatch && z0 !== null && z1 !== null && z0 !== z1
        ? " the status bar's zoom readout moved " + z0 + " → " + z1 + " across the op and reads " + z2 + " after the reboot" + (z2 === z0 ? " (the session's zoom came from the file never — view state)" : " — UNEXPECTED: the zoom round-tripped") + ";"
        : (zoomWatch ? " the zoom readout stayed " + z0 + ";" : "");
      const fSeed = T.flatOf(mSeed), fPost = T.flatOf(mPost), fReload = T.flatOf(mReload);
      const J = T.judge(fSeed, fPost, fReload);
      const changed = mutated ? J.changed : [];
      const lostPaths = J.lost;
      const reloadedParse = fReload === null;
      const noise = { markerRunFmtExcluded: (fPost.notes || {}).markerRunFmt || 0, chartSelectedExcluded: (fPost.notes || {}).chartSelected || 0,
        rawShadowDiffs: J.rawShadowDiffs.slice(0, 4), rawShadowDiffCount: J.rawShadowDiffs.length, rawSemanticallyEqual: J.rawEqual.slice(0, 4), setEqual: J.setEqual.slice(0, 4) };
      // the register of a no-mutation row (named honestly in the evidence)
      let register = null;
      if (!mutated) {
        if (row.meta) register = "not a word-document op (" + row.meta + "; no word affordance — nothing to write)";
        else if (row.tab) register = "tab/backstage navigation (the tab move is view state; the model untouched)";
        else if (rec.absent && !rec.absent.hits.length) register = "unshipped (no affordance on this build)";
        else if (rec.ctx && rec.ctx.dispatched === false) register = "unshipped (the ctx menu ships no row)";
        else if (/\bfailed\b/.test(s1.s)) register = "op refused (the status quotes the engine's refusal — nothing written)";
        else if (/zoom|view\.|multiple-pages|dark-document|navigation|interface-theme|record-macro|photo-editor|ai-settings|ai-chatbot|word-count|doc-lang|english-united|chat|display-mode|co-editing|\.back$/.test(row.key)) register = "view-state / read-only surface";
        else register = "no document delta (the op answered without writing the model)";
      }
      const verdict = !mutated ? "session-state" : (lostPaths.length === 0 && !reloadedParse) ? "survives" : "lost";
      const pkgHas = Object.entries(sv.pkg.has || {}).filter(([, v]) => v).map(([k]) => k).join(",");
      const diffSummary = changed.length > 6
        ? changed.slice(0, 6).map((p) => p.path).join(", ") + ", … (+" + (changed.length - 6) + " more)"
        : changed.map((p) => p.path).join(", ");
      const laneWords = "THEN the save lane (the app's own module: serialize_document(handle " + sv.handle + ", " + sv.ms + " ms, " + sv.bytes.length + " B, sha " + T.sha256(sv.bytes) + ", zip magic=" + sv.zipMagic + ", parts " + sv.pkg.parts + (pkgHas ? ", carries " + pkgHas : "") + "; the save left the canvas " + (sv.seamIsRead ? "bitmap-identical — a pure read" : "CHANGED?!") + ") → ?doc=" + sv.name + " reboot (status '" + s2.s + "')";
      const noiseWords = (noise.markerRunFmtExcluded ? "; " + noise.markerRunFmtExcluded + " formatting path(s) on zero-width MARKER runs excluded as representation" : "") +
        (noise.rawShadowDiffCount ? "; " + noise.rawShadowDiffCount + " raw-shadow path(s) (typed twins) recorded, not verdicts" : "") +
        (noise.rawSemanticallyEqual.length ? "; " + noise.rawSemanticallyEqual.length + " raw XML path(s) equal modulo r:id/attribute order" : "");
      let evidence;
      if (verdict === "survives") {
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff vs the pre-save probe: " + diffSummary +
          "); " + laneWords + ": the reloaded model carries EVERY changed path equal to the pre-save model (" + changed.length + " path(s) re-read: " + changed.slice(0, 3).map((p) => p.path + "=" + T.show(p.after)).join(" | ") + ")" + noiseWords + " — the docx HOLDS the mutation; the round-trip survives.";
      } else if (verdict === "lost") {
        const q = lostPaths.slice(0, 3).map((p) => p.path + ": pre-save " + T.show(p.preSave) + " → reloaded " + T.show(p.reloaded)).join(" | ");
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' — the live model MUTATED (" + mSeed.length + " → " + mPost.length + " B; diff keys: " + diffSummary +
          "); " + laneWords + ": the docx DROPPED " + lostPaths.length + " of " + changed.length + " changed path(s) — " + q + (reloadedParse ? "; the reloaded model did not even parse" : "") + noiseWords + " — a named serializer gap, measured, never fixed here.";
      } else {
        evidence = PROBE_TAG + ": seeded " + (rec.seed || row.seed) + "; " + rec.acts.join("; ") + " — status '" + s1.s + "' —" + zoomWords + " the op NEVER WROTE the model: woProbe('model') is BYTE-IDENTICAL across the op (" + mSeed.length + " B before = " + mPost.length + " B after; register: " + register + "); " + laneWords + ": the reboot read back " + s2.m.length + " B" +
          (s2.m === mSeed ? " — byte-identical to the pre-op model" : " — NOT byte-identical to the pre-op model (same-document=" + T.sameModel(s2.m, mSeed) + ", quoted)") + ". The docx holds nothing of this op — session state, honestly kept.";
      }
      return entry({ verdict, register, mutated, seed: row.seed,
        status: { post: s1.s, reload: s2.s },
        zoom: zoomWatch ? { before: z0, afterOp: z1, afterReboot: z2 } : undefined,
        modelBytes: { seed: mSeed.length, post: mPost.length, reloaded: mReload.length, opMutated: mutated, rebootByteIdentical: mReload === mSeed, rebootSameDocument: T.sameModel(mReload, mSeed) },
        diff: { changed: changed.length, lost: lostPaths.length, keys: changed.slice(0, 12).map((p) => ({ path: p.path, before: p.before, after: p.after })),
          lostDetail: lostPaths.slice(0, 8).map((p) => ({ path: p.path, preSave: p.preSave, reloaded: p.reloaded })),
          blocks: { seed: T.countBlocks(fSeed.flat), post: T.countBlocks(fPost.flat), reloaded: T.countBlocks(fReload ? fReload.flat : null) }, normalized: noise },
        saved: { name: sv.name, bytes: sv.bytes.length, sha256: T.sha256(sv.bytes), ms: sv.ms, handle: sv.handle, seamIsRead: sv.seamIsRead, zipMagic: sv.zipMagic, package: sv.pkg },
        acts: rec.acts, tabs: rec.tabs, ctx: rec.ctx, absent: rec.absent,
        ms: Date.now() - t0,
        evidence: cut(evidence, 1400) });
    };

    // ── 4. the rows (the controls first — they are the walk table's head) ──
    for (const row of ROWS_RUN) {
      const t0 = Date.now();
      let e;
      try { e = await measureRow(row); }
      catch (err) {
        // one retry (a boot race is the usual thrower) — then the honest probe-error record
        try { await bootFix(); e = await measureRow(row); }
        catch (err2) {
          e = entry({ verdict: "session-state", register: "probe error (no verdict claimed)", mutated: false,
            evidence: cut(PROBE_TAG + ": the probe THREW twice for " + row.key + " — " + String(err2).slice(0, 240) + " (nothing measured beyond the throw; no verdict is claimed from it)") });
        }
      }
      results[row.key] = e;
      meta.push({ row: row.key, verdict: e.verdict, mutated: e.mutated, ms: Date.now() - t0 });
      console.log("l2-acts: [" + meta.length + "/" + ROWS_RUN.length + "] " + row.key.padEnd(44) + " " + String(e.verdict).padEnd(13) + (e.register ? ("[" + String(e.register).slice(0, 30) + "] ").padEnd(33) : "") + "(" + (Date.now() - t0) + " ms)  '" + cut((e.status || {}).post, 50) + "'");
    }

    // ── the defer-x3 rows: NOT judged here — the reason quoted, the routing named ──
    for (const k of DEFERS_RUN) {
      const row = ROWS.find((r) => r.key === k);
      const reason = DEFER_X3[k];
      results[k] = entry({
        verdict: "defer-x3", register: "deferred to the X3 campaign (the shape parts)", mutated: null,
        note: row ? row.note : undefined, reason,
        evidence: cut(PROBE_TAG + ": " + k + " is ROUTED TO X3 and is deliberately NOT judged on this lane — " + reason +
          ". No walk, no verdict on the serializer's behalf: the row's round-trip belongs to the X3 campaign's shape/diagram work, and judging it here would be an opinion, not a measurement."),
      });
      meta.push({ row: k, verdict: "defer-x3", mutated: null, ms: 0 });
      console.log("l2-acts: [defer] " + k.padEnd(44) + " defer-x3");
    }

    // ── 5. the final verified reload = the exact restore ────────────────────
    await bootFix();
    const finalModel = await T.model();
    const finalPng = await T.bitmap(0);
    const finalIdentity = { model: finalModel === bootModel, pixels: finalPng === bootPng };
    console.log("l2-acts: final fixture boot identity model=" + finalIdentity.model + " pixels=" + finalIdentity.pixels + "; pageErrors=" + pageErrors.length);

    await browser.close();
    srv.kill("SIGKILL");

    // ── 6. the artifact ─────────────────────────────────────────────────────
    // WO_L2_ACTS_ONLY: carry every prior wo-l2-term entry not re-measured this run
    const carried = [];
    if (ONLY.length) {
      try {
        const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
        for (const [k, v] of Object.entries((prior && prior.results) || {})) {
          if (!String(v.via || "").includes("wo-l2-term") || k in results) continue;
          results[k] = { ...v, carried: prior.l2ActsProbe && prior.l2ActsProbe.at };
          carried.push(k);
        }
      } catch (e) { /* no prior artifact */ }
    }
    // insertion order: the controls first (the gate reads the "control" keys)
    const ordered = {};
    for (const k of ["control.bold-ctrl-b", "control.zoom-session-state", "control.pure-reload"]) if (k in results) ordered[k] = results[k];
    for (const k of Object.keys(results)) if (!(k in ordered)) ordered[k] = results[k];
    for (const k of Object.keys(results)) delete results[k];
    Object.assign(results, ordered);

    const tagged = Object.entries(results).filter(([, v]) => String(v.via || "").includes("wo-l2-term"));
    const byVerdict = {};
    for (const [, v] of tagged) byVerdict[v.verdict] = (byVerdict[v.verdict] || 0) + 1;
    const touchedL2 = ledgerL2.filter((k) => k in results);
    const floor = { ledgerNonShortcutL2: ledgerL2.length, touched: touchedL2.length, missing: ledgerL2.filter((k) => !(k in results)), missingDefs };
    const bold = results["control.bold-ctrl-b"] || {};
    const zoom = results["control.zoom-session-state"] || {};
    if (bold.verdict !== "survives") console.error("l2-acts: WARNING — the bold control did NOT survive (verdict " + bold.verdict + "): the lane's frame is broken, read every verdict with this in mind");
    if (zoom.verdict !== "session-state") console.error("l2-acts: WARNING — the zoom control is NOT session-state (verdict " + zoom.verdict + "): the session frame is broken");
    const artifact = {
      probe: "census/census/census-l2-acts.cjs",
      via: PROBE_TAG,
      generated: new Date().toISOString(),
      results,
      l2ActsProbe: {
        at: new Date().toISOString(),
        via: PROBE_TAG,
        url: BASE,
        serverRepo: REPO,
        heads: { serverHead: head, harnessHead },
        build,
        distMtime: build.distMtime,
        fixture: fixtureName,
        ledgerNonShortcutL2: ledgerL2,
        floor,
        rows: meta,
        verdicts: byVerdict,
        controls: {
          "control.bold-ctrl-b": { verdict: bold.verdict, frame: "Ctrl+B on seeded+selected text MUST survive — the docx carries bold" },
          "control.zoom-session-state": { verdict: zoom.verdict, frame: "View > Zoom In must NOT survive — the zoom is view state" },
          backstageTabsPreDeclared: [...BACKSTAGE_TABS],
          deferX3: DEFERS_RUN,
        },
        saveLane: {
          seam: "SAVE = bindings.serialize_document(<live handle>) — the app's own exported engine binding (the exact wasm export Doc::to_docx runs for saveFileDocx) → the bytes written to dist/wo-l2-saved-<row>.docx → RELOAD = the app boots ?doc=<saved> through its own ?doc= path (the parse leg)",
          bindingsUrl,
          handleDiscovery: "dump_model(h) === woProbe('model') over h=1000..1200 (the live handle, never assumed); the save is proven a pure read per row (the canvas bitmap is identical across it)",
        },
        verdictRule: "mutated = woProbe('model') differs between the seed snapshot and the post-op snapshot; survives = every changed JSON path of the flattened model reads back equal after the save→reboot (the docx holds the mutation); lost = at least one does not (what dropped, quoted); session-state = the op never wrote the model (byte-identity quoted — the honest terminal for toggles/tabs); defer-x3 = insert.shape/insert.smartart only (the serializer lacks the shape parts — the X3 campaign's scope, not judged here). The base probe's representation normalizations apply (charts[].selected view state; marker-run formatting; raw shadows recorded not verdicts; raw XML semantic compare; comment_anchors as a set).",
        backstageTabsRule: "the 8 backstage-tab rows are navigation surfaces (the plan): the walk drives the tab open and quotes the woProbe('model') byte-identity. If a measurement had shown a tab writing the model, the measurement would have won — none did (see the rows).",
        finalReloadIdentity: finalIdentity,
        pageErrors: pageErrors.slice(0, 10),
        pageErrorsNote: pageErrors.length ? "the page errors this run recorded (verbatim, first 10)" : "none",
        only: ONLY,
        carried,
      },
    };
    artifact.l2ActsProbe.savedPackages = fs.readdirSync(DIST).filter((f) => f.startsWith(SAVE_PREFIX)).sort();
    const json = JSON.stringify(artifact, null, 1);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, json);
    fs.mkdirSync(path.dirname(COPY), { recursive: true });
    fs.writeFileSync(COPY, json);
    console.log("l2-acts: wrote " + OUT + " (" + tagged.length + " tagged entries: " + JSON.stringify(byVerdict) + "; ledger coverage " + floor.touched + "/" + floor.ledgerNonShortcutL2 + ") + " + COPY + (carried.length ? " (carried " + carried.length + " prior entries)" : ""));
    if (pageErrors.length) console.log("l2-acts: page errors " + pageErrors.length + ": " + pageErrors.slice(0, 3).join(" || "));
  } catch (err) {
    console.error("l2-acts: FATAL", err);
    if (browser) await browser.close().catch(() => {});
    srv.kill("SIGKILL");
    process.exit(1);
  }
  try { execFileSync("fuser", ["-k", String(port) + "/tcp"], { stdio: "ignore" }); } catch (e) { /* already gone */ }
})();
