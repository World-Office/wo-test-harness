# ODT-PLANE — the ODT lane's honest report (and the next campaign's seed)

Measured artifacts, quoted verbatim: `census/census/census-odt-acts.json` (the ODT walk) against
`census/census/census-persist-acts.json` (the docx truth: 95 survivors). This file is the ODT lane's
own record: what the canonical ODT save keeps, what it drops, and — in THE DROP REGISTER — the
exact per-row diffs a future ODT serializer campaign must fix. Nothing here is aspirational; every
number is the measurement.

## 1. THE LANE

- **saveFile (the canonical ODT save)** = the exported wasm binding `serialize_document_to_odt(<live handle>)`
  — the exact export the ribbon's `saveFile` command runs (ops/file.rs `doc_to_odt`). The probe drives it
  directly through the app's own bindings module, then boots the written `.odt` back.
- **the open leg** = `Doc::open` sniffs the ODT mimetype → `create_odt_model` → the `odf_to_docx_body`
  bridge → the same `DocxBody` JSON `woProbe('model')` reads. Probe seam note, verbatim:
  > SAVE = bindings.serialize_document_to_odt(<live handle>) — the app's own exported engine binding (the exact wasm export saveFile runs for the canonical ODT save) → the bytes written to dist/wo-odt-saved-<row>.odt → REBOOT = the app boots ?doc=<saved>.odt through its own parse leg (the X-ODT-OPEN mimetype sniff → create_odt_model → the odf_to_docx_body bridge → the SAME DocxBody JSON woProbe('model') reads)
- **the X-ODT-OPEN commit** (quoted from the artifact's `odtActsProbe.odtOpenFix`):
  > 0be97ac82816ccee642de9e30b07cf9d35620e0c Doc::open sniffs the ODT mimetype → create_odt_model (odf_to_docx_body bridge) — ONE seam for the ?doc= boot
- **measured**: 2026-12-26T07:44:38.570Z (`wo-odt-wire odt acts phase (local build)`, probe `census/census/census-odt-acts.cjs`, served from http://127.0.0.1:43465/).
- **repo HEADs**: server HEAD 605c54c6b00031ef105086bf271a6d11011912b7 (the local af merge carrying X-ODT-OPEN; the probe's in-process `git fetch` failed so `originMainCarriesOdtOpen` is `null` — recorded honestly, cosmetic only).
  Base docx-lane probe ran at server HEAD 14de66320f50e1a19e9dac7c321694651a601a05, generated 2026-12-22T17:52:42.710Z.
  Dist sanity: js `wo-ribbon-leptos-812e8bd60b788f2e.js` (191201 B) `jsHasOdtSave=true`; wasm `wo-ribbon-leptos-fbe1650a765368a0_bg.wasm` (8018149 B) `wasmHasOdtSniff=true`; `distNewerThanHead=true`.
- **fixture**: `rich-fixture.docx`; walked rows: 94 (the base's 95th survivor is `control.seed-roundtrip`, a control row, re-proven here by `control.pure-reload` and NOT double-counted).

## 2. THE KEEP-RATE

**15/94 survives** — survives 15 / lost 79 / session-state 0, of the 94 docx-lane survivors re-walked through the ODT lane (2 controls measured separately, excluded from the denominator).

The docx lane kept **95/95**. The ODT lane keeps **15/94**. That is the finding: the ODT bridge (`serialize_document_to_odt` → `odf_to_docx_body`) is far thinner than the docx serializer, and until this walk nobody knew by how much. No floor was applied — this is the measurement. The artifact's own note, verbatim:

> THE FINDING: the honest keep-rate of the docx-lane survivors through the ODT lane. The docx lane kept 95/95; the ODT bridge (serialize_document_to_odt → odf_to_docx_body) is thinner and its number was unknown until this walk. No floor was applied — this is the measurement. The base's 95th survivor is its own control row (control.seed-roundtrip, not a ROWS-table row); it is re-proven on this lane by control.pure-reload (typed text THROUGH the ODT save lane → reboot → survives) and not double-counted in this denominator.

**One-line summary**: the ODT lane is good at *paragraph-level text and structure edits* — alignment/justify, undo, typing, paste, paste-without-format, tracked-change combine, keep-lines-together, z-order, text→table — and it drops *all page geometry* (0/23), *nearly all run formatting* (1/12 measured formatting rows), *all equation/text-box/text-art inserts* (0/14 insert rows), *all embedded-chart annotations* (0/8), *all field-ish rows it cannot model* (captions, cross-references, TOF, links) and most formatting shortcut keys (bold/italic/underline/font-size).

Survivor rows (15): `ctx.align-center`, `ctx.align-left`, `ctx.align-right`, `ctx.bring-to-foreground`, `ctx.justify`, `ctx.keep-lines-together`, `ctx.send-to-background`, `formatting.decrease-indent-ctrl-shift-m`, `review.combine`, `shortcut.deleteleftchar`, `shortcut.deleterightchar`, `shortcut.editundo`, `shortcut.paste`, `shortcut.pastetextwithoutformat`, `table.convert-text-to-table`.

## 3. THE COMPARISON TABLE

Per subject: the ledger id | the docx-lane verdict (the truth base) | the ODT-lane verdict | the quoted evidence delta (verbatim tail of the row's `evidence`, from "the live model …"; `|` inside quotes is markdown-escaped). All 94 measured rows appear; the 2 control rows follow, marked and excluded from the keep-rate.

| ledger id | docx verdict | ODT verdict | quoted evidence delta (verbatim) |
|---|---|---|---|
| `formatting.highlight-color` | survives | **lost** | the live model MUTATED (37594 → 37638 B; diff keys: blocks[0].runs[1].highlight, blocks[1].runs[3].highlight, blocks[2].runs[0].highlight, blocks[3].runs[0].highlight, blocks[4].runs[0].highlight, blocks[5].runs[0].highlight, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.highlight-color.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 8 changed path(s) — blocks[0].runs[1].highlight: pre-save "000000" → reloaded null \| blocks[1].runs[3].highlight: pre- |
| `formatting.font-color` | survives | **lost** | the live model MUTATED (37594 → 37638 B; diff keys: blocks[0].runs[1].color, blocks[1].runs[3].color, blocks[2].runs[0].color, blocks[3].runs[0].color, blocks[4].runs[0].color, blocks[5].runs[0].color, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha a8b8e5527c12d9ff, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.font-color.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].color: pre-save "000000" → reloaded null \| blocks[1].runs[3].color: pre-save "000000" → reloaded null \| blocks[7] |
| `formatting.shading` | survives | **lost** | the live model MUTATED (37594 → 37666 B; diff keys: blocks[0].properties.shading, blocks[1].properties.shading, blocks[2].properties.shading, blocks[3].properties.shading, blocks[4].properties.shading, blocks[5].properties.shading, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.shading.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 8 changed path(s) — blocks[0].properties.shading: pre-save "D9D9D9" → reloaded null \| blocks[1].properties.shading: pre-save  |
| `formatting.borders` | survives | **lost** | the live model MUTATED (37594 → 39610 B; diff keys: blocks[0].properties.borders.bottom.color, blocks[0].properties.borders.bottom.size, blocks[0].properties.borders.bottom.space, blocks[0].properties.borders.bottom.style, blocks[0].properties.borders.left.color, blocks[0].properties.borders.left.size, … (+122 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.borders.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 128 changed path(s) — blocks[0].properties.bor |
| `review.combine` | survives | **survives** | the live model MUTATED (37523 → 38604 B; diff keys: blocks[8].fields[/], blocks[8].kind, blocks[8].properties.alignment, blocks[8].properties.bidi, blocks[8].properties.contextual_spacing, blocks[8].properties.ilvl, … (+47 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1732 B, sha e6563ec2f96f98fd, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-review.combine.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-sa |
| `shortcut.endparagraph` | survives | **lost** | the live model MUTATED (37594 → 38638 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+179 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha c61f5f8e9af04c8e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.endparagraph.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 106 changed path(s) — blocks[6].runs[0].text: pre-save "" → reloaded "a field table of contents for update-toc," \| blocks[7].runs[0].text: pre-save "a field table of contents for upda |
| `page.margins` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.margins.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.orientation` | survives | **lost** | the live model MUTATED (37523 → 37546 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.orientation.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.columns` | survives | **lost** | the live model MUTATED (37523 → 37535 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 1 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.columns.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.breaks` | survives | **lost** | the live model MUTATED (37594 → 38637 B; diff keys: blocks[6].properties.page_break_before, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+180 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1788 B, sha c3f6d07758e84533, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.breaks.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 107 changed path(s) — blocks[6].properties.page_break_before: pre-save true → reloaded false \| blocks[6].runs[0].text: pre-save "" → reloaded "a field table  |
| `page.narrow` | survives | **lost** | the live model MUTATED (37523 → 37541 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.narrow.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.wide` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.wide.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.custom-margins` | survives | **lost** | the live model MUTATED (37523 → 37543 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.custom-margins.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-se |
| `page.us-letter` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.us-letter.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.us-legal` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.us-legal.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.a5` | survives | **lost** | the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.a5.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.b5` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.b5.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.envelope-10` | survives | **lost** | the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.envelope-10.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.envelope-dl` | survives | **lost** | the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.envelope-dl.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.tabloid` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.tabloid.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.a3` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.a3.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.tabloid-oversize` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.tabloid-oversize.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.roc-16k` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.roc-16k.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.envelope-choukei-3` | survives | **lost** | the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.envelope-choukei-3.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.super-b-a3` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.super-b-a3.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.custom-page-size` | survives | **lost** | the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.custom-page-size.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measur |
| `page.two` | survives | **lost** | the live model MUTATED (37523 → 37535 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.two.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.three` | survives | **lost** | the live model MUTATED (37523 → 37535 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.three.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `page.custom-columns` | survives | **lost** | the live model MUTATED (37523 → 37666 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.custom-columns.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge g |
| `ctx.insert-caption` | survives | **lost** | the live model MUTATED (37594 → 42214 B; diff keys: blocks[6].fields[/], blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+315 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 9d96c30f888c1c4f, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.insert-caption.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 203 changed path(s) |
| `ctx.align-left` | survives | **survives** | the live model MUTATED (37594 → 37596 B; diff keys: blocks[5].properties.alignment); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1777 B, sha 1455474fe504cad4, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.align-left.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].properties.alignment="Left") — the mutation survives the ODT save→reboot. |
| `ctx.align-center` | survives | **survives** | the live model MUTATED (37594 → 37598 B; diff keys: blocks[5].properties.alignment); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1772 B, sha 11f73e9f2b5ad644, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.align-center.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].properties.alignment="Center") — the mutation survives the ODT save→reboot. |
| `ctx.align-right` | survives | **survives** | the live model MUTATED (37594 → 37597 B; diff keys: blocks[5].properties.alignment); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1776 B, sha 23f288a008171235, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.align-right.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].properties.alignment="Right") — the mutation survives the ODT save→reboot. |
| `ctx.axis-titles` | survives | **lost** | the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_axis_titles); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.axis-titles.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_axis_titles: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.chart-title` | survives | **lost** | the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_title); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.chart-title.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_title: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.data-labels` | survives | **lost** | the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_data_labels); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.data-labels.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_data_labels: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.error-bars` | survives | **lost** | the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_error_bars); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.error-bars.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_error_bars: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.gridlines` | survives | **lost** | the live model MUTATED (38080 → 38081 B; diff keys: charts[0].show_axes); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.gridlines.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_axes: pre-save false → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.legend` | survives | **lost** | the live model MUTATED (38080 → 38081 B; diff keys: charts[0].show_legend); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.legend.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_legend: pre-save false → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.trendline` | survives | **lost** | the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_trendline); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.trendline.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_trendline: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.up-down-bars` | survives | **lost** | the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_up_down_bars); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.up-down-bars.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_up_down_bars: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.bring-to-foreground` | survives | **survives** | the live model MUTATED (38639 → 38639 B; diff keys: ); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.bring-to-foreground.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (0 path(s) re-read: ) — the mutation survives the ODT save→reboot. |
| `ctx.send-to-background` | survives | **survives** | the live model MUTATED (38639 → 38639 B; diff keys: ); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.send-to-background.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (0 path(s) re-read: ) — the mutation survives the ODT save→reboot. |
| `ctx.in-line-with-text` | survives | **lost** | the live model MUTATED (38080 → 38078 B; diff keys: charts[0].wrap_mode); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.in-line-with-text.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].wrap_mode: pre-save "none" → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.top-and-bottom` | survives | **lost** | the live model MUTATED (38080 → 38088 B; diff keys: charts[0].wrap_mode); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.top-and-bottom.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].wrap_mode: pre-save "top-and-bottom" → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `ctx.accept-change` | survives | **lost** | the live model MUTATED (53572 → 52348 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].text, … (+88 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha b79f7d8f93b53396, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.accept-change.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 |
| `ctx.reject-change` | survives | **lost** | the live model MUTATED (53572 → 36640 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].all_caps, … (+900 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.reject-change.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model L |
| `ctx.link` | survives | **lost** | the live model MUTATED (37594 → 39968 B; diff keys: blocks[0].runs[1].hyperlink_rid, blocks[0].runs[1].text, blocks[0].runs[2].hyperlink_rid, blocks[0].runs[3].hyperlink_rid, blocks[1].runs[3].hyperlink_rid, blocks[1].runs[3].text, … (+18 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, |
| `ctx.justify` | survives | **survives** | the live model MUTATED (37594 → 37596 B; diff keys: blocks[5].properties.alignment); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1780 B, sha 8b15e53c5808fcdb, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.justify.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].properties.alignment="Both") — the mutation survives the ODT save→reboot. |
| `ctx.paragraph-advanced-settings` | survives | **lost** | the live model MUTATED (37594 → 37618 B; diff keys: blocks[5].properties.alignment, blocks[5].properties.indent_first_line, blocks[5].properties.spacing_after, blocks[5].properties.spacing_line_rule, blocks[5].properties.widow_control); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1822 B, sha 99c4c37a80fafce8, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.paragraph-advanced-settings.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — blocks[5].properties.sp |
| `ctx.page-break-before` | survives | **lost** | the live model MUTATED (37594 → 38637 B; diff keys: blocks[6].properties.page_break_before, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+180 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1788 B, sha c3f6d07758e84533, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.page-break-before.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 107 changed path(s) — blocks[6].properties.page_break_before: pre-save true → reloaded false \| blocks[6].runs[0].text |
| `ctx.keep-lines-together` | survives | **survives** | the live model MUTATED (37594 → 37593 B; diff keys: blocks[5].properties.keep_lines); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1789 B, sha c1b97be0d28ed0ca, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.keep-lines-together.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].properties.keep_lines=true) — the mutation survives the ODT save→reboot. |
| `insert.breaks` | survives | **lost** | the live model MUTATED (37594 → 38637 B; diff keys: blocks[6].properties.page_break_before, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+180 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1788 B, sha c3f6d07758e84533, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.breaks.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 107 changed path(s) — blocks[6].properties.page_break_before: pre-save true → reloaded false \| blocks[6].runs[0].text: pre-save "" → reloaded "a field table of content |
| `insert.text-box` | survives | **lost** | the live model MUTATED (37594 → 38922 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+195 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1760 B, sha 124673504c7d3f7e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.text-box.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 82 changed path(s) — blocks[6].pr |
| `insert.text-art` | survives | **lost** | the live model MUTATED (37594 → 38649 B; diff keys: blocks[6].runs[0].bold, blocks[6].runs[0].color, blocks[6].runs[0].font_size, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, … (+182 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1832 B, sha b11fa979b8e10287, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.text-art.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 66 changed path(s) — blocks[8].runs[0].comment_anchor.Start: pre-save " |
| `insert.fractions` | survives | **lost** | the live model MUTATED (37594 → 38805 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1766 B, sha 008bda944676d7d3, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.fractions.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «a |
| `insert.scripts` | survives | **lost** | the live model MUTATED (37594 → 38787 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1760 B, sha 03b24a38528776e9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.scripts.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent» → reloa |
| `insert.radicals` | survives | **lost** | the live model MUTATED (37594 → 38799 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1764 B, sha 3d9793216a63ddbc, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.radicals.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent |
| `insert.integrals` | survives | **lost** | the live model MUTATED (37594 → 38823 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha 23af837f37342a34, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.integrals.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: |
| `insert.large-operators` | survives | **lost** | the live model MUTATED (37594 → 38811 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1767 B, sha b2c867743870c017, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.large-operators.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: p |
| `insert.brackets` | survives | **lost** | the live model MUTATED (37594 → 38787 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 5a6b72a51b3aed79, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.brackets.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent» → relo |
| `insert.functions` | survives | **lost** | the live model MUTATED (37594 → 38790 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 829eb0a940c6c99d, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.functions.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent» → r |
| `insert.accents` | survives | **lost** | the live model MUTATED (37594 → 38811 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1764 B, sha d617065f6dde6be6, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.accents.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save  |
| `insert.limits-and-logarithms` | survives | **lost** | the live model MUTATED (37594 → 38814 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1766 B, sha d5054ab61298525d, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.limits-and-logarithms.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0] |
| `insert.operators` | survives | **lost** | the live model MUTATED (37594 → 38823 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 1 ms, 1762 B, sha a8e5304dac0b41ed, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.operators.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: |
| `insert.matrices` | survives | **lost** | the live model MUTATED (37594 → 38817 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha 1f20b71f9d7adef4, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.matrices.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre- |
| `formatting.font` | survives | **lost** | the live model MUTATED (37594 → 37649 B; diff keys: blocks[0].runs[1].font, blocks[1].runs[3].font, blocks[2].runs[0].font, blocks[3].runs[0].font, blocks[4].runs[0].font, blocks[5].runs[0].font, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1807 B, sha f7efa664aa740eb4, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.font.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font: pre-save "Georgia" → reloaded null \| blocks[1].runs[3].font: pre-save "Georgia" → reloaded null  |
| `formatting.font-size` | survives | **lost** | the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha 062a0e323f2f58ab, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.font-size.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 28 → reloaded null \| blocks[1].runs[3].font_size: pre-save 28 → reloaded null \| blocks[7].runs[1].font_ |
| `formatting.increment-font-size-ctrl` | survives | **lost** | the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha 062a0e323f2f58ab, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.increment-font-size-ctrl.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 28 → reloaded null \| blocks[1].runs[3].font_size: pre-save 28 → reloaded null \| blocks[7]. |
| `formatting.decrement-font-size-ctrl` | survives | **lost** | the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1805 B, sha dbbbafb71bbbbb64, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.decrement-font-size-ctrl.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 22 → reloaded null \| blocks[1].runs[3].font_size: pre-save 22 → reloaded null \| blocks[7]. |
| `formatting.decrease-indent-ctrl-shift-m` | survives | **survives** | the live model MUTATED (37546 → 37546 B; diff keys: blocks[7].properties.ilvl); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1848 B, sha ffef9eb4de4f3e5c, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.decrease-indent-ctrl-shift-m.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[7].properties.ilvl=0) — the mutation survives the ODT save→reboot. |
| `formatting.paragraph-line-spacing` | survives | **lost** | the live model MUTATED (37594 → 37506 B; diff keys: blocks[0].properties.spacing_line, blocks[1].properties.spacing_line, blocks[2].properties.spacing_line, blocks[3].properties.spacing_line, blocks[4].properties.spacing_line, blocks[5].properties.spacing_line, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.paragraph-line-spacing.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 8 changed path(s) — blocks[0].properties.spacing_line: pre-save 360 → reloaded null \| blocks[1].properties.spa |
| `formatting.text-direction` | survives | **lost** | the live model MUTATED (37594 → 37593 B; diff keys: blocks[7].properties.bidi); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.text-direction.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — blocks[7].properties.bidi: pre-save true → reloaded false — a named ODT-serializer/bridge gap, measured, never fixed here. |
| `formatting.replace-ctrl-h` | survives | **lost** | the live model MUTATED (37594 → 38154 B; diff keys: blocks[5].runs[0].text, blocks[5].runs[1].all_caps, blocks[5].runs[1].alternate_content, blocks[5].runs[1].bold, blocks[5].runs[1].bookmark, blocks[5].runs[1].color, … (+25 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1756 B, sha ae3cc79aba4f427c, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.replace-ctrl-h.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 31 changed path(s) — blocks[5].runs[0].text: pre-save "a ruPersist probe alp |
| `review.accept` | survives | **lost** | the live model MUTATED (53572 → 52348 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].text, … (+88 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha b79f7d8f93b53396, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-review.accept.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 30 changed pat |
| `review.reject` | survives | **lost** | the live model MUTATED (53572 → 36640 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].all_caps, … (+900 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-review.reject.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 2 changed |
| `table.table-of-figures` | survives | **lost** | the live model MUTATED (37523 → 41074 B; diff keys: blocks[1].fields[0].cached_result, blocks[1].fields[0].instruction, blocks[1].runs[1].field.Instruction, blocks[1].runs[3].text, blocks[2].fields[/], blocks[2].properties.outline_level, … (+293 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1728 B, sha 491c7ac4d6164ca9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-table.table-of-figures.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 175 changed path(s) — blocks[1].fields[0].cached_result: pre-sav |
| `table.convert-text-to-table` | survives | **survives** | the live model MUTATED (37556 → 37810 B; diff keys: blocks[5].fields[/], blocks[5].kind, blocks[5].properties.bidi, blocks[5].properties.contextual_spacing, blocks[5].properties.ilvl, blocks[5].properties.indent_first_line, … (+110 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1778 B, sha fc144df0cff04531, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-table.convert-text-to-table.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (116 path(s) re-read: blocks[5].fields |
| `file.insert` | survives | **lost** | the live model MUTATED (37523 → 38566 B; diff keys: blocks[1].fields[0].cached_result, blocks[1].fields[0].complex, blocks[1].fields[0].dirty, blocks[1].fields[0].instruction, blocks[1].fields[0].kind, blocks[1].fields[0].locked, … (+394 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1744 B, sha 6aa2c7ea701a3e39, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-file.insert.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 217 changed path(s) — blocks[1].properties.page_break_before: pre-save true → reloaded false \| blocks[2].fields[/]: pre-save «absent» → reloaded 0 \| blocks[2].properties.outline_level: |
| `references.caption` | survives | **lost** | the live model MUTATED (37594 → 42214 B; diff keys: blocks[6].fields[/], blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+315 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 9d96c30f888c1c4f, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-references.caption.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 203 changed path(s) — blocks[6].fields[/]: pre-save «absen |
| `references.cross-reference` | survives | **lost** | the live model MUTATED (37594 → 41189 B; diff keys: blocks[5].fields[/], blocks[5].runs[0].text, blocks[5].fields[0].cached_result, blocks[5].fields[0].complex, blocks[5].fields[0].dirty, blocks[5].fields[0].instruction, … (+131 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha edb5d231ae58a20c, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-references.cross-reference.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 137 changed path(s) — blocks[5].fields[/]: pre-save «absent» → reloaded |
| `shortcut.insertlinebreak` | survives | **lost** | the live model MUTATED (37594 → 38638 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+179 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha c61f5f8e9af04c8e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.insertlinebreak.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 106 changed path(s) — blocks[6].runs[0].text: pre-save "" → reloaded "a field table of contents for update-toc," \| blocks[7].runs[0].text: pre-save "a field table of contents |
| `shortcut.deleteleftchar` | survives | **survives** | the live model MUTATED (37594 → 37593 B; diff keys: blocks[5].runs[0].text); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha d7fad765b303cc96, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.deleteleftchar.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].runs[0].text="a ruPersist probe alpha bravo charlie delta. Echo foxtrot golf hotel indianning footer…) — the mutation survives the ODT save→reboot. |
| `shortcut.deleterightchar` | survives | **survives** | the live model MUTATED (37594 → 37593 B; diff keys: blocks[5].runs[0].text); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha c019a47eb10bc50d, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.deleterightchar.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].runs[0].text="a ruPersist probe alpha bravo charlie delta. Echo foxtrot golf hotel india.ning footer…) — the mutation survives the ODT save→reboot. |
| `shortcut.editundo` | survives | **survives** | the live model MUTATED (37594 → 37593 B; diff keys: blocks[5].runs[0].text); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha d7fad765b303cc96, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.editundo.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (1 path(s) re-read: blocks[5].runs[0].text="a ruPersist probe alpha bravo charlie delta. Echo foxtrot golf hotel indianning footer…) — the mutation survives the ODT save→reboot. |
| `shortcut.bold` | survives | **lost** | the live model MUTATED (37594 → 37583 B; diff keys: blocks[0].runs[1].bold, blocks[1].runs[3].bold, blocks[2].runs[0].bold, blocks[3].runs[0].bold, blocks[4].runs[0].bold, blocks[5].runs[0].bold, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1809 B, sha 30772affd6a0fe38, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.bold.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].bold: pre-save true → reloaded null \| blocks[1].runs[3].bold: pre-save true → reloaded null \| blocks[7].runs[1].bold: pre-save true → reloaded null — a named ODT-serializer/bridge gap,  |
| `shortcut.italic` | survives | **lost** | the live model MUTATED (37594 → 37583 B; diff keys: blocks[0].runs[1].italic, blocks[1].runs[3].italic, blocks[2].runs[0].italic, blocks[3].runs[0].italic, blocks[4].runs[0].italic, blocks[5].runs[0].italic, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1805 B, sha cd70bdb4552ef79d, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.italic.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].italic: pre-save true → reloaded null \| blocks[1].runs[3].italic: pre-save true → reloaded null \| blocks[7].runs[1].italic: pre-save true → reloaded null — a named ODT-ser |
| `shortcut.underline` | survives | **lost** | the live model MUTATED (37594 → 37638 B; diff keys: blocks[0].runs[1].underline, blocks[1].runs[3].underline, blocks[2].runs[0].underline, blocks[3].runs[0].underline, blocks[4].runs[0].underline, blocks[5].runs[0].underline, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1817 B, sha 17a7cb2f14eb7b36, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.underline.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].underline: pre-save "Single" → reloaded null \| blocks[1].runs[3].underline: pre-save "Single" → reloaded null \| blocks[7].runs[1].underline: pre-save  |
| `shortcut.increasefontsize` | survives | **lost** | the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha 062a0e323f2f58ab, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.increasefontsize.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 28 → reloaded null \| blocks[1].runs[3].font_size: pre-save 28 → reloaded null \| blocks[7].runs[1].font_size: pre |
| `shortcut.decreasefontsize` | survives | **lost** | the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1805 B, sha dbbbafb71bbbbb64, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.decreasefontsize.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 22 → reloaded null \| blocks[1].runs[3].font_size: pre-save 22 → reloaded null \| blocks[7].runs[1].font_size: pre |
| `shortcut.insertlinebreakmultilineform` | survives | **lost** | the live model MUTATED (37594 → 38638 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+179 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha c61f5f8e9af04c8e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.insertlinebreakmultilineform.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 106 changed path(s) — blocks[6].runs[0].text: pre-save "" → reloaded "a field table of contents for update-toc," \| blocks[7].runs[0].text: pre-save "a field table of c |
| `shortcut.cut` | survives | **lost** | the live model MUTATED (37594 → 24020 B; diff keys: blocks[0].runs[0].comment_anchor.Start, blocks[0].runs[1].all_caps, blocks[0].runs[1].alternate_content, blocks[0].runs[1].bold, blocks[0].runs[1].bookmark, blocks[0].runs[1].color, … (+569 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1542 B, sha 8acb2bd5011f1886, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.cut.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 14 changed path(s) — blocks[0].runs[0].all_caps: pre-save false → reloaded null \| blocks[0].runs[0].bold: pre-save false → reloaded null \| blocks[0].runs[0].color: pre-save null → reload |
| `shortcut.paste` | survives | **survives** | the live model MUTATED (37594 → 31640 B; diff keys: blocks[0].runs[0].comment_anchor.Start, blocks[0].runs[0].text, blocks[0].runs[1].all_caps, blocks[0].runs[1].alternate_content, blocks[0].runs[1].bold, blocks[0].runs[1].bookmark, … (+261 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1733 B, sha b9d7006086bde1d8, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.paste.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (267 path(s) re-read: blocks[0].runs[0].comment_anchor.Start=«absent» \| blocks[0].runs[0].text="alpha beta gamma" \| blocks[0].runs[1] |
| `shortcut.pastetextwithoutformat` | survives | **survives** | the live model MUTATED (37594 → 31640 B; diff keys: blocks[0].runs[0].comment_anchor.Start, blocks[0].runs[0].text, blocks[0].runs[1].all_caps, blocks[0].runs[1].alternate_content, blocks[0].runs[1].bold, blocks[0].runs[1].bookmark, … (+261 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1733 B, sha b9d7006086bde1d8, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.pastetextwithoutformat.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model carries EVERY changed path equal to the pre-save model (267 path(s) re-read: blocks[0].runs[0].comment_anchor.Start=«absent» \| blocks[0].runs[0].text="alpha beta gam |
| `control.zoom-session-state` | session-state | **session-state** (control) | a pure session-state mutation (View > Zoom In) must NOT survive the ODT reboot |
| `control.pure-reload` | lost | **survives** (control) | typed text THROUGH the ODT save lane → ?doc=<saved>.odt reboot: the lane itself must carry a paragraph's text |

## 4. THE DROP REGISTER

Every lost row, with its quoted diff — **this is the seed for the future ODT serializer campaign**. Fix surface: `wo-odf`'s `serializer.rs` / `roundtrip.rs` plus the two bridge halves (`wo-renderer-wasm/src/odt_bridge.rs::docx_body_to_odf` on save, `wo-x2t`/`create_odt_model` `odf_to_docx_body` on reload — a drop can live on either leg). Per row: the suspected part, the verbatim evidence delta, and every lost path (path keys verbatim; the first three paths' pre-save → reloaded values verbatim — the full pre-save payloads live in the artifact).

Suspected-part histogram over the 79 lost rows:

- 23 × structure — sectPr → page-layout (styles.xml)
- 19 × styles — run/paragraph auto-style props
- 11 × structure — math
- 9 × structure — block mapping
- 8 × structure — embedded chart
- 4 × structure — draw:frame anchored objects
- 4 × structure — tracked-changes
- 1 × fields (hyperlink / field instruction / sequence)

### `ctx.accept-change` — suspected: structure/tracked-changes (the accept/reject result text is not carried) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (53572 → 52348 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].text, … (+88 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha b79f7d8f93b53396, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.accept-change.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3
```

lost paths (8): `blocks[6].runs[1].text`, `blocks[6].runs[2].text`, `blocks[6].runs[3].text`, `blocks[6].runs[4].text`, `blocks[6].runs[5].text`, `blocks[6].runs[6].text`, `blocks[6].runs[7].text`, `blocks[6].runs[8].text`

- `blocks[6].runs[1].text`: pre-save `" "` → reloaded `null`
- `blocks[6].runs[2].text`: pre-save `"t"` → reloaded `null`
- `blocks[6].runs[3].text`: pre-save `"r"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["ctx.accept-change"].lostPaths`)

### `ctx.axis-titles` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_axis_titles); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.axis-titles.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_axis_titles: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_axis_titles`

- `charts[0].show_axis_titles`: pre-save `true` → reloaded `null`

### `ctx.chart-title` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_title); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.chart-title.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_title: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_title`

- `charts[0].show_title`: pre-save `true` → reloaded `null`

### `ctx.data-labels` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_data_labels); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.data-labels.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_data_labels: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_data_labels`

- `charts[0].show_data_labels`: pre-save `true` → reloaded `null`

### `ctx.error-bars` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_error_bars); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.error-bars.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_error_bars: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_error_bars`

- `charts[0].show_error_bars`: pre-save `true` → reloaded `null`

### `ctx.gridlines` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38081 B; diff keys: charts[0].show_axes); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.gridlines.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_axes: pre-save false → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_axes`

- `charts[0].show_axes`: pre-save `false` → reloaded `null`

### `ctx.in-line-with-text` — suspected: structure/draw:frame anchored objects (wrap / z-order) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38078 B; diff keys: charts[0].wrap_mode); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.in-line-with-text.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].wrap_mode: pre-save "none" → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].wrap_mode`

- `charts[0].wrap_mode`: pre-save `"none"` → reloaded `null`

### `ctx.insert-caption` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 42214 B; diff keys: blocks[6].fields[/], blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+315 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 9d96c30f888c1c4f, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.insert-caption.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 203 changed path(s)
```

lost paths (8): `blocks[6].fields[/]`, `blocks[6].runs[0].text`, `blocks[6].fields[0].cached_result`, `blocks[6].fields[0].complex`, `blocks[6].fields[0].dirty`, `blocks[6].fields[0].instruction`, `blocks[6].fields[0].kind`, `blocks[6].fields[0].locked`

- `blocks[6].fields[/]`: pre-save `null` → reloaded `0`
- `blocks[6].runs[0].text`: pre-save `"Figure "` → reloaded `"Figure 1: Figure 1"`
- `blocks[6].fields[0].cached_result`: pre-save `"1"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["ctx.insert-caption"].lostPaths`)

### `ctx.legend` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38081 B; diff keys: charts[0].show_legend); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.legend.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_legend: pre-save false → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_legend`

- `charts[0].show_legend`: pre-save `false` → reloaded `null`

### `ctx.link` — suspected: fields/hyperlink (hyperlink_rid → text:a) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 39968 B; diff keys: blocks[0].runs[1].hyperlink_rid, blocks[0].runs[1].text, blocks[0].runs[2].hyperlink_rid, blocks[0].runs[3].hyperlink_rid, blocks[1].runs[3].hyperlink_rid, blocks[1].runs[3].text, … (+18 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms,
```

lost paths (8): `blocks[0].runs[1].hyperlink_rid`, `blocks[0].runs[1].text`, `blocks[0].runs[2].hyperlink_rid`, `blocks[0].runs[3].hyperlink_rid`, `blocks[1].runs[3].hyperlink_rid`, `blocks[1].runs[3].text`, `blocks[1].runs[4].hyperlink_rid`, `blocks[2].runs[0].hyperlink_rid`

- `blocks[0].runs[1].hyperlink_rid`: pre-save `"rId8"` → reloaded `null`
- `blocks[0].runs[1].text`: pre-save `"alpha beta gammaFirst chapterFirst chapterSecond chapterThe rich fixture carries the states the parity sweep measures:a ruPersist probe alpha bravo charlie del` → reloaded `null`
- `blocks[0].runs[2].hyperlink_rid`: pre-save `"rId8"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["ctx.link"].lostPaths`)

### `ctx.page-break-before` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: styles (run/paragraph auto-style props: bidi, contextual_spacing); fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38637 B; diff keys: blocks[6].properties.page_break_before, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+180 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1788 B, sha c3f6d07758e84533, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.page-break-before.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 107 changed path(s) — blocks[6].properties.page_break_before: pre-save true → reloaded false | blocks[6].runs[0].text
```

lost paths (8): `blocks[6].properties.page_break_before`, `blocks[6].runs[0].text`, `blocks[7].runs[0].text`, `blocks[8].fields[/]`, `blocks[8].kind`, `blocks[8].properties.alignment`, `blocks[8].properties.bidi`, `blocks[8].properties.contextual_spacing`

- `blocks[6].properties.page_break_before`: pre-save `true` → reloaded `false`
- `blocks[6].runs[0].text`: pre-save `""` → reloaded `"a field table of contents for update-toc,"`
- `blocks[7].runs[0].text`: pre-save `"a field table of contents for update-toc,"` → reloaded `"and an anchored comment for resolve and delete."`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["ctx.page-break-before"].lostPaths`)

### `ctx.paragraph-advanced-settings` — suspected: styles (run/paragraph auto-style props: spacing_line) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37594 → 37618 B; diff keys: blocks[5].properties.alignment, blocks[5].properties.indent_first_line, blocks[5].properties.spacing_after, blocks[5].properties.spacing_line_rule, blocks[5].properties.widow_control); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1822 B, sha 99c4c37a80fafce8, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.paragraph-advanced-settings.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — blocks[5].properties.sp
```

lost paths (1): `blocks[5].properties.spacing_line_rule`

- `blocks[5].properties.spacing_line_rule`: pre-save `"Auto"` → reloaded `null`

### `ctx.reject-change` — suspected: structure/tracked-changes (the accept/reject result text is not carried) — docx verdict: survives — 2 lost path(s)

```
the live model MUTATED (53572 → 36640 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].all_caps, … (+900 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.reject-change.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model L
```

lost paths (2): `blocks[6].runs[1].text`, `blocks[6].runs[1].revision`

- `blocks[6].runs[1].text`: pre-save `" table of contents for update-toc,"` → reloaded `null`
- `blocks[6].runs[1].revision`: pre-save `null` → reloaded `null`

### `ctx.top-and-bottom` — suspected: structure/draw:frame anchored objects (wrap / z-order) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38088 B; diff keys: charts[0].wrap_mode); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.top-and-bottom.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].wrap_mode: pre-save "top-and-bottom" → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].wrap_mode`

- `charts[0].wrap_mode`: pre-save `"top-and-bottom"` → reloaded `null`

### `ctx.trendline` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_trendline); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.trendline.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_trendline: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_trendline`

- `charts[0].show_trendline`: pre-save `true` → reloaded `null`

### `ctx.up-down-bars` — suspected: structure/embedded chart (no ODF chart part on the ODT side) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (38080 → 38079 B; diff keys: charts[0].show_up_down_bars); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-ctx.up-down-bars.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — charts[0].show_up_down_bars: pre-save true → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `charts[0].show_up_down_bars`

- `charts[0].show_up_down_bars`: pre-save `true` → reloaded `null`

### `file.insert` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: styles (run/paragraph auto-style props: bold, strikethrough, color, all_caps, double_strike); fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37523 → 38566 B; diff keys: blocks[1].fields[0].cached_result, blocks[1].fields[0].complex, blocks[1].fields[0].dirty, blocks[1].fields[0].instruction, blocks[1].fields[0].kind, blocks[1].fields[0].locked, … (+394 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1744 B, sha 6aa2c7ea701a3e39, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-file.insert.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 217 changed path(s) — blocks[1].properties.page_break_before: pre-save true → reloaded false | blocks[2].fields[/]: pre-save «absent» → reloaded 0 | blocks[2].properties.outline_level:
```

lost paths (8): `blocks[1].properties.page_break_before`, `blocks[2].fields[/]`, `blocks[2].properties.outline_level`, `blocks[2].runs[0].all_caps`, `blocks[2].runs[0].bold`, `blocks[2].runs[0].color`, `blocks[2].runs[0].double_strikethrough`, `blocks[2].runs[0].field`

- `blocks[1].properties.page_break_before`: pre-save `true` → reloaded `false`
- `blocks[2].fields[/]`: pre-save `null` → reloaded `0`
- `blocks[2].properties.outline_level`: pre-save `null` → reloaded `1`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["file.insert"].lostPaths`)

### `formatting.borders` — suspected: styles (run/paragraph auto-style props: color, borders) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 39610 B; diff keys: blocks[0].properties.borders.bottom.color, blocks[0].properties.borders.bottom.size, blocks[0].properties.borders.bottom.space, blocks[0].properties.borders.bottom.style, blocks[0].properties.borders.left.color, blocks[0].properties.borders.left.size, … (+122 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.borders.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 128 changed path(s) — blocks[0].properties.bor
```

lost paths (8): `blocks[0].properties.borders.bottom.color`, `blocks[0].properties.borders.bottom.size`, `blocks[0].properties.borders.bottom.space`, `blocks[0].properties.borders.bottom.style`, `blocks[0].properties.borders.left.color`, `blocks[0].properties.borders.left.size`, `blocks[0].properties.borders.left.space`, `blocks[0].properties.borders.left.style`

- `blocks[0].properties.borders.bottom.color`: pre-save `"000000"` → reloaded `null`
- `blocks[0].properties.borders.bottom.size`: pre-save `8` → reloaded `null`
- `blocks[0].properties.borders.bottom.space`: pre-save `1` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["formatting.borders"].lostPaths`)

### `formatting.decrement-font-size-ctrl` — suspected: styles (run/paragraph auto-style props: font_size, font) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1805 B, sha dbbbafb71bbbbb64, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.decrement-font-size-ctrl.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 22 → reloaded null | blocks[1].runs[3].font_size: pre-save 22 → reloaded null | blocks[7].
```

lost paths (3): `blocks[0].runs[1].font_size`, `blocks[1].runs[3].font_size`, `blocks[7].runs[1].font_size`

- `blocks[0].runs[1].font_size`: pre-save `22` → reloaded `null`
- `blocks[1].runs[3].font_size`: pre-save `22` → reloaded `null`
- `blocks[7].runs[1].font_size`: pre-save `22` → reloaded `null`

### `formatting.font` — suspected: styles (run/paragraph auto-style props: font) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37649 B; diff keys: blocks[0].runs[1].font, blocks[1].runs[3].font, blocks[2].runs[0].font, blocks[3].runs[0].font, blocks[4].runs[0].font, blocks[5].runs[0].font, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1807 B, sha f7efa664aa740eb4, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.font.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font: pre-save "Georgia" → reloaded null | blocks[1].runs[3].font: pre-save "Georgia" → reloaded null 
```

lost paths (3): `blocks[0].runs[1].font`, `blocks[1].runs[3].font`, `blocks[7].runs[1].font`

- `blocks[0].runs[1].font`: pre-save `"Georgia"` → reloaded `null`
- `blocks[1].runs[3].font`: pre-save `"Georgia"` → reloaded `null`
- `blocks[7].runs[1].font`: pre-save `"Georgia"` → reloaded `null`

### `formatting.font-color` — suspected: styles (run/paragraph auto-style props: color) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37638 B; diff keys: blocks[0].runs[1].color, blocks[1].runs[3].color, blocks[2].runs[0].color, blocks[3].runs[0].color, blocks[4].runs[0].color, blocks[5].runs[0].color, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha a8b8e5527c12d9ff, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.font-color.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].color: pre-save "000000" → reloaded null | blocks[1].runs[3].color: pre-save "000000" → reloaded null | blocks[7]
```

lost paths (3): `blocks[0].runs[1].color`, `blocks[1].runs[3].color`, `blocks[7].runs[1].color`

- `blocks[0].runs[1].color`: pre-save `"000000"` → reloaded `null`
- `blocks[1].runs[3].color`: pre-save `"000000"` → reloaded `null`
- `blocks[7].runs[1].color`: pre-save `"000000"` → reloaded `null`

### `formatting.font-size` — suspected: styles (run/paragraph auto-style props: font_size, font) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha 062a0e323f2f58ab, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.font-size.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 28 → reloaded null | blocks[1].runs[3].font_size: pre-save 28 → reloaded null | blocks[7].runs[1].font_
```

lost paths (3): `blocks[0].runs[1].font_size`, `blocks[1].runs[3].font_size`, `blocks[7].runs[1].font_size`

- `blocks[0].runs[1].font_size`: pre-save `28` → reloaded `null`
- `blocks[1].runs[3].font_size`: pre-save `28` → reloaded `null`
- `blocks[7].runs[1].font_size`: pre-save `28` → reloaded `null`

### `formatting.highlight-color` — suspected: styles (run/paragraph auto-style props: highlight) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 37638 B; diff keys: blocks[0].runs[1].highlight, blocks[1].runs[3].highlight, blocks[2].runs[0].highlight, blocks[3].runs[0].highlight, blocks[4].runs[0].highlight, blocks[5].runs[0].highlight, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.highlight-color.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 8 changed path(s) — blocks[0].runs[1].highlight: pre-save "000000" → reloaded null | blocks[1].runs[3].highlight: pre-
```

lost paths (8): `blocks[0].runs[1].highlight`, `blocks[1].runs[3].highlight`, `blocks[2].runs[0].highlight`, `blocks[3].runs[0].highlight`, `blocks[4].runs[0].highlight`, `blocks[5].runs[0].highlight`, `blocks[6].runs[0].highlight`, `blocks[7].runs[1].highlight`

- `blocks[0].runs[1].highlight`: pre-save `"000000"` → reloaded `null`
- `blocks[1].runs[3].highlight`: pre-save `"000000"` → reloaded `null`
- `blocks[2].runs[0].highlight`: pre-save `"000000"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["formatting.highlight-color"].lostPaths`)

### `formatting.increment-font-size-ctrl` — suspected: styles (run/paragraph auto-style props: font_size, font) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha 062a0e323f2f58ab, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.increment-font-size-ctrl.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 28 → reloaded null | blocks[1].runs[3].font_size: pre-save 28 → reloaded null | blocks[7].
```

lost paths (3): `blocks[0].runs[1].font_size`, `blocks[1].runs[3].font_size`, `blocks[7].runs[1].font_size`

- `blocks[0].runs[1].font_size`: pre-save `28` → reloaded `null`
- `blocks[1].runs[3].font_size`: pre-save `28` → reloaded `null`
- `blocks[7].runs[1].font_size`: pre-save `28` → reloaded `null`

### `formatting.paragraph-line-spacing` — suspected: styles (run/paragraph auto-style props: spacing_line) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 37506 B; diff keys: blocks[0].properties.spacing_line, blocks[1].properties.spacing_line, blocks[2].properties.spacing_line, blocks[3].properties.spacing_line, blocks[4].properties.spacing_line, blocks[5].properties.spacing_line, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.paragraph-line-spacing.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 8 changed path(s) — blocks[0].properties.spacing_line: pre-save 360 → reloaded null | blocks[1].properties.spa
```

lost paths (8): `blocks[0].properties.spacing_line`, `blocks[1].properties.spacing_line`, `blocks[2].properties.spacing_line`, `blocks[3].properties.spacing_line`, `blocks[4].properties.spacing_line`, `blocks[5].properties.spacing_line`, `blocks[6].properties.spacing_line`, `blocks[7].properties.spacing_line`

- `blocks[0].properties.spacing_line`: pre-save `360` → reloaded `null`
- `blocks[1].properties.spacing_line`: pre-save `360` → reloaded `null`
- `blocks[2].properties.spacing_line`: pre-save `360` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["formatting.paragraph-line-spacing"].lostPaths`)

### `formatting.replace-ctrl-h` — suspected: styles (run/paragraph auto-style props: bold, strikethrough, color, all_caps, alternate_content, double_strike) — also: comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38154 B; diff keys: blocks[5].runs[0].text, blocks[5].runs[1].all_caps, blocks[5].runs[1].alternate_content, blocks[5].runs[1].bold, blocks[5].runs[1].bookmark, blocks[5].runs[1].color, … (+25 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1756 B, sha ae3cc79aba4f427c, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.replace-ctrl-h.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 31 changed path(s) — blocks[5].runs[0].text: pre-save "a ruPersist probe alp
```

lost paths (8): `blocks[5].runs[0].text`, `blocks[5].runs[1].all_caps`, `blocks[5].runs[1].alternate_content`, `blocks[5].runs[1].bold`, `blocks[5].runs[1].bookmark`, `blocks[5].runs[1].color`, `blocks[5].runs[1].comment_anchor`, `blocks[5].runs[1].double_strikethrough`

- `blocks[5].runs[0].text`: pre-save `"a ruPersist probe alpha "` → reloaded `"a ruPersist probe alpha BRAVO charlie delta. Echo foxtrot golf hotel india.nning footer for remove-footer,"`
- `blocks[5].runs[1].all_caps`: pre-save `false` → reloaded `null`
- `blocks[5].runs[1].alternate_content`: pre-save `null` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["formatting.replace-ctrl-h"].lostPaths`)

### `formatting.shading` — suspected: styles (run/paragraph auto-style props: shading) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 37666 B; diff keys: blocks[0].properties.shading, blocks[1].properties.shading, blocks[2].properties.shading, blocks[3].properties.shading, blocks[4].properties.shading, blocks[5].properties.shading, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.shading.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 8 changed path(s) — blocks[0].properties.shading: pre-save "D9D9D9" → reloaded null | blocks[1].properties.shading: pre-save 
```

lost paths (8): `blocks[0].properties.shading`, `blocks[1].properties.shading`, `blocks[2].properties.shading`, `blocks[3].properties.shading`, `blocks[4].properties.shading`, `blocks[5].properties.shading`, `blocks[6].properties.shading`, `blocks[7].properties.shading`

- `blocks[0].properties.shading`: pre-save `"D9D9D9"` → reloaded `null`
- `blocks[1].properties.shading`: pre-save `"D9D9D9"` → reloaded `null`
- `blocks[2].properties.shading`: pre-save `"D9D9D9"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["formatting.shading"].lostPaths`)

### `formatting.text-direction` — suspected: styles (run/paragraph auto-style props: bidi) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37594 → 37593 B; diff keys: blocks[7].properties.bidi); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-formatting.text-direction.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — blocks[7].properties.bidi: pre-save true → reloaded false — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `blocks[7].properties.bidi`

- `blocks[7].properties.bidi`: pre-save `true` → reloaded `false`

### `insert.accents` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38811 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1764 B, sha d617065f6dde6be6, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.accents.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save 
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"hat x + bar y"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.accents"].lostPaths`)

### `insert.brackets` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38787 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 5a6b72a51b3aed79, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.brackets.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent» → relo
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"[a+b]"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.brackets"].lostPaths`)

### `insert.breaks` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: styles (run/paragraph auto-style props: bidi, contextual_spacing); fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38637 B; diff keys: blocks[6].properties.page_break_before, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+180 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1788 B, sha c3f6d07758e84533, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.breaks.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 107 changed path(s) — blocks[6].properties.page_break_before: pre-save true → reloaded false | blocks[6].runs[0].text: pre-save "" → reloaded "a field table of content
```

lost paths (8): `blocks[6].properties.page_break_before`, `blocks[6].runs[0].text`, `blocks[7].runs[0].text`, `blocks[8].fields[/]`, `blocks[8].kind`, `blocks[8].properties.alignment`, `blocks[8].properties.bidi`, `blocks[8].properties.contextual_spacing`

- `blocks[6].properties.page_break_before`: pre-save `true` → reloaded `false`
- `blocks[6].runs[0].text`: pre-save `""` → reloaded `"a field table of contents for update-toc,"`
- `blocks[7].runs[0].text`: pre-save `"a field table of contents for update-toc,"` → reloaded `"and an anchored comment for resolve and delete."`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.breaks"].lostPaths`)

### `insert.fractions` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38805 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1766 B, sha 008bda944676d7d3, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.fractions.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «a
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"(a+b)/(c-d)"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.fractions"].lostPaths`)

### `insert.functions` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38790 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 829eb0a940c6c99d, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.functions.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent» → r
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"sin(x)"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.functions"].lostPaths`)

### `insert.integrals` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38823 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha 23af837f37342a34, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.integrals.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math:
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"integral_0^1 x dx"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.integrals"].lostPaths`)

### `insert.large-operators` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38811 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1767 B, sha b2c867743870c017, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.large-operators.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: p
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"sum_(i=1)^n i"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.large-operators"].lostPaths`)

### `insert.limits-and-logarithms` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38814 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1766 B, sha d5054ab61298525d, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.limits-and-logarithms.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0]
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"lim_(x to 0) x"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.limits-and-logarithms"].lostPaths`)

### `insert.matrices` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38817 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha 1f20b71f9d7adef4, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.matrices.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"matrix(a,b;c,d)"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.matrices"].lostPaths`)

### `insert.operators` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38823 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 1 ms, 1762 B, sha a8e5304dac0b41ed, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.operators.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math:
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"a plus or minus b"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.operators"].lostPaths`)

### `insert.radicals` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38799 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1764 B, sha 3d9793216a63ddbc, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.radicals.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"sqrt(x+1)"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.radicals"].lostPaths`)

### `insert.scripts` — suspected: structure/math (no OdfTextContent::Math variant in the bridge) — also: styles (run/paragraph auto-style props: all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38787 B; diff keys: blocks[6].runs[0].math, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+183 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1760 B, sha 03b24a38528776e9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.scripts.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 70 changed path(s) — blocks[6].runs[0].math: pre-save «absent» → reloa
```

lost paths (8): `blocks[6].runs[0].math`, `blocks[6].runs[0].math.display`, `blocks[6].runs[0].math.linear_text`, `blocks[6].runs[0].math.verbatim`, `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`

- `blocks[6].runs[0].math`: pre-save `null` → reloaded `null`
- `blocks[6].runs[0].math.display`: pre-save `true` → reloaded `null`
- `blocks[6].runs[0].math.linear_text`: pre-save `"x^2_1"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.scripts"].lostPaths`)

### `insert.text-art` — suspected: structure/draw:frame anchored objects (wrap / z-order) — also: styles (run/paragraph auto-style props: bold, color, all_caps, alternate_content); comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38649 B; diff keys: blocks[6].runs[0].bold, blocks[6].runs[0].color, blocks[6].runs[0].font_size, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, … (+182 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1832 B, sha b11fa979b8e10287, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.text-art.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 66 changed path(s) — blocks[8].runs[0].comment_anchor.Start: pre-save "
```

lost paths (8): `blocks[8].runs[0].comment_anchor.Start`, `blocks[8].runs[0].text`, `blocks[8].runs[1].all_caps`, `blocks[8].runs[1].alternate_content`, `blocks[8].runs[1].bold`, `blocks[8].runs[1].bookmark`, `blocks[8].runs[1].color`, `blocks[8].runs[1].comment_anchor`

- `blocks[8].runs[0].comment_anchor.Start`: pre-save `"2"` → reloaded `null`
- `blocks[8].runs[0].text`: pre-save `""` → reloaded `"and an anchored comment for resolve and delete."`
- `blocks[8].runs[1].all_caps`: pre-save `false` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.text-art"].lostPaths`)

### `insert.text-box` — suspected: structure/draw:frame anchored objects (wrap / z-order) — also: styles (run/paragraph auto-style props: color, borders) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38922 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+195 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1760 B, sha 124673504c7d3f7e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-insert.text-box.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 82 changed path(s) — blocks[6].pr
```

lost paths (8): `blocks[6].properties.borders.bottom.color`, `blocks[6].properties.borders.bottom.size`, `blocks[6].properties.borders.bottom.space`, `blocks[6].properties.borders.bottom.style`, `blocks[6].properties.borders.left.color`, `blocks[6].properties.borders.left.size`, `blocks[6].properties.borders.left.space`, `blocks[6].properties.borders.left.style`

- `blocks[6].properties.borders.bottom.color`: pre-save `"000000"` → reloaded `null`
- `blocks[6].properties.borders.bottom.size`: pre-save `6` → reloaded `null`
- `blocks[6].properties.borders.bottom.space`: pre-save `4` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["insert.text-box"].lostPaths`)

### `page.a3` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.a3.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"16840\" w:h=\"23820\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.a5` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.a5.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"8391\" w:h=\"11906\" w:orient=\"portrait\"/><w:pgMar w` → reloaded `null`

### `page.b5` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.b5.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"10318\" w:h=\"14570\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.breaks` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — also: structure/block mapping (block kind, page_break_before, outline_level); styles (run/paragraph auto-style props: bidi, contextual_spacing); fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38637 B; diff keys: blocks[6].properties.page_break_before, blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+180 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1788 B, sha c3f6d07758e84533, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.breaks.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 107 changed path(s) — blocks[6].properties.page_break_before: pre-save true → reloaded false | blocks[6].runs[0].text: pre-save "" → reloaded "a field table 
```

lost paths (8): `blocks[6].properties.page_break_before`, `blocks[6].runs[0].text`, `blocks[7].runs[0].text`, `blocks[8].fields[/]`, `blocks[8].kind`, `blocks[8].properties.alignment`, `blocks[8].properties.bidi`, `blocks[8].properties.contextual_spacing`

- `blocks[6].properties.page_break_before`: pre-save `true` → reloaded `false`
- `blocks[6].runs[0].text`: pre-save `""` → reloaded `"a field table of contents for update-toc,"`
- `blocks[7].runs[0].text`: pre-save `"a field table of contents for update-toc,"` → reloaded `"and an anchored comment for resolve and delete."`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["page.breaks"].lostPaths`)

### `page.columns` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37535 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 1 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.columns.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"12240\" w:h=\"15840\"/><w:pgMar w:top=\"1440\" w:right` → reloaded `null`

### `page.custom-columns` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37666 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.custom-columns.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge g
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"12240\" w:h=\"15840\"/><w:pgMar w:top=\"1440\" w:right` → reloaded `null`

### `page.custom-margins` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37543 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.custom-margins.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-se
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"11900\" w:h=\"16840\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.custom-page-size` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.custom-page-size.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measur
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"11339\" w:h=\"14173\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.envelope-10` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.envelope-10.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"5940\" w:h=\"13680\" w:orient=\"portrait\"/><w:pgMar w` → reloaded `null`

### `page.envelope-choukei-3` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.envelope-choukei-3.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"6803\" w:h=\"13323\" w:orient=\"portrait\"/><w:pgMar w` → reloaded `null`

### `page.envelope-dl` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37544 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.envelope-dl.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"6236\" w:h=\"12472\" w:orient=\"portrait\"/><w:pgMar w` → reloaded `null`

### `page.margins` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.margins.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"11900\" w:h=\"16840\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.narrow` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37541 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.narrow.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"11900\" w:h=\"16840\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.orientation` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37546 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.orientation.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"16840\" w:h=\"11900\" w:orient=\"landscape\"/><w:pgMar` → reloaded `null`

### `page.roc-16k` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.roc-16k.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"11170\" w:h=\"15591\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.super-b-a3` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.super-b-a3.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"18720\" w:h=\"27360\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.tabloid` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.tabloid.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"15840\" w:h=\"24480\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.tabloid-oversize` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.tabloid-oversize.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"15840\" w:h=\"25920\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.three` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37535 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.three.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"12240\" w:h=\"15840\"/><w:pgMar w:top=\"1440\" w:right` → reloaded `null`

### `page.two` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37535 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.two.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"12240\" w:h=\"15840\"/><w:pgMar w:top=\"1440\" w:right` → reloaded `null`

### `page.us-legal` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.us-legal.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"12240\" w:h=\"20160\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.us-letter` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.us-letter.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"12240\" w:h=\"15840\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `page.wide` — suspected: structure/sectPr (page geometry → ODF page-layout in styles.xml) — docx verdict: survives — 1 lost path(s)

```
the live model MUTATED (37523 → 37545 B; diff keys: raw_sect_pr); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1708 B, sha d840f186367ef8d9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-page.wide.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 1 changed path(s) — raw_sect_pr: pre-save "<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPag… → reloaded null — a named ODT-serializer/bridge gap, measured, never fixed here.
```

lost paths (1): `raw_sect_pr`

- `raw_sect_pr`: pre-save `"<w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId6\"/><w:type w:val=\"nextPage\"/><w:pgSz w:w=\"11900\" w:h=\"16840\" w:orient=\"portrait\"/><w:pgMar ` → reloaded `null`

### `references.caption` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 42214 B; diff keys: blocks[6].fields[/], blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, … (+315 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1761 B, sha 9d96c30f888c1c4f, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-references.caption.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 203 changed path(s) — blocks[6].fields[/]: pre-save «absen
```

lost paths (8): `blocks[6].fields[/]`, `blocks[6].runs[0].text`, `blocks[6].fields[0].cached_result`, `blocks[6].fields[0].complex`, `blocks[6].fields[0].dirty`, `blocks[6].fields[0].instruction`, `blocks[6].fields[0].kind`, `blocks[6].fields[0].locked`

- `blocks[6].fields[/]`: pre-save `null` → reloaded `0`
- `blocks[6].runs[0].text`: pre-save `"Figure "` → reloaded `"Figure 1: Figure 1"`
- `blocks[6].fields[0].cached_result`: pre-save `"1"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["references.caption"].lostPaths`)

### `references.cross-reference` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 41189 B; diff keys: blocks[5].fields[/], blocks[5].runs[0].text, blocks[5].fields[0].cached_result, blocks[5].fields[0].complex, blocks[5].fields[0].dirty, blocks[5].fields[0].instruction, … (+131 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha edb5d231ae58a20c, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-references.cross-reference.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 137 changed path(s) — blocks[5].fields[/]: pre-save «absent» → reloaded
```

lost paths (8): `blocks[5].fields[/]`, `blocks[5].runs[0].text`, `blocks[5].fields[0].cached_result`, `blocks[5].fields[0].complex`, `blocks[5].fields[0].dirty`, `blocks[5].fields[0].instruction`, `blocks[5].fields[0].kind`, `blocks[5].fields[0].locked`

- `blocks[5].fields[/]`: pre-save `null` → reloaded `0`
- `blocks[5].runs[0].text`: pre-save `"a ruPersist probe alpha bravo charlie delta. Echo foxtrot golf hotel india."` → reloaded `"a ruPersist probe alpha bravo charlie delta. Echo foxtrot golf hotel india.First chapternning footer for remove-footer,"`
- `blocks[5].fields[0].cached_result`: pre-save `"First chapter"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["references.cross-reference"].lostPaths`)

### `review.accept` — suspected: structure/tracked-changes (the accept/reject result text is not carried) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (53572 → 52348 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].text, … (+88 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1768 B, sha b79f7d8f93b53396, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-review.accept.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 30 changed pat
```

lost paths (8): `blocks[6].runs[1].text`, `blocks[6].runs[2].text`, `blocks[6].runs[3].text`, `blocks[6].runs[4].text`, `blocks[6].runs[5].text`, `blocks[6].runs[6].text`, `blocks[6].runs[7].text`, `blocks[6].runs[8].text`

- `blocks[6].runs[1].text`: pre-save `" "` → reloaded `null`
- `blocks[6].runs[2].text`: pre-save `"t"` → reloaded `null`
- `blocks[6].runs[3].text`: pre-save `"r"` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["review.accept"].lostPaths`)

### `review.reject` — suspected: structure/tracked-changes (the accept/reject result text is not carried) — docx verdict: survives — 2 lost path(s)

```
the live model MUTATED (53572 → 36640 B; diff keys: blocks[6].runs[1].revision.Start.author, blocks[6].runs[1].revision.Start.date, blocks[6].runs[1].revision.Start.id, blocks[6].runs[1].revision.Start.kind, blocks[6].runs[1].text, blocks[6].runs[2].all_caps, … (+900 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1750 B, sha bcbdd9dc20866f0b, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-review.reject.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 2 changed
```

lost paths (2): `blocks[6].runs[1].text`, `blocks[6].runs[1].revision`

- `blocks[6].runs[1].text`: pre-save `" table of contents for update-toc,"` → reloaded `null`
- `blocks[6].runs[1].revision`: pre-save `null` → reloaded `null`

### `shortcut.bold` — suspected: styles (run/paragraph auto-style props: bold) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37583 B; diff keys: blocks[0].runs[1].bold, blocks[1].runs[3].bold, blocks[2].runs[0].bold, blocks[3].runs[0].bold, blocks[4].runs[0].bold, blocks[5].runs[0].bold, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1809 B, sha 30772affd6a0fe38, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.bold.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].bold: pre-save true → reloaded null | blocks[1].runs[3].bold: pre-save true → reloaded null | blocks[7].runs[1].bold: pre-save true → reloaded null — a named ODT-serializer/bridge gap, 
```

lost paths (3): `blocks[0].runs[1].bold`, `blocks[1].runs[3].bold`, `blocks[7].runs[1].bold`

- `blocks[0].runs[1].bold`: pre-save `true` → reloaded `null`
- `blocks[1].runs[3].bold`: pre-save `true` → reloaded `null`
- `blocks[7].runs[1].bold`: pre-save `true` → reloaded `null`

### `shortcut.cut` — suspected: styles (run/paragraph auto-style props: bold, strikethrough, font_size, font, color, all_caps…) — also: comments (comment_anchor) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 24020 B; diff keys: blocks[0].runs[0].comment_anchor.Start, blocks[0].runs[1].all_caps, blocks[0].runs[1].alternate_content, blocks[0].runs[1].bold, blocks[0].runs[1].bookmark, blocks[0].runs[1].color, … (+569 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1542 B, sha 8acb2bd5011f1886, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.cut.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 14 changed path(s) — blocks[0].runs[0].all_caps: pre-save false → reloaded null | blocks[0].runs[0].bold: pre-save false → reloaded null | blocks[0].runs[0].color: pre-save null → reload
```

lost paths (8): `blocks[0].runs[0].all_caps`, `blocks[0].runs[0].bold`, `blocks[0].runs[0].color`, `blocks[0].runs[0].comment_anchor`, `blocks[0].runs[0].double_strikethrough`, `blocks[0].runs[0].font`, `blocks[0].runs[0].font_size`, `blocks[0].runs[0].font_size_cs`

- `blocks[0].runs[0].all_caps`: pre-save `false` → reloaded `null`
- `blocks[0].runs[0].bold`: pre-save `false` → reloaded `null`
- `blocks[0].runs[0].color`: pre-save `null` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["shortcut.cut"].lostPaths`)

### `shortcut.decreasefontsize` — suspected: styles (run/paragraph auto-style props: font_size, font) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1805 B, sha dbbbafb71bbbbb64, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.decreasefontsize.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 22 → reloaded null | blocks[1].runs[3].font_size: pre-save 22 → reloaded null | blocks[7].runs[1].font_size: pre
```

lost paths (3): `blocks[0].runs[1].font_size`, `blocks[1].runs[3].font_size`, `blocks[7].runs[1].font_size`

- `blocks[0].runs[1].font_size`: pre-save `22` → reloaded `null`
- `blocks[1].runs[3].font_size`: pre-save `22` → reloaded `null`
- `blocks[7].runs[1].font_size`: pre-save `22` → reloaded `null`

### `shortcut.endparagraph` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: styles (run/paragraph auto-style props: bidi, contextual_spacing); fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38638 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+179 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha c61f5f8e9af04c8e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.endparagraph.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 106 changed path(s) — blocks[6].runs[0].text: pre-save "" → reloaded "a field table of contents for update-toc," | blocks[7].runs[0].text: pre-save "a field table of contents for upda
```

lost paths (8): `blocks[6].runs[0].text`, `blocks[7].runs[0].text`, `blocks[8].fields[/]`, `blocks[8].kind`, `blocks[8].properties.alignment`, `blocks[8].properties.bidi`, `blocks[8].properties.contextual_spacing`, `blocks[8].properties.ilvl`

- `blocks[6].runs[0].text`: pre-save `""` → reloaded `"a field table of contents for update-toc,"`
- `blocks[7].runs[0].text`: pre-save `"a field table of contents for update-toc,"` → reloaded `"and an anchored comment for resolve and delete."`
- `blocks[8].fields[/]`: pre-save `0` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["shortcut.endparagraph"].lostPaths`)

### `shortcut.increasefontsize` — suspected: styles (run/paragraph auto-style props: font_size, font) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37572 B; diff keys: blocks[0].runs[1].font_size, blocks[1].runs[3].font_size, blocks[2].runs[0].font_size, blocks[3].runs[0].font_size, blocks[4].runs[0].font_size, blocks[5].runs[0].font_size, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1806 B, sha 062a0e323f2f58ab, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.increasefontsize.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].font_size: pre-save 28 → reloaded null | blocks[1].runs[3].font_size: pre-save 28 → reloaded null | blocks[7].runs[1].font_size: pre
```

lost paths (3): `blocks[0].runs[1].font_size`, `blocks[1].runs[3].font_size`, `blocks[7].runs[1].font_size`

- `blocks[0].runs[1].font_size`: pre-save `28` → reloaded `null`
- `blocks[1].runs[3].font_size`: pre-save `28` → reloaded `null`
- `blocks[7].runs[1].font_size`: pre-save `28` → reloaded `null`

### `shortcut.insertlinebreak` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: styles (run/paragraph auto-style props: bidi, contextual_spacing); fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38638 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+179 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha c61f5f8e9af04c8e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.insertlinebreak.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 106 changed path(s) — blocks[6].runs[0].text: pre-save "" → reloaded "a field table of contents for update-toc," | blocks[7].runs[0].text: pre-save "a field table of contents
```

lost paths (8): `blocks[6].runs[0].text`, `blocks[7].runs[0].text`, `blocks[8].fields[/]`, `blocks[8].kind`, `blocks[8].properties.alignment`, `blocks[8].properties.bidi`, `blocks[8].properties.contextual_spacing`, `blocks[8].properties.ilvl`

- `blocks[6].runs[0].text`: pre-save `""` → reloaded `"a field table of contents for update-toc,"`
- `blocks[7].runs[0].text`: pre-save `"a field table of contents for update-toc,"` → reloaded `"and an anchored comment for resolve and delete."`
- `blocks[8].fields[/]`: pre-save `0` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["shortcut.insertlinebreak"].lostPaths`)

### `shortcut.insertlinebreakmultilineform` — suspected: structure/block mapping (block kind, page_break_before, outline_level) — also: styles (run/paragraph auto-style props: bidi, contextual_spacing); fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37594 → 38638 B; diff keys: blocks[6].runs[0].text, blocks[7].runs[0].comment_anchor.Start, blocks[7].runs[0].text, blocks[7].runs[1].all_caps, blocks[7].runs[1].alternate_content, blocks[7].runs[1].bold, … (+179 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1754 B, sha c61f5f8e9af04c8e, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.insertlinebreakmultilineform.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 106 changed path(s) — blocks[6].runs[0].text: pre-save "" → reloaded "a field table of contents for update-toc," | blocks[7].runs[0].text: pre-save "a field table of c
```

lost paths (8): `blocks[6].runs[0].text`, `blocks[7].runs[0].text`, `blocks[8].fields[/]`, `blocks[8].kind`, `blocks[8].properties.alignment`, `blocks[8].properties.bidi`, `blocks[8].properties.contextual_spacing`, `blocks[8].properties.ilvl`

- `blocks[6].runs[0].text`: pre-save `""` → reloaded `"a field table of contents for update-toc,"`
- `blocks[7].runs[0].text`: pre-save `"a field table of contents for update-toc,"` → reloaded `"and an anchored comment for resolve and delete."`
- `blocks[8].fields[/]`: pre-save `0` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["shortcut.insertlinebreakmultilineform"].lostPaths`)

### `shortcut.italic` — suspected: styles (run/paragraph auto-style props: italic) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37583 B; diff keys: blocks[0].runs[1].italic, blocks[1].runs[3].italic, blocks[2].runs[0].italic, blocks[3].runs[0].italic, blocks[4].runs[0].italic, blocks[5].runs[0].italic, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1805 B, sha cd70bdb4552ef79d, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.italic.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].italic: pre-save true → reloaded null | blocks[1].runs[3].italic: pre-save true → reloaded null | blocks[7].runs[1].italic: pre-save true → reloaded null — a named ODT-ser
```

lost paths (3): `blocks[0].runs[1].italic`, `blocks[1].runs[3].italic`, `blocks[7].runs[1].italic`

- `blocks[0].runs[1].italic`: pre-save `true` → reloaded `null`
- `blocks[1].runs[3].italic`: pre-save `true` → reloaded `null`
- `blocks[7].runs[1].italic`: pre-save `true` → reloaded `null`

### `shortcut.underline` — suspected: styles (run/paragraph auto-style props: underline) — docx verdict: survives — 3 lost path(s)

```
the live model MUTATED (37594 → 37638 B; diff keys: blocks[0].runs[1].underline, blocks[1].runs[3].underline, blocks[2].runs[0].underline, blocks[3].runs[0].underline, blocks[4].runs[0].underline, blocks[5].runs[0].underline, … (+2 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1817 B, sha 17a7cb2f14eb7b36, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-shortcut.underline.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 3 changed path(s) — blocks[0].runs[1].underline: pre-save "Single" → reloaded null | blocks[1].runs[3].underline: pre-save "Single" → reloaded null | blocks[7].runs[1].underline: pre-save 
```

lost paths (3): `blocks[0].runs[1].underline`, `blocks[1].runs[3].underline`, `blocks[7].runs[1].underline`

- `blocks[0].runs[1].underline`: pre-save `"Single"` → reloaded `null`
- `blocks[1].runs[3].underline`: pre-save `"Single"` → reloaded `null`
- `blocks[7].runs[1].underline`: pre-save `"Single"` → reloaded `null`

### `table.table-of-figures` — suspected: styles (run/paragraph auto-style props: bold, color, all_caps) — also: fields (block field map / field instruction) — docx verdict: survives — 8 lost path(s)

```
the live model MUTATED (37523 → 41074 B; diff keys: blocks[1].fields[0].cached_result, blocks[1].fields[0].instruction, blocks[1].runs[1].field.Instruction, blocks[1].runs[3].text, blocks[2].fields[/], blocks[2].properties.outline_level, … (+293 more)); THEN the ODT save lane (serialize_document_to_odt(handle 1000, 0 ms, 1728 B, sha 491c7ac4d6164ca9, zip magic=true, first entry 'mimetype', parts 5, carries mimetype,content.xml,styles.xml,meta.xml; the save left the canvas bitmap-identical — a pure read) → ?doc=wo-odt-saved-table.table-of-figures.odt reboot through the mimetype-sniff leg (status 'ready'): the reloaded model LOST 175 changed path(s) — blocks[1].fields[0].cached_result: pre-sav
```

lost paths (8): `blocks[1].fields[0].cached_result`, `blocks[1].fields[0].instruction`, `blocks[1].runs[1].field.Instruction`, `blocks[1].runs[3].text`, `blocks[2].fields[/]`, `blocks[2].runs[0].all_caps`, `blocks[2].runs[0].bold`, `blocks[2].runs[0].color`

- `blocks[1].fields[0].cached_result`: pre-save `"No table of figures entries found."` → reloaded `null`
- `blocks[1].fields[0].instruction`: pre-save `" TOC \\c \"Figure\" \\h "` → reloaded `null`
- `blocks[1].runs[1].field.Instruction`: pre-save `" TOC \\c \"Figure\" \\h "` → reloaded `null`
- (+5 more; full pre-save payloads in `census/census/census-odt-acts.json` → `results["table.table-of-figures"].lostPaths`)

## 5. THE CONTROLS

Two controls rode the same walk; neither counts in the keep-rate denominator.

### `control.zoom-session-state` — verdict **session-state** (register: view-state)

Control statement, verbatim: *a pure session-state mutation (View > Zoom In) must NOT survive the ODT reboot*

```
wo-odt-wire odt acts phase (local build) CONTROL session-state: booted ?doc=rich-fixture.docx (zoom 100%), clicked #zoom-in on tab:view (ok=true) — the status bar's zoom readout moved 100% → 110% while woProbe('model') stayed BYTE-IDENTICAL (37523 B before = after; the zoom is view state, not document state); THEN the ODT save lane (serialize_document_to_odt(handle 1000) → wo-odt-saved-control-zoom.odt, 1708 B, first zip entry 'mimetype') and the ?doc=wo-odt-saved-control-zoom.odt reboot (status 'ready'): the app boots at zoom 100% again — the session's zoom was never in the ODT file, and the reloaded model is the same document as the fixture boot (9955 B vs 37523 B — the odf_to_docx_body bridge's representation, measured and quoted). A row's survival below can only come from the SAVED ODT.
```

### `control.pure-reload` — verdict **survives** (register: control)

Control statement, verbatim: *typed text THROUGH the ODT save lane → ?doc=<saved>.odt reboot: the lane itself must carry a paragraph's text*

```
wo-odt-wire odt acts phase (local build) CONTROL pure-reload (the lane's smoke): typed 71 chars on the fixture boot (model 37523 → 10026 B, mutated=true), saved through the ODT lane (serialize_document_to_odt(handle 1000, 0 ms) → wo-odt-saved-control-pure-reload.odt, 1802 B, zip magic=true, first entry 'mimetype', mimetype stored=true, parts 5), rebooted ?doc=wo-odt-saved-control-pure-reload.odt through the X-ODT-OPEN parse leg (status 'ready'): the reloaded model CARRIES the typed text ('Persist probe alpha bravo' found) — the ODT lane is real; a row's lost verdict is the serializer's, not the lane's
```

The base docx lane's `control.seed-roundtrip` (its 95th survivor) is the row this lane re-proves as `control.pure-reload` — the lane smoke, not a subject row.

## 6. THE TRAPS

Rig facts the next ODT campaign must know (each one cost the probe real iterations):

1. **The mimetype sniff is the only open seam.** `?doc=<saved>.odt` works ONLY because `Doc::open` sniffs the ODT mimetype (`PK` magic + `mimetype` + `opendocument` in the first 300 bytes) → `create_odt_model` → `odf_to_docx_body`. `new_document`'s default is still `docx` on purpose (protect/is_restricted flows read DOCX parts from stored bytes) — don't 'fix' that flip as a side effect.
2. **The engine's ODT zip has EOCD entry-count = 0.** Count-based package readers silently return `{}` on ODT. Walk the central directory by the `PK\x01\x02` signature. The saved package is 5 parts with `mimetype` FIRST and stored uncompressed (method 0); there is no `settings.xml`.
3. **Seeding goes through `.page canvas`.** Gestures are anchored by clicking `.page canvas` `first()` at hard-coded offsets (e.g. `{x:120,y:220}`, `{x:140,y:250}`) — a caret/selection seed that misses the canvas silently seeds nothing, and the row then 'loses' a mutation that never happened. Always assert `mutated=true` before trusting a verdict.
4. **`#tab-collaboration`, not `#tab-review`.** Every review op (comment/accept/reject/compare/combine/chat/display-mode) is driven by clicking `#tab-collaboration`; there is no `#tab-review`. The ops panel is `#ops-review.open` *inside* the collaboration tab. Clicking a non-existent tab id throws — the row dies before the save leg.
5. **The dist builds are flock'd and stale dist is a silent killer.** Trunk rebuilds must run under `flock /tmp/wo-trunk.lock trunk build --release` (≈60 min incl. wasm-opt download); the shared server dist historically predated the X-ODT-OPEN fix. Assert the lane before walking: grep the dist JS for `serialize_document_to_odt` and the wasm for `application/vnd.oasis` (`jsHasOdtSave`/`wasmHasOdtSniff` in the artifact).
6. **The handle scan is node-only-identifier poison.** The live handle is DISCOVERED by `dump_model(h) === woProbe('model')` over h=1000..1200, never assumed — and the `try` around it swallows errors, so a bare `Buffer` ReferenceError inside a page callback eats the scan and the probe reports 'no live handle matched'. NO node identifiers inside page callbacks; pass bytes back via btoa chunking (page callbacks stay Buffer-free).
7. **Keep-rate bookkeeping.** Do NOT put control rows in the denominator: the base's 95th survivor is `control.seed-roundtrip` (a control), re-proven here as `control.pure-reload`. Denominator = the walked rows = 94.

---

*Generated from `census/census/census-odt-acts.json` (2026-12-26T07:44:38.570Z) vs `census/census/census-persist-acts.json` (2026-12-22T17:52:42.710Z). /usr/bin/python3 only; no numbers hand-edited.*
