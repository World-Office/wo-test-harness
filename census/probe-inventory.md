# Probe inventory — every point probe, one manifest

**ROADMAP Phase 2 deliverable.** The census directory accumulated ~40 ad-hoc
point-probe `.cjs` scripts next to the permanent census probes. This manifest
answers, for every probe: *what does it launch, what does it assert, and is it
a permanent gate or a one-shot?* — so an agent or CI run can invoke the
permanent tier **through the reconcile flow** (`reconcile.py --deep`) instead
of N ad-hoc invocations.

Consolidation contract (ROADMAP Phase 2):

- `census/reconcile.py --deep` = the whole deep probe tier in one flag:
  it **implies** the docserver-backed census gates (`--interactions --fx
  --geometry --ai`) **and shells** the permanent offline point probes
  (section B below), folding every pass/fail into the run's exit code.
- Not passing `--deep` leaves every code path byte-identical to before —
  the `--check --seed-check` CI contract is untouched.
- **Zero behavior change of the probes themselves**: consolidation only
  wires invocations; nothing here changes what any probe asserts.

## A. Permanent census gates — wired into reconcile (docserver-backed)

Each launches a scratch `wo-docserver` + `wopi-stub.py` (reconcile's
`capture()`/`spawn_docserver()`, `CENSUS_WO_URL` env contract) or the public
demo page; the paired `*.py` is the gate half.

| probe | launches | asserts | reconcile flag |
|---|---|---|---|
| `census-wo.cjs` (+ `census-diff.py`) | local wo-docserver + stub WOPI host | structural census of every WO ribbon/menu/statusbar control (id, label, `data-stub`/`data-cmd`) joined vs the committed OO reference (`census/census-oo.json`): `stub==0`, `UNMATCHED==0`, `MISSING-STUB==0`, `STALE-DEFERRED==0`, non-empty file-menu surface | base tier (always) |
| `interact-wo.cjs` (+ `interact-diff.py`) | same spawn; clicks every toolbar button | every control's click opens the same interaction *type* (dialog/menu/popover/panel/none) as the OO reference (`interact-oo.cjs` capture); no missing/type/geometry interaction gaps | `--interactions` |
| `fx-wo.cjs` | same spawn; arms a real selection, clicks every visible control | every control produces an *observable effect* (doc mutation / menu / dialog / panel / status / chrome); silent or unclickable beyond `EXPECTED_SILENT` fails — the loud-stub gate | `--fx` |
| `geom-wo.cjs` (+ `geom-diff.py`) | same spawn; pure observation (no clicks) | per-tab control rects match the committed golden (`geom-wo.rust.json`) within tolerance + structural invariants (no overlaps, row alignment, order) | `--geometry` |
| `visual-wo.cjs` (+ `pixel-diff.py`) | scratch docserver rendering committed golden docs (`golden/docs/*.docx`) | sheet-1 render pixel-matches the OnlyOffice golden (recorded baseline + slack + baseline-relative ink flood); vision triage (`visual-triage.py`) advisory on FAIL | `--visual` |
| `chrome-wo.cjs` + `chrome-oo.cjs` (+ `chrome-diff.py`) | WO `#toolbar` + OO rig `#toolbar` screenshots at 1440px | band-wise pixel diff of the ribbon chrome; report-only unless `CHROME_GATE` is set | `--chrome` (needs the OO rig) |
| `side-by-side.cjs` (+ `side-by-side-diff.py`) | public demo page: OO and WO frames, same doc, same width | layout score + bilingual label coverage + ribbon height + localisation; `--gate` is the parity contract | `--side-by-side` (needs network) |
| `ai-contracts.py` (python) | spawns the rust docserver + mcp-server | AI spec-contract-test pyramid pins, F-148..F-153 (`/ai/config`, `/ai/propose`, `/api/ai/tools`, mcp stdio JSON-RPC, `/ai/generate` chain, conversion half) | `--ai` |

## B. Permanent offline point probes — shelled by `--deep`

Offline, deterministic, write-free — so `reconcile.py --check --deep` stays a
zero-write CI gate. Each entry prints a loud per-probe PASS/FAIL line.

| probe | launches | asserts | exit |
|---|---|---|---|
| `reconcile-ctx.cjs --offline` | nothing (committed fixture `census/ctx-contracts.json` + schema check) | T-002 context-menu scenario contract: the declared capture rows reconcile against the OO contracts; prints `RECONCILE-OK` | 0 / 1 |
| `ledger/test-no-parked.py` | nothing (committed `ledger/ledger.json`; `ledger/build.py` guard exercised in a tempdir) | PKG-001: the committed ledger contains no `parked` row anywhere, AND the build guard still trips when a synthetic parked row sneaks in | 0 / 1 |
| `ledger-gap.py --self-test` | nothing | advisory ledger-gap tooling plumbing: parse cases, dedupe, measured-gap extraction | 0 / 1 |
| `visual-triage.py --self-test` | nothing | advisory vision-triage tooling plumbing: parse cases + rubric sanity | 0 / 1 |

Diagnostic sibling — **not** in `--deep` (currently RED by design = the known
census-blindness backlog): `artifact-check.py` asserts deterministic facts
over `census/census/interact-ledger.json` (no "WO button never captured"
census-artifacts; OO-parity modal tokens are `ok`). Today it reports 62
census-artifact rows + 6 modal gaps — fix the interact census capture, never
the MAP. Wire it into `--deep` only after the backlog is cleared.

## C. Permanent measurement probes — recapture-as-PR (committed measurements)

Their *measurements* are committed and feed `ledger/build.py` /
`deep-gap.py` / the port graph; the probes themselves are run deliberately
(rig or live URLs), not on every reconcile. Gated indirectly: a stale/broken
measurement fails the ledger contracts (section B) or the drift gates.

| probe | launches | asserts (measurement it produces) |
|---|---|---|
| `ledger/*-dialog-l4.test.mjs` (26 dialog probes) | boots the preserved vanilla wysiwyg editor locally (git-archive `legacy/wysiwyg-python-editor` ref / `WO_EDITOR_DIR`), opens the REAL toolbar route | L4 dialog FIELD contract vs the declared OO fields + functional check (e.g. link URL + Insert → `<a href>`); rc 0 = measured (gaps reported, not hidden), 1 = probe broken → `ledger/<dialog>-l4.json` |
| `ledger/roundtrip.cjs` | same boot + docserver conversion endpoint | L3 "persists": mutation marker survives html→docx→html round-trip → `ledger/roundtrip-results.json` |
| `ledger/dialog-parity.py` | nothing (committed census artifacts) | L4 field-parity join (alias → label → containment ladder) → `ledger/dialog-parity.json` (merged by `ledger/build.py`) |
| `census-wo-acts.cjs` | live WO editor (`WO_URL`, default staging :8082) | L2 ACTS: every `data-cmd` button performs its commanded document action → `census/census-wo-acts.json` |
| `census-shortcuts.cjs` | nothing (static parse; needs rig-side `SHORTCUTS_IN=/tmp/oo-shortcuts.json`) | OO shortcut table × WO keydown handler join: matched / diverged / browser-native / missing → `census/census-shortcuts.json` |
| `census-wo-deep.cjs`, `census-wo-dialogs.cjs` | live/staging WO editor | full-surface deep census + dialog-field census (WO halves of `deep-gap.py` and the ledger dialog join) |
| `census-oo.cjs`, `census-oo-deep.cjs`, `census-oo-dialogs.cjs`, `interact-oo.cjs`, `visual-oo.cjs` | OO rig (docker OnlyOffice DS, `OO_URL` default `127.0.0.1:8735`) | the OO reference captures (`census/census-oo.json`, deep/dialog sections, interaction reference) — rig-side, refreshed via `CENSUS_OUT` |
| `census-ctx.cjs` + `ctx-scenarios.cjs` | OO rig + WO editor | T-002 context-menu scenario capture → `census/ctx-*.json` (the data behind section B's offline contract) |
| `census-react.cjs`, `census-react-deep.cjs`, `census-react-dialogs.cjs`, `census-react-word/sheet/slide/pdf/visio.cjs` | react editors on staging/production (`CENSUS_REACT_URL`, default :8086) | dialog-depth census of the react word/sheet/slide/pdf/diagram editors → `census/*-depth.json` |
| `ledger/sheet-ribbon-leptos.test.mjs` + `ledger/presentation-ribbon-leptos.test.mjs` (engine: `ledger/ribbon-app-probes.cjs`) | live wasm sheet/presentation dist (server-leptos-port, served locally, `WO_SHEET_DIST`/`WO_PRESENTATION_DIST`) | CM-SHEET-PRES ribbon census: every control of the app's OWN editor-common spec (vendored in `ledger/specs/`) joined against the live command bar (matchBy alias/command/id/label), every live button click-acked on the status line, extras + placements reported → `ledger/<app>-ribbon-leptos.json` (merged by `ledger/build.py` as app-scoped rows; `ledger/coverage-check.py` reconciles artifact ↔ ledger) |

## D. One-shot probes (ad-hoc; kept for reproduction/history — not wired)

The historical "~30 ad-hoc point probes" plus later one-offs. Grouped by what
they launch; none is a gate, none writes a committed artifact.

### D1. Local editor via `E2E_BASE` (mostly the retired-wysiwyg era)

| probe | asserts |
|---|---|
| `probe-ai.cjs` | F-143: AI actions (summarize/translate/rewrite) open the propose dialog |
| `probe-effect.cjs` | F-143/F-073/F-074: AI + footnote/endnote buttons trigger their dialogs |
| `probe-wire.cjs` | F-073/F-074/F-084/F-085: header/footer + footnote/endnote/page-number wiring |
| `probe-merge.cjs` | F-070: cell merge/split (colspan) exercised live |
| `probe-table.cjs` | F-070: table row/col ops + merge/split buttons present and wired |
| `probe-home.cjs`, `probe-tabs.cjs` | Home-tab/tab-bar structure sanity walks (early ribbon bring-up) |
| `menucut.cjs`, `menucut-shot.cjs` | "menu gets cut after maximize" reproduction (dropdown box vs clip ancestor/viewport) |
| `modal-ok-check.cjs` | round-2 option modals: opens AND its OK applies a real effect (header says it itself: one-shot, not a gate) |
| `verify-pyramid.cjs` | C-M3 (`aria-expanded`) + C-P5 (caret→page) green against the live editor |
| `e2e-spec-check.cjs` | E-AI-1 / E-FP-1 / E-FI-1 acceptance criteria the server e2e specs assert |
| `pagination-checks.cjs`, `coverage-pagination.cjs` | pagination + sub-menu defect reproductions; typing-past-first-sheet re-pagination |
| `dump-controls.cjs`, `pagestatus.cjs` | DOM control dumps / page+status status snapshots (observation only) |

### D2. Live production cloud (OC login `cloud.graphwiz.ai`)

| probe | asserts |
|---|---|
| `fx-prod.cjs` | loud-stub functional census of the LIVE canonical editor (prod variant of `fx-wo.cjs`) |
| `nonword-probe.cjs`, `nonword-wopi.cjs` | non-word editor types (sheet/slide/pdf/diagram) load, hold WOPI token, reach a save path; full WOPI call flow |
| `vsdx-dispatch.cjs`, `vsdx-dispatch2.cjs`, `vsdx-open-body.cjs` | .vsdx open/dispatch API captures (xlsx-vs-vsdx divergence hunt) |
| `anchors-dump.cjs`, `woenum.cjs` | anchor/enum DOM dumps of the deployed editor |
| `wofinal.cjs`, `wofinal2.cjs`, `woport.cjs`, `woprobe.cjs`, `woprobe2.cjs`, `woprod.cjs`, `woput.cjs` | staging/prod bring-up-era console-error + ribbon/save probes (:8088 era) |
| `wosave.cjs` … `wosave5.cjs` | save-path iterations (PUT/POST captures) during the save-wiring hunt |

### D3. Chrome / side-by-side / infra one-shots

| probe | asserts |
|---|---|
| `chrome-census.cjs`, `chrome-census2.cjs`, `chrome-census3.cjs` | research iterations of the ribbon visual census (geometry/colors/fonts/borders/icons/order) — superseded by the `--chrome` pixel gate |
| `chrome-surface.cjs` | focus/hover/click chrome (shadow/outline/cursor/tooltip) per control, WO vs OO |
| `chrome-struct.cjs` | toolbar child-structure dump explaining the WO-vs-OO chrome height gap |
| `coauth-sync-check.cjs` | E-CO-1 substrate: two WS clients; A's `document_op` envelope reaches B |
| `demo-stories.cjs` | user-story e2e through the public demo compare page (open/read/edit stories) |
| `oo-capture.cjs`, `oo-full.cjs`, `oo-styles.cjs` | OO-rig captures with hardcoded CI-runner playwright paths (one-off runner artifacts) |
| `wo-local-capture.cjs` | captures the leptos-port ribbon into the side-by-side shape against a self-run build (`--url`) |

## Invoke it

```sh
# everything permanent, one command (census gates + offline point probes):
WO_SERVER_DIR=/path/to/server /usr/bin/python3 census/reconcile.py --check --seed-check --deep

# a single permanent tier:
WO_SERVER_DIR=/path/to/server /usr/bin/python3 census/reconcile.py --check --seed-check --fx

# offline point probes alone (no docserver needed):
node census/reconcile-ctx.cjs --offline
/usr/bin/python3 census/ledger/test-no-parked.py
```

Additions to a section here are deliberate PRs (recapture-as-PR spirit):
a probe becomes *permanent* only when what it asserts is committed data the
gate can join against — never by silent reclassification.
