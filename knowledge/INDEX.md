# WO Knowledge Base — map of the machine

**What this is:** the distilled, current-state index of how World-Office parity is
*measured*. It does not duplicate sources — it points at them and carries the
facts that change too often to trust to memory. Agents landing in this repo
should read this file first, then pull details from the cited sources.

Search it: `cd wo-test-harness && /usr/bin/python3 knowledge/kb.py "your question"`
(NEVER bare `python3` on legion — the first one on PATH is a broken shim; see
GATES.md "A gate that CANNOT START must fail loudly")

## The registers (single sources of truth)

| Register | Path | Contents |
|---|---|---|
| Feature register | `harness-graph/features.yaml` (+ `graph.json` via `seed.py`) | Every parity feature F-###, `parity: full\|partial\|missing`, `fidelity: L0–L4`, COVERS edges to tests; `select-tests.py` maps a diff → affected e2e tests (CI) |
| Ledger (census) | `census/ledger/` (+ `census/ledger/build.py`) | 549 rows, fidelity scores L0–L4 per control; the "is anything missing" oracle (word-dom since W-RESCORE: `word-dom.flows.gate`, scored by `ledger/word-dom-flows.py`; since X27-SECLEDGER also the 5 X24 security property-class rows `security.*`, reconciled by `coverage-check.py` against `ledger/security-properties.json`) |
| Behavioral inventory | `census/behavioral-inventory.md` | BEH-01..16+ behavioral test types (live-editor input → asserted state); status flips are obvious PRs |
| Gap triage | `census/ledger-gap.py`, `census/visual-triage.py` | Advisory AI/vision-LLM escalations; flip deliberately WITH the register row |
| Architecture | `server/docs/arc42/` (13 docs) + `docs/arc42/` (harness) | The drawn architecture, decisions (09), risks (11), glossary (12) |
| Roadmap | `/home/weiss/git/World-Office/server/ROADMAP.md` (mirror: codeberg/World-Office/server) | Phases, honesty notes, 2026-12-04 close-out |
| v1.0.0 verdict | `knowledge/ROADMAP-VERDICT.md` (X15-VERDICT) | The post-track verdict: what passes NOW (from the fresh audit), the named findings, the owner decisions — §6 is the paste-ready server ROADMAP.md status section |

## The gate vocabulary (say it once, say it right)

- **parity = behavior, not pixels**: `full | partial | missing` vs OnlyOffice
  behavior (OO is the reference; declared divergences must be justified).
- **fidelity ladder (L0–L4)**: L0 spec/XSD conformance · L1 canonical IR
  snapshot · L2 box-tree geometry · L3 perceptual raster · L4 behavior/conversion
  matrix.
- **gaps**: `0 of 214 (ok 157, err 19, DEAD 0)` — run
  `cd apps/web/apps/ribbon-leptos && bash gate/gaps.sh` (full report
  `/tmp/wo-gaps.md`); `g<=0 && k>=157` is the campaign accept.
- **A green gate never hides the gap**: "unwired/honest" failures are 500s, not
  silent stubs; `STALE-DEFERRED` is a hard gate failure.
- **A gate that CANNOT START fails loudly** (exit 2, named, with the reason) —
  it is never a flow failure and never a zero-gap gate. Proof case: word-dom's
  22 flows sat dead for days behind bare `python3` → legion's broken shim
  (`/home/weiss/.pi/agent/bin/python3` execs a deleted venv; use
  `/usr/bin/python3`). Same family: an empty Playwright cache / no wasm32
  target under a campaign HOME. Full story + rules: GATES.md.

## Current measured state (2026-12-04, base leptos-port 4bbf7b14)

- Ribbon surface parity vs OnlyOffice: **COMPLETE** (wo-oosurface 15/15).
  10/10 tabs PASS (home/draw/layout/links/protect/view/plugins/ai = 100%,
  ins/review = 93% w/ 1 missing each, 0 findings, height 108 vs OO 116);
  fullframe pixel-diff ≥ 90 (827×1064 match); gaps 0/214; spec --check up to
  date (12 tabs / 56 groups / 205 controls).
- Ledger: **L0 = 0** (L1 324 · L2 143 · L3 32 · L4 44); roundtrip 31/31 (React-era —
  roundtrip.cjs still defaults WO_EDITOR_DIR to the retired React editor; not re-run on
  Leptos). Dialog rows are
  re-scored from the Leptos editor's dialog-contract results
  (`server-leptos-port tests/parity/dialog-contract-results.json`) via
  `census/ledger/leptos-contract.py` — 14 dialogs, 19/19 ledger rows at parity; the
  leptos entries supersede the legacy `dialog-parity.py` census join per row.
- Ledger surface re-score (P-LEDGER, 2026-12-11): the WO join now names live controls —
  every `wo.match` but one resolves in `census/census/census-wo-leptos.json` (live-prod
  capture, 11 tabs / 206 ribbon controls); 58 retired React-selector rows → 55
  re-pointed (10 demoted L2/L3→L1: their contract/roundtrip probe ran on the retired
  editor), 2 leptos-contract L4 kept, 1 unresolved
  (statusbar.status-btn-multiple-pages — kept L1 with a written reason).
- Ledger effect-probe re-score (B-LEDGER, multi-editor truth 5/5, 2026-12-12): the four
  non-docx editors now carry BROWSER-LEVEL acts evidence — gate/effect.sh per app arms
  the state through `window.woSetup`, drives the control through the real bus
  (click/selectOption) and reads the result out of the engine with `window.woProbe`.
  Measured: sheet 67/82 controls proved, presentation 31/33, visio 25/30, pdf 17/20
  (140/165; the 25 refusals are honest — docserver conversion / unwired planes — and are
  named in the row). `census/ledger/effect-probe.py` vendors the four serverside
  `gate/effect-results.json` files into `census/ledger/effect-probe-results.json`
  (deterministic, no timestamps; `--check` fails the build on drift) and build.py
  re-scores ONLY the four `<app>.ribbon.leptos` rows: presentation + pdf L1→L2,
  sheet/visio keep L2, every unmeasured row keeps its level.
- Ledger effect-probe RE-re-score (X-RESCORE, multi-editor truth ext 3/3, 2026-12-12,
  leptos-port be8f75d0b after X-DOCSERVER 1/3 + X-SHEET-CHART 2/3): all four cohorts
  re-ran green and reproduced `gate/effect-results.json` byte-identically (sheet 189
  asserts, presentation 143, visio 158, pdf 150 — 0 failed; docserver legs ran with
  `WO_DOCSERVER_URL=http://192.168.42.42:8082`). New counts: sheet 74/82 proved,
  presentation 33/33, visio 26/30, pdf 18/20 — **151/165 proved, 14 honest refusals**
  (was 140/25). The 11 flips are the extensions' proved controls: 6 sheet chart kinds
  (ChartKind wired into the app), sheet/presentation/visio save + presentation
  export-html + pdf annotated export (docserver-backed). The 14 refusals are named per
  row: 7 sheet arrange verbs (a grid has no floating objects), xlsx→pdf / vsdx→png /
  vsdx→svg / pdf→png (the LIVE docserver's own UnsupportedFormat answer, asserted),
  visio find/format (no host), pdf save measured LOSSY (the converter's pdf output
  re-opens empty). Levels unchanged: all four measured rows keep L2 (row-true totals
  L0 0 / L1 213 / L2 261 / L3 36 / L4 33).
- Ledger effect-probe RE-re-score (E-RESCORE, export parity 5/5, 2026-12-12,
  leptos-port after the export tasks): all four cohorts re-ran green and
  reproduced `gate/effect-results.json` byte-identically (sheet 190 asserts,
  presentation 156, visio 170, pdf 150 — 0 failed). Measurement environment
  matters: the deployed 192.168.42.42:8082 still had 58 format pairs (no
  `wo-spreadsheet→pdf`), so the sheet export leg ran against a docserver BUILT
  FROM THE MERGED BRANCH (`cargo build --release -p wo-docserver`, 217 pairs
  incl. `wo-spreadsheet→{pdf,html,odt,…}`); against the stale deploy the same
  control honestly answers UnsupportedFormat. New counts: sheet 75/82,
  presentation 34/34 (new control `cmd-export-odp` via
  pptx→wo-presentation→odp), visio 28/30, pdf 18/20 — **155/166 proved, 11
  honest refusals** (was 151/14). The 4 flips: sheet `cmd-export-pdf` (the app
  serialises ODS and chains ods→wo-spreadsheet→pdf, %PDF- bytes), presentation
  `cmd-export-odp` (new control), visio `cmd-find` + `cmd-format` (host gaps
  closed). REMAINING 11 REFUSALS = the NEXT campaign's backlog: 7 sheet arrange
  verbs (a grid has no floating objects — out of scope for a spreadsheet),
  visio `cmd-export-png` + `cmd-export-svg` (the server's own UnsupportedFormat:
  no vsdx→png/svg conversion), pdf `cmd-export-png` (no pdf→png), pdf `cmd-save`
  (the annotated save round-trip is real but re-opens EMPTY — the converter's
  pdf output carries no pages this app's parser reads; lossy). Levels unchanged:
  all four measured rows keep L2 (row-true totals L0 0 / L1 213 / L2 261 / L3 36
  / L4 33).
- word-dom wiring (W-SERVER/W-CI/W-PARITY/W-RESCORE, 2026-12-14, leptos-port
  e8ab37768): the contenteditable semantic-DOM word editor was an ORPHAN of the
  quality net — its gate suite had never run (common.sh started its server with
  bare `python3` → legion's broken shim → every flow `ERR_CONNECTION_REFUSED` +
  a 300 s timeout), 0 CI files referenced it, parity/deploy/budget listed five
  apps. Now: common.sh uses `/usr/bin/python3` + a readiness check (exit 2, port
  named, server log printed); CI runs all 22 flows + unit tests
  (.github/workflows/word-dom-gate.yml, `accept.sh --all`, no `|| true`);
  parity-report.sh measures it through two flows (gui = chrome census, table =
  core editing) and refuses a vacuous total when any editor emits no PARITY
  line; it is staged under its OWN deploy slot `word-dom` (the shipped `word`
  slot stays ribbon-leptos) and listed in bundle-size-check.js with NO budget
  raised. **Numbers, measured in the harness (W-RESCORE):** parity
  `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0` (gui 16/16 + table
  19/19 manifest checks; 20 + 19 PASS lines); the full suite 22/22 flows
  accepted, 183 manifest checks required, 242 PASS lines, 0 FAIL, 0
  `~`-tolerated; bundle wasm 2,056,619 B (805,671 B gzip), js 64,410 B.
  Ledger: `census/ledger/word-dom-flows.py` runs the 22 flows through the app's
  own gate/common.sh, judges each like accept.sh, scores the parity flows with
  parity-report.sh's arithmetic and vendors `ledger/word-dom-flows-results.json`
  (deterministic; `--check` = sha256 of the 48 measured manifests/flows/runner
  files → DRIFT fails the build); build.py writes the `word-dom.flows.gate` row
  at **L2** (gui → surface, table → acts in the DOM; NOT L3 — the ledger's L3 is
  the roundtrip.cjs probe, not run on word-dom; NOT L4 — no OO comparison);
  coverage-check.py reconciles the row with the artifact. Totals now
  L0 0 / L1 213 / L2 262 / L3 36 / L4 33 (544 rows). Measurement environment
  matters here too: the four `gate/effect.sh` cohorts have NO Playwright-cache
  fallback (only common.sh / parity-report.sh do) — from a campaign HOME export
  `PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright` or they die at
  chromium.launch with exit 2; with it (and `WO_DOCSERVER_URL=
  http://192.168.42.42:8082`) the sheet and pdf cohorts reproduced their
  committed `gate/effect-results.json` BYTE-IDENTICALLY (sheet 214 asserts,
  pdf 153, 0 failed), which is what let the ledger re-vendor them: sheet
  82/82 (was 75/7 — G-SHEET-ARRANGE proved the 7 arrange verbs on charts),
  pdf 20/20 (was 18/2 — G-PDFSAVE cmd-save, G-RASTER cmd-export-png), so
  **164/166 proved, 2 honest refusals** (visio cmd-export-png/-svg: no
  vsdx→png/svg conversion). NOT wired, with the reason: the ledger row does
  not cover word-dom with an OO ribbon/dialog census (no such census exists for
  it — its manifests ARE the contract), and roundtrip.cjs (L3) has never run on
  it; word-dom's compose deploy mount is still to do (compose lists the five
  ro-mounts — W-PARITY's note).
- Ledger stale-evidence guard (L-DETECT, ledger truth 1/3, 2026-12-14,
  leptos-port 65b07d5d2): THE ONE RULE is now a runnable guard —
  `census/ledger/stale-evidence.check.py` fails when a row's **LATEST
  evidence entry** cites a selector the current editor does not have
  (stale string = contains `.ribbon-tab`, or a `btn-` selector with no
  'leptos' in it; the 18 stale-string rows break down as 12 already
  re-pointed — history, not claims — 4 honest records, 3 genuinely stale).
  Exemptions are explicit and narrow: a latest entry saying 'registered
  park' / 'declared divergence' / 'declared quirk' is an honest record of a
  decision (a loose match on the word 'retired' was measured to exempt 7
  genuine claims — never widen it). Cited ids are cross-checked against
  `ribbon-leptos/src` + `editor-common/src/ribbon/specs` before failing:
  quoted occurrences count, bare ones only outside comment lines —
  `ops/spell.rs`'s Phase-0 ledger-awareness comment NAMES the ledger item
  `statusbar.btn-doc-spell` while its status says "not available — no
  dictionaries are embedded"; a comment naming a ledger row is not a live
  control. PROVEN red two ways: on the pre-re-point ledger it is RED on
  exactly the 3 real rows, and `--inject` runs 3 self-test cases (red on an
  injected `btn-ldetect-stale-probe` latest entry naming it; a registered
  park stays green; a 'retired'-worded dead selector still fails). The 3
  rows re-pointed at controls that exist (measured: the Leptos status bar
  has NO language/spell/review item — statusbar.rs; the capabilities live on
  the ribbon, word-ribbon.ts set-document-language :20 / spell-checking :27
  / track-changes :35, Draw tab draw-language-select :888 /
  draw-spell-checking :913 / draw-track-changes :927): statusbar.btn-doc-lang
  → Home `set-document-language`, statusbar.btn-doc-spell → Home
  `spell-checking`, statusbar.btn-doc-review → Home `track-changes`, each
  demoted L2→L1 by a build.py `_SB_RESCORE` pass (drift-checked against the
  census-wo-leptos capture) with fresh sweep evidence (word ribbon sweep
  2026-12-14, gate/gaps.sh rc=0, GAPS 0 of 206 controls, all three PASS with
  real-bus acks) and the caveats carried verbatim — language: the ack itself
  reads "a display value only — the engine has no language model"; spell:
  host-only toggle, no dictionaries embedded (ops/spell.rs); review:
  toggle-track-changes flips `w:trackRevisions` (ops/revisions.rs). Levels
  L1 324→327, L2 143→140. Campaign-HOME gotchas for the sweep: trunk needs
  the wasm32 target in the CAMPAIGN rustup home (`rustup target add
  wasm32-unknown-unknown --toolchain <tc>`) AND
  `PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright` or the probe
  dies at browserType.launch.
- Ledger level reconcile (L-RESCORE, ledger truth 3/3, 2026-12-14, harness
  tf/L-RESCORE): the ONE RULE applied to levels — a row's claim is its
  **LATEST evidence entry**, so the level must state what THAT entry can
  cash. Five rows carried a level their latest evidence retracted; all fixed
  by a build.py `_LR_RESCORE` pass (drift-guarded: the L4→L1 trio
  re-validates the live control against the census-wo-leptos capture, the
  L0 pair anchors on the exact absence measurement and fails loud if it
  disappears):
  - dialog.table-dialog.l4 / dialog.image-dialog.l4 /
    dialog.pagenumber-dialog.l4 **L4→L1** — their latest evidence is
    L-CONTRACT's NOT SHIPPED verdict (leptos-contract pending goldens, 0/4 ·
    0/77 · 0/4 keys carried, shipped=false; the current editor never opens
    those dialogs — the engine's insert-table arm takes no size parameter,
    Insert>Image is the inline picture panel, page number runs the op
    directly). The L4 they carried was earned by the RETIRED React editor's
    dialog probes (2026-11-16, `#btn-*` selectors). L4 stays reserved for
    parity=true dialogs; the live Insert-tab controls (insert-table /
    insert-image / insert-page-number, sweep-acked) are the honest L1.
  - statusbar.status-btn-multiple-pages **L2→L0** — P-LEDGER's re-point came
    back UNRESOLVED (no counterpart; statusbar.rs ships no multipage item,
    sweep GAPS 0 of 206); the capability lives on the view tab and
    view.multiple-pages claims it. L0 missing is the honest level; the
    retired match is kept only for traceability.
  - table.convert-text-to-table **L3→L0** — its only roundtrip evidence is
    declared STALE (probes `['convertTextToTable']` never re-driven on the
    Leptos editor) and zero Convert-Text-to-Table controls exist in
    ribbon-leptos/src (measured); "pending a drivable probe" is not
    "persists".
  NOT changed, deliberately: the 27 L1 rows whose EARLIER evidence says
  "L2 acts (contract PASS)" — their latest entry is the P-LEDGER demotion
  note naming the live control, so the L2 line is history, not a claim;
  word-dom.flows.gate stays L2 (its latest entry argues NOT L3 / NOT L4
  with reasons). THE OVER-COUNT LESSON (why this is written down): the
  first stale-evidence pass reported 18 "stale" rows because it tested ANY
  evidence entry; testing only the LATEST entry yields 12 already
  re-pointed (history) + 4 honest records (exempt) + 3 genuinely stale —
  over-counting the debt 6× is how a ledger stops being believed; measure
  the claim, not the archive. Row-true levels before/after: L0 0→2 ·
  L1 244→247 · L2 221→220 · L3 35→34 · L4 44→41 (544 rows). Known
  pre-existing drift, still open: build.py's printed/totals counts are
  computed BEFORE the late re-score merges (B-LEDGER flagged it) — the
  per-row lines and features[] are the truth, the totals are not.
- AI: `gate/ai-roundtrip.sh` ALL PASS; provider default
  `AI_BASE_URL=http://192.168.42.20:4000/v1` (single litellm, no new gateway;
  key via `AI_API_KEY`/`LITELLM_API_KEY`); endpoints `GET /ai/config`,
  `POST /ai/generate`, `GET /api/ai/tools`.
- Converter splits (wo-refactor 9/9): docserver `lib.rs` 2854→341,
  x2t 17 per-format modules (439 tests), ooxml `parts/*` (98 tests).

## Where the gates live

- Parity gates: `server-leptos-port/apps/web/apps/ribbon-leptos/gate/`
  (`gaps.sh`, `ai-roundtrip.sh`, `oosurface/{capture,diff,parity,score-tab,
  fullframe,wo-local-capture,require-surfaces}`, `review.cjs`, `revisions.*`,
  `display-mode.cjs`, `insert-text.cjs`, `tools.cjs`).
- word-dom's done gate: `server-leptos-port/apps/web/apps/word-dom/gate/`
  (`accept.sh <flow>` / `--all` — the campaign's done gate; `common.sh` builds
  with trunk, serves dist/ on a free port 8700-8799 with `/usr/bin/python3`,
  confirms readiness, runs one flow with a 300 s cap; `gate/<flow>.labels` is
  the CONTRACT and belongs to the gate owner — a task must NOT edit gate/ to
  make its own flow pass, accept.sh enforces it). Run:
  `WO_E2E_NODE_MODULES=/tmp/wo-pw/node_modules bash apps/web/apps/word-dom/gate/accept.sh --all`.
- Reconcile contract: `census/reconcile.py --check --seed-check` (CI);
  `--side-by-side` (SIDE_BY_SIDE width/locale/gate); deep: `--interactions
  --fx --geometry --visual --ai`.
- Button-label vs *layout*: `census/layout-diff.py --tab X --wo <cap> --oo <cap>`
  scores rows/groups/left-to-right order — label-SET census is blind to
  "looks different" (see GATES.md / OO-SOURCE.md).

## Quick facts that kept being re-derived

- OO reference: see `OO-SOURCE.md` (source ships inside the documentserver
  container — no GitHub clone needed; oo-rig rig on :8199).
- Harness main is the deployable base; `server-leptos-port` is the active
  port (mirrored to codeberg/World-Office/server `leptos-port`).
- Campaign workers = 6× glm-5.3-flash @ litellm :4000; accept gates must be
  per-task-ID files when parallel (`WO_GAPS_OUT`/`WO_GAPS_LOG`).
- Never `cargo fmt --all` / sweep beyond scoped files; `git checkout --`
  out-of-scope edits; a dirty merge-target is a park, not a failure.
- NEVER bare `python3` in a script or doc on legion: the first on PATH is
  `/home/weiss/.pi/agent/bin/python3`, a shim whose whole body is
  `exec /var/lib/taskfleet/pytools/venv/bin/python3 "$@"` — that venv is gone,
  so it exits silently and anything started with it never comes up (this is
  what killed word-dom's gate suite for days). Write `/usr/bin/python3`
  (3.14.10; 21 gate scripts already do).
- A campaign worktree HOME is an isolated dir: `~/.cache/ms-playwright` is
  empty (chromium.launch "Executable doesn't exist") and `~/.rustup` has no
  wasm32 target (`E0463: can't find crate for core`). These are gate-START
  failures — export `PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright
  RUSTUP_HOME=/home/weiss/.rustup CARGO_HOME=/home/weiss/.cargo` before a
  measurement run; common.sh / parity-report.sh do the Playwright fallback
  themselves, the four `gate/effect.sh` cohorts do NOT.
- wo-shortcut-core keyboard acts phase (S-PROBE, 2026-12-14):
  `census/census-wo-shortcuts.cjs` is the shortcut census's keyboard half —
  it measures the prod ribbon-leptos editor's REAL trusted key events
  (canvas click focuses `#ime-bridge`, the only keydown surface;
  serialization truth `woProbe("model")`) and merges into
  `census/census/census-wo-acts.json` without clobbering click-era results
  (monotone: an existing mutated|dialog entry wins; fresh truth lives in
  the capture's `keyboardProbe` block). Measured: all 20 uncovered OO
  shortcut combos honest noops — the editor ships no shortcut bindings
  beyond the engine set (Ctrl+A/Z/Y/B/I/U + nav); build.py's shortcut L2
  merge now also accepts a dialog/panel surface, but ONLY from a hit that
  carries the `via: wo-shortcut-core keyboard phase` provenance tag (an
  older capture's dialog flag is another editor's claim — the 3 React-era
  Ctrl+F/H/K dialog rows keep their levels from their own evidence, no new
  promotion; rebuild byte-identical). See GATES.md for the two measured
  probe traps (empty-stack Ctrl+Z eats a character; caret/.sel chrome
  noise) and the S-WIRE hand-off.

### Complete-gate (X11-AUDIT, 2026-12-28)

Terminal audit MEASURED on merged HEAD: ledger 544 rows (L0 0 / L1 0 / L2 171 /
L3 151 / L4 222, guards 0/0/0/0) — L1=0 HOLDS; ODT keep-rate 57/94 (the 37
still-lost stay named L4 deferrals); effects proved sheet 89 / presentation 104 /
visio 31 / pdf 40, 0 verdict-less, >= committed; word-dom **22/22** + `PARITY
word-dom controls=35 ok=35 err=0 dead=0 gaps=0`; ribbon `GAPS 0 of 207 controls (ok 160) — full report: /tmp/x11-gaps.md`, spec --check clean,
fullframe match 97.0% (tolerance 40), ai-roundtrip ALL PASS; oosurface FINDING 0/10 (uniform
+26px ribbon-height, coverage in-spec); roundtrip fresh walk 25/28 survived (commands 24/27), level3=25 (3 NAMED) vs
committed 28/29 (KNOWN-STALE runner); deploy-appset rc 0, parity TOTAL gaps=4 all
NAMED; PROD :8082/word/ PROD-ODT-OK + PROD-FLIP ×3 STALE fa1d3a44 (deploy predates the
flip carriers — owner track). Registers:
`census/ledger/COMPLETE-GATE.md` + `census/ledger/complete-gate-results.json`;
walk logs `census/ledger/complete-gate-logs/`.

### Ribbon-height closure (X12 wo-ribbon-height, 2026-12-28)

The X11 audit's one gate finding (oosurface 0/10 — every tab measured height
[116, 142], a uniform +26px ribbon-height drift vs the 116px OO golden) is
CLOSED: X12-WIRE fixed the ribbon row's box model in the server and
X12-PROBE re-measured the merged dist fresh — **oosurface 10/10 PASS, every
tab's height pair [116, 116]**, coverage/extra-live/rows baselines held
(campaign plan: `server docs/superpowers/plans/2026-12-28-wo-ribbon-height-
campaign.md`). It was a GATE finding, never a ledger row: the ledger is
byte-stable at 544 rows (L0 0 / L1 0 / L2 171 / L3 151 / L4 222) with all
four truth guards green and `ledger.json` untouched. §Command strings in
GATES.md refreshed from the vendored artifacts: gaps expect 0 of 207 (ok 160),
spec --check 217 controls (the X9/X10 reshape grew the spec 205→217 and
swept the gaps 214→207 — growth recorded, not regressed), oosurface height
pair [116, 116]. Register: `knowledge/RIBBON-HEIGHT.md`; artifacts:
`census/ledger/ribbon-height/` (verdict-<tab>.json ×10, capture-wo.json,
ribbon-height-results.json, passTabs 10 of 10).

### The review track (X16 wo-review-audit, 2026-12-28)

The review artifact: `census/ledger/REVIEW.md` (+ machine form
`census/ledger/review-audit-results.json`, driver `census/ledger/review-audit.py`,
raw logs `census/ledger/review-audit-logs/`). Measured at server base bb4ae20fb,
ZERO code changed. What it answers: 307 dead `pub fn`s named with crate +
file:line (pinned rustc `-W unused` + repo-wide callers rule; test-only callers
count as dead; wasm-bindgen JS exports separated — they are the census's own
API); 6 core crates unreachable from any wasm app or service binary
(wo-unicode, wo-core-math, wo-route, wo-slide, wo-webdav, wo-wopi — wo-unicode
carries 32 tests and zero dependents); clippy's 10 remaining unused-dependency
notices quoted verbatim and triaged FIX 7 / ACCEPT 3 (the roadmap's "13" minus
the 3 removed at 7403faa62; the "33 warnings" measured 0 code lints — already
fixed); top-40 files and top-20 fns by span with reasons; test health over the
WHOLE tree (4,469 test attributes vs the core-only 2,831 figure; zero-test
crates: none); the roundtrip/parity map. X17 tunes only what these numbers
justify.

### The review lands (X18-LEDGER, 2026-12-29)

The X16 lists are now CLOSED, honestly: `census/ledger/REVIEW.md` regenerated
(X18 edition of `review-audit.py`) at server base 7a8858b35 (post
X17/X19/X23/X24), diffed against the pinned pre-tuning lists in
`census/ledger/review-audit-x16-baseline.json`. Every X16-named dead-code name
carries REMOVED / ACCEPTED / DEFERRED with its reason: 307 dead `pub fn`s (all
307 DEFERRED — still dead by the same pinned scan; removal is per-name source
surgery no task in this track owns), 13 unused-dependency notices (12 REMOVED,
each verified against the CURRENT manifest — ABSENT / DEV-DEPS / TARGET-GATED
to wasm32; 1 ACCEPTED, the measured webhook-service `tokio`
`cargo::unused_dependencies` false positive whose removal breaks the build),
6 unreachable core crates DEFERRED with the cargo-tree evidence. Clippy delta
**33 -> 4** warning blocks from a FRESH `cargo clippy --workspace
--all-targets` run (log `census/ledger/review-audit-logs/clippy-workspace.txt`):
0 code lints, 1 unused-dep notice, 1 summary line, 2 pdfium build-script stderr
lines — every one ACCEPTed with its reason. Before/after measured from X17's
committed artifacts (evidence copies in `census/ledger/review-audit-logs/`):
wire 3,142,638 B = 38.4% of raw (floor 45%), median to ready 100 ms (floor
450); paint bench before/after = same within machine noise, NO paint code
touched (the recorded no-op finding). The v1.0.0 note names what the track
deliberately did NOT do, each with its measurement: wasm-opt (best case 1.9% —
REJECTED), runtime gzip (2.5x regression — FORBIDDEN), hand-refactors (no
profile evidence), "for later" abstractions (each measured and REJECTED, none
parked). Ledger guards green on the regenerated state: build.py / coverage-check
/ test-no-parked / stale-evidence rc 0, invariants held (544 rows, L1 0,
totals == scan), no row re-tiered by hand. Full detail: knowledge/GATES.md
§"The review lands".

### The cold-cache first paint + the bundle budget (X20-COLDPAINT, 2026-12-29)

X17's first-paint figures (raw 648 / runtime-gzip 1635 / precompressed 246 ms)
were WARM-profile numbers; the COLD first impression is now measured:
`census/performance/cold-cache-paint.cjs` — fresh browser per (app, encoding)
with `--disable-http-cache` (+ WebAssemblyCodeCache off), fresh EMPTY-storage
context per run, the zero-cache-hit assertion proven POSITIVELY (every
response must map to a real server hit), expected Content-Encoding asserted on
every response, 5 runs x raw/gzip/br, median AND p90, on word AND sheet AND
pdf. Cold word brotli median 193 ms vs the warm 246 ms baseline = ratio 0.78 —
WITHIN NOISE, that IS the finding: the warm number holds cold; encoding barely
matters at loopback (compile dominates the boot). The committed budget
`census/ledger/bundle-budget.json` (raw/gz/br bytes + the three boot timings
per app) is CHECKED on every harness re-run: byte growth fails with zero
headroom, boot regressions fail beyond 1.5x/+75 ms with one documented
re-measure per timing violation. Full note: `knowledge/COLD-PAINT.md`.

### Complete-gate re-emit (X15-REEMIT, 2026-12-29)

The terminal audit re-measured on the merged HEAD, after BOTH tracks: ledger
544 rows (L0 0 / L1 0 / L2 171 / L3 151 / L4 222, guards 0/0/0/0) — L1=0
HOLDS; ODT keep-rate 57/94 fresh (X11's base reproduced, the still-lost stay
named L4 deferrals); effects proved sheet 89 / presentation 104 / visio 31 /
pdf 40, 0 verdict-less, >= committed; word-dom **22/22** + `PARITY word-dom
controls=35 ok=35 err=0 dead=0 gaps=0`; ribbon `GAPS 0 of 207 controls (ok 160) — full report: /tmp/x15-gaps.md`, spec --check clean,
fullframe 97.2% (tolerance 40), ai-roundtrip ALL PASS; oosurface 10/10 fresh — X11's +26px
ribbon-height finding CLOSED by X12 and re-proven on every tab; roundtrip
fresh 28/28 survived (commands 27/27), level3=28 on the local merged-HEAD docserver (the X13 re-bake reproduced; the
stale staging :8086 converter still loses legs — carried); deploy-appset rc 0,
parity TOTAL gaps=4 all NAMED; depth walkers word/sheet/slide/pdf all ok
fresh (X11's word 0/4 and slide+pdf TIMEOUT findings stay closed); PROD
:8082/word/ PROD-ODT-OK + PROD-FLIP ×3 STALE fa1d3a44 (prod not redeployed — X11's
freshness finding carried). Registers:
`census/ledger/COMPLETE-GATE.md` + `census/ledger/complete-gate-results.json`;
walk logs `census/ledger/complete-gate-logs/x15-*.log`.

### The v1.0.0 verdict (X15-VERDICT, 2026-12-29)

The verdict those numbers force, in one place — `knowledge/ROADMAP-VERDICT.md`:
the terminal checklist **PASSES** on the post-track merged HEAD (72f9795b0 /
ccf402df8) with zero regressions vs X11 and one closure credited
(oosurface.tenOfTen false → true); what remains is the audit's four NAMED
findings (PROD-FLIP-STALE ×3 on dist fa1d3a44 · parity TOTAL gaps=4, all
NAMED · the stale staging :8086 converter 26/28 vs the local 28/28 · the
recorded 205→217 spec GROWTH), and seven explicit OWNER decisions before a
tag (prod freshness · ship-with-named-refusals or wire · the 37 ODT
deferrals carried or reopened · staging converter currency · mirror sync ·
Phase 4 stays deferred · the post-v1.0.0 cut line). §6 of that file is the
paste-ready server ROADMAP.md status-section replacement — the roadmap file
lives in the server repo, outside the harness scope.

### The security findings become ledger rows (X27-SECLEDGER, 2026-12-29)

THE GAP the 2026-12-29 audit found, closed: the five X24 security findings had
**no ledger row** — measured `jq '[.features[] | select(.feature|test("X24-F"))]
| length' census/ledger/ledger.json` = **0** over the 544-row ledger, no
auth/wopi/security feature row at all. The findings were documented in the
server repo's `docs/auth-wopi-security-properties.md` (248 lines,
sha256 2ec13678…) and pinned by 31 tests — but the ledger is the artifact
every audit re-emits and every verdict quotes, so a finding that is not in it
disappears at the next re-tier. Landed: **one row per security PROPERTY CLASS**
(not per test, not per route) — `security.auth.required` (P1),
`security.token.validation` (P2), `security.wopi.locks` (P3),
`security.path.traversal` (P4), `security.identity.sessions` (P5) — each with
its verdict (P1/P2/P4 **FINDING-closed** — F1/F2 closed by X26-AUTHGAPS,
F4/F5 by X25-TRAVERSAL; P3/P5 **HOLDS**; X24-F3 recorded as a deliberate-public
decision with its state-growth vector bounded, named in P1's evidence), its
evidence (every pinning test name + the doc section + the F1..F5 closure
register) and the level applied honestly: **L2 security-acts** — a CLOSED hole
is a security property WITH its proof, NOT an L3 feature; an OPEN hole makes
both build.py and coverage-check.py refuse (it is not a feature at all).
Ledger 544 → **549 rows** (exactly the 5 security rows; L2 171 → 176, L1 stays
0, totals == scan; guards build/coverage/no-parked/stale rc 0). Registers:
`census/ledger/security-properties.json` (the committed transcription of the
source doc) + the build.py security-tier merge + the coverage-check security
reconcile — a class that loses its row, a lost pin, a lost finding id or an
L3/L4 drift now fails the guards by name.

### Every allow-list entry gets a probe — the time-limited-waiver rule (X29-PREMISE, 2026-12-29)

An allow entry in any `.cargo/audit.toml` is a **CONTROL, not a conclusion**:
advisory ID + reason + a premise a reviewer can RE-RUN as a command + a probe
that fails when the premise breaks. An allow without a re-runnable premise is
a **TIME-LIMITED waiver** and must say so — it may not expire silently.
Probe: `census/audit-allow-probes.sh` (A1 harness extract-family, A2 harness
read-path, S1 server extract-family; built-in NEGATIVE tests on scratch copies
with a deliberately added `extract()` call — 3/3 caught on the landing run;
rc 0 / 1 broke / 2 cannot-start named). FINDING X29-F1: no server checkout in
this workspace, so S1 stays a recorded finding until run where the server is
checked out — the server's five extract-family allows stay time-limited
waivers meanwhile. Full statement + measured run: GATES.md
"Every allow-list entry gets a probe (X29-PREMISE)".
