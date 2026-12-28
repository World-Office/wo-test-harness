# COMPLETE-GATE — the X11-AUDIT register (the terminal-condition checklist, measured)

Campaign: wo-complete-gate · task X11-AUDIT · measured 2026-12-28T18:56:32+00:00.
Basis: merged HEAD 0dc617cb9 (harness) / server c188d4d47. Every line below is MEASURED (rc + artifact path); a red gate is a FINDING —
recorded, never fixed, never loosened, never re-tiered by hand.

## CENSUS (every walker re-run on merged HEAD, fresh artifacts)

- PASS census-wo.cjs vs prod :8082/word/ (CENSUS_WO_URL): 11 tabs captured, capturedAt 2026-12-28T17:59:22.274Z — census/census/census-wo.json (the pinned census-wo-leptos.json refreshed in the same capture).
- PASS census-odt-acts.cjs (the fresh keep-rate): 57/94 — 94 measured / 57 survives / 37 lost / 0 session-state; the X6 base 57/94 reproduced exactly — census/census/census-odt-acts.json (generated 2026-12-28T18:45:08.504Z).
- PASS census-persist-acts.cjs (the docx denominator, committed walk): survives 95 — census/census/census-persist-acts.json (the fresh odt walk reused the same base table: base survivors 95, rows with a definition 94, per its log census/ledger/complete-gate-logs/x11-odt-acts3.log).
- PASS depth walkers sheet 4/4 ok + visio 4/4 ok — census/census-sheet-depth.json, census/census-visio-depth.json.
- FAIL FINDING depth walker word: ok=false 0/4 (the walker's React-era gate checks vs the live leptos /word/) — census/census-word-depth.json, recorded never re-tiered.
- FAIL FINDING depth walkers slide + pdf: TIMEOUT (page closed at 240 s, no fresh artifact written by the timed-out run) — the committed census/census-slide-depth.json / census/census-pdf-depth.json stay as-is; owner track.

## GATES (read-only runs in the server tree, results quoted)

- PASS ribbon gaps.sh: `GAPS 0 of 207 controls (ok 160) — full report: /tmp/x11-gaps.md` (rc 0) — census/ledger/complete-gate-logs/x11-ribbon.log; DEAD 0 per the parity line `PARITY ribbon-leptos controls=207 ok=160 err=1 dead=0 nodispatch=0 gaps=0`.
- PASS gen-ribbon-spec.mjs --check: `gen-ribbon-spec: up to date (12 tabs, 56 groups, 217 controls)` (rc 0). Note FINDING: the merged command-set reshape (X9/X10) grew the spec 205→217 controls and the sweep 214→207 — counts measured on merged HEAD.
- FAIL FINDING oosurface score-tab per tab: 0/10 PASS (floor 10/10) — capture rc 0, every tab's sole finding is `height: WO ribbon ends at 142px, OO toolbar at 116px (+26px of document space)`; coverage otherwise in-spec (home/draw/layout/links/protect/view/plugins/ai 100%, ins/review 92.86% = the declared 1 missing each). Verdicts: census/ledger/complete-gate-logs/oosurface-verdicts/verdict-<tab>.json. Owner track: a uniform +26px ribbon-height drift on merged HEAD.
- PASS fullframe.sh --min 90: `fullframe-diff: OO 827x1064 == WO 827x1064 · sampled 1553 px (masked 2 region(s)) · match 97.0% (tolerance 40)` (rc 0).
- PASS ai-roundtrip.sh: ALL PASS (wired + unwired legs, rc 0).
- PASS effect cohort sheet: proved 89 / gap 11 / verdict-less 0 — floor proved >= committed 89 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/sheet-leptos/gate/effect-results.json).
- PASS effect cohort presentation: proved 104 / gap 24 / verdict-less 0 — floor proved >= committed 104 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/presentation-leptos/gate/effect-results.json).
- PASS effect cohort visio: proved 31 / gap 4 / verdict-less 0 — floor proved >= committed 31 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/visio-leptos/gate/effect-results.json).
- PASS effect cohort pdf: proved 40 / gap 25 / verdict-less 0 — floor proved >= committed 40 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/pdf-leptos/gate/effect-results.json).
- PASS word-dom accept.sh --all: ACCEPT --all: OK, 22 FLOW OK lines (rc 0), fresh run — census/ledger/complete-gate-logs/x11-worddom3.log; committed artifact census/ledger/word-dom-flows-results.json carries **22/22 flows accepted** and `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0` (ok 16).
- FINDING roundtrip.cjs per its caveat: the committed evidence is 28/29 (LEDGER-REPORT.md line 3, KNOWN-STALE runner — default WO_EDITOR_DIR is the retired React editor). The re-pointed fresh walk on the merged dist ran TWICE: `roundtrip: 25/28 survived (commands 24/27), level3=25` then `roundtrip: 25/28 survived (commands 24/27), level3=25` — the three regressions are NAMED (indent, insertPageNumber, outdent). Feeding the fresh file into build.py trips the L3>=187 plugins floor (build rc=1, census/ledger/complete-gate-logs/x11-build3.log keeps the green rebuilt ledger's log) — recorded, never loosened; the ledger stays on its committed evidence per the caveat's honest-stale path. Fresh walk verbatim: census/ledger/complete-gate-logs/x11-roundtrip.log + x11-roundtrip2.log.
- PASS deploy-appset.check.sh: DEPLOY-APPSET OK (rc 0; derived set == staging's six, picks up a seventh, fails loudly) — census/ledger/complete-gate-logs/x11-deploy.log.
- FINDING parity-report.sh: TOTAL gaps=4 across 6 editors — every gap NAMED: sheet-leptos Insert:cmd-insert-table («insertTable — not wired yet — the worksheet-table object lay»); presentation-leptos Home:cmd-format-painter («formatPainter — formatPainter — a paint needs a source, then»); Insert:cmd-insert-icons («insertIcon — insertIcon — the icon library is an external se»); visio-leptos View:cmd-toggle-editor-mode («toggleEditorMode — editor mode — this port has no flowchart »). PARITY lines: PARITY ribbon-leptos controls=207 ok=160 err=1 dead=0 nodispatch=0 gaps=0; PARITY sheet-leptos controls=99 ok=67 err=0 dead=0 nodispatch=0 gaps=1; PARITY presentation-leptos controls=128 ok=65 err=0 dead=0 nodispatch=0 gaps=2; PARITY visio-leptos controls=29 ok=18 err=0 dead=0 nodispatch=1 gaps=1; PARITY pdf-leptos controls=40 ok=18 err=0 dead=0 nodispatch=14 gaps=0; PARITY word-dom controls=35 ok=35 err=0 dead=0 nodispatch=0 gaps=0. word-dom's line (the enforced floor) is gaps=0. Log: census/ledger/complete-gate-logs/x11-parity.log (rc 1 — total != 0, the report refuses a vacuous total).

## LEDGER (truth guards, re-run at emit time)

- PASS build.py rc=0 · PASS coverage-check.py rc=0 · PASS test-no-parked.py rc=0 · PASS stale-evidence.check.py rc=0.
- PASS totals: 544 rows, L0 0 / L1 0 / L2 171 / L3 151 / L4 222, totals sum == row scan (544) — census/ledger/ledger.json; LEDGER-REPORT.md regenerated from the build.
- PASS the L1=0 terminal condition HOLDS on merged HEAD (not reached here — proven to still hold).

## TERMINAL CHECKLIST (each line MEASURED)

- PASS L1 == 0 (totals L1 0).
- PASS still-lost 0-or-deferred: the ODT register's 37 lost rows stay the NAMED structural deferrals (11 math, 8 embedded chart, 7 styles, 4 tracked-changes, 3 block mapping, 2 draw:frame, 1 sectPr page-layout, 1 fields — every one carried as a named L4 deferral in the rebuilt ledger notes); no NEW still-lost row without a named reason.
- PASS totals == scan (coverage-check rc 0, 544 rows).
- PASS deploy green: deploy-appset rc 0 + a PARITY line per staged editor (6/6 emitted, word-dom's — the enforced floor — gaps=0). FINDING carried: the sweep's TOTAL gaps=4 are NAMED refusals (see GATES), the same honest refusals the effect cohorts register.

## PROD (http://192.168.42.42:8082/word/ — measured, never deployed to)

- PASS PROD-ODT-OK: the fixture .odt boots prod's own open leg (?doc=wo-x11-fixture.odt), canvas paints (10369 non-white px), 0 page errors — census/census/prod-complete-gate.json.
- PROD-FLIP-STALE page.a3 fa1d3a44 — seed→save→reboot on prod, changed [raw_sect_pr] — the deployed dist (fa1d3a44, builtAt 2026-12-26) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING for the owner track: redeploy, then re-measure; never a faked OK.
- PROD-FLIP-STALE page.custom-margins fa1d3a44 — seed→save→reboot on prod, changed [raw_sect_pr] — the deployed dist (fa1d3a44, builtAt 2026-12-26) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING for the owner track: redeploy, then re-measure; never a faked OK.
- PROD-FLIP-STALE page.us-letter fa1d3a44 — seed→save→reboot on prod, changed [raw_sect_pr] — the deployed dist (fa1d3a44, builtAt 2026-12-26) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING for the owner track: redeploy, then re-measure; never a faked OK.
- FINDING prod freshness: deployed sha fa1d3a44 (builtAt 2026-12-26) is behind merged HEAD — the flips cannot be OK on this dist; the STALE verdicts above are the honest measurement.

## FINDINGS (the red gates this audit records — owner track, unchanged code)

1. prod's deployed dist fa1d3a44 predates the X6 flip carriers — PROD-FLIP-STALE ×3 recorded with the sha.
2. oosurface 0/10 (floor 10/10): a uniform +26px ribbon-height finding (WO 142px vs OO 116px) on merged HEAD; coverage/tab findings in-spec.
3. roundtrip fresh walk 25/28 survived (commands 24/27), level3=25 — 3 regressions (NAMED); trips build.py's L3>=187 plugins floor when vendored; ledger keeps the committed (KNOWN-STALE-runner) evidence per the caveat.
4. parity sweep TOTAL gaps=4 (all NAMED, mirror of the cohorts' honest refusals).
5. depth walkers: word 0/4 (React-era checks vs the live leptos app), slide + pdf TIMEOUT — no artifact faked.
6. ribbon spec/spec-count drift is GROWTH (205→217 controls, gaps still 0-of-207, DEAD 0) — recorded, not a regression.
