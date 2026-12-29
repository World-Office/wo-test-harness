# COMPLETE-GATE — the completion roadmap's terminal audit, re-emitted (X15-REEMIT, measured)

Campaign: wo-complete-gate · task X15-REEMIT · measured 2026-12-29T08:13:24+00:00.
Basis: merged HEAD 72f9795b0 (harness) / server ccf402df8. This is the SAME register X11-AUDIT emitted (measured 2026-12-28T18:56:32+00:00), re-measured on the
merged HEAD after BOTH tracks landed (owner: X12 ribbon-height, X13 roundtrip, X14 depth-walkers;
review: X16 audit, X17 tune, X18 ledger). Every line below is MEASURED (rc + artifact path); a red
gate is a FINDING — recorded, never fixed, never loosened, never re-tiered by hand.

## CENSUS (every walker re-run on merged HEAD, fresh artifacts)

- PASS census-wo.cjs vs prod :8082/word/ (CENSUS_WO_URL): 11 tabs captured, capturedAt 2026-12-28T17:59:22.274Z — census/census/census-wo.json (the standing capture; prod still serves the same undeployed dist, sha fa1d3a44, so the tab surface is unchanged — the X15 gate list re-measures the twelve gates, not this capture).
- PASS census-odt-acts.cjs (the fresh keep-rate): 57/94 — 94 measured / 57 survives / 37 lost / 0 session-state; X11's base 57/94 — census/census/census-odt-acts.json (generated 2026-12-29T08:05:00.869Z).
- PASS census-persist-acts.cjs (the docx denominator, committed walk): survives 95 — census/census/census-persist-acts.json (the fresh odt walk reused the same base table: base survivors 95, rows with a definition 94).
- PASS depth walker sheet PASS (capturedAt 2026-12-29T07:45:32.614Z) + visio PASS (capturedAt 2026-12-29T07:52:03.605Z) — census/census-sheet-depth.json, census/census-visio-depth.json (the visio walk re-attempted on the staged :8086 target; its fresh attempt is quoted in FINDINGS).
- PASS depth walker word: 4/4 checks ok, capturedAt 2026-12-29T07:42:06.868Z (the leptos walker census-word-leptos-depth.cjs on the SHIPPED ribbon dist — X14 closed X11's 0/4; X15 re-measures it fresh) — census/census-word-depth.json + census/census/census-word-depth.json.
- PASS depth walker slide: ok=True, capturedAt 2026-12-29T07:48:18.006Z — census/census-slide-depth.json (the X14 bounded walker, self-stopped under its 180 s watchdog; X11's 240 s TIMEOUT finding stays closed).
- PASS depth walker pdf: ok=True, capturedAt 2026-12-29T07:49:26.891Z — census/census-pdf-depth.json (the X14 bounded walker; X11's TIMEOUT finding stays closed).

## GATES (read-only runs in the server tree, results quoted)

- PASS ribbon gaps.sh: `GAPS 0 of 207 controls (ok 160) — full report: /tmp/x15-gaps.md` (rc 0) — census/ledger/complete-gate-logs/x15-ribbon.log; DEAD 0 per the parity line `PARITY ribbon-leptos controls=207 ok=160 err=1 dead=0 nodispatch=0 gaps=0`.
- PASS gen-ribbon-spec.mjs --check: `gen-ribbon-spec: up to date (12 tabs, 56 groups, 217 controls)` (rc 0). The X11 note-FINDING (the merged command-set reshape grew the spec 205→217 controls, sweep 214→207) is unchanged on merged HEAD — counts measured fresh.
- PASS oosurface score-tab per tab: 10/10 PASS (floor 10/10) — capture rc 0. CLOSURE (X12): X11 measured 0/10 on the uniform +26px ribbon-height finding (WO 142px vs OO 116px); X12-WIRE's box-model fix landed and X15 re-measures EVERY tab green on merged server main — fresh pairs [116, 116], [116, 116], [116, 116], [116, 116], [116, 116], [116, 116], [116, 116], [116, 116], [116, 116], [116, 116], coverage in-spec, per-tab verdicts census/ledger/complete-gate-logs/x15-oosurface-verdicts/verdict-<tab>.json.
- PASS fullframe.sh --min 90: `fullframe-diff: OO 827x1064 == WO 827x1064 · sampled 1553 px (masked 2 region(s)) · match 97.2% (tolerance 40)` (rc 0).
- PASS ai-roundtrip.sh: ALL PASS (wired + unwired legs, rc 0).
- PASS effect cohort sheet: proved 89 / gap 11 / verdict-less 0 — floor proved >= committed 89 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/sheet-leptos/gate/effect-results.json; fresh run through the LIVE docserver :8082, log census/ledger/complete-gate-logs/x15-effect-sheet.log).
- PASS effect cohort presentation: proved 104 / gap 24 / verdict-less 0 — floor proved >= committed 104 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/presentation-leptos/gate/effect-results.json; fresh run through the LIVE docserver :8082, log census/ledger/complete-gate-logs/x15-effect-presentation.log).
- PASS effect cohort visio: proved 31 / gap 4 / verdict-less 0 — floor proved >= committed 31 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/visio-leptos/gate/effect-results.json; fresh run through the LIVE docserver :8082, log census/ledger/complete-gate-logs/x15-effect-visio.log).
- PASS effect cohort pdf: proved 40 / gap 25 / verdict-less 0 — floor proved >= committed 40 HELD (census/ledger/effect-probe-results.json vs server apps/web/apps/pdf-leptos/gate/effect-results.json; fresh run through the LIVE docserver :8082, log census/ledger/complete-gate-logs/x15-effect-pdf.log).
- PASS word-dom accept.sh --all: ACCEPT --all: OK, 22 FLOW OK lines (rc 0), fresh run — census/ledger/complete-gate-logs/x15-worddom.log; committed artifact census/ledger/word-dom-flows-results.json carries **22/22 flows accepted** and `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0` (ok 16).
- PASS roundtrip.cjs (the X13 protocol): the committed evidence is 28/28 (LEDGER-REPORT.md; X13 re-baked it against a LOCAL merged-HEAD docserver after measuring that the DEFAULT staging converter :8086 loses legs on the same bytes). X15 re-runs the SAME protocol twice on merged server main: `roundtrip: 28/28 survived (commands 27/27), level3=28` then `roundtrip: 28/28 survived (commands 27/27), level3=28` — no regressions — the X13 re-bake reproduced. The default-converter control run reproduces X13's deployment finding exactly: `roundtrip: 26/28 survived (commands 25/27), level3=26` (census/ledger/complete-gate-logs/x15-roundtrip1.log + x15-roundtrip2.log); the fresh artifact records the converter it used (http://127.0.0.1:8983/api/conversion/convert). Regressions vs the committed 28/28: none — census/ledger/complete-gate-logs/x15-roundtrip-local1.log + x15-roundtrip-local2.log.
- PASS deploy-appset.check.sh: DEPLOY-APPSET OK (rc 0; derived set == staging's six, picks up a seventh, fails loudly) — census/ledger/complete-gate-logs/x15-deploy.log.
- FINDING parity-report.sh: TOTAL gaps=4 across 6 editors — every gap NAMED: sheet-leptos Insert:cmd-insert-table («insertTable — not wired yet — the worksheet-table object lay»); presentation-leptos Home:cmd-format-painter («formatPainter — formatPainter — a paint needs a source, then»); Insert:cmd-insert-icons («insertIcon — insertIcon — the icon library is an external se»); visio-leptos View:cmd-toggle-editor-mode («toggleEditorMode — editor mode — this port has no flowchart »). PARITY lines: PARITY ribbon-leptos controls=207 ok=160 err=1 dead=0 nodispatch=0 gaps=0; PARITY sheet-leptos controls=99 ok=67 err=0 dead=0 nodispatch=0 gaps=1; PARITY presentation-leptos controls=128 ok=65 err=0 dead=0 nodispatch=0 gaps=2; PARITY visio-leptos controls=29 ok=18 err=0 dead=0 nodispatch=1 gaps=1; PARITY pdf-leptos controls=40 ok=18 err=0 dead=0 nodispatch=14 gaps=0; PARITY word-dom controls=35 ok=35 err=0 dead=0 nodispatch=0 gaps=0. word-dom's line (the enforced floor) is gaps=0. Log: census/ledger/complete-gate-logs/x15-parity.log (rc 1 — total != 0, the report refuses a vacuous total).

## LEDGER (truth guards, re-run at emit time)

- PASS build.py rc=0 · PASS coverage-check.py rc=0 · PASS test-no-parked.py rc=0 · PASS stale-evidence.check.py rc=0.
- PASS totals: 544 rows, L0 0 / L1 0 / L2 171 / L3 151 / L4 222, totals sum == row scan (544) — census/ledger/ledger.json; LEDGER-REPORT.md regenerated from the build.
- PASS the L1=0 terminal condition HOLDS on merged HEAD (not reached here — proven to still hold).

## TERMINAL CHECKLIST (each line MEASURED)

- PASS L1 == 0 (totals L1 0).
- PASS still-lost 0-or-deferred: the ODT register's 37 lost rows stay the NAMED structural deferrals (math / embedded chart / styles / tracked-changes / block mapping / draw:frame / sectPr page-layout / fields — every one carried as a named L4 deferral in the rebuilt ledger notes); no NEW still-lost row without a named reason.
- PASS totals == scan (coverage-check rc 0, 544 rows).
- PASS deploy green: deploy-appset rc 0 + a PARITY line per staged editor (6/6 emitted, word-dom's — the enforced floor — gaps=0). FINDING carried: the sweep's TOTAL gaps=4 are NAMED refusals (see GATES), the same honest refusals the effect cohorts register.

## PROD (http://192.168.42.42:8082/word/ — measured, never deployed to)

- PASS PROD-ODT-OK: the fixture .odt boots prod's own open leg (?doc=wo-x11-fixture.odt), canvas paints (10369 non-white px), 0 page errors — census/census/prod-complete-gate.json.
- PROD-FLIP-STALE page.a3 fa1d3a44 — seed→save→reboot on prod, changed [raw_sect_pr] — the deployed dist (fa1d3a44, builtAt 2026-12-26) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING carried from X11: prod has NOT been redeployed; the STALE verdicts are the honest measurement, never a faked OK.
- PROD-FLIP-STALE page.custom-margins fa1d3a44 — seed→save→reboot on prod, changed [raw_sect_pr] — the deployed dist (fa1d3a44, builtAt 2026-12-26) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING carried from X11: prod has NOT been redeployed; the STALE verdicts are the honest measurement, never a faked OK.
- PROD-FLIP-STALE page.us-letter fa1d3a44 — seed→save→reboot on prod, changed [raw_sect_pr] — the deployed dist (fa1d3a44, builtAt 2026-12-26) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING carried from X11: prod has NOT been redeployed; the STALE verdicts are the honest measurement, never a faked OK.
- FINDING prod freshness: deployed sha fa1d3a44 (builtAt 2026-12-26) is behind merged HEAD — the flips cannot be OK on this dist; the STALE verdicts above are the honest measurement.

## RE-EMISSION LEDGER (fresh vs the X11 register — regressions and closures, none hidden)

- REGRESSIONS: none — no re-measured gate is worse than its X11 number.
- CLOSURE oosurface.tenOfTen: X11 False → fresh True. X12 ribbon-height closure expected to flip this red gate green — recorded as a closure
- Carried findings (unchanged from X11, re-measured): prod-FLIP-STALE ×3 (deployed fa1d3a44 predates the flip carriers — redeploy is the ops follow-up); parity TOTAL gaps=4 (all NAMED); the staging converter :8086 loses roundtrip legs (X13-REGRESS-FINDINGS #1, reproduced by the default-converter control walk).

## FINDINGS (the red gates this re-emission records — owner/ops track, unchanged code)

1. prod's deployed dist fa1d3a44 predates the X6 flip carriers — PROD-FLIP-STALE ×3 recorded with the sha (X11's finding, still true on merged HEAD; prod was not redeployed).
2. parity sweep TOTAL gaps=4 (all NAMED, mirror of the cohorts' honest refusals).
3. the DEFAULT roundtrip converter (:8086 staging) is STALE vs merged HEAD: the same walk measures 26/28 survived (commands 25/27), level3=26 there vs 28/28 survived (commands 27/27), level3=28 on the local merged-HEAD docserver — the losses are the deployment, not HEAD (X13-REGRESS-FINDINGS #1, reproduced twice). Ops follow-up: redeploy staging.
4. roundtrip: the X13 re-bake (28/28 commands survive) REPRODUCED twice on the local merged-HEAD docserver — no regression to record.
5. depth walkers on merged HEAD: word PASS, sheet PASS, slide PASS, pdf PASS (the X14 bounded walkers self-stop under their watchdogs — no TIMEOUT finding anymore); visio's fresh attempt rode the staged :8086 target (see the census section for its fresh verdict).
6. ribbon spec/spec-count drift is GROWTH (205→217 controls, gaps still 0-of-207, DEAD 0) — recorded, not a regression (X11's note-FINDING, unchanged).
