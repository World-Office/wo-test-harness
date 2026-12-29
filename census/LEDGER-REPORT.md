# Feature Ledger v1 — real completeness map

Generated from: census-oo-deep + census-oo-dialogs + census-wo-deep. 
L3 layer: ledger/roundtrip.cjs (28/28 commands survive editor -> canonical save -> odt->html -> html->docx -> fresh editor; see ROUNDTRIP-GAPS.md).
L4 layer: ledger/dialog-parity.py (1/1 dialogs carry the OO field contract).
L4 re-score: ledger/leptos-contract.py re-scores the dialog rows from the Leptos editor's dialog contract results (19/22 dialog rows at parity across 17 dialogs; these supersede the legacy census join per ledger row).
Levels: **L0** missing · **L1** surface exists (visual parity — the old
census ceiling, 'deficit 3' lives here) · **L2** acts (behavior probe) ·
**L3** persists (round-trip) · **L4** fidelity vs OO output. ⏸ marks a
registered park: a deliberately deferred capability plane, declared
LOUD as a divergence row (never a silent stub).

## Leptos surface re-score (P-LEDGER, capture 2026-12-28T17:59:22.274Z)

Re-scored against the CURRENT editor: census/census/census-wo-leptos.json (census-wo.cjs CENSUS_WO_URL capture of live prod, 11 tabs / 213 live ribbon+statusbar controls). The old join matched the retired React editor (census-wo-deep 2026-11-01), so rows cited btn-*/tab:*/toggleInk/insertObject/objectOp selectors that no longer exist.

- retired-selector rows found: 58
- re-pointed onto live census-wo-leptos controls: 55 (of which 31 dropped to L1: their L2/L3 evidence probed the retired editor — contract runner ranAt 2026-11-21, roundtrip 2026-11-02; behaviour is NOT proven on the current editor until re-probed)
- leptos-contract L4 rows re-pointed, level kept: 2
- unresolved on the current editor (written reason in the row; level per L-RESCORE's reconcile: statusbar.status-btn-multiple-pages L4): 1 — statusbar.status-btn-multiple-pages
- level counts before → after: L0 0→0 · L1 222→253 · L2 225→194 · L3 53→53 · L4 44→44.
- rows still citing a retired React selector in wo.match: 1

## Dialog contract truth (L-CONTRACT, ledger truth 2/3)

The five L4 dialog rows with ZERO dialog-contract coverage are settled from OO's own source (container nc-ooh-onlyoffice-1) and re-pointed at the live Insert-tab controls (census-wo-leptos): 5 rows, levels kept.

- **table / image / pagenumber** — real OO windows (Common.Views.InsertTableDialog 'Table size'; DE.Views.ImageSettingsAdvanced 'Image - advanced settings'; DE.Views.PageNumberingDlg 'Page numbering'). Now IN the dialog contract as PENDING goldens: the Leptos editor opens none of them, every OO key a declared deferral with its measured reason (table 0/4, tableadvanced 0/30, image 0/77, pagenumber 0/4). 3 leptos-contract entries are NOT parity (shipped=false): 0/N carried is an honest record, never an L4 claim.
- **comment / textfromfile** — NOT dialogs in OO's source either: Insert > Comment opens the comment popover (addDummyComment → getPopover), Insert > Text from File calls the native OS file picker (api.asc_insertTextFromFile). No contract entry is invented; the rows carry the measured reason.
- the five rows keep their legacy level; their L4 describes dialogs the current editor does not have — the demotion is ledger truth 3/3's call, made visibly there.

## Effect-probe re-score (B-LEDGER, multi-editor truth 5/5)

Re-scored from BROWSER-LEVEL acts evidence: ledger/effect-probe.py vendors the four non-docx editors' effect cohorts (328 command-bar controls) from the server repo's gate/effect-results.json files and build.py merges them into the four <app>.ribbon.leptos rows. Per control the probe arms the state through window.woSetup, drives the control through the REAL bus (click/selectOption) and reads the RESULT out of the engine with window.woProbe — verdict proved = the effect was asserted in the engine, verdict gap = the app's honest refusal is asserted instead (named in the row's evidence). Rows the cohorts did not measure keep their level.

- sheet-leptos: **89/100** controls proved in the engine, 11 honest refusals → row sheet.ribbon.leptos keeps L2
- presentation-leptos: **104/128** controls proved in the engine, 24 honest refusals → row presentation.ribbon.leptos keeps L2
- visio-leptos: **31/35** controls proved in the engine, 4 honest refusals → row visio.ribbon.leptos keeps L2
- pdf-leptos: **40/65** controls proved in the engine, 25 honest refusals → row pdf.ribbon.leptos keeps L2
- 4 rows re-scored (only the rows actually measured); 264/328 controls across the four editors now carry browser-level acts proof; 64 controls assert honest refusals (docserver-conversion, unwired planes) — named per row in ledger.json.

## word-dom gate-flows re-score (W-RESCORE, word-dom wiring 4/4)

Re-scored from word-dom's OWN gate flows: ledger/word-dom-flows.py runs the 22 committed gate/<flow>.labels flows through the app's gate/common.sh, judges each like gate/accept.sh and vendors the run as ledger/word-dom-flows-results.json (measured at leptos-port e8ab37768); build.py merges it into the word-dom.flows.gate row. Its parity number is tests/parity/parity-report.sh's `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0` (gui + table).

- 22/22 flows accepted in the run (0 could not run, 0 rejected); 183 manifest checks required, 242 PASS lines, 0 FAIL lines, 0 ~-tolerated → row word-dom.flows.gate at L2; bundle wasm 2,056,619 B (805,671 B gzip), js 64,410 B.
- word-dom was an orphan of the quality net until W-SERVER/W-CI/W-PARITY: its gate suite had never run (bare `python3` on legion is a broken shim), no CI file referenced it, parity/deploy/budget listed five apps. A gate that cannot START must fail loudly — see knowledge/GATES.md.

## file — 39 features (L0:0 L1:0 L3:0)
- ✅ L2 **file.file** [control] → WO: tab-file
- ✅ L2 **file.home** [control] → WO: tab-home
- ✅ L2 **file.draw** [control] → WO: tab-draw
- ✅ L2 **file.layout** [control] → WO: tab-layout
- ✅ L2 **file.references** [control] → WO: tab-references
- ✅ L2 **file.collaboration** [control] → WO: tab-collaboration
- ✅ L2 **file.protection** [control] → WO: protectDialog
- ✅ L2 **file.view** [control] → WO: displayMode
- ✅ L2 **file.plugins** [control] → WO: plugins-dialog
- ✅ L2 **file.find-ctrl-f** [control] → WO: find
- ✅ L2 **file.cut-ctrl-x** [control] → WO: cut
- ✅ L2 **file.mail-merge** [control] → WO: mailMerge
- ✅ L2 **file.back** [backstage-item] → WO: Back
- ✅ L2 **file.advanced-settings** [backstage-item] → WO: chartSettings
- ✅ L2 **shortcut.openfinddialog** [shortcut] → WO: Ctrl+F
- ✅ L2 **shortcut.openfindandreplacemenu** [shortcut] → WO: Ctrl+H
- ✅ L2 **shortcut.opencommentspanel** [shortcut] → WO: Ctrl+Shift+H (comments rail)
- ✅ L2 **shortcut.save** [shortcut] → WO: Ctrl+S
- ✅ L2 **shortcut.printpreviewandprint** [shortcut] → WO: Ctrl+P opens native print dialog (WO window.print)
- ✅ L2 **shortcut.saveas** [shortcut] → WO: Ctrl+Shift+S (export backstage pane)
- ✅ L2 **shortcut.openfilepanel** [shortcut] → WO: Ctrl+Alt+F (openBackstage("open") + focus recent-files rail)
- ✅ L2 **shortcut.openchatpanel** [shortcut] → WO: Ctrl+Alt+Q
- ✅ L4 **file.insert** [control] → WO: insertBlankPage
- ✅ L4 **file.ai** [control] → WO: AI changes
- ✅ L4 **file.editing** [control] → WO: coedit-mode
- ✅ L4 **file.copy-ctrl-insert** [control] → WO: copy
- ✅ L4 **file.paste-ctrl-v** [control] → WO: paste
- ✅ L4 **file.copy-style-ctrl-alt-c** [control] → WO: copy-style
- ✅ L4 **file.save** [backstage-item] → WO: Save
- ✅ L4 **file.download-as** [backstage-item] → WO: Download As
- ✅ L4 **file.protect** [backstage-item] → WO: Protect
- ✅ L4 **file.suggest-a-feature** [backstage-item] → WO: Suggest a feature
- ✅ L4 **shortcut.openhelpmenu** [shortcut] → WO: F1 opens Help dialog
- ✅ L4 **shortcut.opencontextmenu** [shortcut] → WO: Shift+F10 fires the contextmenu DOM event; WO handler shows the custom menu
- ✅ L4 **shortcut.closemenu** [shortcut] → WO: Escape
- ✅ L4 **shortcut.updatefields** [shortcut] → WO: F9 (fieldOpAtSelection update)
- ✅ L4 **shortcut.opencommentfield** [shortcut] → WO: Opt+Cmd+A (Mac; openCommentDialog at caret)
- ✅ L4 **shortcut.openexistingfile** [shortcut] → WO: Cmd+O / Ctrl+O (openBackstage("open"))
- ✅ L4 **shortcut.closefile** [shortcut] → WO: Cmd+W / Ctrl+W (prevents browser tab-close: dirty confirm + wo:close-document + notifyHost(close))

## formatting — 62 features (L0:0 L1:0 L3:37)
- ✅ L2 **formatting.multilevel-list** [control] → WO: multilevel
- ✅ L2 **formatting.nonprinting-characters-ctrl-shift-8** [control] → WO: nonprinting
- ✅ L2 **formatting.select-all-ctrl-a** [control] → WO: selectAll
- ✅ L2 **formatting.dlg-menu-item-more-colors** [dialog] (4 OO fields) → WO: colors-dialog
- ✅ L2 **shortcut.smallcaps** [shortcut] → WO: Ctrl+Shift+K
- ✅ L2 **shortcut.subscript** [shortcut] → WO: Ctrl+.
- ✅ L2 **shortcut.superscript** [shortcut] → WO: Ctrl+,
- ✅ L2 **shortcut.applylistbullet** [shortcut] → WO: Ctrl+Shift+L (realigned 2026-11-03 to OO combo)
- ✅ L2 **shortcut.resetchar** [shortcut] → WO: Ctrl+Space (remove formatting)
- ✅ L2 **shortcut.centerpara** [shortcut] → WO: Ctrl+E
- ✅ L2 **shortcut.justifypara** [shortcut] → WO: Ctrl+J
- ✅ L2 **shortcut.rightpara** [shortcut] → WO: Ctrl+R
- ✅ L2 **shortcut.leftpara** [shortcut] → WO: Ctrl+L
- ✅ L2 **shortcut.indent** [shortcut] → WO: Ctrl+M
- ✅ L2 **shortcut.unindent** [shortcut] → WO: Ctrl+Shift+M
- ✅ L2 **shortcut.showall** [shortcut] → WO: Ctrl+Shift+8 (realigned 2026-11-03 to OO combo; marks overlay toggle)
- ✅ L2 **shortcut.strikeout** [shortcut] → WO: Shift+Cmd+X / Ctrl+Shift+X (strikeThrough toggle)
- ✅ L3 **formatting.font** [control] → WO: font-family
- ✅ L3 **formatting.font-size** [control] → WO: font-size
- ✅ L3 **formatting.increment-font-size-ctrl** [control] → WO: font-size
- ✅ L3 **formatting.decrement-font-size-ctrl** [control] → WO: font-size
- ✅ L3 **formatting.change-case** [control] → WO: Change case
- ✅ L3 **formatting.bold-ctrl-b** [control] → WO: bold
- ✅ L3 **formatting.italic-ctrl-i** [control] → WO: italic
- ✅ L3 **formatting.underline-ctrl-u** [control] → WO: underline
- ✅ L3 **formatting.strikethrough-ctrl-5** [control] → WO: strikeThrough
- ✅ L3 **formatting.superscript-ctrl** [control] → WO: superscript
- ✅ L3 **formatting.subscript-ctrl** [control] → WO: subscript
- ✅ L3 **formatting.highlight-color** [control] → WO: highlight-color
- ✅ L3 **formatting.font-color** [control] → WO: text-color
- ✅ L3 **formatting.clear-style** [control] → WO: removeFormat
- ✅ L3 **formatting.bullets** [control] → WO: insertUnorderedList
- ✅ L3 **formatting.numbering** [control] → WO: Numbering style options
- ✅ L3 **formatting.decrease-indent-ctrl-shift-m** [control] → WO: outdent
- ✅ L3 **formatting.increase-indent-ctrl-m** [control] → WO: indent
- ✅ L3 **formatting.paragraph-line-spacing** [control] → WO: line-spacing
- ✅ L3 **formatting.align-left-ctrl-l** [control] → WO: justifyLeft
- ✅ L3 **formatting.align-center-ctrl-e** [control] → WO: justifyCenter
- ✅ L3 **formatting.align-right-ctrl-r** [control] → WO: justifyRight
- ✅ L3 **formatting.justified-ctrl-j** [control] → WO: justifyFull
- ✅ L3 **formatting.shading** [control] → WO: Shading
- ✅ L3 **formatting.borders** [control] → WO: openBorders
- ✅ L3 **shortcut.bold** [shortcut] → WO: Ctrl+B
- ✅ L3 **shortcut.italic** [shortcut] → WO: Ctrl+I
- ✅ L3 **shortcut.underline** [shortcut] → WO: Ctrl+U
- ✅ L3 **shortcut.increasefontsize** [shortcut] → WO: Ctrl+]
- ✅ L3 **shortcut.decreasefontsize** [shortcut] → WO: Ctrl+[
- ✅ L3 **shortcut.applyheading1** [shortcut] → WO: Ctrl+Alt+1
- ✅ L3 **shortcut.applyheading2** [shortcut] → WO: Ctrl+Alt+2
- ✅ L3 **shortcut.applyheading3** [shortcut] → WO: Ctrl+Alt+3
- ✅ L3 **formatting.heading-1** [formatting] → WO: applyHeading1
- ✅ L3 **formatting.heading-2** [formatting] → WO: applyHeading2
- ✅ L3 **formatting.heading-3** [formatting] → WO: applyHeading3
- ✅ L3 **dialog.paragraph-settings-dialog.l4** [dialog] (11 OO fields) → WO: paragraph-settings-dialog (paragraph-dialog-l4.test.mjs)
- ✅ L4 **formatting.text-direction** [control] → WO: directionRtl
- ✅ L4 **formatting.replace-ctrl-h** [control] → WO: replace
- ✅ L4 **formatting.dlg-list-settings** [dialog] (9 OO fields) → WO: bullets-numbering-dialog
- ✅ L4 **formatting.dlg-paragraph-advanced-settings** [dialog] (29 OO fields) → WO: paragraph-settings-dialog
- ✅ L4 **shortcut.copyformat** [shortcut] → WO: Ctrl+Alt+C (format painter — captures inline + semantic char formatting)
- ✅ L4 **shortcut.pasteformat** [shortcut] → WO: Ctrl+Alt+V (format painter — applies to next selection as style span)
- ✅ L4 **dialog.font-dialog.l4** [dialog] (11 OO fields) → WO: font group (font-dialog-l4.test.mjs)
- ✅ L4 **dialog.dropcap-dialog.l4** [dialog] (3 OO fields) → WO: dropcap-l4 (dropcap-dialog-l4.test.mjs)

## insert — 59 features (L0:0 L1:0 L3:17)
- ✅ L2 **insert.drop-cap** [control] → WO: toggleDropcap
- ✅ L2 **insert.field** [control] → WO: insert-field
- ✅ L2 **shortcut.insertcolumnbreak** [shortcut] → WO: Ctrl+Shift+Enter
- ✅ L2 **shortcut.nonbreakingspace** [shortcut] → WO: Ctrl+Shift+Space
- ✅ L2 **shortcut.nonbreakinghyphen** [shortcut] → WO: Ctrl+Shift+Minus
- ✅ L2 **shortcut.inserthyperlink** [shortcut] → WO: Ctrl+K
- ✅ L2 **shortcut.insertpagebreak** [shortcut] → WO: Ctrl+Enter
- ✅ L2 **shortcut.insertendnotenow** [shortcut] → WO: Ctrl+Alt+D
- ✅ L2 **shortcut.inserttablebreak** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.copyrightsign** [shortcut] → WO: Ctrl+Alt+G
- ✅ L2 **shortcut.eurosign** [shortcut] → WO: Ctrl+Alt+E
- ✅ L2 **shortcut.registeredsign** [shortcut] → WO: Ctrl+Alt+R
- ✅ L2 **shortcut.trademarksign** [shortcut] → WO: Ctrl+Alt+T
- ✅ L2 **shortcut.insertfootnotenow** [shortcut] → WO: Ctrl+Alt+F
- ✅ L2 **shortcut.emdash** [shortcut] → WO: Ctrl+Alt+Minus (OO uses Ctrl+Alt+NumpadMinus; numpad-less web adaptation)
- ✅ L2 **shortcut.endash** [shortcut] → WO: Ctrl+Minus (OO true combo; preventDefault blocks browser zoom-out)
- ✅ L3 **insert.blank-page** [control] → WO: blank-page
- ✅ L3 **insert.shape** [control] → WO: insert-shape
- ✅ L3 **insert.link** [control] → WO: link
- ✅ L3 **insert.page-number** [control] → WO: insertPageNumber
- ✅ L3 **insert.text-box** [control] → WO: insertTextbox
- ✅ L3 **insert.text-art** [control] → WO: insertTextart
- ✅ L3 **insert.date-time** [control] → WO: date-time-dialog
- ✅ L3 **insert.equation** [control] → WO: insert-equation
- ✅ L3 **insert.symbol** [control] → WO: insert-symbol
- ✅ L3 **insert.content-controls** [control] → WO: insert-content-control
- ✅ L3 **insert.insert-page-break** [menu-item] → WO: page-break
- ✅ L3 **insert.insert-section-break** [menu-item] → WO: Insert section break
- ✅ L3 **insert.more-symbols** [menu-item] → WO: Symbols ▾
- ✅ L3 **insert.symbols** [menu-item] → WO: Symbols ▾
- ✅ L3 **shortcut.insertpagenumber** [shortcut] → WO: Ctrl+Shift+P (realigned 2026-11-03 to OO combo; inserts PAGE-field span)
- ✅ L3 **shortcut.horizontalellipsis** [shortcut] → WO: Alt+;
- ✅ L3 **dialog.pagenumber-dialog.l4** [dialog] (3 OO fields) → WO: insert-page-number
- ✅ L4 **insert.breaks** [control] → WO: Breaks
- ✅ L4 **insert.smartart** [control] → WO: insert-smart-art
- ✅ L4 **insert.text-from-file** [control] → WO: text-from-file
- ✅ L4 **insert.select** [control] → WO: inkSelect
- ✅ L4 **insert.eraser** [control] → WO: draw-eraser
- ✅ L4 **insert.insert-column-break** [menu-item] → WO: Insert column break
- ✅ L4 **insert.insert-spreadsheet** [menu-item] → WO: Spreadsheet
- ✅ L4 **insert.fractions** [menu-item] → WO: Fractions
- ✅ L4 **insert.scripts** [menu-item] → WO: Scripts
- ✅ L4 **insert.radicals** [menu-item] → WO: Radicals
- ✅ L4 **insert.integrals** [menu-item] → WO: Integrals
- ✅ L4 **insert.large-operators** [menu-item] → WO: Large operators
- ✅ L4 **insert.brackets** [menu-item] → WO: Brackets
- ✅ L4 **insert.functions** [menu-item] → WO: Functions
- ✅ L4 **insert.accents** [menu-item] → WO: Accents
- ✅ L4 **insert.limits-and-logarithms** [menu-item] → WO: Limits and logarithms
- ✅ L4 **insert.operators** [menu-item] → WO: Operators
- ✅ L4 **insert.matrices** [menu-item] → WO: Matrices
- ✅ L4 **insert.dlg-date-time** [dialog] (1 OO fields) → WO: insert.dlg-date-time (datetime-dialog-l4.test.mjs)
- ✅ L4 **insert.dlg-symbol** [dialog] (2 OO fields) → WO: symbol-dialog
- ✅ L4 **shortcut.insertlinebreak** [shortcut] → WO: Shift+Enter inserts <br> natively in contentEditable
- ✅ L4 **shortcut.inserttab** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.insertlinebreakmultilineform** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.insertequation** [shortcut] → WO: Ctrl+Alt+=
- ✅ L4 **dialog.symbol-dialog.l4** [dialog] (5 OO fields) → WO: symbol-dialog (symbol-dialog-l4.test.mjs)
- ✅ L4 **dialog.hr-settings-dialog.l4** [dialog] (4 OO fields) → WO: hr-settings-l4 (hr-settings-dialog-l4.test.mjs)

## table — 17 features (L0:0 L1:0 L3:7)
- ✅ L2 **dialog.table-dialog.l4** [dialog] (2 OO fields) → WO: insert-table
- ✅ L3 **table.table** [control] → WO: Table ▾
- ✅ L3 **table.table-of-contents** [control] → WO: updatetoc-dialog
- ✅ L3 **table.update-table** [control] → WO: updateToc
- ✅ L3 **table.table-of-figures** [control] → WO: tableoffigures-dialog
- ✅ L3 **table.insert-custom-table** [menu-item] → WO: insert-table
- ✅ L3 **table.convert-text-to-table** [menu-item] → WO: Convert Text to Table…
- ✅ L3 **dialog.text-to-table-dialog.l4** [dialog] (3 OO fields) → WO: text-to-table-l4 (texttotable-dialog-l4.test.mjs)
- ✅ L4 **table.draw-table** [menu-item] → WO: Draw table
- ✅ L4 **table.erase-table** [menu-item] → WO: Erase table
- ✅ L4 **table.dlg-table-of-figures** [dialog] (7 OO fields) → WO: tableoffigures-dialog
- ✅ L4 **table.dlg-table-of-contents** [dialog] (7 OO fields) → WO: toc-dialog
- ✅ L4 **ctx.merge-cells** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableMergeCells
- ✅ L4 **ctx.split-cell** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableSplitCell
- ✅ L4 **ctx.distribute-rows** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=DistributeRows -> distributeTableRows (equalize row heights)
- ✅ L4 **ctx.distribute-columns** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=DistributeColumns -> distributeTableColumns (equalize column widths)
- ✅ L4 **ctx.several-rows-columns** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: table-ops dialog Insert several rows/cols (op-apply-rows/op-apply-cols; insertTableRow/Col

## image — 3 features (L0:0 L1:0 L3:0)
- ✅ L2 **image.image** [control] → WO: insert-image
- ✅ L2 **image.photo-editor** [control] → WO: photoEditor
- ✅ L2 **dialog.image-dialog.l4** [dialog] (3 OO fields) → WO: insert-image

## chart — 20 features (L0:0 L1:0 L3:17)
- ✅ L3 **chart.chart** [control] → WO: insert-chart
- ✅ L3 **chart.chart-elements** [control] → WO: Chart elements ▾
- ✅ L3 **chart.edit-data** [control] → WO: chartEditData
- ✅ L3 **chart.chart-type** [control] → WO: Chart type ▾
- ✅ L3 **chart.advanced-settings** [control] → WO: chartSettings
- ✅ L3 **chart.wrapping** [control] → WO: Wrapping
- ✅ L3 **chart.width** [control] → WO: chart-width-input
- ✅ L3 **chart.height** [control] → WO: chart-height-input
- ✅ L3 **chart.3d-rotation** [control] → WO: chart3d
- ✅ L3 **chart.axes** [menu-item] → WO: Axes
- ✅ L3 **chart.axis-titles** [menu-item] → WO: Axis Titles
- ✅ L3 **chart.chart-title** [menu-item] → WO: Chart title
- ✅ L3 **chart.data-labels** [menu-item] → WO: Data labels
- ✅ L3 **chart.error-bars** [menu-item] → WO: Error Bars
- ✅ L3 **chart.legend** [menu-item] → WO: Legend
- ✅ L3 **chart.trendline** [menu-item] → WO: Trendline
- ✅ L3 **chart.up-down-bars** [menu-item] → WO: Up/Down Bars
- ✅ L4 **chart.update-data** [control] → WO: chartUpdateData
- ✅ L4 **chart.gridlines** [menu-item] → WO: gridlines
- ✅ L4 **ctx.chart.datatable** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: chartElement dataTable toggle renders data table in chartSVG

## review — 16 features (L0:0 L1:0 L3:8)
- ✅ L2 **review.co-editing-mode** [control] → WO: coedit-mode
- ✅ L2 **review.previous** [control] → WO: prevTrackedChange
- ✅ L2 **review.next** [control] → WO: nextTrackedChange
- ✅ L2 **review.compare** [control] → WO: compareVersion
- ✅ L2 **review.chat** [control] → WO: toggleChat
- ✅ L2 **review.grammar-spelling** [control] → WO: ai-grammar-spelling
- ✅ L3 **review.comment** [control] → WO: insertComment
- ✅ L3 **review.add-comment** [control] → WO: add-comment
- ✅ L3 **review.delete** [control] → WO: deleteComment
- ✅ L3 **review.resolve** [control] → WO: resolveComment
- ✅ L3 **review.track-changes** [control] → WO: track-changes
- ✅ L3 **review.display-mode** [control] → WO: displayMode
- ✅ L3 **review.combine** [control] → WO: combineRevisions
- ✅ L3 **review.thesaurus** [control] → WO: aiRewrite
- ✅ L4 **review.accept** [control] → WO: acceptTrackedChange
- ✅ L4 **review.reject** [control] → WO: rejectTrackedChange

## headerfooter — 6 features (L0:0 L1:0 L3:3)
- ✅ L2 **headerfooter.field** [control] → WO: insert-field
- ✅ L3 **headerfooter.header-footer** [control] → WO: insertHeaderFooter
- ✅ L3 **headerfooter.page-number** [control] → WO: insertPageNumber
- ✅ L3 **headerfooter.date-time** [control] → WO: insert-date-time
- ✅ L4 **headerfooter.close** [control] → WO: close-header-footer
- ✅ L4 **headerfooter.dlg-date-time** [dialog] (1 OO fields) → WO: date-time-dialog

## page — 54 features (L0:0 L1:0 L3:32)
- ✅ L2 **page.size** [control] → WO: Size
- ✅ L2 **page.line-numbers** [control] → WO: toggleLineNumbers
- ✅ L2 **page.hyphenation** [control] → WO: toggleHyphenation
- ✅ L2 **page.wrapping** [control] → WO: Wrapping
- ✅ L2 **page.page-color** [control] → WO: page-color
- ✅ L2 **page.last-custom** [menu-item] → WO: Last Custom
- ✅ L2 **page.normal** [menu-item] → WO: Normal
- ✅ L2 **page.moderate** [menu-item] → WO: Moderate
- ✅ L2 **page.a4** [menu-item] → WO: A4
- ✅ L2 **page.one** [menu-item] → WO: One
- ✅ L3 **page.margins** [control] → WO: Margins
- ✅ L3 **page.orientation** [control] → WO: Orientation
- ✅ L3 **page.columns** [control] → WO: Columns
- ✅ L3 **page.bring-forward** [control] → WO: bring-forward
- ✅ L3 **page.send-backward** [control] → WO: send-backward
- ✅ L3 **page.watermark** [control] → WO: toggleWatermark
- ✅ L3 **page.colors** [control] → WO: themecolors
- ✅ L3 **page.narrow** [menu-item] → WO: Narrow
- ✅ L3 **page.wide** [menu-item] → WO: Wide
- ✅ L3 **page.custom-margins** [menu-item] → WO: Custom margins
- ✅ L3 **page.us-letter** [menu-item] → WO: Letter
- ✅ L3 **page.us-legal** [menu-item] → WO: Legal
- ✅ L3 **page.a5** [menu-item] → WO: A5
- ✅ L3 **page.b5** [menu-item] → WO: B5
- ✅ L3 **page.envelope-10** [menu-item] → WO: Envelope #10
- ✅ L3 **page.envelope-dl** [menu-item] → WO: Envelope DL
- ✅ L3 **page.tabloid** [menu-item] → WO: Tabloid
- ✅ L3 **page.a3** [menu-item] → WO: A3
- ✅ L3 **page.tabloid-oversize** [menu-item] → WO: Tabloid Oversize
- ✅ L3 **page.roc-16k** [menu-item] → WO: ROC 16K
- ✅ L3 **page.envelope-choukei-3** [menu-item] → WO: Envelope Choukei 3
- ✅ L3 **page.super-b-a3** [menu-item] → WO: Super B/A3
- ✅ L3 **page.custom-page-size** [menu-item] → WO: page-size
- ✅ L3 **page.two** [menu-item] → WO: Two
- ✅ L3 **page.three** [menu-item] → WO: Three
- ✅ L3 **page.custom-columns** [menu-item] → WO: Custom columns
- ✅ L3 **page.none** [menu-item] → WO: toggleHyphenation
- ✅ L3 **page.automatic** [menu-item] → WO: toggleHyphenation
- ✅ L3 **page.hyphenation-options** [menu-item] → WO: toggleHyphenation
- ✅ L3 **dialog.watermark-dialog.l4** [dialog] (3 OO fields) → WO: watermark-l4 (watermark-dialog-l4.test.mjs)
- ✅ L3 **dialog.margins-dialog.l4** [dialog] (8 OO fields) → WO: page-setup-dialog
- ✅ L3 **dialog.page-size-dialog.l4** [dialog] (3 OO fields) → WO: page-setup-dialog
- ✅ L4 **page.breaks** [control] → WO: Breaks
- ✅ L4 **page.align** [control] → WO: Align
- ✅ L4 **page.group** [control] → WO: group
- ✅ L4 **page.merge-shapes** [control] → WO: merge-shapes
- ✅ L4 **page.left** [menu-item] → WO: Left
- ✅ L4 **page.right** [menu-item] → WO: Right
- ✅ L4 **page.dlg-margins** [dialog] (8 OO fields) → WO: Margins
- ✅ L4 **page.dlg-page-size** [dialog] (3 OO fields) → WO: page-size-dialog
- ✅ L4 **page.dlg-columns** [dialog] (5 OO fields) → WO: columns-dialog
- ✅ L4 **page.dlg-hyphenation** [dialog] (2 OO fields) → WO: page.dlg-hyphenation (hyphenation-dialog-l4.test.mjs)
- ✅ L4 **dialog.linenumbers-dialog.l4** [dialog] (1 OO fields) → WO: linenumbers-l4 (linenumbers-dialog-l4.test.mjs)
- ✅ L4 **dialog.columns-dialog.l4** [dialog] (5 OO fields) → WO: columns-dialog

## references — 15 features (L0:0 L1:0 L3:4)
- ✅ L2 **references.add-text** [control] → WO: add-toc-text
- ✅ L2 **references.bookmark** [control] → WO: bookmark-dialog
- ✅ L3 **references.footnote** [control] → WO: insertFootnote
- ✅ L3 **references.link** [control] → WO: link
- ✅ L3 **references.caption** [control] → WO: insertCaption
- ✅ L3 **references.cross-reference** [control] → WO: crossref-dialog
- ✅ L4 **references.dlg-bookmarks** [dialog] (2 OO fields) → WO: bookmark-dialog
- ✅ L4 **references.dlg-insert-caption** [dialog] (8 OO fields) → WO: insertCaption
- ✅ L4 **references.dlg-cross-reference** [dialog] (5 OO fields) → WO: crossref-dialog
- ✅ L4 **dialog.link-dialog.l4** [dialog] (2 OO fields) → WO: link-dialog
- ✅ L4 **dialog.bookmark-dialog.l4** [dialog] (1 OO fields) → WO: bookmark-l4 (bookmark-dialog-l4.test.mjs)
- ✅ L4 **dialog.toc-dialog.l4** [dialog] (7 OO fields) → WO: toc-l4 (toc-dialog-l4.test.mjs)
- ✅ L4 **dialog.crossref-dialog.l4** [dialog] (5 OO fields) → WO: crossref-l4 (crossref-dialog-l4.test.mjs)
- ✅ L4 **dialog.caption-dialog.l4** [dialog] (8 OO fields) → WO: caption-l4 (caption-dialog-l4.test.mjs)
- ✅ L4 **dialog.tableoffigures-dialog.l4** [dialog] (7 OO fields) → WO: tableoffigures-l4 (tableoffigures-dialog-l4.test.mjs)

## protect — 2 features (L0:0 L1:0 L3:0)
- ✅ L2 **protect.encrypt** [control] → WO: protectDialog
- ✅ L2 **protect.protect-document** [control] → WO: restrictEditing

## view — 8 features (L0:0 L1:0 L3:0)
- ✅ L2 **view.headings** [control] → WO: navigation
- ✅ L2 **view.fit-to-page** [control] → WO: view-fit-to-page
- ✅ L2 **view.fit-to-width** [control] → WO: view-fit-to-width
- ✅ L2 **view.zoom-to-100** [control] → WO: zoom-100
- ✅ L2 **view.multiple-pages** [control] → WO: view-multiple-pages
- ✅ L2 **view.interface-theme** [control] → WO: view-theme-select
- ✅ L2 **view.dark-document** [control] → WO: dark-document
- ✅ L4 **view.pause-recording** [control] → WO: Pause recording

## macros — 3 features (L0:0 L1:0 L3:0)
- ✅ L2 **macros.record-macro** [control] → WO: Record macro ⏸ registered park
- ✅ L4 **macros.macros** [control] → WO: macros ⏸ registered park
- ✅ L4 **macros.dlg-macros** [dialog] (1 OO fields) → WO: macros ⏸ registered park

## plugins — 10 features (L0:0 L1:0 L3:2)
- ✅ L2 **plugins.plugin-manager** [control] → WO: plugins-dialog ⏸ registered park
- ✅ L2 **plugins.highlight-code** [control] → WO: code
- ✅ L2 **plugins.speech** [control] → WO: speech
- ✅ L3 **plugins.ocr** [control] → WO: ocrRun
- ✅ L3 **plugins.translator** [control] → WO: aiTranslate
- ✅ L4 **plugins.background-plugins** [control] → WO: plugins-dialog
- ✅ L4 **plugins.youtube** [control] → WO: pluginUnavailable
- ✅ L4 **plugins.mendeley** [control] → WO: pluginUnavailable
- ✅ L4 **plugins.zotero** [control] → WO: pluginUnavailable
- ✅ L4 **plugins.speech-input** [control] → WO: dictate

## other — 14 features (L0:0 L1:0 L3:1)
- ✅ L2 **other.settings** [control] → WO: aiSettings
- ✅ L2 **other.chatbot** [control] → WO: ai-chatbot
- ✅ L2 **other.summarization** [control] → WO: aiSummarize
- ✅ L2 **other.translation** [control] → WO: aiTranslate
- ✅ L3 **dialog.comment-dialog.l4** [dialog] (1 OO fields) → WO: insert-comment
- ✅ L4 **other.create-ai-assistant** [control] → WO: createAiAssistant
- ✅ L4 **dialog.equation-dialog.l4** [dialog] (2 OO fields) → WO: equation-l4 (equation-dialog-l4.test.mjs)
- ✅ L4 **dialog.pagecolor-dialog.l4** [dialog] (6 OO fields) → WO: pagecolor-l4 (pagecolor-dialog-l4.test.mjs)
- ✅ L4 **dialog.chart-dialog.l4** [dialog] (3 OO fields) → WO: chart-l4 (chart-dialog-l4.test.mjs)
- ✅ L4 **dialog.compare-dialog.l4** [dialog] (1 OO fields) → WO: compare-l4 (compare-dialog-l4.test.mjs)
- ✅ L4 **dialog.combine-dialog.l4** [dialog] (1 OO fields) → WO: combine-l4 (combine-dialog-l4.test.mjs)
- ✅ L4 **dialog.textfromfile-dialog.l4** [dialog] (1 OO fields) → WO: text-from-file
- ✅ L4 **dialog.field-dialog.l4** [dialog] (1 OO fields) → WO: field-l4 (field-dialog-l4.test.mjs)
- ✅ L4 **dialog.speech-dialog.l4** [dialog] (3 OO fields) → WO: speech-l4 (speech-dialog-l4.test.mjs)

## statusbar — 10 features (L0:0 L1:0 L3:1)
- ✅ L2 **statusbar.word-count** [statusbar-item] → WO: sb-word-count
- ✅ L2 **statusbar.english-united-states** [statusbar-item] → WO: sb-lang
- ✅ L2 **statusbar.btn-doc-lang** [statusbar-item] → WO: set-document-language
- ✅ L2 **statusbar.btn-doc-spell** [statusbar-item] → WO: spell-checking
- ✅ L2 **statusbar.btn-zoom-topage** [statusbar-item] → WO: status-fit-page
- ✅ L2 **statusbar.btn-zoom-towidth** [statusbar-item] → WO: status-fit-width
- ✅ L2 **statusbar.btn-zoom-down** [statusbar-item] → WO: status-zoom-out
- ✅ L2 **statusbar.btn-zoom-up** [statusbar-item] → WO: status-zoom-in
- ✅ L3 **statusbar.btn-doc-review** [statusbar-item] → WO: track-changes
- ✅ L4 **statusbar.status-btn-multiple-pages** [statusbar-item] → WO: btn-multipage

## shortcuts — 62 features (L0:0 L1:0 L3:3)
- ✅ L2 **shortcut.zoom100** [shortcut] → WO: Ctrl+0
- ✅ L2 **shortcut.movetostartline** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetostartdocument** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetoendline** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetoenddocument** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.scrolldown** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.scrollup** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.zoomin** [shortcut] → WO: Ctrl+Plus/=
- ✅ L2 **shortcut.zoomout** [shortcut] → WO: Ctrl+Minus
- ✅ L2 **shortcut.movetorightchar** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetoleftchar** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetoupline** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetodownline** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.nextmodalcontrol** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.previousmodalcontrol** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetolowerheaderfooter** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetoupperheaderfooter** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetolowerheader** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetoupperheader** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.specialoptionskeepsourceformat** [shortcut] → WO: Ctrl+V default rich paste; Ctrl+K = hyperlink (OO collision)
- ✅ L2 **shortcut.specialoptionsoverwritecells** [shortcut] → WO: Ctrl+O consumed by browser (open file); spreadsheet cell semantics n/a
- ✅ L2 **shortcut.specialoptionsnesttable** [shortcut] → WO: Ctrl+N consumed by browser (new window)
- ✅ L2 **shortcut.bigmoveobjectleft** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.bigmoveobjectright** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.bigmoveobjectup** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.bigmoveobjectdown** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movefocustonextobject** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movefocustopreviousobject** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetonextform** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetopreviousform** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.choosenextcomboboxoption** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.choosepreviouscomboboxoption** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetostartword** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.movetoendword** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.replaceunicodetosymbol** [shortcut] → WO: Opt+Cmd+X / Ctrl+Alt+X (convert \uXXXX / \u{...} under caret)
- ✅ L2 **shortcut.nextfiletab** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.previousfiletab** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L3 **shortcut.equationaddplaceholder** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L3 **shortcut.visithyperlink** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L3 **shortcut.endparagraphcell** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.endparagraph** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.equationchangealignmentleft** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.equationchangealignmentright** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.specialoptionskeeptextonly** [shortcut] → WO: Ctrl+T plain-text paste (clipboard.readText -> insertText)
- ✅ L4 **shortcut.startindent** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.startunindent** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.mixedindent** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.mixedunindent** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.movetonextcell** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.movetopreviouscell** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.movetonextrow** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.movetopreviousrow** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.addnewrow** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.speechworker** [shortcut] → WO: Ctrl+Alt+Z read-aloud (OO SpeechWorker panel; WO maps to TTS)
- ✅ L4 **shortcut.movetostartpreviouspage** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.movetostartnextpage** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.littlemoveobjectleft** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.littlemoveobjectright** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.littlemoveobjectup** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.littlemoveobjectdown** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.movetonextpage** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.movetopreviouspage** [shortcut] → WO: browser caret/scroll (n/a for web editor)

## edit — 137 features (L0:0 L1:0 L3:19)
- ✅ L2 **shortcut.editredo** [shortcut] → WO: Ctrl+Y / Ctrl+Shift+Z
- ✅ L2 **shortcut.editselectall** [shortcut] → WO: Ctrl+A
- ✅ L2 **shortcut.selecttostartline** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selecttoendline** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selecttostartdocument** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selecttoenddocument** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selectrightchar** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selectleftchar** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selectlineup** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selectlinedown** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selectpageup** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selectpagedown** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.deleteleftword** [shortcut] → WO: Alt+Backspace
- ✅ L2 **shortcut.deleterightword** [shortcut] → WO: Alt+Delete
- ✅ L2 **shortcut.copy** [shortcut] → WO: Ctrl+C / Cmd+C
- ✅ L2 **shortcut.selectrightword** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **shortcut.selectleftword** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L2 **ctx.bring-forward** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp bring-forward
- ✅ L2 **ctx.send-backward** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp send-backward
- ✅ L2 **ctx.copy** [ctx-menu] → WO: ctx data-ctx=copy (leptos #ctx-menu item; honest noop (see acts evidence) — census-ctx-acts.json ctx:copy)
- ✅ L2 **ctx.paste** [ctx-menu] → WO: ctx data-ctx=paste (leptos #ctx-menu item; honest noop (see acts evidence) — census-ctx-acts.json ctx:paste)
- ✅ L2 **ctx.formatting-as-style** [ctx-menu] → WO: ctx data-ctx=formattingAsStyle (leptos #ctx-menu item; honest noop (see acts evidence) — census-ctx-acts.json ctx:formattingAsStyle)
- ✅ L2 **ctx.select-language** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=SelectLanguage
- ✅ L2 **ctx.redo** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=Redo
- ✅ L3 **shortcut.deleteleftchar** [shortcut] → WO: Backspace
- ✅ L3 **shortcut.deleterightchar** [shortcut] → WO: Delete
- ✅ L3 **shortcut.editundo** [shortcut] → WO: Ctrl+Z
- ✅ L3 **shortcut.editshape** [shortcut] → WO: Enter edits object
- ✅ L3 **shortcut.editchart** [shortcut] → WO: Enter edits object
- ✅ L3 **shortcut.paste** [shortcut] → WO: Ctrl+V / Cmd+V
- ✅ L3 **shortcut.pastetextwithoutformat** [shortcut] → WO: Ctrl+Shift+V
- ✅ L3 **ctx.insert-caption** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=Caption + Home tab caption (table/text figcaption; object binding differs)
- ✅ L3 **ctx.align-left** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp align-left
- ✅ L3 **ctx.align-center** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp align-center
- ✅ L3 **ctx.align-right** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp align-right
- ✅ L3 **ctx.bring-to-foreground** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp bring-to-foreground
- ✅ L3 **ctx.send-to-background** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp send-to-background
- ✅ L3 **ctx.horizontal-line-settings** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=HorizontalLineSettings -> hr-settings-dialog (style insert/edit)
- ✅ L3 **ctx.justify** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ribbon data-cmd=justifyFull (not in WO ctx)
- ✅ L3 **ctx.add-comment** [ctx-menu] → WO: ctx data-ctx=addComment (leptos #ctx-menu item; acts — opens a surface — census-ctx-acts.json ctx:addComment)
- ✅ L3 **ctx.keep-lines-together** [ctx-menu] → WO: ctx data-ctx=keepLines (leptos #ctx-menu item; acts — mutates the model — census-ctx-acts.json ctx:keepLines)
- ✅ L3 **ctx.edit-header** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Insert ribbon header/footer + headerfooter-dialog (not in ctx)
- ✅ L3 **ctx.undo** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=Undo
- ✅ L4 **shortcut.selecttobeginpreviouspage** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.selecttobeginnextpage** [shortcut] → WO: browser caret/scroll (n/a for web editor)
- ✅ L4 **shortcut.cut** [shortcut] → WO: Ctrl+X / Cmd+X
- ✅ L4 **ctx.save-as-picture** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=SaveAsPicture -> objectOp save-as-picture
- ✅ L4 **ctx.align-top** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp align-top
- ✅ L4 **ctx.align-middle** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp align-middle
- ✅ L4 **ctx.align-bottom** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp align-bottom
- ✅ L4 **ctx.distribute-horizontally** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=DistributeHorizontally -> distributeObjectsHorizontally (shift-click multi-se
- ✅ L4 **ctx.distribute-vertically** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=DistributeVertically -> distributeObjectsVertically (shift-click multi-select
- ✅ L4 **ctx.merge-shapes** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp merge-union/intersect/subtract
- ✅ L4 **ctx.axis-titles** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Axis Titles (chartElement axisTitles)
- ✅ L4 **ctx.chart-title** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Chart title (chartElement title)
- ✅ L4 **ctx.data-labels** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Data labels (chartElement dataLabels)
- ✅ L4 **ctx.error-bars** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Error bars (chartElement errorBars)
- ✅ L4 **ctx.gridlines** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Gridlines (chartElement gridlines)
- ✅ L4 **ctx.legend** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Legend (chartElement legend)
- ✅ L4 **ctx.trendline** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Trendline (chartElement trendline)
- ✅ L4 **ctx.up-down-bars** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design Chart elements>Up/Down bars (chartElement upDownBars)
- ✅ L4 **ctx.edit-wrap-boundary** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=EditWrapBoundary — LOUD registered divergence (Phase 5/WO-22): no vector cont ⏸ registered park
- ✅ L4 **ctx.in-line-with-text** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=WrapInline
- ✅ L4 **ctx.square** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=WrapSquare
- ✅ L4 **ctx.tight** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=WrapTight (rect placeholder: aliases obj-square + data-wrap=tight; documentd 
- ✅ L4 **ctx.through** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=WrapThrough -> wrap-through = above-text transparent layer (obj-through)
- ✅ L4 **ctx.top-and-bottom** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: obj-center block flow (top-and-bottom ≈ own-line block)
- ✅ L4 **ctx.in-front-of-text** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=WrapFront -> wrap-front = absolute float above the text (obj-front)
- ✅ L4 **ctx.behind-text** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=WrapBehind
- ✅ L4 **ctx.edit-data** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Chart Design tab chartEditData -> openVectorEditor(chart)
- ✅ L4 **ctx.actual-size** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ActualSize -> objectOp actual-size
- ✅ L4 **ctx.convert-to-shape** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ConvertToShape -> convert object placeholder to a drawing-shape placeholder v
- ✅ L4 **ctx.replace-image** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ReplaceImage -> objectOp replace-image (image-dialog)
- ✅ L4 **ctx.cut** [ctx-menu] → WO: ctx data-ctx=cut (leptos #ctx-menu item; honest noop (see acts evidence) — census-ctx-acts.json ctx:cut)
- ✅ L4 **ctx.accept-change** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=AcceptChange
- ✅ L4 **ctx.reject-change** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=RejectChange
- ✅ L4 **ctx.print-selection** [ctx-menu] → WO: ctx data-ctx=printSelection (leptos #ctx-menu item; honest noop (see acts evidence) — census-ctx-acts.json ctx:printSelection)
- ✅ L4 **ctx.rotate** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: right panel rp-image-rotate (applyImageRotate90)
- ✅ L4 **ctx.crop** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=Crop -> photo editor crop tool (drag + Apply)
- ✅ L4 **ctx.remove-content-control** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=RemoveContentControl
- ✅ L4 **ctx.content-control-settings** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ContentControlSettings
- ✅ L4 **ctx.edit-points** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=EditPoints — LOUD registered divergence (Phase 5/WO-22): no vector contour mo ⏸ registered park
- ✅ L4 **ctx.edit-object** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=EditObject -> editSelectedObject (object-dialog prefilled from the placeholde
- ✅ L4 **ctx.link** [ctx-menu] → WO: ctx data-ctx=link (leptos #ctx-menu item; acts — opens a surface — census-ctx-acts.json ctx:link)
- ✅ L4 **ctx.edit-link** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=EditLink
- ✅ L4 **ctx.copy-hyperlink-address** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=CopyHyperlinkAddress (clipboard)
- ✅ L4 **ctx.remove-link** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=RemoveLink
- ✅ L4 **ctx.resize-to-cell** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ResizeToCell -> resizeSelectedObjectToCell (objects in table cells)
- ✅ L4 **ctx.text-alignment** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextAlignment
- ✅ L4 **ctx.top** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextAlignTop
- ✅ L4 **ctx.middle** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextAlignMiddle
- ✅ L4 **ctx.bottom** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextAlignBottom
- ✅ L4 **ctx.left** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextAlignLeft
- ✅ L4 **ctx.center** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextAlignCenter
- ✅ L4 **ctx.right** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextAlignRight
- ✅ L4 **ctx.table-advanced-settings** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: table-ops-dialog (WO table settings surface)
- ✅ L4 **ctx.paragraph-advanced-settings** [ctx-menu] → WO: ctx data-ctx=paragraphSettings (leptos #ctx-menu item; acts — opens a surface — census-ctx-acts.json ctx:paragraphSettings)
- ✅ L4 **ctx.create-new-style** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=FormattingAsStyle -> wo:style-from-format host channel (style-save owned by h
- ✅ L4 **ctx.update-1-style** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=FormattingAsStyle -> wo:style-from-format host channel (style-update owned by
- ✅ L4 **ctx.update-entire-table** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=UpdateTOC / openUpdateTocDialog (whole-TOC update)
- ✅ L4 **ctx.update-page-numbers-only** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: UpdateTOC dialog — toc-update select has 'Update page numbers only' option (refreshToc rel
- ✅ L4 **ctx.follow-move** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=FollowMove
- ✅ L4 **ctx.ignore** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=Ignore
- ✅ L4 **ctx.ignore-all** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=IgnoreAll
- ✅ L4 **ctx.add-to-dictionary** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=AddToDictionary
- ✅ L4 **ctx.spellcheck** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Review ribbon spellcheck / F7 (not in ctx)
- ✅ L4 **ctx.text-direction** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextDirection
- ✅ L4 **ctx.horizontal** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextDirHorizontal
- ✅ L4 **ctx.rotate-text-down** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextDirRotateDown
- ✅ L4 **ctx.rotate-text-up** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TextDirRotateUp
- ✅ L4 **ctx.start-new-list** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=StartNewList
- ✅ L4 **ctx.set-numbering-value** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=SetNumberingValue -> NumberingValueDialog + applyNumberingValue (native ol sp
- ✅ L4 **ctx.continue-numbering** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ContinueNumbering -> continueNumbering (native ol merge)
- ✅ L4 **ctx.adjust-list-indents** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=AdjustListIndents -> ListIndentsDialog + applyListIndents (margin-left/text-i
- ✅ L4 **ctx.bullets-and-numbering** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=BulletsAndNumbering -> BulletsNumberingDialog (list-style-type + start; round
- ✅ L4 **ctx.update-field** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=UpdateField
- ✅ L4 **ctx.edit-field** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=EditField
- ✅ L4 **ctx.toggle-field-codes** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ToggleFieldCodes
- ✅ L4 **ctx.equation-settings** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=EquationSettings
- ✅ L4 **ctx.select** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: browser native selection
- ✅ L4 **ctx.row** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableDeleteRow
- ✅ L4 **ctx.column** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableDeleteCol
- ✅ L4 **ctx.cell** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableDeleteCell -> deleteTableCell (shift left + row cleanup)
- ✅ L4 **ctx.column-left** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableColLeft
- ✅ L4 **ctx.column-right** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableColRight
- ✅ L4 **ctx.row-above** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableRowAbove
- ✅ L4 **ctx.row-below** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableRowBelow
- ✅ L4 **ctx.cells** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TableDeleteCell -> deleteTableCell (single-cell surface; OO multi-cell select
- ✅ L4 **ctx.page-break-before** [ctx-menu] → WO: ctx data-ctx=pageBreak (leptos #ctx-menu item; acts — mutates the model — census-ctx-acts.json ctx:pageBreak)
- ✅ L4 **ctx.frame-advanced-settings** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=FrameSettings
- ✅ L4 **ctx.drop-cap-settings** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: dropcap-dialog (btn/ctx)
- ✅ L4 **ctx.table-of-contents-settings** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=TocSettings
- ✅ L4 **ctx.update-table-of-contents** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=UpdateTOC
- ✅ L4 **ctx.clear-field** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: ctx data-ctx=ClearField (empties page-number/[data-field])
- ✅ L4 **ctx.group** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp group (groupSelectedObjects)
- ✅ L4 **ctx.ungroup** [ctx-menu] → WO: leptos #ctx-menu does not ship this (menu ships 11: cut, copy, paste, printSelection, pageBreak, keepLines, paragraphSettings, addComment, link, formattingAsStyle, ai-assistant); prior pointer: Layout tab objectOp ungroup (ungroupSelectedObjects)
- ✅ L4 **dialog.find-dialog.l4** [dialog] (3 OO fields) → WO: find-l4 (find-dialog-l4.test.mjs)

## nondocx — 6 features (L0:0 L1:0 L3:0)
- ✅ L2 **nondocx.sheet.l4** [conformance] → WO: sheet (wasm sheet-leptos app) live conformance probe (sheet-l4-conformance.test.mjs)
- ✅ L2 **nondocx.slide.l4** [conformance] → WO: slide (wasm presentation-leptos app) live conformance probe (slide-l4-conformance.test.mjs)
- ✅ L2 **sheet.ribbon.leptos** [conformance] → WO: sheet-leptos live ribbon census (sheet-ribbon-leptos.test.mjs)
- ✅ L2 **presentation.ribbon.leptos** [conformance] → WO: presentation-leptos live ribbon census (presentation-ribbon-leptos.test.mjs)
- ✅ L2 **pdf.ribbon.leptos** [conformance] → WO: pdf-leptos live ribbon census (pdf-ribbon-leptos.test.mjs)
- ✅ L2 **visio.ribbon.leptos** [conformance] → WO: visio-leptos live ribbon census (visio-ribbon-leptos.test.mjs)

## word-dom — 1 features (L0:0 L1:0 L3:0)
- ✅ L2 **word-dom.flows.gate** [conformance] → WO: word-dom live gate flows (gate/common.sh → gate/<flow>.cjs, judged like gate/accept.sh)

## security — 5 features (L0:0 L1:0 L3:0)
- ✅ L2 **security.auth.required** [security-property] → WO: server auth/WOPI test pins (wo-docserver::auth_audit::p1_every_mutating_route_rejects_unauthenticated_request, wo-docserver::auth_audit::p1_login_rejects_invalid_credentials… +4 more; 28 lib tests in core/crates/wo-docserver/src/auth_audit.rs + 3 identity-service bin tests)
- ✅ L2 **security.token.validation** [security-property] → WO: server auth/WOPI test pins (wo-docserver::auth_audit::p2_session_token_wrong_signature_is_rejected, wo-docserver::auth_audit::p2_session_token_tampered_payload_is_rejected… +10 more; 28 lib tests in core/crates/wo-docserver/src/auth_audit.rs + 3 identity-service bin tests)
- ✅ L2 **security.wopi.locks** [security-property] → WO: server auth/WOPI test pins (wo-docserver::auth_audit::p3_conflicting_holder_cannot_lock_unlock_or_refresh, wo-docserver::auth_audit::p3_release_requires_the_holder_and_frees_the_file… +4 more; 28 lib tests in core/crates/wo-docserver/src/auth_audit.rs + 3 identity-service bin tests)
- ✅ L2 **security.path.traversal** [security-property] → WO: server auth/WOPI test pins (wo-docserver::auth_audit::p4_dictionary_rejects_dotdot_traversal, wo-docserver::auth_audit::p4_dictionary_absolute_targets_are_contained_in_the_root… +2 more; 28 lib tests in core/crates/wo-docserver/src/auth_audit.rs + 3 identity-service bin tests)
- ✅ L2 **security.identity.sessions** [security-property] → WO: server auth/WOPI test pins (oidc_mod::audit_session_tests::p5_login_registers_a_session_and_unknown_state_is_rejected, oidc_mod::audit_session_tests::p5_session_state_is_single_use… +1 more; 28 lib tests in core/crates/wo-docserver/src/auth_audit.rs + 3 identity-service bin tests)
