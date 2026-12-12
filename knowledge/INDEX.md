# WO Knowledge Base — map of the machine

**What this is:** the distilled, current-state index of how World-Office parity is
*measured*. It does not duplicate sources — it points at them and carries the
facts that change too often to trust to memory. Agents landing in this repo
should read this file first, then pull details from the cited sources.

Search it: `cd wo-test-harness && python3 knowledge/kb.py "your question"`

## The registers (single sources of truth)

| Register | Path | Contents |
|---|---|---|
| Feature register | `harness-graph/features.yaml` (+ `graph.json` via `seed.py`) | Every parity feature F-###, `parity: full\|partial\|missing`, `fidelity: L0–L4`, COVERS edges to tests; `select-tests.py` maps a diff → affected e2e tests (CI) |
| Ledger (census) | `census/ledger/` (+ `census/ledger/build.py`) | 543 rows, fidelity scores L0–L4 per control; the "is anything missing" oracle |
| Behavioral inventory | `census/behavioral-inventory.md` | BEH-01..16+ behavioral test types (live-editor input → asserted state); status flips are obvious PRs |
| Gap triage | `census/ledger-gap.py`, `census/visual-triage.py` | Advisory AI/vision-LLM escalations; flip deliberately WITH the register row |
| Architecture | `server/docs/arc42/` (13 docs) + `docs/arc42/` (harness) | The drawn architecture, decisions (09), risks (11), glossary (12) |
| Roadmap | `server-leptos-port/ROADMAP.md` (mirror: codeberg/World-Office/server) | Phases, honesty notes, 2026-12-04 close-out |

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
