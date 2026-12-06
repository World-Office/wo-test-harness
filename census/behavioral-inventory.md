# Behavioral test inventory — WO editor

**HARN-001 deliverable (campaign `behavioral-hone`).** The single source of
truth for which *behavioral* test types the harness needs. Companion rows are
added as each type lands (HARN-002+); status flips are deliberate PRs in the
recapture-as-PR spirit — never silent.

## What "behavioral" means here

A test is **behavioral** when it drives a *live editor* with real user input
(key press, click, drag, paste) and **asserts the resulting document state,
chrome state, or rendered surface is correct** — not merely that a control
exists (structural census) or that *some* surface opened (interaction census).

The register's fidelity ladder tops out at **L4 = behavior/conversion matrix**
(`harness-graph/features.yaml`). This inventory is the decomposition of L4
into concrete test types. Rules inherited from the harness apply verbatim:
loud failure over silent stub, honest parity (`full/partial/missing`),
F-### register rows for promoted features, declared divergences never hidden.

## Inventory

| id | test type | input | asserted effect | existing harness piece | status |
|----|-----------|-------|-----------------|------------------------|--------|
| BEH-01 | Plain typing insertion | type text at caret | text inserted, caret advances, doc serialization updates | `ledger/beh-cohort2.test.mjs` (BEH-COHORT-2) | **done** (live input tier) — real trusted typing at a placed caret inserts mid-block text (`head|tail` → `head mid tail`), caret advances by the typed length (offset 0→2), `__WO_FLAT_HTML__` serialization updates, no block split |
| BEH-02 | Enter / paragraph break | `Enter` | new block; following text moves to it | `ledger/beh-cohort1.test.mjs` (BEH-COHORT-1) | **done** — live keypress probe: real `Enter` at caret → 1→2 / 2→3 blocks on serialized state (`__WO_FLAT_HTML__`), tail moved to the new block, text preserved |
| BEH-03 | Soft line break | `Shift+Enter` | `<br>` inserted; text stays on page (no overflow to next page); **no gray-background artifact** on the break (BHV-001/BHV-002 regression) | `server/.../documenteditor-wysiwyg/shift-enter-behavior.test.mjs` (BHV-001, merged) + `ledger/beh-cohort1.test.mjs` (BEH-COHORT-1) | **done** (live keypress tier) — static gate (BHV-001) + live `Shift+Enter` probe: ONE block with `<br>`, text preserved and ON a `.wo-page` sheet, no gray-void artifact; pixel/visual tier still open (BEH-19) |
| BEH-04 | Deletion keys | `Backspace`, `Delete`, `Ctrl+Backspace` (word), at block boundaries | correct unit removed; no block merge corruption | `ledger/beh-cohort1.test.mjs` (BEH-COHORT-1) | **done** — live keypress probe: Backspace-at-start and Delete-at-end merge blocks corruption-free (one block, no stray space), mid-block Backspace removes exactly one char, `Ctrl+Backspace` removes the whole preceding word (serialized state) |
| BEH-05 | Tab semantics | `Tab` in body vs in dialog/table | body: indent (or declared divergence); table: next cell; dialog: focus move | `ledger/beh-cohort2.test.mjs` (BEH-COHORT-2) | **done** (live input tier) — body Tab: **declared divergence recorded** — inserts a literal tab character (OO InsertTab parity via `execCommand("insertText","\\t")`), NOT a list indent (no `blockquote`/`li`/margin created); table Tab = MoveToNextCell (aaa→bbb→ccc; Tab in the last cell of the last row appends a fresh row, AddNewRow); dialog Tab = manual modal trap cycles focus inside the dialog (link-dialog: `link-url` → cancel button, focus never escapes, doc untouched) |
| BEH-06 | Selection | mouse drag, `Shift+Arrows`, `Ctrl+A`, triple-click | selection ranges correct across inline/block/table boundaries | `ledger/beh-cohort2.test.mjs` (BEH-COHORT-2) | **done** (live input tier) — real mouse drag selects across the `strong`→plain inline boundary ("Alpha beta gamma"); `Shift+ArrowRight`×3 extends exactly offsets 2..5 ("cde"); `Ctrl+A` covers blocks AND table cell text ("one two three cellx celly"); triple-click selects exactly the clicked paragraph (no bleed into the next) |
| BEH-07 | Clipboard | copy/cut/paste internal, paste plain-text, paste-special | clipboard round-trips; formatting applied/stripped per mode | `ledger/beh-cohort2.test.mjs` (BEH-COHORT-2) | **done** (live input tier) — internal `Ctrl+C`/`Ctrl+V` round-trips `<strong>` formatting into the target block and `Ctrl+X`/`Ctrl+V` moves text (clipboard payload verified via `navigator.clipboard.readText`); plain-text paste (text/plain-only clipboard) lands verbatim incl. `&` with ZERO elements introduced; paste-special `Ctrl+Shift+V` (PasteTextWithoutFormat) strips the rich markup — text only, no `<em>` in the doc |
| BEH-08 | Undo/redo | mutate (type, format, insert) then `Ctrl+Z` / `Ctrl+Y` | each mutation type reversible to exact prior state | `ledger/beh-cohort2.test.mjs` (BEH-COHORT-2) | **done** (live input tier) — history is captured per input event (per keystroke): 3×`Ctrl+Z` rewinds a 3-char insert to the EXACT prior serialized state (`__WO_FLAT_HTML__` string equality), `Ctrl+Y` re-applies the undone step exactly (byte-equal), and undo of a `Ctrl+B` format restores the exact pre-format serialization with the `<b>/<strong>` marker gone |
| BEH-09 | Find & replace | type in Find dialog, Replace / Replace All | matches highlighted; replacements land in doc state | `ledger/find-dialog-l4.*` (dialog opens + fields only) | partial — apply-effect unproven |
| BEH-10 | Autocorrect / autoformat | type `" "` after quote, `- ` + space, URL | declared substitutions fire (or loud no-op) | `ledger/beh-cohort2.test.mjs` (BEH-COHORT-2) | **done** (live input tier) — smart quotes FIRE (`"` typed after word+space → U+201C, straight quote never lands), dashes FIRE (`--`+space → U+2013 en dash via the replace-as-you-type table); bare URL = **loud no-op recorded** — no autolink/autoformat hook exists (engine: replace table + smart quotes + auto-lists only), the URL round-trips verbatim with zero `<a>` created (declared divergence) |
| BEH-11 | Ribbon command correctness | click bold / italic / align / list buttons | the **right** mutation lands (e.g. `<strong>` toggles), not just *an* effect | `fx-wo.cjs`, `fx-prod.cjs` (classify any observable effect; silent = fail) | partial — fx proves *an* effect, not the *correct* one |
| BEH-12 | Dialog apply | open dialog (`Ctrl+D`, paragraph, …), edit fields, OK | field values land in the document | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) + `ledger/*-dialog-l4.test.mjs` (open + field presence tier) | **done** (live apply tier) — link-dialog OK lands BOTH fields in serialization (`<a href="https://example.com/wo">Linked text</a>` inline in the original block); paragraph-settings OK (via ctx-menu route) lands the `ps-align` SELECT (`text-align:center`) and the `ps-first-line` NUMBER (`text-indent:24px`) on the caret paragraph; Cancel closes the dialog with the document byte-identical, zero anchors |
| BEH-13 | Shortcut key behavioral | press each combo from the OO shortcut table | bound feature actually fires | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) + `census-shortcuts.cjs` (STATIC handler-vs-table join) | **done** (live keypress tier) — 10 trusted combos measured: Ctrl+B/I bold/italicize exactly the selection (`<strong>/<em>`), Ctrl+Z/Y restore/re-apply byte-exact serialization, Ctrl+S fires the save POST with the serialized payload, Ctrl+H opens Find in the REPLACE field, Ctrl+K fires the link dialog, Ctrl+E centers the block, Ctrl+Shift+L makes a `<ul>`; **Ctrl+D = loud no-op recorded** (unbound in WO, browser-native territory; OO binds the paragraph dialog there) — measured gap, not skipped |
| BEH-14 | Context menu | right-click in body / table / image | menu opens; items act on the right target | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** — the custom `#ctx-menu` opens on right-click in body (Cut/Copy/Paste always visible, positioned at the click), the Bold row acts on the exact selection (`<strong>bold me</strong>`, one marker); the TABLE-cell menu reveals the `data-showif="table"` rows and Insert-row-below grows THAT table 2→3 rows (+2 cells); the IMAGE menu reveals `data-showif="image"` rows and EditAltText opens the image-alt dialog on the right-clicked img |
| BEH-16 | Ribbon keyboard navigation | `Tab`/arrows across ribbon tabs and controls | focus moves, tabs activate, controls reachable | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** (live keyboard tier, all trusted CDP keypresses) — Shift+Tab from the document reaches the strip (home tab at hop 63: the active page's ~45 controls + QAT + titlebar cluster precede it backwards — reachable but a long path); ArrowRight/Left move focus AND activate the tab (aria-selected + `.ribbon-page` switch, roving tabindex: the selected tab is the only tab stop); Home jumps to the first tab; Tab walks into the active page (bold control at hop 38) and Enter on it fires bold on the retained selection — RIB-002 is implemented at the measured ref |
| BEH-17 | Contextual tabs | select chart/table/image | contextual tab (chart-design, …) auto-shows; deselect hides | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** (live tier) — clicking a chart object (`img.vector-object[data-kind="chart"]`) auto-reveals AND activates the chart-design contextual tab (hidden→false, aria-selected, page switch, `contextual` accent class); clicking away hides it, clears selection and falls back to a normal tab — RIB-003 measured live. The implemented contextual surface is chart-design (+ header-footer); there is no table-design contextual tab |
| BEH-24 | Track changes flow | type with tracking on; accept/reject | insert/delete marked; accept/reject yields exact final state | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** — tracking toggled via the ribbon button (aria-pressed + `.track-on`, info dialog closed): typed inserts become PER-KEYSTROKE `<ins class="track-insert" data-author>` (adjacent same-author insertions are NOT merged — recorded), a deleted selection becomes `<del class="track-delete">` keeping its text in serialization; ACCEPT via the review panel leaves exactly `alpha XX gamma` (markers gone, beta applied as deleted), REJECT restores the BYTE-IDENTICAL pre-edit serialization (XX gone, beta back) |
| BEH-25 | Comments flow | add / reply / resolve / delete | comment store + UI agree; anchor survives edit | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** — add on a selection: `span.comment` with data-id/author/comment wraps exactly the selected word, lands in `__WO_FLAT_HTML__` AND the comments panel; REPLY lands in `data-replies` (JSON in serialization) and renders as a UI reply row; RESOLVE sets `data-resolved="1"` + the `.resolved` UI mark; DELETE unwraps the span with zero content loss; and the ANCHOR SURVIVES a later edit typed around it (same id, same wrap, same body) |
| BEH-15 | File menu / backstage actions | New, Open, Export, Print, History | real action (nav, download, panel) — not silent | `census-react.cjs`, `interact-oo.cjs` backstage (surface classification only) | partial — classification, no action assertion |
| BEH-16 | Ribbon keyboard navigation | `Tab`/arrows across ribbon tabs and controls | focus moves, tabs activate, controls reachable | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** (live keyboard tier, all trusted CDP keypresses) — Shift+Tab from the document reaches the strip (home tab at hop 63: the active page's ~45 controls + QAT + titlebar cluster precede it backwards — reachable but a long path); ArrowRight/Left move focus AND activate the tab (aria-selected + `.ribbon-page` switch, roving tabindex: the selected tab is the only tab stop); Home jumps to the first tab; Tab walks into the active page (bold control at hop 38) and Enter on it fires bold on the retained selection — RIB-002 is implemented at the measured ref |
| BEH-17 | Contextual tabs | select chart/table/image | contextual tab (chart-design, …) auto-shows; deselect hides | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** (live tier) — clicking a chart object (`img.vector-object[data-kind="chart"]`) auto-reveals AND activates the chart-design contextual tab (hidden→false, aria-selected, page switch, `contextual` accent class); clicking away hides it, clears selection and falls back to a normal tab — RIB-003 measured live. The implemented contextual surface is chart-design (+ header-footer); there is no table-design contextual tab |
| BEH-18 | Reflow on mutation | edit above a page boundary | pagination recomputes (`wo-page` sheets) | `ledger/beh-cohort2.test.mjs` (BEH-COHORT-2) | **done** (live input tier) — typing 432 chars above the page boundary triggers the MutationObserver → `scheduleReflow` (600ms debounce) → `paginateQuiet` chain: the sentinel block below the edit moved down 2038→2159px, sheet count stayed sound (≥ before), zero text stranded off-sheet. The stale "no reflow-on-mutation yet" README note and the "known engine gap" status above are superseded at the measured ref (`legacy/wysiwyg-python-editor@660dfd5a0`); the static-layout piece (`coverage-pagination.cjs`) remains as pre-edit coverage |
| BEH-19 | Post-edit visual regression | perform edits, screenshot | pixel gate stays within recorded baseline | `visual-wo.cjs` + `pixel-diff.py` + `visual-triage.py` | partial — pre-edit goldens only; no edit-then-capture flow |
| BEH-20 | Field update behavior | update TOC / page numbers | rendered fields reflect current doc | `fx-*.cjs` (TOC update has an effect signal) | partial — effect classified, correctness unproven |
| BEH-21 | Edit round-trip persistence | edit → save → boot fresh editor | mutation marker survives serialization (`html→docx→html`) | `ledger/ROUNDTRIP-GAPS.md` machinery (31 commands probed) | **exists** — extend with BEH-01..12 mutations |
| BEH-22 | Autosave / WOPI save | edit, wait autosave interval | CheckFileInfo/GetFile/PutFile chain fires; content lands | `coauth-sync-check.cjs`, `nonword-wopi.cjs` | partial — chain captured, content assertion thin |
| BEH-23 | Two-client coediting sync | client A edits; observe client B | mutation arrives within timeout, converges | `coauth-sync-check.cjs` | partial — single-session only today |
| BEH-24 | Track changes flow | type with tracking on; accept/reject | insert/delete marked; accept/reject yields exact final state | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** — tracking toggled via the ribbon button (aria-pressed + `.track-on`, info dialog closed): typed inserts become PER-KEYSTROKE `<ins class="track-insert" data-author>` (adjacent same-author insertions are NOT merged — recorded), a deleted selection becomes `<del class="track-delete">` keeping its text in serialization; ACCEPT via the review panel leaves exactly `alpha XX gamma` (markers gone, beta applied as deleted), REJECT restores the BYTE-IDENTICAL pre-edit serialization (XX gone, beta back) |
| BEH-25 | Comments flow | add / reply / resolve / delete | comment store + UI agree; anchor survives edit | `ledger/beh-cohort3.test.mjs` (BEH-COHORT-3) | **done** — add on a selection: `span.comment` with data-id/author/comment wraps exactly the selected word, lands in `__WO_FLAT_HTML__` AND the comments panel; REPLY lands in `data-replies` (JSON in serialization) and renders as a UI reply row; RESOLVE sets `data-resolved="1"` + the `.resolved` UI mark; DELETE unwraps the span with zero content loss; and the ANCHOR SURVIVES a later edit typed around it (same id, same wrap, same body) |
| BEH-26 | Sheet UI editing | type formula in a cell, commit | computed value + serialization correct | `ledger/beh-cohort4.test.mjs` (BEH-COHORT-4) + `sheet-oracle/` (engine-level oracle: cases.yaml → truth.json) | **done** (live UI tier on the wasm sheet editor) — real grid click selects a cell, the function-arguments host opens on THAT cell, the args are TYPED (trusted keystrokes) and committed: the engine announces the computed value (IF over B2=12 → 3; VLOOKUP `Pads` over A2:B6 → 7), the app's own SERIALIZED xlsx — captured byte-exactly from the real File>Save WOPI PUT against a stubbed docserver — carries the committed formula in the exact target cell (`<f>IF(B2>15,1,3)</f>` / `<f>VLOOKUP(Pads,A2:B6,2,FALSE)</f>`), and a reload from those saved bytes keeps the formula selectable in the cell; **recorded gap**: the serialized cached value `<v>` stores the formula text, not the computed number (the engine evaluates live, no recalc-on-serialize) |
| BEH-27 | Slide insert/edit | insert slide, textbox, picture | slide count / parts mutate correctly | `ledger/beh-cohort4.test.mjs` (BEH-COHORT-4, live wasm deck editor) + `census-react-slide.cjs` (structural) | **done** (live UI tier with 1 recorded gap) — addSlide moves the UI slide list AND the serialized pptx parts (`sldIdLst` 3→4 + a fresh `ppt/slides/slide4.xml` part); a typed-in TEXTBOX lands as `name="TextBox"` `p:sp` in the new slide's serialized part; insertShape + straight connector mutate the current slide part (`p:sp` + `p:cxnSp`) — **recorded gap**: picture insert is NOT implemented (the Insert tab offers textbox/shape/connector/chart only), measured as a loud absence, not skipped |
| BEH-28 | Diagram editor editing | shape insert/connect/move | vsdx parts mutate; reload preserves | `ledger/beh-cohort4.test.mjs` (BEH-COHORT-4, live wasm diagram editor) + `census-react-visio.cjs` (structural) | **done** (live UI tier) — page cleared, two shapes inserted (new ids reported), select-all → connect selected EXACTLY those 2 and the SERIALIZED vsdx carries the glued connector (`<Cell N="BeginShape"/N="EndShape">` on the inserted ids), the nudge MOVE lands in serialization (PinX/PinY of both selected shapes changed between the mid and final saves), and a RELOAD from the saved bytes preserves the census: the app boots the saved vsdx, select-all re-counts the same shapes, and a re-save re-serializes the connector cells |
| BEH-29 | OO behavioral reference | run identical input script in OO | capture OO's resulting doc state → committed golden; join WO vs OO per type | `ledger/beh29-oo-reference.test.mjs` + `ledger/beh29-oo-reference.json` (BEH29-REFERENCE); `census-oo*.cjs` / `interact-oo.cjs` remain click-level census | **done (word type, live OO tier)** — the identical input script (focus OnlyOffice's hidden input → trusted-keystroke type of a fixed sentinel at the caret → select-all → read the whole doc via `asc_GetSelectedText`) runs in the **real OnlyOffice Document Server** (onlyoffice/documentserver:latest 9.4.0 via the census rig, DS on :8099, probe starts its own loader/callback sink) and the resulting OO doc state is committed as the golden `ledger/beh29-oo-reference.json`: sentinel lands at doc start (`BEH-29 OO reference: Alpha beta gamma 42Welcome to World Office`, 65 chars, 1 paragraph), measured deterministically with no wall-clock/port stamp. The probe self-verifies on every gate: a drift from the committed OO state fails loudly (recapture-as-PR, never silent). The **join WO vs OO per type** is recorded in the same golden: word `oo=measured` (this probe) vs `wo=pending` (WO flat-HTML text tier runs in the WO editor rig, separate campaign); sheet/slide/diagram rows carry the WO side already measured by `beh-cohort4.test.mjs` while the OO-side sheet/presentation/visual sessions are honest `pending` rows, not silent skips |

## Layout / rendering bugs

User-visible rendering defects the behavioral types above must keep caught.
One entry per bug: expected, actual, severity, covering types, current state.
Status flips are deliberate PRs — never silent.

### LRB-01 — Shift+Enter drops text into the gray backdrop ("gray void")

- **Covering types:** BEH-03 (soft line break), BEH-18 (reflow on
  mutation), BEH-19 (post-edit visual regression)
- **Expected behavior:** `Shift+Enter` inserts a `<br>` **inside the same
  paragraph** (browser-native `insertLineBreak`, never hijacked by the
  editor keydown — the only Enter bindings are the Ctrl variants), and the
  new line lands **on a `.wo-page` sheet**. A paragraph that outgrows its
  sheet splits at a line boundary with widow/orphan control
  (`trySplitLines` → `.wo-cont` tail), and serialization folds the splits
  back so the saved flow keeps ONE paragraph with its `<br>`.
- **Actual behavior (bug):** Shift+Enter-broken text rendered **outside any
  page sheet — in the gray editor backdrop** (the gray-void bug class): the
  break landed off-page and/or carried a gray-background artifact; an
  emptied document could render zero sheets, so typing went straight into
  the gray void. Related persistence gap: the round-trip loses the break
  (`ledger/ROUNDTRIP-GAPS.md` — `shortcut.insertlinebreak`: "no marker
  contract").
- **Severity:** **high** — core editing key, user-visible data-placement
  defect (text visibly "falls off the page"); blocks Shift+Enter use in
  production docs.
- **Current state:** static gate merged in the server repo
  (`shift-enter-behavior.test.mjs`, BHV-001: pins native-insertLineBreak,
  MutationObserver→`scheduleReflow`→`paginateView`, line-boundary splits,
  empty-doc one-sheet guard, `flatHtml` `mergeSplits`). BHV-002 (editor
  fix) in flight; until it merges and a live keypress/pixel tier exists,
  BEH-03 stays `partial` — no silent promotion.
  **2026-12-04 update (BEH-COHORT-1):** the live keypress tier now exists
  (`ledger/beh-cohort1.test.mjs`): a real, trusted `Shift+Enter` at a mid-
  paragraph caret keeps the text in ONE paragraph with its `<br>` and ON a
  `.wo-page` sheet (zero off-sheet text nodes, zero bare text under
  `#editor`) against the preserved editor line
  (`legacy/wysiwyg-python-editor@660dfd5a0`) — the gray-void defect is not
  reproduced at that ref, so BEH-03 was flipped deliberately, not silently.
  Still open: the pixel/visual tier (BEH-19) and the round-trip marker
  contract (`shortcut.insertlinebreak` in `ledger/ROUNDTRIP-GAPS.md`).

## Cross-cutting conventions

- **Tiering** (same pyramid as `ai-contracts.py`): every type gets SPEC
  (register row, honest parity) → CONTRACT (protocol/shape pin) → TEST
  (live behavior). A type ships with its TEST tier or its register row says
  `partial` — no silent stubs.
- **Seed pattern**: BHV-001's jest test (`shift-enter-behavior.test.mjs`,
  Playwright-driven, `--testTimeout=30000`) is the reference implementation
  for BEH-01..BEH-12; FINAL-001 runs it as the suite entry point.
- **Divergences declared loudly**: where WO intentionally differs from OO
  (e.g. Tab semantics, BEH-05), record in the divergence register, never let
  the test quietly skip.
- **Goldens are committed and refreshed deliberately** — behavioral OO
  references (BEH-29) follow the same recapture-as-PR rule as `graph.json`.

## Campaign task mapping

| task | types |
|------|-------|
| BHV-001 / BHV-002 | BEH-03 (test + fix) |
| RIB-001 | BEH-11 surface (visual design prerequisite) |
| RIB-002 | BEH-16 |
| RIB-003 | BEH-17 |
| HARN-001 | this document |
| BEH-COHORT-1 | BEH-02, BEH-03, BEH-04 (live keypress tier, `ledger/beh-cohort1.test.mjs`) |
| BEH-COHORT-2 | BEH-01, BEH-05, BEH-06, BEH-07, BEH-08, BEH-10, BEH-18 (live input tier: typing, Tab, selection, clipboard, undo/redo, autocorrect, reflow; `ledger/beh-cohort2.test.mjs`) |
| BEH-COHORT-3 | BEH-12, BEH-13, BEH-14, BEH-16, BEH-17, BEH-24, BEH-25 (live input tier: dialog apply, shortcut keys, context menu, ribbon keyboard navigation, contextual tabs, track changes, comments; `ledger/beh-cohort3.test.mjs`) |
| BEH-COHORT-4 | BEH-26, BEH-27, BEH-28 (live UI tier on the WASM editors: sheet formula typing/commit, slide insert/textbox/shape parts, diagram insert/connect/move; assertions on each app's own serialized bytes captured from the real save PUT; `ledger/beh-cohort4.test.mjs`) |
| BEH29-REFERENCE | BEH-29 (OO behavioral reference: identical input script in the live OnlyOffice DS, committed golden of the resulting doc state, WO-vs-OO join per type; `ledger/beh29-oo-reference.test.mjs` + `ledger/beh29-oo-reference.json`) |
| HARN-002 | promote BEH-03 row from `partial` to its post-fix status |
| HARN-003 | runtime of the L4 dialog build (`ledger/build.py`) feeding BEH-12 |
| FINAL-001 | run the behavioral suite seeded by BEH-03 |
