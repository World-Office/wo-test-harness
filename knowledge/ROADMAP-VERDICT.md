# ROADMAP-VERDICT — the v1.0.0 verdict, post-track (X15-VERDICT, 2026-12-29)

**What this is:** the POST-TRACK status-section verdict for the server repo's
`ROADMAP.md` (`/home/weiss/git/World-Office/server/ROADMAP.md`), delivered in
`knowledge/` because this task's file scope is the harness repo's `knowledge/`
only — the roadmap file itself lives in the server repo, outside the scope, so
the verdict lands here as the owner-appliable text (§6 is paste-ready).

**Basis of truth — every figure below is cross-read from the fresh audit, zero
invented numbers:**

- `census/ledger/complete-gate-results.json` — task **X15-REEMIT**, measuredAt
  **2026-12-29T08:13:24+00:00**, basis merged HEAD **72f9795b0** (harness) /
  **ccf402df8** (server); it re-emits X11-AUDIT's register (x11MeasuredAt
  2026-12-28T18:56:32+00:00) on the merged HEAD after BOTH tracks (owner
  X12/X13/X14; review X16/X17/X18).
- `census/ledger/COMPLETE-GATE.md` — the human register of the same run.
- Walk logs: `census/ledger/complete-gate-logs/x15-*.log`.

The roadmap's own rule stands, verbatim: **a red gate is a FINDING — recorded,
never fixed, never loosened, never re-tiered by hand.** Nothing below is
skipped, deferred "for later", or quietly retired (owner directive 2026-12-28).

---

## 1. What passes at floor NOW (quoted from the fresh artifact)

- **Ledger of record: 544 rows — L0 0 · L1 0 · L2 171 · L3 151 · L4 222.** The
  four truth guards rc 0 at emit time (build.py 0 · coverage-check.py 0 ·
  test-no-parked.py 0 · stale-evidence.check.py 0); totals sum == row scan
  (544). The **L1 == 0 terminal condition HOLDS** on merged HEAD.
- **Terminal checklist: all four lines PASS** — L1 == 0 · still-lost
  0-or-deferred · totals == scan · deploy green (a PARITY line per staged
  editor, 6/6 emitted, word-dom's enforced floor gaps=0).
- **Ribbon command parity (word): `GAPS 0 of 207 controls (ok 160)`** rc 0;
  the parity line `PARITY ribbon-leptos controls=207 ok=160 err=1 dead=0
  nodispatch=0 gaps=0` (DEAD 0). Generated spec up to date:
  `gen-ribbon-spec: up to date (12 tabs, 56 groups, 217 controls)` rc 0.
- **Surface parity vs OO: oosurface 10/10 tabs PASS** (floor 10/10) — the X12
  ribbon-height closure, re-proven fresh on every tab: all ten height pairs
  **[116, 116]**; 8 tabs coverage 100%, ins + review **92.86%** (the declared
  1 missing each, in-spec). Per-tab verdicts:
  `complete-gate-logs/x15-oosurface-verdicts/verdict-<tab>.json`.
- **Fullframe pixel parity:** `fullframe-diff: OO 827x1064 == WO 827x1064 ·
  sampled 1553 px (masked 2 region(s)) · match 97.2% (tolerance 40)` rc 0
  (gate ≥ 90).
- **AI round-trip: ALL PASS** rc 0 (wired + unwired legs).
- **word-dom, the wired sixth editor: accept.sh --all OK, 22/22 flows** fresh,
  and the enforced floor `PARITY word-dom controls=35 ok=35 err=0 dead=0
  nodispatch=0 gaps=0`.
- **ODT lane, measured: keep-rate 57/94** — 94 measured / 57 survive / 37 lost
  / 0 session-state; X11's base 57/94 reproduced exactly by the fresh
  census-odt-acts walk. The docx persistence denominator stands at **95/95**
  (committed walk).
- **Effect cohorts re-measured fresh through the live docserver :8082 — floors
  HELD, verdict-less 0:** sheet proved 89 / gap 11 · presentation 104 / 24 ·
  visio 31 / 4 · pdf 40 / 25 — every refusal named.
- **Depth walkers on merged HEAD: word 4/4 checks ok** (the X14 leptos walker
  on the SHIPPED dist) · sheet PASS · slide PASS · pdf PASS · visio PASS —
  X11's word 0/4 and slide+pdf TIMEOUT findings stay closed, re-measured.
- **Roundtrip (the X13 protocol): committed evidence 28/28** (commands 27/27,
  level3=28) and the re-bake **REPRODUCED twice** on the local merged-HEAD
  docserver — `roundtrip: 28/28 survived (commands 27/27), level3=28` ×2, no
  regressions (logs x15-roundtrip-local1/2.log).
- **The staged editor fleet is six and derives cleanly:** DEPLOY-APPSET OK
  rc 0 (the derived set == staging's six; it picks up a seventh and fails
  loudly).
- **Prod's own open leg: PROD-ODT-OK** — the fixture .odt boots prod
  (:8082/word/), canvas paints **10369** non-white px, 0 page errors.
- **Re-emission ledger: REGRESSIONS none** — no re-measured gate is worse than
  its X11 number. One closure CREDITED: `oosurface.tenOfTen` X11 false →
  fresh true.

## 2. What remains a NAMED finding (the audit's red gates, fresh measurements)

1. **PROD-FLIP-STALE ×3 — page.a3 · page.custom-margins · page.us-letter**
   (each changed `[raw_sect_pr]`): prod's deployed dist **fa1d3a44**
   (builtAt 2026-12-26) predates BOTH X6 flip carriers (d2c517538,
   e5a7261a3 — `merge-base --is-ancestor` false for both). Prod has NOT been
   redeployed; the STALE verdicts are the honest measurement, never a faked
   OK.
2. **Parity sweep TOTAL gaps=4 across the six editors** — parity-report rc 1
   (it refuses a vacuous total). Every gap NAMED: sheet-leptos
   `Insert:cmd-insert-table` («insertTable — not wired yet»); presentation-leptos
   `Home:cmd-format-painter` + `Insert:cmd-insert-icons`; visio-leptos
   `View:cmd-toggle-editor-mode`. The fresh PARITY lines: ribbon-leptos
   207/160 gaps=0 · sheet-leptos 99/67 gaps=1 · presentation-leptos 128/65
   gaps=2 · visio-leptos 29/18 gaps=1 · pdf-leptos 40/18 gaps=0 · word-dom
   35/35 gaps=0. word-dom's line — the enforced floor — is gaps=0. The same
   honest refusals the effect cohorts register (500s, not silent stubs).
3. **The DEFAULT staging converter (:8086) is stale vs merged HEAD** — the
   same protocol on the same bytes measures `roundtrip: 26/28 survived
   (commands 25/27), level3=26` there vs **28/28** on the local merged-HEAD
   docserver; the lost legs NAMED: `indent` [survive], `insertPageNumber`
   [survive]. X13-REGRESS-FINDINGS #1, reproduced twice (logs
   x15-roundtrip1/2.log). The losses are the deployment, not HEAD.
4. **Ribbon spec growth 205→217 controls** (sweep 214→207) from the X9/X10
   command-set reshape — recorded as GROWTH, not a regression (gaps still
   0-of-207, DEAD 0). X11's note-FINDING, unchanged on merged HEAD.
5. **Visio's fresh depth walk rode the staged :8086 target** — its fresh
   verdict is recorded PASS (censusDepth.visio ok, capturedAt
   2026-12-29T07:52:03.605Z); carried as a note, not a red gate.

## 3. What an OWNER must decide before a tag (product decisions, not more code)

The tag stays a human gate (`release-checklist.md` documents the publish
path; never auto-created). The audit is NOT all-green, so this list is
explicit and non-empty:

1. **Prod freshness — is it a tag precondition?** Today the honest answer for
   the three flips is STALE (finding #1). Decision: redeploy prod
   (`scripts/deploy-legion.sh`), then re-measure page.a3 / page.custom-margins
   / page.us-letter on the fresh dist — never a faked OK — or accept shipping
   with the STALE verdicts recorded. That call is an owner/ops decision, not
   campaign work.
2. **The four NAMED honest refusals** (finding #2: insertTable,
   formatPainter, insertIcon, toggleEditorMode): ship v1.0.0 with them as
   named refusals, or scope a wiring campaign first. Product call — the gaps
   are already honest (500s, never silent stubs); nothing is hidden either
   way.
3. **The 37 lost ODT rows** — the standing structural L4 deferrals, carried in
   the rebuilt ledger notes (ODT-PLANE.md §4): 11 math · 8 embedded chart ·
   7 styles · 4 tracked-changes · 3 block mapping · 2 draw:frame · 1 sectPr
   page-layout · 1 fields. Decision: ship with the deferrals carried, or
   reopen any as a scoped campaign. The terminal condition HOLDS (no NEW
   still-lost row without a named reason); reopening is a scoped campaign,
   not roadmap drift.
4. **Staging converter :8086 — redeploy before the tag?** (finding #3, the
   X13 ops follow-up). Decision: is the local merged-HEAD docserver the
   release-time reference, or must staging be current first?
5. **Mirror sync at release time** — GitHub is the source of truth,
   Codeberg the retried mirror (`scripts/push-mirrors.sh`); one command keeps
   them identical.
6. **Phase 4 (Android / desktop) stays deferred** — the 2026-12-06
   cloud-focus directive stands, no revival scheduled; owner confirms before
   the tag.
7. **The post-v1.0.0 backlog stays unstarted** — plugin-store depth,
   cloudauth, durable collab, Helm self-host, i18n completion, performance
   budgets: unchanged, unstarted, not part of the completion block; owner
   confirms the cut line.

## 4. The no-skip ledger — where every pre-track finding stands

Nothing skipped, nothing re-tiered by hand; closures are credited, residues
are recorded:

- oosurface 0/10 (+26 px ribbon-height drift) → **CLOSED by X12**; re-proven
  fresh 10/10, all pairs [116, 116] (credited in the re-emission ledger).
- Depth walkers word 0/4 · slide+pdf TIMEOUT → **CLOSED by X14's bounded
  walkers**; re-proven fresh (word 4/4, slide ok, pdf ok, visio ok, sheet ok).
- roundtrip.cjs the KNOWN-STALE runner → **CLOSED by X13-RERUN**: the
  runner's default `WO_EDITOR_DIR` re-pointed at the trunk dist that ships;
  the committed evidence re-baked **28/28** with build.py green at the
  UNCHANGED L3 floor (the vendoring trip is gone). The 25/28 walk's three
  named regressions re-measured: all three (`indent`, `insertPageNumber`,
  `outdent`) survive on the local merged-HEAD docserver (28/28); on the stale
  staging converter `indent` + `insertPageNumber` still fail (26/28) — that
  residue is finding #3, an ops finding, never a code one.
- PROD-FLIP-STALE ×3 → carried unchanged, re-measured 2026-12-29.
- Parity TOTAL gaps=4 → carried unchanged, re-measured (rc 1), all NAMED.
- Ribbon spec growth 205→217 → carried as GROWTH, not a regression.

## 5. The verdict

The terminal checklist **PASSES on the post-track merged HEAD** (72f9795b0 /
ccf402df8): all four lines measured green, zero regressions vs X11, one
closure credited. What remains is the four NAMED findings above — none of
them new, each with a fresh measurement — and the seven owner decisions in
§3. The v1.0.0 tag is not blocked by code on the critical path; it is blocked
by the owner's calls (first among them prod freshness and the ship-with-named-
refusals decision).

## 6. Paste-ready ROADMAP.md status section (owner applies verbatim)

Replace the server repo's ROADMAP.md from `## Where we are` through the end
of `## v1.0.0 readiness` with:

````markdown
## Where we are (2026-12-29, POST-TRACK): the terminal checklist PASSES on merged HEAD

**Basis of truth:** the fresh terminal audit **X15-REEMIT** (a re-emission of
X11-AUDIT), measuredAt 2026-12-29T08:13:24+00:00 on merged HEAD 72f9795b0
(harness) / ccf402df8 (server) — `wo-test-harness/census/ledger/
COMPLETE-GATE.md` (+ `complete-gate-results.json`). Every number below is
quoted from that artifact; a red gate is a FINDING — recorded, never fixed,
never loosened, never re-tiered by hand.

- **Feature ledger: 544 rows — L0 0 · L1 0 · L2 171 · L3 151 · L4 222**; the
  four truth guards rc 0 at emit time (build · coverage · no-parked ·
  stale-evidence); totals sum == row scan. **The L1 == 0 terminal condition
  HOLDS on merged HEAD**, and the terminal checklist's other three lines are
  measured green too: still-lost 0-or-deferred · totals == scan · deploy green
  (DEPLOY-APPSET OK rc 0, a PARITY line per staged editor, 6/6 emitted).
- **Ribbon command parity (word): GAPS 0 of 207 controls (ok 160), DEAD 0**;
  the generated spec is up to date (12 tabs / 56 groups / 217 controls — the
  X9/X10 reshape grew it 205→217, recorded as GROWTH, not a regression).
- **Surface parity vs OO: oosurface 10/10 tabs PASS** — the X12 ribbon-height
  closure re-proven fresh: every tab height pair [116, 116]; 8 tabs coverage
  100%, ins + review 92.86% (the declared 1 missing each). Fullframe:
  OO 827x1064 == WO 827x1064, match **97.2%** (tolerance 40, gate ≥ 90).
  AI round-trip ALL PASS.
- **ODT is the canonical lane, measured**: keep-rate **57/94** — 94 measured /
  57 survive / 37 lost / 0 session-state (X11's base reproduced fresh); the
  docx persistence denominator stands at 95/95.
- **word-dom is a wired sixth editor**: **22/22 flows accepted** fresh and the
  enforced floor `PARITY word-dom controls=35 ok=35 err=0 dead=0 nodispatch=0
  gaps=0`.
- **Effect cohorts fresh (live docserver :8082) — floors HELD, verdict-less
  0:** sheet proved 89 / gap 11 · presentation 104 / 24 · visio 31 / 4 ·
  pdf 40 / 25 — every refusal named.
- **Depth walkers fresh on merged HEAD: word 4/4 · sheet · slide · pdf ·
  visio all PASS** — the X11 word 0/4 and slide+pdf TIMEOUT findings stay
  closed.
- **Roundtrip (the X13 protocol): committed evidence 28/28** (commands 27/27,
  level3=28), the re-bake REPRODUCED twice on the local merged-HEAD docserver,
  no regressions. X11's stale-runner finding is CLOSED (X13-RERUN re-pointed
  the runner's default at the shipping dist; build.py green at the unchanged
  L3 floor).
- **Re-emission ledger: REGRESSIONS none** vs X11; one closure CREDITED
  (oosurface.tenOfTen false → true).

### The named findings (the audit's red gates, fresh measurements)

1. **PROD-FLIP-STALE ×3 — page.a3, page.custom-margins, page.us-letter**
   (each changed `[raw_sect_pr]`): prod's deployed dist fa1d3a44 (builtAt
   2026-12-26) predates BOTH X6 flip carriers (d2c517538, e5a7261a3 —
   `merge-base --is-ancestor` false for both). Prod's own open leg is
   PROD-ODT-OK (10369 non-white px, 0 page errors); the STALE verdicts are
   the honest measurement.
2. **Parity sweep TOTAL gaps=4** (rc 1 — the report refuses a vacuous total),
   every gap NAMED: sheet `Insert:cmd-insert-table`; presentation
   `Home:cmd-format-painter` + `Insert:cmd-insert-icons`; visio
   `View:cmd-toggle-editor-mode` — the same honest refusals the effect
   cohorts register; word-dom's enforced line is gaps=0.
3. **The default staging converter (:8086) is stale vs merged HEAD** — the
   same protocol measures 26/28 survived (commands 25/27) there vs 28/28 on
   the local merged-HEAD docserver; lost legs NAMED: indent,
   insertPageNumber. The losses are the deployment, not HEAD.
4. **Ribbon spec growth 205→217 controls** (sweep 214→207) — GROWTH,
   recorded, not a regression.

## v1.0.0 readiness — the OWNER decides, the verdict does not execute

The terminal checklist PASSES; the tag stays a human gate
(`release-checklist.md` documents the publish path; never auto-created).
Decisions required before a tag:

1. **Prod freshness** — redeploy (`scripts/deploy-legion.sh`), then re-measure
   the three flips on the fresh dist, or ship with the STALE verdicts
   recorded; never a faked OK.
2. **The four NAMED honest refusals** — ship them as named refusals or scope
   a wiring campaign first (product call).
3. **The 37 lost ODT rows** — the standing structural L4 deferrals (11 math ·
   8 embedded chart · 7 styles · 4 tracked-changes · 3 block mapping ·
   2 draw:frame · 1 sectPr page-layout · 1 fields): ship carried, or reopen
   as a scoped campaign.
4. **Staging converter :8086** — redeploy before the tag, or the local
   merged-HEAD docserver is the release-time reference.
5. **Mirror sync** at release time (`scripts/push-mirrors.sh`).
6. **Phase 4 (Android / desktop) stays deferred** (the 2026-12-06 directive
   stands; owner confirms).
7. **The post-v1.0.0 backlog** (plugin-store depth, cloudauth, durable collab,
   Helm self-host, i18n completion, performance budgets) stays unstarted —
   owner confirms the cut line.
````

**Deliverable note:** the roadmap file itself is outside this task's scope
(`knowledge/` only). §6 above is the literal status-section replacement, so
applying it to `/home/weiss/git/World-Office/server/ROADMAP.md` is a pure
paste with zero re-measurement needed.
