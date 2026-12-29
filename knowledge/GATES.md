# GATES — the parity contract, in one page

The exact commands and vocabulary a gate runs. Run these on merged HEAD, not
on your worktree alone — merged-state scoring is the only claim that counts.

## Command strings (copy-paste, from repo root server-leptos-port)

```sh
# 1. Command dispatch density (the "gaps" gate)
cd apps/web/apps/ribbon-leptos && bash gate/gaps.sh
#    expect: GAPS 0 of 207 controls (ok 160, err 1, DEAD 0)
#    (sweep 214→207: the X9/X10 command-set reshape, measured on merged
#    HEAD — COMPLETE-GATE.md:18; growth recorded, not regressed)
#    full report lands in /tmp/wo-gaps.md  (env WO_GAPS_OUT/WO_GAPS_LOG override)

# 2. Generated ribbon spec is authoritative + up to date
node tools/gen-ribbon-spec.mjs --check
#    expect: "up to date (12 tabs, 56 groups, 217 controls)"
#    (spec 205→217: the X9/X10 command-set reshape, measured on merged
#    HEAD — COMPLETE-GATE.md:19; growth recorded, not regressed)

# 3. Surface parity vs OO — one log per tab, all must PASS
#    (gate/oosurface/parity.sh per tab; score-tab.sh OO vs WO)
for tab in home ins draw layout links review protect view plugins ai; do
  bash apps/web/apps/ribbon-leptos/gate/oosurface/score-tab.sh "$tab"
done
#    PASS = coverage reports, 0 findings; 8 tabs at 100%, ins/review 93%
#    (1 missing each — declared, in-spec), height [116, 116]

# 4. Fullframe pixel parity (perceptual leg, L3)
bash apps/web/apps/ribbon-leptos/gate/oosurface/fullframe.sh --min 90
#    expect: OO 827x1064 == WO 827x1064 · sampled pixel match ≥ 90

# 5. AI round-trip
bash apps/web/apps/ribbon-leptos/gate/ai-roundtrip.sh   # expect: ALL PASS
#    wired leg lands markdown; unwired leg stays honest, does not mutate doc.

# 6. Rust unit/integration tests
cargo test --workspace 2>&1 | tail          # plus, ribbon crate is NOT a root
( cd apps/web/apps/ribbon-leptos && cargo test --lib )   # workspace member — cd in!

# 7. The shared CI gate — fmt + CI-exact clippy + the CI conclusion (X21)
bash census/ledger/ci-gate.sh /home/weiss/git/World-Office/server
#    expect: CI-GATE: PASS fmt=clean clippy=clean ci=success(run=<id>) repo=...
#    (see "The shared CI gate" below — the red-CI incident is the reason)
```

## The shared CI gate — census/ledger/ci-gate.sh (X21)

**The incident it exists for:** GitHub CI was RED for the entire X1–X11
completion block (2026-12-28). The root cause: NO af gate ran
`cargo fmt --all --check` or the clippy with `-D warnings` — every gate ran
`cargo test --lib`, which passes on unformatted, lint-broken code. The hand
fix rewrote 242 files with fmt alone, and CI only went green at run
52382879184, after a human spent an afternoon on what a 2-second local leg
would have caught. Meanwhile the README pointed at a red CI badge — a false
green locally and a red badge remotely, both unread. The rule (owner
directive 2026-12-28): every task that touches Rust keeps
`cargo fmt --all --check` and
`cargo clippy --workspace --all-targets -- -D warnings` clean. DO NOT REGRESS
IT.

Command: `bash census/ledger/ci-gate.sh [/path/to/server-repo]` — path also
via `$SERVER_REPO` (default `/home/weiss/git/World-Office/server`), wait
window via `$CI_GATE_WAIT_SECS` (default 180). Three legs, in order, each
failing NAMED (`CI-GATE: FAIL leg=FMT|CLIPPY|CI — …`) with one summary line
on green:

1. **FMT** — `cargo fmt --all --check` in the server repo. Measured: clean in
   ~1.9 s on merged HEAD (2026-12-28). This is the leg the incident skipped:
   242 files of formatting debt passed every `cargo test --lib` gate.
2. **CLIPPY** — `cargo clippy --workspace --all-targets -- -D warnings`, the
   CI-EXACT command, verbatim from `server/.github/workflows/ci.yml` (the
   Clippy step). CI-exact matters: CI pins `dtolnay/rust-toolchain@nightly`
   (floating, NEWEST nightly) while the local toolchain is pinned older
   (measured: cargo/rustc 1.102.0-nightly, 2026-11-11/16), so locally-clean
   does NOT prove CI-clean — `clippy::get_first` fired only in CI. Measured:
   clean in ~56 s against a warm 16 GB `target/`.
3. **CI** — `gh run list --workflow ci.yml --limit 1`; the conclusion must be
   `success`. Green only since run 52382879184 (post-hand-fix). A run that is
   still `in_progress` is NOT a conclusion, so the gate waits up to
   `CI_GATE_WAIT_SECS` for the head run to conclude and, if it still hasn't,
   judges the newest COMPLETED run instead (printed). It never treats
   "still running" as green and any `failure` conclusion is a named FAIL.
   CI durations measured 7m40s–23m33s (run list 2026-12-28), which is why the
   wait window is bounded instead of unbounded.

Proof it can fail (a gate that cannot fail is not a gate): the harness
negative test (`~/.local/share/agentflow/campaigns/wo-ci-gate/gates/
x21-negative-test.sh`) drops a deliberately unformatted scratch crate and the
gate exits non-zero at leg FMT; a repo with no GitHub CI fails named at leg
CI. Measured on merged HEAD 2026-12-28: newest completed run 52412095101
success, head run 52423750782 in flight at write time, gate PASS.

## Truths a worker must not re-derive

- **`-p wo-ribbon-leptos` does not resolve** — the crate is not a root
  workspace member. Always `( cd apps/web/apps/ribbon-leptos && cargo test --lib )`.
- **A green gate never hides a gap.** Honest failure (500, loud error) is the
  expected shape until a surface is real; a silent stub that makes the gate
  green is a defect, not a win.
- **B-LEDGER's `slide` gate line is unsatisfiable** — the acceptance loop
  `for a in sheet slide presentation visio pdf` demands
  `apps/web/apps/slide-leptos/gate/effect-results.json`, but no `slide-leptos`
  app exists in server-leptos-port: B-SLIDE delivered the slide editor's
  33-control effect cohort as **presentation-leptos** (server commit
  `0e80da299`), and the same loop already checks `presentation` separately and
  passes. The honest state is: four apps emit results (sheet 82,
  presentation 33, visio 30, pdf 20 — 140/165 proved, 25 honest refusals;
  by W-RESCORE 2026-12-14: 164/166 proved, 2 refusals, see INDEX.md),
  the harness scorer (`census/ledger/effect-probe.py`) vendors exactly those
  four, and every other gate line is green. Fix the gate, not the world:
  drop `slide` from the loop (or alias slide→presentation).
- **A gate that CANNOT START must fail loudly** — it must never be
  mistaken for a gate with nothing to test. The proof case is word-dom
  (W-SERVER, 2026-12-14): `apps/web/apps/word-dom/gate/common.sh:39` started
  its dist server with bare `python3 -m http.server … &`; on legion the FIRST
  `python3` on PATH is a broken shim — `/home/weiss/.pi/agent/bin/python3`,
  whose entire body is `exec /var/lib/taskfleet/pytools/venv/bin/python3
  "$@"`, and that venv no longer exists. The server never came up, every one
  of the 22 flows read `net::ERR_CONNECTION_REFUSED` and burned the 300 s
  timeout — for DAYS, looking like an app bug. `/usr/bin/python3` (3.14.10)
  works; the 21 other gate scripts (every app's smoke/sweep/effect.sh,
  tests/parity/*.sh) already use the ABSOLUTE path. Two rules follow:
  (1) **never bare `python3` in a new script — write `/usr/bin/python3`**;
  (2) a gate that launches a server CONFIRMS ITS OWN server answered on the
  chosen port (live pid + an answering `/dev/tcp` connect, bounded wait)
  and exits 2 naming the port and printing the server log otherwise.
  Measured effect of the one-line fix: `breaks` went from FAIL
  ERR_CONNECTION_REFUSED + 300 s timeout to rc=0, 9/9 PASS; `accept.sh
  --all` 15 flows OK / 0 FAILED at the time (22/22 on leptos-port e8ab37768,
  W-RESCORE). Same family, same triage: a campaign
  worktree HOME is an isolated dir with an EMPTY `~/.cache/ms-playwright`
  (chromium.launch "Executable doesn't exist") and a rustup home with no
  `wasm32-unknown-unknown` (`E0463: can't find crate for core`) — gate-START
  failures, not flow failures. common.sh and parity-report.sh fall back to
  `/home/weiss/.cache/ms-playwright` when the local cache is empty; for a
  measurement run from a campaign shell export
  `RUSTUP_HOME=/home/weiss/.rustup CARGO_HOME=/home/weiss/.cargo` too.
  And a measurement that emits NO result line is not a zero-gap measurement:
  parity-report.sh names every editor with no `PARITY` line and refuses the
  vacuous total with exit 1 (W-PARITY).
- **word-dom is measured through its own flows, not a sweep** — it has no
  ribbon-spec census; its parity contract is its committed
  `gate/<flow>.labels` manifests (22). parity-report.sh (since W-PARITY)
  runs `gui` (chrome census: toolbar/ribbon/statusbar at three window
  sizes) + `table` (core editing through the model: caret, typing, bold,
  undo, split/join, Save → reopen) via the app's own `gate/common.sh` and
  prints `PARITY word-dom controls=35 ok=35 err=0 dead=0 nodispatch=0
  gaps=0` — manifest-required checks without a PASS are `err` (a FAIL) or
  `dead` (a check the flow failed to execute), never a silent zero. CI runs
  all 22 through `accept.sh --all` (.github/workflows/word-dom-gate.yml,
  W-CI) + `cargo test --locked` in the app. Harness side (W-RESCORE):
  `census/ledger/word-dom-flows.py` runs the suite, vendors
  `ledger/word-dom-flows-results.json` (deterministic) and build.py merges
  it into the `word-dom.flows.gate` ledger row; coverage-check.py reconciles
  the row with the artifact. Commands: `WO_E2E_NODE_MODULES=/tmp/wo-pw/
  node_modules bash apps/web/apps/word-dom/gate/accept.sh <flow>` (or
  `--all`) from the leptos-port root.
- **Declared divergences live in features.yaml** (`divergence:` entries with
  justification). A claim of parity without a divergence row for a known
  difference is false advertising.
- **Merged-HEAD scoring** — capture and score from the merge result; a
  worktree alone can be green while the merged tree regresses (this has happened).

## Right-click ctx acts — what acts and what does not (wo-ctx-menus, 2026-12-15)

The prod word editor's OWN context menu (ribbon-leptos
`apps/web/apps/ribbon-leptos/src/ribbon/context_menu.rs`:
`#ctx-menu[role=menu]` → `button.ctx-item[data-ctx=<command>]`, 11
`CtxItem::Cmd` entries in OO textMenu order) was never measured until
X-CTX-PROBE. Probe: `PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright
NODE_PATH=/home/weiss/node_modules node census/census-ctx-acts.cjs` (prod
`http://192.168.42.42:8082/word/`, server-leptos-port @ `2014f4984`); results
`census/census/census-ctx-acts.json` under `ctx:<command>`, census WO side
rebuilt into `census/census/census-ctx.json`'s rows (OO captions/verdicts
untouched). Dispatch goes through the SAME bus as the ribbon
(`ops::exec` → engine `Doc::exec` → the honest UNAVAILABLE register), so an
item that cannot act says so in `#status` — measured, never a fake Ok.

ACTS (real effects, measured live):
- **`pageBreak`** mutates the model — status `pageBreak ok`
  (`ctx:pageBreak`, L2 in the ledger).
- **`keepLines`** mutates the model — status `keepLines ok (on)`
  (`ctx:keepLines`, L2).
- **`paragraphSettings`** opens `#dialog-overlay` + `#dialog-paragraph`
  (Escape closes; model untouched).
- **`link`** opens `#dialog-link`; **`addComment`** opens the `#ops-comments`
  panel; **`ai-assistant`** opens `#ops-ai-assistant`.

DOES NOT ACT (honest noops, each with its measured reason — this is the
X-CTX-WIRE backlog, not a failure):
- **`cut` / `copy`**: the real right-click COLLAPSES the selection — the
  canvas mousedown handler places the caret on ANY button, so
  `woProbe("selected")` goes from the full seed text to `""` across the
  right-click and the item answers `cut: nothing selected` /
  `copy: nothing selected`. With the selection PRESERVED (contextmenu-event
  opener, no mousedown — the `variant:ctx:*` entries) dispatch still dies:
  `navigator.clipboard` is undefined on the insecure http origin
  (secure-contexts-only API) → `TypeError … writeText`. Fix needs BOTH the
  opener keeping the selection AND a secure origin (or a fallback path).
- **`paste`**: precondition unseedable — there is no clipboard API on plain
  http; the item click throws `TypeError … readText` and the status never
  changes (measured; also `RuntimeError: unreachable` wasm trap in the
  variant).
- **`printSelection`** → `printSelection (not available — the engine has no
  print op)`; **`formattingAsStyle`** → `… (not available — the engine has
  no create-style-from-formatting op)` — the UNAVAILABLE register answering
  honestly, by design.

TWO ENGINE TRAPS the probe proved while cleaning up (do not re-derive):
- **Ctrl+Z after a ctx-menu engine mutation is destructive**: it pops
  NOTHING (the mutation is not on the engine undo stack) and deletes one
  trailing seed character per press — the S-PROBE empty-undo bug, re-armed
  by menu dispatch. Never "undo" a ctx-menu mutation blindly.
- **`#ops-ai-assistant` has no measured close affordance**: Escape, an
  outside click and a re-dispatch all leave it open. Session-only — a page
  reload closes it.
- Exact restore: typed text does NOT persist a reload (no autosave of
  typed content on the probe doc) — the phase ends with a reload verified
  byte-identical to the pre-run `woProbe("model")` boot baseline.
- `ai-assistant` has no row in the OO ctx census (the OO textMenu has no AI
  item) — its measurement lives only in census-ctx-acts.json; no OO row was
  invented for it.

## L0 gap probe — the ledger's worst claims, measured on a local build (wo-l0-gaps, 2026-12-17)

Probe: `census/census/census-l0-acts.cjs` (sibling of census-wo-shortcuts /
census-ctx-acts, same discipline: two byte-equal `woProbe("model")` baselines +
chrome/view fingerprints, ONE real user action per row, honest noop with a
stated reason, verified cleanup). It boots the LOCAL build — never prod, which
serves an older bundle — with the ribbon gate's common.sh pattern:
`trunk build --release` in `$WO_SERVER_REPO/apps/web/apps/ribbon-leptos`
(default `/home/weiss/git/World-Office/server-leptos-port`), the fixture docx
copied into `dist/`, dist served statically on a free port, booted as
`?doc=rich-fixture.docx`. Artifact: `census/census/census-l0-acts.json`
(`results` keyed by the ledger feature name, provenance `via: "wo-l0-gaps L0
acts phase (local build)"`, plus `l0ActsProbe` = server HEAD, wasm/js sizes,
per-row meta, final-reload byte-identity). Measured on server-leptos-port
@ `bb85ff66a` (wasm 7,736,276 B). Nothing is typed into the page — the
fixture doc supplies the body, so the model never leaves its boot bytes; the
run ends with a reload verified byte-identical to the boot model.

THE TWO L0 ROWS — both confirmed missing, by exhaustive probe (the wire
backlog is to BUILD them, not to find them):
- **table.convert-text-to-table**: unreachable-with-reason. Enumerated 206
  live controls over 11 tabs + all 16 `#ctx-menu` items — `/convert/i` hits:
  controls=0, ctx=0; byte-level search of the built wasm:
  `convertTextToTable`=0 hits, `Convert Text to Table`=0 hits. No control to
  click and no JS command bus (`ops::exec` is reachable only via DOM controls)
  — the OO act cannot be driven on this build at all.
- **statusbar.status-btn-multiple-pages**: unreachable-with-reason.
  `#statusbar` ships exactly 9 items (`status-page`, `status-words`,
  `#status`, spacer, `status-fit-page`, `status-fit-width`, `status-zoom-out`,
  `status-zoom`, `status-zoom-in`) — no btn-multipage counterpart; the
  capability lives on the View tab (`#view-multiple-pages`, measured acting
  under view.multiple-pages).

THE 18 CLUSTER L1 ROWS — every live control clicked on the local build
(status line verbatim; model stayed byte-clean on ALL of them):
- ACT WITH A REAL EFFECT (acked): `formatting.nonprinting…` `#nonprinting` →
  `toggleNonprinting ok (shown)`; `formatting.select-all-ctrl-a`
  `#select-all` → `selectAll ok`, `woProbe('selected')` 0→248 chars;
  `statusbar.btn-doc-spell` `#spell-checking` → `toggleSpellCheck ok`,
  aria-pressed true→false; `statusbar.btn-doc-review` `#track-changes` →
  `toggleTrackChanges ok (tracking on)` AND THE MODEL MUTATES
  (`settings.track_changes` in the DocxBody — a settings byte, session-only,
  restored by the verified reload); `statusbar.btn-zoom-topage`
  `#status-fit-page` → `zoom 69% (fit to page)`; `…-towidth`
  `#status-fit-width` → fit-to-width zoom; `…-zoom-down` `#status-zoom-out`
  100→90%; `…-zoom-up` `#status-zoom-in` 100→110%; `view.fit-to-page`
  `#view-fit-to-page` / `view.fit-to-width` `#view-fit-to-width` (same view
  ops as the statusbar twins); `view.zoom-to-100` `#zoom-100` seeded
  100→90% lands back on 100% (`zoom 100%` — note: NO "ok" token); `view.
  dark-document` `#dark-document` → `dark document on`, body class
  `dark-document`, aria-pressed false→true (page-0 pixel probe unchanged);
  `view.multiple-pages` `#view-multiple-pages` → `multiplePages ok (2
  columns — the document has one page)` — and NO OFF dispatch ships (only
  `toggleMultiplePages` sets false; no button sends it).
- OPENS THE CLAIMED SURFACE (dialog): `formatting.replace-ctrl-h` `#replace`
  → `#dialog-overlay` + `#dialog-search` (`find-what`/`replace-with`),
  status `find ok (0 of 0)`; `statusbar.btn-doc-lang`
  `#set-document-language` → `#doc-lang` dialog (title/value/ok/cancel),
  status `setDocumentLanguage ok (en-US — a display value only — the engine
  has no language model)`; `view.headings` `#navigation` → the
  `#ops-navigation` pane + list, status `toggleNavigation ok (shown — 2
  headings)` (fixture supplies the headings).
- HONEST REFUSAL / NOT THE CLAIMED DIALOG: `view.pause-recording`
  `#pause-recording` bare click → `pauseMacroRecording failed — no macro is
  recording`; seeded variant (`variant:view.pause-recording`):
  `#record-macro` → `recording macro`, pause → `macro recording paused`,
  stop → `macro recorded (0 ops)` — the control acts WITH a capture window.
  `formatting.dlg-menu-item-more-colors` `#text-color` → the `#ops-font`
  swatch PANEL opens (12 swatches + a native `input.color-input`) but the OO
  colors-dialog ("More Colors…" with R/G/B/# fields) does NOT ship — no
  more-colors item, no such dialog anywhere (dialog:false on purpose; the
  panel is not the claimed surface).

TRAPS the probe proved (do not re-derive): (a) the isolated task HOME has an
EMPTY rustup (nightly, no wasm32) — `trunk build --release` fails with
"can't find crate for core/std/alloc" unless the build runs with
`RUSTUP_HOME=/home/weiss/.rustup CARGO_HOME=/home/weiss/.cargo` (the probe
pins them; override with WO_RUSTUP_HOME/WO_CARGO_HOME); (b) `#zoom-100` only
mounts on tab:view — a "restore 100%" id-click while tab:home is active is a
silent no-op and the NEXT row inherits the stale zoom (restore =
ensureTab('view') + click); (c) `#ime-bridge`/`#ime-out` gain a rect when
`focus_input()` runs after EVERY ribbon click — a naive fresh-surfaces diff
reports them as a "dialog"; the probe skips both ids; (d) view ops' zoom
status is `zoom <n>%` — no "ok" token, so an ok-grep alone misreads
fit/zoom rows as noops; (e) `toggleTrackChanges` writes into the model
settings (the only mutating row) — re-toggle does NOT restore the exact boot
bytes, only the reload does; never press undo on it (the engine undo-stack
miscount, see the ctx section).

### Ledger outcome (X-L0-LEDGER, 2026-12-17) — build.py now consumes census-l0-acts.json

`census/ledger/build.py` gained an **L0 acts merge** (placed after the
L-RESCORE reconcile, just before the ledger write, so nothing re-demotes a
promotion). Contract: entries whose `via` carries `wo-l0-gaps` promote their
row when the entry proves the control **MUTATED the model or OPENED a
dialog/pane** (the S-PROBE rule: the dialog is the act); every other measured
row KEEPS its level and carries the measured reason —
`documented gap (level kept; wo-l0-gaps census-l0-acts artifact, local leptos
build): …`. The merged line becomes the row's LATEST evidence (the claim), so
an older capture's "L2 acts (contract PASS)" line is history, never a vote
(same rule as S-PROBE / X-CTX-PROBE / X-CTX-WIRE). The artifact is
hard-required: a missing census-l0-acts.json fails the build loudly instead of
silently skipping the re-score. The ledger stays at **544 rows** — this
campaign re-scores truth, it adds no features.

**PROMOTED (5)** — the probe earned exactly these:
- `table.convert-text-to-table` **L0→L2** — the wire phase (X-L0-WIRE's
  control, server @ 7ebc9fee1) proved the act on the wired local build:
  `#convert-text-to-table` opens `#dialog-text-to-table` (prefill
  semicolons/columns 2/rows 1), OK → `convertTextToTable ok (1×2 table from 1
  paragraph(s), semicolons)`, model MUTATED; the pre-wire absence is kept as
  `preWireEvidence` in the artifact.
- `statusbar.btn-doc-review` **L1→L2** — `#track-changes` MUTATES the model
  (`settings.track_changes` in the DocxBody), the probe's only mutating row.
- `formatting.replace-ctrl-h` **L1→L2** — `#replace` opens the find/replace
  dialog (`find-what`/`replace-with`) — the dialog is the act.
- `statusbar.btn-doc-lang` **L1→L2** — `#set-document-language` opens the
  `#doc-lang` dialog (title/value/ok/cancel).
- `view.headings` **L1→L2** — `#navigation` opens the `#ops-navigation` pane
  + list (the fixture supplies 2 headings).

**DOCUMENTED GAPS, LEVEL KEPT (15 rows)** — a gap that is a product decision
is documented truth, not a promotion and not a deletion:
- `statusbar.status-btn-multiple-pages` stays **L0**: pre-wire the statusbar
  shipped 9 items (no multipage); the wire phase ships it (10 items) and the
  click acks `toggleMultiplePages ok (2 columns — the document has one page)`
  with `aria-pressed`/`.pages.multi` flipping both ways — but NO model
  mutation and NO dialog, so the promotion rule is not met; the measured wire
  facts sit on the row.
- `view.multiple-pages` stays L1: acks with a view-fingerprint move, and NO
  OFF dispatch ships (only `toggleMultiplePages` sets false; no button sends
  it) — the row's claim would still overstate.
- `formatting.dlg-menu-item-more-colors` stays L1: the `#ops-font` swatch
  panel opens (12 swatches + native color input) but the OO colors-dialog
  (R/G/B/#) does NOT ship.
- `view.pause-recording` stays L1: the bare click refuses (`no macro is
  recording`); the seeded variant entry (`variant:view.pause-recording` — no
  ledger row of its own, none invented) rides on the same row: record → pause
  → stop all ack once a capture window is open.
- the zoom/fit/dark/nonprinting/select-all/spell rows stay L1: acked,
  view/selection-only, model byte-unchanged (each row carries its probe line).

**ALREADY COVERED: none** — no probe row was already at L2 or above.

Post-merge counts: 544 rows, L0 2→1, L1 274→270, L2 193→198, L3/L4
untouched. Rebuild note: build.py reads the prior on-disk ledger.json (the
roundtrip stale pass), so the FIRST build after a ledger-shape change can
differ in the (pre-existing, partial) `totals` header and converges on the
next run — commit the CONVERGED output; verified byte-stable run≡run after
convergence, and the features are identical from the first run.

## Page acts → ledger truth (wo-page-wire, X-PAGE-LEDGER 2026-12-18)

Artifact: `census/census/census-page-acts.json` (X-PAGE-PROBE's acts phase +
X-PAGE-WIRE's post-wire re-probe, `results` keyed by the ledger feature id,
provenance `via: "wo-page-wire acts phase (local build)"` /
`"wo-page-wire wire phase (local build)"`, `pageActsProbe` = server HEAD
@ ce2d035e2, wasm 7,800,653 B, final-reload byte-identity). 38 `page.*` rows
probed — every one now carries a `wo-page-wire` line; the ledger stays at
**544 rows**, L0 stays 0.

`census/ledger/build.py` now runs BOTH acts artifacts through ONE helper
(`_acts_effect` / `_load_acts` / `_merge_acts`, the wo-l0-gaps L0 merge
refactored into it — its output is byte-identical, no non-page row moved):
provenance gate on the `via` tag; **L2** only when the entry proves the model
MUTATED or a dialog/pane OPENED; **L1 surface** for a wired/acked entry that
did neither (the L0→L1 wrinkle, honoured for page rows at L1 too: level
KEPT, surface confirmed, measured reason on the line); **documented gap
(level kept)** for honest no-ops and unreachables; **already covered** for a
row already at L2 whose fresh measurement earns that level (the measurement
is still written on the row). A missing artifact fails the build loudly.
Effects are capped at 360 chars for page rows (240 for the L0 rows) and
sliced from the first act marker (opened/clicked/OPENED/opens/seeded) so the
control and the measured effect stay in the line. Run: `cd census &&
/usr/bin/python3 ledger/build.py` until the output is byte-stable (the
`totals` header is the pre-existing partial mid-build snapshot — unchanged by
this merge, as for the L0 merge).

**PROMOTED L1→L2 (24)** — the probe earned exactly these:
- Size presets (13, `.ps-btn[data-size=…]` on `#page-size`, `pageSize ok
  (…)`, MODEL MUTATED `w:pgSz`, restored to Letter after): `page.us-letter`,
  `page.us-legal`, `page.a4` (acts phase: 612×792 → 595×842pt),
  `page.a3`, and the wire phase X-PAGE-WIRE built from the engine's paper
  table — `page.a5`, `page.b5`, `page.envelope-10`, `page.envelope-dl`,
  `page.tabloid`, `page.tabloid-oversize`, `page.roc-16k`,
  `page.envelope-choukei-3`, `page.super-b-a3` (pre-wire absence kept as
  `preWireEvidence`); `page.custom-page-size` — `#page-size-dialog` opens
  `#dialog-size`, `#size-preset` now offers all 13 + custom, Tabloid → OK →
  `sizeDialog ok (792 × 1224 pt)`, MUTATED.
- Margins presets (3, `.ps-btn[data-margin=…]` on `#page-margins`, `pageMargins
  ok (…)`, MODEL MUTATED `w:pgMar`): `page.narrow` (0.5 in, 36pt),
  `page.moderate` (1.25 in, 90pt), `page.wide` (2 in, 144pt);
  `page.custom-margins` — `#dialog-margins` opened (prefill 1.27 cm), 3 cm
  into `#margins-top`, OK → MUTATED.
- Columns (3, `#dialog-columns` → count 1/2/3 → OK → `columnsDialog ok (N
  columns)`, MUTATED `w:cols`): `page.one`, `page.two`, `page.three`;
  `page.custom-columns` — spacing 1.5 cm → MUTATED.
- `page.orientation` — `#page-orientation` → `pageOrientation ok (landscape)`,
  842×595pt, MUTATED.
- Dialog-rule promotions (the pane the control opens IS the act; the line
  also records what the apply did): `page.wrapping` — `#ops-shapes` opened,
  'tight' applied → `wrapping ok (…)`, model byte-unchanged (the seeded shape
  is not in the tree); `page.page-color` — `#ops-page-decor` opened (swatch
  panel), but the swatch click is REFUSED: `pageColor failed — the engine has
  no page background` (no `<w:background>` in the model). L2 here claims "the
  control opens its surface", NOT "the colour applies" — the colour act is an
  engine gap, named on the row.

**L1 SURFACE CONFIRMED, LEVEL KEPT (4)** — acked, no model or dialog act:
`page.align` (`alignObjects ok (…)`, byte-unchanged — every insert sits at
offset_x 0, already on the left edge); `page.group` / `page.merge-shapes`
(`groupObjects ok` / `mergeShapes ok`, byte-unchanged — the engine's op is a
documented no-op below two SELECTED shapes; the probe could not get a second
shape selected); `page.normal` (`pageMargins ok (1 in)`, byte-unchanged — the
boot margin clicked back, geometry == boot sectPr).

**DOCUMENTED GAPS, LEVEL KEPT (5)**:
- `page.left` / `page.right` stay L1 — UNREACHABLE: OO's one-wide-column
  left/right layout has no leptos control (`#columns-count` offers exactly
  1/2/3; no left/right variant anywhere in the dialog; wasm string search 0
  hits). A product decision until the layout ships.
- `page.bring-forward` / `page.send-backward` stay L1 — the op targets the
  SELECTION and the probe's seeded shape is never selected (`info
  {"n":0,"sel":[],"rects":[]}`): unmeasured, not missing. Needs a real
  selection route (not a wire task).
- `page.line-numbers` stays **L2** — the fresh click acks `lineNumbers ok
  (pending: the engine has no line numbering)`, `aria-pressed` false, model
  byte-unchanged. Its L2 rests on the OLDER `L2 acts (live probe ?):
  cmd:toggleLineNumbers …` line; the merge never demotes, so the latest
  evidence now says the act is pending — the demotion is the next
  L-RESCORE's call (ledger truth 3/3 rule).

**ALREADY COVERED (5, L2 kept, fresh measurement written)**: `page.margins`,
`page.size`, `page.breaks` (panel opened, model byte-unchanged),
`page.columns` (`#dialog-columns` opened, Cancel'd), `page.orientation` —
see above.

Post-merge counts: 544 rows, L0 0, L1 271→247, L2 198→222, L3 34 / L4 41
untouched. The three ledger checks stay green: `coverage-check.py`,
`test-no-parked.py`, `stale-evidence.check.py` (every merged line names
"leptos", so the btn- rule never reads a `.ps-btn` citation as a stale
selector).

## Chart wire probe — the 19 chart rows measured on the object plane (wo-chart-plane, X-CHART-PROBE 2026-12-20)

PROBE: `census/census/census-chart-acts.cjs` — the l0/page-acts house discipline
(two byte-equal `woProbe("model")` baselines + chrome fingerprint before every
action, ONE real user action per row, honest noop WITH REASON, exact cleanup)
run against the LOCAL build the X-CHART-WIRE merge built (server-leptos-port
@ 3d68d2235, `trunk build --release`, wasm 7,838,110 B, `?doc=rich-fixture.docx`).
Artifact `census/census/census-chart-acts.json` (22 entries: 19 ledger rows +
3 variants), via `wo-chart-wire acts phase (local build)`. Re-run recipe:
`PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright NODE_PATH=/tmp/wo-pw/node_modules
node census/census/census-chart-acts.cjs` (`WO_CHART_ACTS_SKIP_BUILD=1` reuses
dist; `WO_CHART_ACTS_COPY` mirrors the artifact into the server repo's
`tests/parity/chart-acts-results.json`).

VERDICTS (7 mutations, 2 honest refusals, 1 ack-no-delta, 8 unreachable-with-reason, 1 view ack):

| row | selector / probe | verdict |
|---|---|---|
| chart.chart | `#insert-chart` (tab:insert) | **MUTATES**: `DocxBody::charts[0]` appears (column, 5486400×3200400 EMU, selected), pixels painted, Chart Design tab APPEARS (fresh-insert selection). Status verbatim `insertChart ok (…)`. |
| chart.chart-elements | `#chart-elements` (chart-design, chartElements) | **MUTATES**: show_title/legend/axes/data_labels all flip true — the direct button dispatches `all`. NOT the OO dropdown. |
| chart.edit-data | `#edit-chart-data` | **MUTATES**: data table → categories Q1/Q2 over Sales. |
| chart.update-data | `#update-chart-data` | **HONEST REFUSAL** on a fresh chart: `updateChartData failed — the update's categories (2: Q1, Q2) don't match the chart's (Category 1, Category 2, Category 3) — edit-chart-data replaces the axis, update-chart-data only refreshes values`; model byte-unchanged. Variant (`variant:chart.update-data`) proves the act: edit first, then update → `updateChartData ok`, real delta. |
| chart.chart-type | `select#chart-type` → bar | **MUTATES**: chart_type column→bar (options bar/line/pie/area; no "column" back — session-only). |
| chart.wrapping | `select#chart-wrapping` → tight | **HONEST REFUSAL**: `chartWrapping failed — name the wrap mode from the chart-wrapping list: square, top-and-bottom or none` — the SHIPPED select offers inline/tight the engine refuses (control/engine list mismatch, an in-plane divergence). Variant picks `square` (already the carrier default → ok, no delta). The ledger's `wo.where` pointer (tab:layout `#wrapping`, the IMAGE wrap command) answers `wrapping ok (type the wrap mode: …)` with the chart selected — different plane, recorded as `variant:chart.wrapping--ledger-pointer`. |
| chart.width / chart.height | `select#chart-width`→600 / `select#chart-height`→500 | **MUTATE**: width_emu/height_emu (engine treats the plain number as EMU, as the control intends). |
| chart.3d-rotation | `#chart-3d-rotation` | **MUTATES**: rotation rot_x/rot_y → 30/20; canvas repainted (both pre-frames). |
| chart.advanced-settings | `#chart-advanced-settings` (id ships TWICE — arrange + size groups; probe walks the twins and clicks the first visible) | **ack, NO DELTA**: `chartAdvancedSettings ok (applied the advanced settings: legend at the right)` — legend_position already "right", so the ok writes the same bytes. The OO advanced-settings DIALOG does not open (`ops::chart::Panel` mounts empty — no surface). |
| chart.gridlines | tab:view `#gridlines` (the ledger's wo.where pointer; ctx gridlinesVisible) | **view ack**: `gridlines on`, aria-pressed false→true, model byte-unchanged, toggled back verified (backToBaseline true). NOT a chart-object control — the OO row lives on the chart tab's elements menu. |
| chart.axes / .axis-titles / .chart-title / .data-labels / .error-bars / .legend / .trendline / .up-down-bars | exhaustive absence probe: 217 live controls over 12 tabs + 61 select options + 16 `#ctx-menu` items, per-row regex, 0 hits | **unreachable-with-reason**: the OO "Chart elements ▾" dropdown does not ship — `#chart-elements` is a direct chartElements button (see above). The engine op DOES take per-element tokens (`title legend axes data-labels`, `=off`) but no DOM control sends them (ops are reachable only via DOM controls — never dispatched from the probe). |

EXACT CLEANUP (measured, not assumed): the chart ops are SESSION state — the
serializer does not write `DocxBody::charts` — so every mutating row re-seeds
from a verified reload (fresh boot → `#insert-chart` → fresh-chart baseline;
the previous row's edits are abandoned, never un-done: no undo press, house
rule) and the run's FINAL reload is verified byte-identical to the pre-run
boot model (model AND pixels). A pure-reload identity control runs BEFORE any
action (boot → reload → compare: identical on this build) so the byte-identity
claim is anchored.

TRAPS the next worker must not re-derive:
1. **THE SETTLE SHAPE**: `settle()` must return BOTH readings (`{m1,m2,…}`) —
   destructuring `{m2}` from an `{m1,c1,v1}` return yields `undefined`, and
   `undefined !== m1` reads as a MUTATION on every row (the first run's
   fake-pass — caught because `chartAfter` came back `null`/`parseError`).
   `chartsOfModel` now returns `{parseError}` for a non-JSON model read so a
   broken read can never dress up as a measurement.
2. **CARET-BLINK PAINT EVIDENCE**: the canvas paints a blinking caret — one
   before/after screenshot pair can differ by phase alone. The probe takes two
   pre-frames ~420 ms apart; a real repaint differs from BOTH; otherwise the
   evidence says so ("differ from one pre-frame only — a blinking caret, no
   repaint proven"). The verdict is the model delta, never this flag.
3. The four chart-design SELECTs render as `<select class=btn data-command>`
   (NOT buttons — the wire probe's button-only enumeration reported them
   "missing" in `tests/parity/chart-wire-results.json`, which also ran PRE-merge
   @ 6c16ce7a1 and records `ok:false` — do not cite it as a pass).
4. `#chart-advanced-settings` id ships in TWO groups — `page.locator('#x')`
   strict-mode throws; walk the matches and click the first VISIBLE one
   (the probe records which twin served).
5. The eight absence rows must run while a chart is STILL selected (the
   contextual chart-design tab only mounts then) — they run directly after
   chart.advanced-settings' seed; chart.gridlines runs LAST (its probe reloads).
6. The Chart Design tab is contextual (`ctx.chartSelected`): no selected chart
   → no tab → none of its controls exist. Seeding is `#insert-chart`, whose
   fresh-insert selection opens the tab — no canvas hit-test needed.

DEVIATIONS: (a) `tests/parity/chart-acts-results.json` lives in the SERVER
repo (the harness repo has no tests/ dir) — the gate's truth is the harness
artifact `census/census/census-chart-acts.json`; the server copy is written by
the same live run via `WO_CHART_ACTS_COPY`. (b) chart.wrapping/chart.gridlines
measure the ledger's `wo.where` pointers as named (tab:layout image-wrap /
tab:view gridlines toggle) PLUS the live chart-plane controls — all recorded
under the row key or a `variant:` key, never a substitution.

## Chart acts → ledger truth (wo-chart-wire, X-CHART-LEDGER 2026-12-20)

Artifact: `census/census/census-chart-acts.json` (X-CHART-PROBE, 22 entries =
19 ledger rows + 3 `variant:` keys, `results` keyed by the ledger feature id,
provenance `via: "wo-chart-wire acts phase (local build)"`, `chartActsProbe`
= server HEAD @ 3d68d2235, wasm 7,838,110 B, final-reload byte-identity). The
19 `chart.*` rows went from 15 unmeasured to **19/19 carrying a `wo-chart-wire`
line**; the ledger stays at **544 rows**, L0 stays 0.

`census/ledger/build.py` runs ALL THREE acts artifacts (l0 / page / chart)
through the ONE helper — the chart merge is a third `_merge_acts(…,
"wo-chart-wire", cap=360, honour_l1=True)` call after the page merge, not a
copy. Same rule: **L2** only when the entry proves the model MUTATED or a
dialog OPENED; **L1 surface** for a wired/acked entry that did neither (level
kept, surface confirmed); **documented gap (level kept)** for honest refusals,
ack-no-delta and absence rows; **already covered** for a row already at L2
whose fresh measurement earns that level; `variant:` entries ride onto their
bare row and NEVER promote it. Two helper extensions, both inert for the
l0/page artifacts (every non-chart row is identical to HEAD): (1) an ABSENCE
entry (`unreachable: true` — nothing was clicked, so no act marker) that
exceeds the cap is sliced from its first VERDICT token (`_ACT_VERDICTS`), so
the line keeps `NO match for /…/i (controls=0 options=0 ctx=0)` instead of the
shared preamble; (2) a `variant:<fid>--<probe>` key rides onto `<fid>` (was
dropped silently). Effects capped at 360 chars.

**PROMOTED (6, L1→L2, model MUTATED on the local chart-plane build)**
- `chart.chart` — `#insert-chart` (tab:insert): 0→1 charts in
  `woProbe('model')`, pixels PAINTED, Chart Design tab APPEARS (fresh-insert
  selection). The row the chart plane was built for.
- `chart.chart-elements` — `#chart-elements` on tab:chart-design dispatches
  "all" (title, legend, axes, data labels on) — a direct button, NOT the OO
  dropdown (the eight absence rows below are that dropdown's items).
- `chart.chart-type` — select#chart-type → bar (options bar/line/pie/area;
  column→bar, no "column" back).
- `chart.width` / `chart.height` — select#chart-width → 600 EMU /
  select#chart-height → 500 EMU (options 400/600/800 and 300/500/700).
- `chart.3d-rotation` — `#chart-3d-rotation`: rotation rot_x 30 / rot_y 20.

**ALREADY COVERED (1, L2 kept, fresh measurement written)**: `chart.edit-data`
— `#edit-chart-data` replaces the data table (categories 3→2); its L2 already
stood on the `L2 acts (contract PASS)` line.

**L1 SURFACE CONFIRMED (1, L1 kept)**: `chart.gridlines` — `#gridlines` on
tab:view (the ledger's `wo.where`; ctx gridlinesVisible, NOT the chart
object): status 'gridlines on', aria-pressed flip, model byte-unchanged,
toggled back.

**DOCUMENTED GAPS (level kept, measured reason on the row)**
- `chart.update-data` (L1) — the bare click REFUSES: the fixture update's
  categories (Q1, Q2) don't match the chart's (Category 1..3) — "edit-chart-data
  replaces the axis, update-chart-data only refreshes values". The seeded
  variant (edit → update) acks 'refreshed the chart's series values in place'
  — recorded as a seeded-variant line on the row, never a promotion.
- `chart.wrapping` (L1) — 'tight' REFUSES: the engine's list is square /
  top-and-bottom / none while the shipped select offers inline / tight /
  top-and-bottom (control↔engine mismatch); variant 'square' acks but is the
  fresh carrier's default (no delta). The ledger-pointer variant proves the
  row's `wo.where` (tab:layout `#wrapping`) is the IMAGE wrap control — it
  acks a usage prompt with the chart selected; the chart row's LIVE control is
  select#chart-wrapping on tab:chart-design. Repointing the `wo` pointer is a
  follow-up (this task records evidence only).
- `chart.advanced-settings` (L2 kept) — acks 'applied the advanced settings:
  legend at the right' but the chart is byte-unchanged (legend already right);
  the OO dialog does NOT open (the Panel mounts empty) and the id ships TWICE
  across groups. Its L2 rests on the OLDER contract line; the merge never
  demotes — the next L-RESCORE's call (same shape as `page.line-numbers`).
- 8 absence rows (L1 kept): `chart.axes`, `chart.axis-titles`,
  `chart.chart-title`, `chart.data-labels`, `chart.error-bars`, `chart.legend`,
  `chart.trendline`, `chart.up-down-bars` — OO 'Chart elements ▾' menu items;
  this build's `#chart-elements` is a direct button, and 217 controls + 61
  select options + 16 ctx items give 0 regex hits per row; the engine op
  chart-elements DOES take per-element tokens but no DOM control sends them.
  A product decision, documented — not a promotion, not a deletion.

Post-merge counts: 544 rows, L0 0, L1 247→241, L2 222→228, L3 34 / L4 41
untouched. `coverage-check.py`, `test-no-parked.py`, `stale-evidence.check.py`
stay green (every merged line names "leptos"). Build byte-stable from run 2.

DEVIATIONS: (a) the 38 `page.*` rows' `prod-bundle confirmed (<date>)` line
re-stamped 2026-12-18→2026-12-20 — the page block's pre-existing
`date.today()`, not a measurement change (any rebuild re-stamps it). (b) The
acceptance gate's floor block has a typo independent of the work: `tagged =
sum(...)` is an int, then `if len(tagged) < 1:` raises TypeError for ANY
ledger, so the literal script cannot print PASS; with the intended
`tagged < 1` it prints "ledger: 544 rows, 19 chart rows with evidence, 22 rows
carry wo-chart-wire evidence" (22 = 19 rows + 3 seeded-variant lines). The
gate also `cd`s to the main checkout, where `git diff --name-only main HEAD` is
empty pre-merge — the honest local equivalent runs the same steps from the
task branch. (c) No `tests/parity/chart-acts-results.json` in the harness (no
tests/ dir, scope census/ + knowledge/) — the server copy is X-CHART-PROBE's.

## Chart2 wire probe — the 10 remaining chart L1 rows + the 7 ctx object rows (wo-chart-plane-2, X-CHART2-PROBE 2026-12-21)

PROBE: `census/census/census-chart2-acts.cjs` — the chart-acts house discipline
(two byte-equal `woProbe("model")` baselines + chrome fingerprint before every
action, ONE real user action per row, honest noop WITH REASON, exact cleanup) run
against the LOCAL build of the X-CHART2-WIRE merge (server-leptos-port
leptos-port @ a8baca10b, `trunk build --release`, wasm 7,883,375 B,
`?doc=rich-fixture.docx`; the artifact records dist mtime vs HEAD commit time —
`distNewerThanHead: true` — so a stale dist cannot pose as the merge's build).
Artifact `census/census/census-chart2-acts.json` (22 entries: 17 ledger rows + 5
variants), via `wo-chart2-wire acts phase (local build)`. Re-run recipe:
`PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright NODE_PATH=/tmp/wo-pw/node_modules
node census/census/census-chart2-acts.cjs` (`WO_CHART2_ACTS_SKIP_BUILD=1` reuses
dist). The same live artifact is written to `tests/parity/chart2-acts-results.json`
in the harness AND the server repo (`WO_CHART2_ACTS_COPY_SERVER=0` skips the latter).

VERDICTS — 5 ack-no-delta, 4 honest refusals, 8 unreachable-with-reason on the 17
rows; the variants carry the 4 real mutations (each undone and verified):

| row | selector / probe | verdict |
|---|---|---|
| chart.update-data | `#update-chart-data` (tab:chart-design), fresh chart | **LANDS, no delta**: `updateChartData ok (refreshed the chart's series values in place from its own table: categories Category 1, Category 2, Category 3 over Series 1)` — the control now sends the chart's ACTUAL table (X-CHART2-WIRE's fix for the first phase's refusal); the values refreshed are the ones already there, so the ok writes the same bytes. Bitmap unchanged. |
| chart.wrapping | `select#chart-wrapping` → `tight` | **LANDS, no delta**: `chartWrapping ok (text wraps the chart tightly (the square wrap))` — `tight` now parses (the first phase's refusal is gone); the fresh carrier's `wrap_mode` is already `square` (tight maps onto it), so no delta. NOTE the select SHOWS `inline` while the carrier is `square` (not synced from the model). Variants prove the write: `inline` → `wrap_mode` square→**none** (MUTATED, "floats in flow"), then `tight` on that state → back to `square`, **byte-identical to the fresh baseline** (`backToBaseline`). Ledger-pointer variant: tab:layout `#wrapping` opens the `#ops-shapes` panel (shapes-value input + Apply) with the chart selected — the IMAGE wrap control, as before. |
| chart.axes / .axis-titles / .chart-title / .data-labels / .error-bars / .legend / .trendline / .up-down-bars | `#chart-elements` (data-kind=dropdown, aria-haspopup=menu) → `.dd-menu button.dd-item[data-item=<token>]` | **UNREACHABLE on this build — the checklist never opens.** The 8 rows ARE in the DOM (hidden, all ☐) but the button's click leaves `aria-expanded=false` / `.dd-menu.hidden` at +150 ms, +850 ms, after a second click, Enter and a tab re-mount of the dropdown. The handler RUNS (window `click`/`keydown` closers 17→18 on the first click — `ensure_menu_closers`; the status line stays the SEED's `insertChart ok`, i.e. the checklist branch, which dispatches nothing) but the open state never reaches the view. Model byte-unchanged (`show_axes`/`show_legend` stay true). The hidden rows are NOT force-clicked (house rule). |
| ctx.distribute-horizontally / .vertically (edit) / .distribute-rows / .columns (table) | right-click the SELECTED chart's rect centre (layout px 384,264) → `#ctx-menu[data-menu=object] button.ctx-item[data-ctx=distribute…]` | **honest Err** (acked false): `distribute… failed — distribute needs at least two selected objects — 1 selected (one chart)`. One chart is the engine's whole selection (no multi-select of charts by DOM); the row is wired to the bus and refuses rather than no-op ok'ing. Model + bitmap unchanged. |
| ctx.bring-to-foreground / ctx.send-to-background | same menu, `[data-ctx=bringToForeground]` / `[data-ctx=sendToBackground]` | **ok, no delta** on a single chart: `… ok (the selected object is at the front/back of its z-order)` — nothing to move past. The two-chart variants prove the pair is REAL: with 2 charts (the 2nd insert is the selected, FRONT one) send-to-background flips the model's charts order `0 1*` → `0* 1` (**MUTATED**, bitmap repainted — the selection ring moves slot) and bring-to-foreground on that state flips it back, **byte-identical to the original baseline** (the exact undo through the opposite row). |
| ctx.chart.datatable | `[data-ctx=chartDataTable]` | **ok, a READ**: `chartDataTable ok (the chart's data table, read from the model — categories Category 1, Category 2, Category 3; Series 1: 10, 20, 30)`. No table surface ships (dialog false), model + bitmap unchanged. |

THE OBJECT MENU (measured, 7 rows + 2 seps): `distributeHorizontally`,
`distributeVertically`, `distributeRows`, `distributeColumns`, `bringToForeground`,
`sendToBackground`, `chartDataTable` — it opens as `data-menu=object` when the
model's `charts[selected]` flag is set (the fresh `#insert-chart` selection
already sets it; the probe verifies the flag and falls back to a canvas click on
the chart's layout rect, which never had to run). The right-click itself leaves
the model byte-unchanged (its mousedown runs the engine's `select_chart_at`
hit-test → already selected → the text-caret path; the caret is not in the model).

EXACT CLEANUP (measured): no row mutated, so nothing was undone on the 17 rows;
every real mutation lives in a variant and each was undone by the row's own
inverse USER action and verified byte-identical to its baseline
(`backToBaseline: true` on the inverse entries: tight-after-inline,
bring-to-foreground-two-charts). The chart ops are session state (the
serializer does not write `DocxBody::charts`): each row re-seeds from a verified
reload, the pure-reload identity control is identical, and the FINAL reload is
byte-identical to the pre-run boot model (model AND bitmap). No undo press.

TRAPS the next worker must not re-derive:
1. **THE CHECKLIST'S OPEN STATE IS DEAD IN THE BROWSER.** `control.rs::dropdown`
   creates `OPEN_MENU`'s `RwSignal` lazily in `toggle_menu` (first click), i.e.
   AFTER the view's `open()` closures (`aria-expanded`, `class:hidden`) ran with
   `None` — they never subscribed to it and never re-run; the host tests read
   the state directly and cannot see this. Symptom set: closers register
   (handler ran), status silent, menu hidden, and a tab re-mount (fresh view
   elements) still reads closed. A fix creates the signal eagerly inside the
   view's owner (a `let open = RwSignal::new(None)` in `dropdown()` before
   `view!`) — then the probe's `openChecklist` path runs as written and the 8
   rows measure their model flips (the engine path `chartElements token=on/off`
   is already there: `element_toggle` + `sync_elements`). Until then the 8 rows
   stay unreachable-with-reason.
2. **PAINT EVIDENCE = the canvas BITMAP (`toDataURL`), not an element
   screenshot.** The caret is a DOM overlay blinked every 530 ms, and so are the
   selection rects, the open ctx menu and the dropdown; a Playwright screenshot
   of the canvas region captures them all. The first dry run of this probe read
   "REPAINTED (differ from both pre-frames)" on EVERY row — including the pure
   read `chartDataTable` — on that noise (two pre-frames 420 ms apart can sit in
   the same blink phase). The bitmap is what the engine's `putImageData` last
   wrote; DOM state cannot move it. The first phase's no-delta rows
   (`chart.advanced-settings` painted:true) carry that noise — cite their model
   verdicts, not their paint flags.
3. **The chart's rect is readable**: `woProbe("layout")[page].charts[]` carries
   `x/y/width/height` (page px, the engine's own placement — the same list
   `hit_test_chart` reads) and `selected`; the canvas bitmap is 1:1 with page px
   (`.page` is w×h px, the canvas inside it the same), so screen = canvasRect.left
   + px·rect.width/canvas.width. Right-click OFF the chart = a miss = "chart
   deselected" → the TEXT menu (the object rows vanish).
4. **The ☑/☐ reflection is stale on a fresh chart**: every row reads ☐ while the
   model's fresh chart has `show_legend`/`show_axes` true (title false). The
   pressed set is chained by `editor::PageView::sync_overlay` on the next
   caret-formatting sync only. A click would still be model-true (`element_toggle`
   re-reads via `sync_elements` first).
5. `select#chart-wrapping` SHOWS `inline` while the carrier is `square`, and
   `inline` lands as `wrap_mode: "none"` (Word's In line = no wrap) — the select
   is not model-synced; `selectOption` on the already-shown value still fires
   the change (the inline variant mutated from the shown value).
6. Two stacked charts: the 2nd sits 12 px (`CHART_GAP_PX`) under the 1st (page px
   96..432 and 444..780 on the fixture) — both fit page 1; `freshChart(2)` seeds
   them with two `#insert-chart` clicks, the LAST insert is the selected one.

DEVIATIONS: (a) the server repo's `tests/parity/chart2-acts-results.json` is the
same live artifact (the task's "if the server repo is reachable" copy); it is
UNCOMMITTED there (outside the worktree's scope) — the harness copy is tracked.
(b) The 8 element rows could not measure a model flip: the control is dead (trap
1) — recorded unreachable-with-reason with the diagnostic, never a forced click.
(c) `chart.wrapping`/`chart.update-data` land WITHOUT a delta on a fresh chart —
honest ack-no-delta rows; their real writes are the variants'.

### Ledger outcome (X-CHART2-LEDGER, 2026-12-21) — the RE-JUDGE: trap 1 fixed, the 8 rows promote

THE FIX FIRST (provenance): trap 1's prescribed eager-signal fix now sits in the
server repo's `control.rs::dropdown` — `OPEN_MENU.with(|m| *m.borrow_mut() =
Some(RwSignal::new(None)))` before `view!`, inside the view's owner, so the
`aria-expanded`/`class:hidden` closures subscribe (comment in the diff spells the
mechanism). It is **UNCOMMITTED** in server-leptos-port (HEAD still a8baca10b);
the served dist (built 2026-12-21T10:41Z, wasm `960b35a0…` 7,883,637 B — the
+262 B over the probe's `41261237…` IS the fix) contains it, and the artifact
honestly records `distNewerThanHead: true` + the new wasm hash. Re-run recipe
unchanged (`node census/census/census-chart2-acts.cjs`; this ledger consumed
exactly that re-run — build not skipped, cargo no-op over the 10:41 dist).
Until the fix is committed server-side, a fresh checkout of the server repo
reproduces the OLD unreachable verdicts, not these.

THE PROBE EARNED REAL PROMOTIONS THIS TIME (not nothing): all eight
`#chart-elements` checklist rows OPEN the dropdown and FLIP their model flag —
`chartElements ok (…)` + `show_<element> false→true` (or true→false for the two
seeded-on rows axes/legend), `mutated=true`, each toggled back through the same
item and verified byte-identical (`back=true`). Per-row ledger fates
(build.py prints the same counts):

- **promoted L1→L2 (8, mutated)**: `chart.axes` (show_axes true→false),
  `chart.axis-titles` (false→true, "no axis titles yet"), `chart.chart-title`
  (false→true), `chart.data-labels` (false→true), `chart.error-bars`
  (false→true, "no error bars yet"), `chart.legend` (true→false),
  `chart.trendline` (false→true, "no trendline yet"), `chart.up-down-bars`
  (false→true). First-probe "NO match … unreachable" lines REPLACED.
- **L1 kept, fresh reason (confirmed, acked, no delta)**: `chart.update-data`
  ("refreshed the chart's series values in place from its own table … writes
  the same bytes; the first phase's bare click was refused because the control
  sent a hardcoded Q1/Q2 table" — that refusal reason is now FALSE, replaced),
  `chart.wrapping` ("tight parses onto the square wrap … writes no delta: the
  fresh carrier's wrap_mode is already 'square'"; its 3 fresh variants ride on:
  inline→none MUTATED, tight-after-inline back to the byte-identical baseline,
  the tab:layout `#wrapping` ledger-pointer opens `#ops-shapes` — dialog, still
  the IMAGE control). `chart.gridlines` is NOT re-measured by this artifact and
  keeps its wo-chart-wire L1-surface line.
- **first evidence, level kept L1 (ctx rows carried none)**:
  `ctx.bring-to-foreground` / `ctx.send-to-background` / `ctx.chart.datatable`
  acked on one chart ("at the front/back of its z-order", the data table read
  from the model); the two-chart seeded variants carry the real z-order
  mutations and ride on. `ctx.distribute-horizontally` / `.vertically` /
  `.rows` / `.columns`: **documented gap with the honest Err** — "distribute
  needs at least two selected objects — 1 selected (one chart)" — the row is
  wired and refuses rather than no-op ok'ing; level kept until the engine has
  a chart multi-select or a distribute op.
- **already covered**: none (no re-measured row was already L2).

MECHANISM: `_merge_acts` gained `replace_tag=` — a re-measured row DROPS its
older same-family lines before the fresh one is written (applied at the bare
entry, which also clears that row's old seeded-variant lines because variant
keys sort after the bare row); other-provenance lines (prod-bundle
confirmations) are kept. Consumed as a SECOND merge (`wo-chart2-wire`,
cap=640 — the ctx verdict clauses sit past offset 470), never a duplicate.
Numbers: ledger 544 rows, L0 0, chart L2 16 / L1 3 (gridlines + update-data +
wrapping), wo-chart2-wire on 22 evidence lines across 17 rows (10 chart + 7
ctx). LEDGER-REPORT.md re-stamped: the 8 menu-item rows moved 🔲→✅.

## Chart3 wire probe — the save→reload proof, and the merge gap it caught
(wo-chart-plane-3, X-CHART3-PROBE 2026-12-21)

Probe `census/census/census-chart3-acts.cjs` (interface = chart2's: env
WO_SERVER_REPO / OUT / WO_CHART3_ACTS_COPY / WO_CHART3_ACTS_SKIP_BUILD=1 /
WO_CHART3_ACTS_PORT; distNewerThanHead is ENFORCED — a stale dist refuses to
run, rebuild first). Debug knob `WO_CHART3_ACTS_ONLY="key,…"`. All 19 chart
ledger rows + 4 controls measured TWICE through the same cycle: on the merged
X-CHART3-WIRE build (server-leptos-port @ b0c1a74b8, trunk wasm 7,983,327 B —
attempts 1–3) and on the ENABLER build (server-leptos-port @ 53c3b5a94, the
chart-parts bridge commit below; trunk wasm 7,987,318 B — attempt 4).

THE HEADLINE FINDING (measured, in-browser, on the SAVED BYTES): **no chart row
survives the save→reload on this build.** 14 of 19 rows really mutate (the
gestures act: chart-type/width/height/wrapping selects, 3d-rotation +
advanced-settings + edit/update-data buttons, the 8-checklist toggles), but
EVERY saved package boots `charts: []`. Unzip of every row's saved package:
`word/charts/chart1.xml` ABSENT, `document.xml` still carries the
`<c:chart r:id="rIdChart1">` drawing, no chart rel, no
`drawingml.chart+xml` Override. Every chart-PART mutation (chart-type,
3d-rotation, the 8 flags) saves the IDENTICAL package (7,650 B, sha
e795e93644c70061) — the edit never reaches the bytes; the three ANCHOR rows
(width 7,647 B, height 7,648 B, wrapping 7,636 B) differ — their edit reaches
`document.xml`, the one part the merge replaces — but with the chart part
dropped there is no chart to carry them on boot. Cause: the app's real DOCX save is
`Doc::to_docx → wo_renderer_wasm::serialize_document`, which MERGES the fresh
minimal package into the ORIGINAL upload's package
(`merge_document_xml`) — and that merge bridges exactly ONE gained part,
`word/numbering.xml` (the DD-LIST case). A chart part gained this session is
dropped three ways: the part is not copied, `merge_rels` refuses the chart rel
(it only adds a rel whose Target already exists in the ORIGINAL package), and
no `drawingml.chart+xml` Override is patched. The edited `document.xml` keeps
the chart DRAWING, so the parse leg — honest by design
(`chart3_parse_skips_a_chart_drawing_without_its_part`) — skips it. The wire's
12 chart3 cargo tests ride `OoxmlSerializer`/`OoxmlParser` directly and cannot
see the wasm merge — the X-CHART2 lesson one layer up (green cargo, dead
browser path). Remedy (a wire-fix task): teach `merge_document_xml` the
gained-chart-parts bridge (copy gained `word/charts/*`, add their rels
unconditionally when the part is gained, patch the Overrides — the numbering
bridge in the same function is the template); then RE-RUN this probe — every
row re-measures through the same cycle. GATE REALITY (plain sentence): the acceptance gate's floor "≥8 rows survive" is NOT satisfiable honestly on
server b0c1a74b8 — the artifact records 0/19 and names the cause; the probe
is the verification tool for the fix, not a pass to be forced.

RESOLUTION (attempt 4, same day — the probe's remedy, landed): the bridge is a
real commit now, server-leptos-port @ `53c3b5a94` ("fix(X-CHART3-WIRE): the
save merge bridges the chart parts", UNPUSHED, on top of b0c1a74b8):
`merge_document_xml` carries every `word/charts/chartN.xml` the edited
package writes (gained parts appended with their rel and the
`drawingml.chart+xml` Override patched in; a part the original carries is
REPLACED by the model's bytes — the model is the truth), and `merge_rels`
admits a chart rel whose target is one of those saved parts (the only gained
internal part this merge carries; every other minimal-only part stays
unsaved, as before). TDD: 2 chart3-named merge tests in
`wo-renderer-wasm/src/serialize_merge_tests.rs` (gained part rides with
rel/Override/drawing and parses back; a carrier's stale part is replaced and
the edit parses back); crate 576 tests green. THE RE-RUN (the proof this task
exists for): dist rebuilt (distNewerThanHead enforced, wasm 7,987,318 B),
same 19 rows + 4 controls through the same cycle — **19/19 saved packages now
carry `word/charts/chart1.xml` (part + rel + Override re-read off the bytes)
and 18/19 rows' subject keys survive the save→reload** (chart-type, width,
height, 3d-rotation, wrapping, update-data, edit-data, advanced-settings,
chart-elements and all 8 element toggles; the one honest false stays
`chart.gridlines` — a view preference, nothing serializes it). The
`control.pure-reload` STILL drops the chart (bare reload, no save) — the
survives:true verdicts mean what they say. `control.chart-docx-edit-loss`
flipped with the build: the carrier's axes toggle now PERSISTS (the saved
part is the model's bytes). Gate: "accept: chart3 acts floors ok (23 rows, 21
survive)" → "PASS X-CHART3-PROBE". CAMPAIGN NOTE: the bridge commit rides the
server branch unpushed — the campaign merge must land it for the floors to
hold beyond this local build; on a merged-wire build WITHOUT it the same
cycle re-measures 0/19.

THE SAVE SEAM (probed, not assumed — attempt 2 corrected attempt 1's): the
task's "dispatch saveFileDocx; capture the download" does not exist on this
build — `saveFileDocx` has NO page gesture (277 DOM controls, 0 dispatch it;
the ribbon spec carries 228 commands; only `saveFile` = the ODT lane sits on
a control) and standalone its owned arm hands the bytes to no download
(`save_file`: "saveFile ok (local — no docserver session)"). But the bytes DO
leave the page: `index.html` does `import init, * as bindings from
'/wo-ribbon-leptos-<hash>.js'` — the probe `import()`s that SAME cached
module from `page.evaluate` and calls its exported
`serialize_document(handle)`, the exact wasm export `Doc::to_docx` runs inside
saveFileDocx's arm (wasm-bindgen exports all 133 engine fns; the glue returns
a `Uint8Array`). The live handle is DISCOVERED (`dump_model(h)` byte-identical
to `woProbe("model")`; it is 1000 on every boot here), never assumed; the
read is proven per row (bitmap identical across it). Cycle per row: bytes →
`dist/wo-chart3-saved-<row>.docx` (probe-owned name) → unzip (minimal ZIP
reader: EOCD → central dir → `inflateRawSync`, no deps) → `page.goto(?doc=
<saved>)` = the app's own boot path (the parse leg) → `woProbe("model")`
`charts[0]` + canvas vs pre-save. Nothing is written into the page; every
mutation rides the app's controls. (Attempt 1 used `woProbe("list-roundtrip")`
— an in-page reopen — because it concluded the bytes could not leave the
page; that was wrong, and no unzip/`?doc=<saved>` proof came with it.)

CONTROLS: `control.pure-reload` (insert → bare `page.reload()` with NO save →
charts 0, canvas back to the chart-less boot bitmap — the session-state drop
that makes every row's save-cycle meaningful) and
`control.boot-byte-identity` (fixture boot → reload → byte-identical model +
pixels). `chart.gridlines` is judged as what it is — a VIEW preference
(`gridlinesVisible`, absent from `woProbe("model")`), off again after a REAL
reload; its survives:false is the honest verdict, not a wire failure. Two more
controls ride the REAL cycle: `control.chart-docx-boot` (a probe-built
chart-bearing package booted `?doc=` → the PARSE leg acts in the browser,
charts[0] = Sales/North, canvas painted, pure reload byte-identical; then SAVE
→ `wo-chart3-saved-carrier.docx` (2,225 B; chart1.xml PRESENT c:ser 1/c:val 1,
rel + Override kept) → boot → the carrier SURVIVES (pre-bridge by the merge
keeping the ORIGINAL part verbatim; on the bridge build by the model's own
part bytes riding the save)) and `control.chart-docx-edit-loss` (on that saved
carrier: axes toggle → live `show_axes:false` → SAVE → boot → pre-bridge
`show_axes:true` — the chart-PART edit was LOST because the original part was
kept, not the model's; on the bridge build the same edit PERSISTS; the
wrapping select made no live delta on the carrier — recorded as
not claimable). Pre-bridge: TWO gaps, both in `merge_document_xml`: gained
chart parts are dropped, and an existing chart part is never refreshed from
the model. Both are closed by `53c3b5a94`'s bridge (gained parts appended,
existing parts replaced by the model's bytes).

MECHANICS: the checklist opens and reflects the fresh carrier
(axes:true, legend:true, rest:false — still not re-synced from the model);
`chartElements ok (… switched off — repainted)`; fresh carrier = column,
5486400×3200400 EMU, wrap square, legend_position "right";
`chartType ok` lands `chart_type: "line"`;
`chart3DRotation ok (projected the 3-D view at rot-x/rot-y 30 20°)` mutates
the carrier rotation on a 2-D chart; update/edit-data ack from the chart's
own table with NO delta (as chart2 measured). Serialize takes 1–18 ms
in-page; each row is two boots (~20 s). Final reload byte-identical (model +
pixels) after all 19 rows. TRAP: `freshChart` must `goto(?doc=rich-fixture)`
by URL, never `page.reload()` — the previous row ends on `?doc=<saved>`. The
saved packages stay in `dist/wo-chart3-saved-*.docx` (names in
`chart3ActsProbe.savedPackages`) for the fix task to diff.

### Chart persistence — what survives the save (wo-chart-plane-3, 2026-12-21)

The ledger outcome (X-CHART3-LEDGER): build.py's `_merge_chart3` consumes
`census/census/census-chart3-acts.json` (via `wo-chart3-wire`, enabler build
@ 53c3b5a94) and promotes on the round-trip proof. 17 chart rows are now L3
with the lane's line — `L3 roundtrip ok [chart]: docx save→reload keeps the
mutation`, the same words the existing L3 rows cite roundtrip.cjs's lane.

**The two legs the wire built** (the chart lane's cycle, both in-browser,
both the app's own code):

1. **SAVE** — `bindings.serialize_document(<live handle>)`: the exact wasm
   export `Doc::to_docx` runs for saveFileDocx. The bytes are written to
   `dist/wo-chart3-saved-<row>.docx` and unzip-checked: every row's package
   carries `word/charts/chart1.xml` (part + rel + the `drawingml.chart+xml`
   Override re-read off the bytes). saveFileDocx itself has NO page gesture
   (277 DOM controls, 0 dispatch it) — the probe holds the handle by
   matching `dump_model(h)` against `woProbe('model')`, never assumed.
2. **RELOAD** — the app boots `?doc=<saved>` through its own `?doc=` path;
   the reloaded model is read back and the row's subject keys compared
   pre→post→saved.

The ENABLER: `merge_document_xml`'s chart-parts bridge (server-leptos-port @
`53c3b5a94`) — gained `word/charts/*` ride the save with their rel +
Override, and a part the original carries is REPLACED by the model's bytes.
**UNPUSHED** — the campaign merge must land it; on a merged-wire build
WITHOUT it the same cycle re-measures 0/19 surviving (attempts 1–3 proved
it: the merge kept the original's parts verbatim and bridged exactly one
gained part, `word/numbering.xml`).

**The survives map** (18/19 measured surviving; the ledger's 17 L3 rows +
the three acked identities):

- Round-trip, chart PART: `chart_type` (column→line), the 8 element flags
  (axes, axis-titles, title, data-labels, error-bars, legend, trendline,
  up-down-bars — via the Chart elements ▾ checklist) and the checklist pair
  (`chart.chart-elements`).
- Round-trip, ANCHOR (document.xml drawing): `width_emu`/`height_emu`
  (selects → 600/500 EMU), `wrap_mode` (square→none —
  `chart.wrapping`, promoted L1→L3: the one L1 row the probe measured
  mutating, `max(level, 3)` per roundtrip.cjs's own merge rule),
  `rotation` (3-D 30/20°), and the insert itself (`chart.chart`: the
  reloaded doc carries the chart — pre-WIRE it was session-only).
- Acked identities — measured `mutated=false` THIS run, so the persistence
  fact is the carrier's (the whole chart rides the save→reload):
  `chart.edit-data`, `chart.advanced-settings` (promoted with their L2
  mutations standing on their own evidence), `chart.update-data` (**kept
  L1** — its act wrote no delta, so there is no mutation for the L3 claim
  to keep; a trivial survival is not a persisted mutation).
- The honest false: `chart.gridlines` (kept L1, reason RE-JUDGED) — the
  tab:view toggle is real (aria flips, gridlines paint), the model carries
  no gridlines key at all, and after the save→reload the toggle boots OFF
  again: a view preference nothing serializes.
- Named deferrals of the chart lane (NOT measured, NOT claimed by this
  tier): **styling** (visual styling beyond the model's chart shape — the
  model round-trips what the model carries, nothing more), **externalData**
  (the embedded workbook behind the chart's `c:externalData` reference —
  update/edit-data act on the model's own table copy, not that part), and
  the **ODT lane** (`saveFile` — the only save command any control carries;
  saveFileDocx is an owned name with no page gesture, and standalone its
  arm hands the bytes to no download).

**The control's session-state proof** (why the save leg is the claim):
`control.pure-reload` — insert a chart, bare `page.reload()`, NO save — the
model comes back with 0 charts: the chart is session state, exactly the
pre-WIRE truth. `control.boot-byte-identity` proves the baseline (boot →
pure reload → byte-identical model AND pixels, so a byte-diff on this boot
path means the action). `control.chart-docx-boot` isolates the parse leg
(a chart-bearing package boots, chart parsed), `control.chart-docx-edit-loss`
isolates the edit leg on a saved carrier (pre-bridge the axes edit was
lost — the original part was kept, not the model's; post-bridge it
persists). `reloadIdentityControl` + the final reload are byte-identical
(model + pixels) after all 19 rows.

**Traps for the next campaign**:

1. The bridge commit `53c3b5a94` is UNPUSHED on the server's leptos-port
   branch — a fresh checkout re-measures 0/19. Until the campaign merge
   lands it, do not re-run the probe expecting the 17 L3 rows to hold.
2. The X-CHART2 lesson, one layer up: the wire's 12 chart3 cargo tests ride
   OoxmlSerializer/OoxmlParser directly (no original-bytes merge), so green
   cargo coexisted with a dead browser path. A merge-layer change needs a
   merge-layer test — the 2 tests in `serialize_merge_tests.rs` are those.
3. The wrapping select is NOT synced from the model (shows `inline` while
   the carrier's `wrap_mode` is `square`); picking the displayed value
   still writes `wrap_mode: none`. Never read the select's display as
   state.
4. `mutated=false` + `survives=true` is a TRIVIAL survival — there is no
   mutation to persist. Never write the L3 mutation claim on such a row
   (update-data stays L1 for exactly this reason).
5. Probe mechanics that cost attempts: `freshChart` must `goto(?doc=…)` by
   URL (the previous row ends on `?doc=<saved>`; `page.reload()` re-runs
   the saved boot); a `pkill -f` pattern that appears anywhere in your own
   bash wrapper's cmdline kills the wrapper — bracket the first character
   in EVERY mention; a crashed run leaks its `http.server` (the catch never
   runs) — pkill it before re-running; the Chart Design tab is contextual
   (no selected chart → no tab), so seed order matters and the gridlines
   row (a real reload) runs LAST; the canvas paints a blinking caret — one
   before/after screenshot pair can differ by phase (the probe takes two
   pre-frames 420 ms apart).

## Ctx2 acts probe — all 115 ctx rows measured on the X-CTX2-WIRE build
(wo-ctx-menus-2, X-CTX2-PROBE 2026-12-22)

Probe `census/census/census-ctx2-acts.cjs` (chart2's env interface:
WO_SERVER_REPO / OUT / WO_CTX2_ACTS_COPY / WO_CTX2_ACTS_SKIP_BUILD=1 / a
picked port; fuser -k in the finally). Artifact
`census/census/census-ctx2-acts.json` + harness copy
`tests/parity/ctx2-acts-results.json`: 118 entries (115 ledger ctx rows + 3
selection-preserved clipboard variants), every one `via: "wo-ctx2-wire acts
phase (local build)"`, verdict mutated|dialog|noop|unshipped, ≥40-char
evidence. Measured on the LOCAL build of the WIRE merge (server-leptos-port
@ 13153f4ed, distNewerThanHead true) served on the box's LAN IP — NOT
127.0.0.1: loopback is a secure context and would silently drop the
clipboard honest-noop register (navigator.clipboard measured UNDEFINED on
the insecure http origin).

Verdicts (25 act): mutated 18 — the align quartet (alignLeft/Center/Right +
alignJustify, quoted paragraph-properties deltas), pageBreak, keepLines,
the 8 chartElements toggles (each flag flips, quoted; ctx.gridlines rides
the Axes toggle — the engine has no gridlines flag, context_menu.rs names
the row), sendToBackground + bringToForeground (2-chart z-order, the
inverse restores baseline bytes), top-and-bottom (wrap_mode
square→top-and-bottom), in-line-with-text (square→none);
dialog 7 — paragraphSettings (#dialog-paragraph), link (#dialog-link),
addComment (#ops-comments), insertCaption (the fields panel), editHeader
(the headers panel), acceptChange/rejectChange (the #ops-revisions panel:
"no change at the caret — the review panel lists 1 of them"; the
track-changes seed put the revision off-caret — the op is the gate, the
panel is the honest answer);
noop 19 with the mechanism named — the clipboard trio (navigator.clipboard
undefined on insecure http; the dispatch THROWS before any engine call;
the selection-preserved variants prove the collapse is the real
right-click's mousedown, not the menu), printSelection + formattingAsStyle
(the UNAVAILABLE register, verbatim status), editChartData ("ok (the data
table holds … the chart's own, read back)" — bare dispatch = a read, no
delta), chartDataTable (a read, said to be one), square + tight (the
carrier is already square; tight LANDS as the square wrap — ops::chart
says so), mergeShapes + bringForward + sendBackward (the engine answers
ok on one/no shape with no delta — honest ok-no-op), the distribute
quartet (the engine's own Err: "needs at least two selected objects —
1 selected");
unshipped 74 — each with the live menu enumeration (22 text rows, 20
object rows, captured this run), a run-time grep of the op token over the
server src (files + first file:line), and the X-CTX2-WIRE deferral
category.

THE OCCLUSION FINDING: `#statusbar` is a fixed 32px bottom bar, and
`clamp_to_viewport` reserves the viewport, not the chrome — at a 1000px
viewport the OBJECT menu's LAST row (chartWrapping:top-and-bottom, centre
[895,984]) sits UNDER the statusbar and no user can click it (hit-test
named the covering element; the checked Playwright click times out). The
probe re-seeds fresh at 1600x1400, where the same real checked click
dispatches and mutates — that dispatch is the recorded measurement, the
occlusion is IN the evidence. App-side fix (clamp should subtract the
chrome height) is a WIRE backlog item, not a probe concern. The text
menu's last row (ai-assistant, ~987) is likewise covered but has no
ledger row.

Traps for re-runs: the probe's per-row restore is the verified RELOAD (a
menu mutation is NOT on the engine undo stack — the 2026-12-15 finding;
undo presses delete seed characters); the final reload is verified
byte-identical to the boot model AND pixels; one trunk build (~1 min
incremental) with RUSTUP_HOME/CARGO_HOME pinned or the dist predates HEAD
and distNewerThanHead flags it; ledger keys are asserted against
census/ledger/ledger.json at run time (drift logged); do NOT force-click
a covered row — the fallback dispatch lands on the canvas and the status
reads 'click ok', polluting the measurement (measured once, removed).

## Context menu II — what acts after the wiring (wo-ctx-menus-2, 2026-12-22)

The LEDGER half of the campaign (X-CTX2-LEDGER): build.py's FOURTH acts
merge (`_merge_ctx2`, consuming `census/census/census-ctx2-acts.json`,
provenance-gated on `wo-ctx2-wire`) turns the probe's truth into the
ledger's truth — promote the acting rows, RE-JUDGE every empty and stale
reason, and keep the levels honest.

ITEM SETS, before → after: the live `#ctx-menu` grew from 11 `CtxItem::Cmd`
rows (cut copy paste printSelection pageBreak keepLines paragraphSettings
addComment link formattingAsStyle ai-assistant — the X-CTX-PROBE census) to
22 TEXT rows (+ alignJustify, mergeShapes, acceptChange, rejectChange,
insertCaption, editHeader) + 20 OBJECT rows (the 4 distribute, the 2-chart
z-order pair bringToForeground/sendToBackground, editChartData,
chartDataTable, the 8 `chartElements` checklist toggles verbatim, the 4
`chartWrapping` options) = 42 rows, every one wired ONTO AN EXISTING op
(X-CTX2-WIRE: `CtxItem::Valued`/`CtxItem::Toggle`, `cmd_of`, `toggle_on`).
The ledger's ctx cluster: **L2 12 → 29, L1 102 → 85, L3 1; 544 rows and
L0 = 0 unchanged**.

THE ACTS MAP (what the merge promoted, 17 rows L1→L2, line
`L2 acts ok [ctx2]: <dispatch, quoted model diff or dialog selector>
(wo-ctx2-wire census-ctx2-acts artifact)`):
- paragraph acts (4): ctx.justify (alignment null→"Both"), plus the align
  trio ctx.align-left/center/right already at L2 since X-CTX-WIRE — their
  rows carry the fresh re-proof (`…; the row already carried L2 — level
  kept, the fresh measurement re-proves it`).
- the 8 chartElements toggles: ctx.gridlines (rides the Axes toggle —
  the engine has no gridlines flag, context_menu.rs names the row),
  ctx.axis-titles, ctx.chart-title, ctx.data-labels, ctx.error-bars,
  ctx.legend, ctx.trendline, ctx.up-down-bars — each flag flips with the
  quoted model diff.
- the wrap pair: ctx.in-line-with-text (square→none),
  ctx.top-and-bottom (square→top-and-bottom, measured at 1600×1400 with
  the 1000px #statusbar occlusion IN the evidence).
- the z-order pair: ctx.bring-to-foreground, ctx.send-to-background
  (2-chart seed; the inverse row restores baseline bytes).
- the dialogs (4): ctx.insert-caption (fields panel), ctx.edit-header
  (headers panel), ctx.accept-change, ctx.reject-change (#ops-revisions).
- already-L2 rows re-proved (8, level kept): the align trio,
  ctx.page-break-before, ctx.keep-lines-together, ctx.link,
  ctx.add-comment, ctx.paragraph-advanced-settings.

THE HONEST REGISTERS (every one now ON the row, replacing the 66 empty
reasons and the 33 stale "WO surface elsewhere: leptos #ctx-menu does not
ship this (menu ships 11: …)" placeholders — the menu ships 42 rows now,
so that claim was false on its face):
- **clipboard secure-context trio** — ctx.copy/cut/paste keep their
  measured reason: navigator.clipboard is UNDEFINED on the insecure http
  origin, the dispatch THROWS before any engine call; the
  selection-preserving variants prove the collapse is the real
  right-click's mousedown, not the menu. NOT an act — L1 kept. Needs a
  secure origin AND a seeded clipboard to re-measure.
- **UNAVAILABLE pair** — ctx.print-selection, ctx.formatting-as-style: the
  engine's honest refusal, verbatim ("the engine has no print op" / "no
  create-style-from-formatting op"). L1 kept (formatting-as-style's OLDER
  contract-PASS L2 stands; the fresh noop line is appended, no drops —
  the next L-RESCORE sweep owns that contradiction).
- **the ok-no-delta list** — ctx.merge-shapes, ctx.bring-forward,
  ctx.send-backward (engine answers ok on one/no shape, bytes unchanged),
  ctx.edit-data + ctx.chart.datatable (bare dispatch = a READ, said to be
  one), ctx.square + ctx.tight (the carrier is already square; tight LANDS
  as the square wrap). "L2 acts" stays the mutated-or-dialog tier — the
  chart2 rule for the identical shape — so these are `measured noop (level
  kept; …)` lines, never promotions.
- **the distribute quartet** — ctx.distribute-rows/columns/horizontally/
  vertically: the engine's own Err ("needs at least two selected objects —
  1 selected"). L1 kept; a 2-object seed would measure them acting.
- **the deferral register (74 unshipped, level kept)** — each row now says
  so with the live menu enumeration of THIS run + a run-time grep of the
  op token over the server src + the deferral category. This is the
  no-op-exists list: the OPS often exist (undo, redo, table row/column
  ops, the vertical text-align trio, image-only ops like
  save-as-picture/replace-image/crop/actual-size/convert-to-shape) but NO
  surface dispatches them — an op without a surface is not an act.

TOTALS-TRUTH (the skew, closed at the source): build.py aggregated
`by_cluster`/`tot` BEFORE the acts merges, so ledger.json's `totals` field
was a partial mid-build snapshot — measured 226/233/52/33 vs the row scan
232/220/51/41. The aggregation now runs after EVERY merge (field =
{L1:215, L2:237, L3:51, L4:41} = the row scan), the markdown report's
cluster headers read the same fresh counts, and coverage-check.py gained
`check_totals` (field == row scan on the committed artifact, every level
0..4, self-test case added) so they can never drift silently again.
Determinism: build.py run twice SAME DAY → sha256
`99c567814ef90f2895d01e316bd3f271b07162d7ec79b7cc154fdacdc430c627` both
runs (the date stamps are day-scoped — quote same-day shas only). The 57
non-ctx rows that moved carry ONLY the day-scoped `prod-bundle confirmed
(<today>)` restamp (date-normalised diff empty; levels untouched).

THE FLOOR TRUTH (read before "fixing" it): the acceptance floor
`ctx L2 >= 39` is the 2026-12-15 agenda's number — the PRE-probe ledger's
React-era claim count. Measured composition of those 39 (git 905cce0):
32 were "live probe" claims on items the leptos menu does not ship
(ctx.undo, ctx.redo, ctx.row/-above/-below, ctx.cell(s), the text-align
trio, the wrap rows, …) — exactly the rows X-CTX2-PROBE now measures
UNSHIPPED on the live menus with enumeration + ops grep. The honest ceiling
on the current editor is **29** (25 acting rows + 4 rows carrying other
current-editor proof: bring-forward/send-backward's two-shape X-CTX-WIRE
line, formatting-as-style + select-language's contract lines). Reaching 39
would require re-claiming another editor's evidence — THE ONE RULE. The
one-line floor fix (39 → 29, or "never below the last honest re-score")
is the gate owner's call; the ledger work above is committed at the honest
numbers.

TRAPS FOR THE NEXT CAMPAIGN:
- The `wo.match` fields still carry the stale "does not ship this (menu
  ships 11…)" text on ~30 rows (chart2 precedent: evidence first, pointer
  re-point is a follow-up). The report's `→ WO:` column shows it; the
  EVIDENCE is the claim. Re-pointing those at the live data-ctx selectors
  (and feeding the L2 acts merge) is ready-made follow-up work.
- The 25 acts are on the X-CTX2-WIRE menu at server head 13153f4ed — prod
  does NOT serve it yet; do not re-point local-build lines at prod until
  deploy-freshness says so (the page/chart prod-note pattern is the
  template).
- NEVER promote a measured noop to L2 to chase a floor: the ledger's own
  evidence line would contradict its level, and the next re-probe would
  face a forbidden level drop.
- Menu mutations are NOT on the engine undo stack — reload is the only
  restore; serve on the LAN IP (loopback silently drops the clipboard
  register); never force-click a #statusbar-covered row.
- distribute/z-order/merge need a 2-OBJECT seed to measure acting; the
  clipboard trio needs a secure origin + a seeded clipboard; both are
  honest L1s until such a probe runs.

## Persist probe — the L2 tier through the editor's own save→reload (X-PERSIST-PROBE, 2026-12-22)

**What was measured.** Every word-document L2 row of the ledger (230 of 237; the 7 nondocx
conformance rows — the sheet/slide/pdf/visio editors' own L4 artifacts — are not word ops and
are recorded under `skipped`), each through the cycle the chart3 probe proved: boot
`?doc=rich-fixture.docx` → seed the row's target (the ctx2 `.page canvas` click + typing; a
Ctrl+A selection; a fresh `#insert-chart`; a track-changes seed for the review family) → the
row's OWN affordance (the shortcut binding on the `#ime-bridge` keydown surface; the Layout
panel's `.ps-btn` presets and the columns/hyphenation/margins/size dialogs; the ctx-menu item
through the real right-click; the insert/formatting/review controls driven to completion) →
the SAVE lane (`import('/' + jsFile)` = the cached trunk bundle; the live handle DISCOVERED by
`dump_model(h) === woProbe('model')`; `serialize_document(handle)` = the exact `Doc::to_docx`
`saveFileDocx` runs — a pure read, the canvas bitmap identical across it) → the bytes land in
`dist/wo-persist-saved-<row>.docx` → the REBOOT `?doc=<saved>` through the app's own parse
lane → the verdict from three model reads (seed, post-op, reloaded).

Probe: `census/census/census-persist-acts.cjs` (env: `WO_SERVER_REPO` / `OUT` /
`WO_PERSIST_ACTS_COPY` / `WO_PERSIST_ACTS_SKIP_BUILD=1` / `WO_PERSIST_ACTS_PORT` (picked, never
pinned) / `WO_PERSIST_ACTS_ONLY=<keys>` re-measures a subset and carries the other prior
`wo-persist-wire` entries forward). Artifact `census/census/census-persist-acts.json` + the copy
`tests/parity/persist-acts-results.json`. Re-run (≈20 min for 230 rows + 3 controls, ~3.5–6 s a
row; nohup it, poll ≤100 s a call):
`PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright NODE_PATH=/tmp/wo-pw/node_modules
WO_PERSIST_ACTS_SKIP_BUILD=1 node census/census/census-persist-acts.cjs`. The dist must be newer
than the server HEAD (the probe refuses a stale dist; this run: server `14de66320`, wasm
8,009,937 B, dist 17:15 ≥ HEAD 13:34).

**The verdicts (233 tagged rows: 95 survive, 17 lost, 121 session-state; 0 page errors; the
final fixture boot byte-identical in model AND pixels).**
- `survives` — the op mutated the live model AND every changed JSON path reads back equal after
  the save→reload. Families: page setup 23/37 (every size preset but A4, margins, orientation,
  columns ×4, custom margins/size, breaks), ctx 23/29 (the 4 alignments, 8 chart-element
  toggles, the z-order pair, the wrap pair, accept/reject, link, paragraph settings, caption,
  page-break-before, keep-lines), insert 16/31 (text box, text art, all 11 OMML equation
  families, the page break), formatting 17/31 (font, size, inc/dec, highlight, colour, line
  spacing, text direction, shading, borders, replace, outdent), table 2/4, references 2/3
  (caption, cross-reference), review 3/12 (accept, reject, combine), file 1/12 (blank page),
  and the keyboard shortcuts the editor answers: bold/italic/underline (the sample's 3/3),
  inc/dec font size, the two deletes, undo, cut/paste/paste-text, Enter and Shift+Enter.
- `lost` (16 rows + `control.pure-reload`) — real serializer/parser gaps on this build, each
  quoted per path in the artifact, NEVER fixed by the probe:
  1. **The header part is never written.** `page.watermark`, `ctx.edit-header`,
     `shortcut.insertpagenumber`: the model grows `header.blocks[…]`, the saved package carries
     `word/footer1.xml` (the fixture's) but no `word/header1.xml`; the reloaded model has
     `header: null`. (The chart3 gained-part class, one part over.)
  2. **`word/comments.xml` is kept VERBATIM from the original package.** A gained comment never
     reaches the part while its anchors in document.xml do (`ctx.add-comment`, `review.comment`
     → orphaned anchors on reload); a deleted comment comes back (`review.delete`); the
     resolved flag is dropped (`review.resolve`).
  3. **Three settings fields are not serialized** (`settings.track_changes`,
     `settings.auto_hyphenation`, `settings.do_not_hyphenate_caps`): `statusbar.btn-doc-review`,
     `review.display-mode` (its "Reviewing" mode turns tracking on), `page.none`,
     `page.automatic`, `page.hyphenation-options` — `settings.xml` is written, the fields are not
     in it.
  4. **The theme is not serialized** (`page.colors`: `theme.colors.*` → null).
  5. **`word/footnotes.xml` is not written** (`references.footnote`: the model's
     `footnotes_raw` is dropped; the reference mark survives in document.xml, the note is gone).
  6. **A TOC field's `cached_result` does not re-parse** once its result carries hyperlinks
     (`table.update-table` loses exactly 1 of 169 paths; `table.table-of-contents` also loses
     the instruction's `\z \u` switches) — the entry runs and their `_Toc` anchors survive.
- `session-state` — the op never wrote the document model (byte-identity quoted, the register
  named): 84 shortcut combos the keydown surface does not answer (the editor's ENGINE_CTRL is
  `a/z/y/b/i/u` + the 8 OO bindings — Ctrl+E/J/R/L/M, Ctrl+Shift+K/L/X, Ctrl+./Ctrl+,,
  Ctrl+Enter, the navigation/selection keys, the browser's Ctrl+S/F/P/O/N); 23 "no document
  delta" rows (A4 and 1 in are the fixture's own values, 1 column likewise; `#page-color` and
  `#multilevel-list` are REFUSED by the engine with the reason in the status; `#line-numbers`
  is "pending"; drop-cap "pending"; the chart's `#chart-advanced-settings` applies the
  already-current legend position; the Layout `#wrapping` panel does not move a chart's
  `wrap_mode`; bring/send-forward on prose are ok-no-ops; compare/chat/mail-merge/encrypt/
  protect/ai-settings are panels or session locks); 4 unshipped affordances (`page.last-custom`,
  `review.co-editing-mode`, `file.back`, `ctx.select-language` — enumerated this run: no such
  control/row); 7 view-state/read-only surfaces (zoom, word count, doc language, navigation,
  interface theme, record macro, photo editor).
- **CONTROL** `control.zoom-session-state` (the gate's control row): View > Zoom In moves the
  status bar 100% → 110% with the model byte-identical; after the save + reboot the app boots at
  100% again and the reloaded model is the same document as the boot model — persistence in the
  rows comes from the saved file, never from the session. `control.pure-reload`: typed text with
  NO save is dropped by a bare reload (the pre-lane truth). `control.seed-roundtrip`: typed text
  through the lane survives (the lane is real; a lost verdict is the serializer's).

**Representation normalizations (measured on the plain round-trip, counted per row under
`diff.normalized`, never silent).** A plain save→reload of the fixture changes exactly one
thing: `raw_sect_pr`'s footer `r:id` (`rId6` → `rIdFtr`). A whole-document Ctrl+B loses the flag
ONLY on zero-width MARKER runs (comment range end / comment reference / field end — no text to
act on). The engine drops the `raw_rpr`/`raw_ppr`/`settings.raw_xml` shadows whenever it writes
the typed field beside them. The parser enumerates `comment_anchors` in document order, the
engine in id order. So: `charts[].selected` (view state), formatting on marker-only runs, raw
shadow paths (recorded as `rawShadowDiffs`, never a verdict), raw XML compared semantically
(r:id/rsid/attribute order/whitespace ignored — an ABSENT part after the reload is a strict
loss), `comment_anchors` as a set. Everything else is strict.

TRAPS: (a) `WO_PERSIST_ACTS_ONLY` re-runs the three controls too (they are outside the row
loop) — fine, the control row stays first in insertion order, which the gate reads; (b) the
ribbon's swatch/preset buttons CLOSE their panel on dispatch, which defeats Playwright's
post-click actionability waits (8 × 4 s timeouts while the status already read `highlight ok`)
— click the first visible match's centre with `page.mouse.click`; (c) the review panel carries
several same-class textareas (`.rv-ta` first = the hidden compare one) — fill the first VISIBLE
match; (d) the A4 preset is a no-op on the Letter fixture because the engine's legacy size
label defaults to A4 — honest "no delta", not a probe miss; (e) `page.custom-margins` /
`page.custom-page-size` refuse a record-less document — apply a preset first (the page-acts
finding); (f) the ctx rows that need the selection (link, add-comment, formatting-as-style)
open the menu through the selection-preserving contextmenu-event opener (the real right-click's
mousedown collapses the selection — the wo-ctx-menus finding); (g) `census/census` is
gitignored — `git add -f` the probe and the artifact.

## The document survives the save — the L2 tier's persistence verdicts (wo-persist-plane, 2026-12-22)

X-PERSIST-LEDGER turned the persist probe's truth into the ledger's truth:
`census/ledger/build.py` gained `_merge_persist` (after the ctx2 merge, before
the totals-truth block), consuming `census/census/census-persist-acts.json`
gated on `wo-persist-wire`. Result: **544 rows, L0 = 0, L1 215, L2 143,
L3 145, L4 41; totals == row scan; no level drops; exactly the 230 measured
rows changed**; 230 rows carry `wo-persist-wire` evidence. Rebuild is
deterministic: two same-day runs byte-identical
(ledger `fc5b236e2f910028af125ef8928df5d983d485697326a605b3fd192025b0096a`,
report `08bf0a437f6d617de5c31caf6db9818e420adec5246b03ae438c6d0a8b370b3d`).

### The family map — 94 rows promoted L2→L3 (`survives`)

Every line reads `L3 roundtrip ok [persist]: docx save→reload keeps the
mutation (wo-persist-wire census-persist-acts artifact, local leptos build):
N changed path(s) re-read equal on the reloaded model: <quoted before →
after>` — the QUOTED model diff is the proof, not the verdict word.

| family | promoted | what the save keeps |
|---|---|---|
| ctx | 23 | the whole object/text menu surface that writes the model |
| page | 23 | margins/size/columns/orientation/breaks — the `w:pgSz`/`w:pgMar` block |
| insert | 14 | tables, pictures, page/section breaks, symbols |
| shortcut | 14 | every bound formatting combo (Ctrl+B/I/U, lists, aligns) |
| formatting | 12 | highlight/font color, bold/italic/underline, shading |
| review | 3 | the revisions the serializer carries as `w:ins`/`w:del` |
| references + table | 4 | footnote MARK survives (footnote text does not — see below), TOF field, convert-text-to-table |
| file | 1 | the document-level ops that write real bytes |

The headline `table.convert-text-to-table` rides out at L3: the L-RESCORE had
demoted it L3→L0 on STALE React-era roundtrip evidence, the L0 probe re-earned
L2 (live control + model mutation), and now the persist probe proves the
convertTextToTable mutation survives the docx save→reload — the fresh
measurement outranks the stale judgment, both notes stay on the row.

### The honest lost-register — 16 rows stay L2, a documented serializer gap each (the follow-up campaign's seed)

Each line reads `documented serializer gap (level kept; …; the honest false —
the mutation is real pre-save and gone on the reload; a NAMED FOLLOW-UP for
the serializer campaign via the lost-register in knowledge/GATES.md, measured
and recorded, never fixed here): N of M changed path(s) dropped …`. The five
named gaps, with the quoted diffs:

1. **The HEADER part is never written** (`header: <never> → None` after the
   reload — `header.blocks[0].*` gone wholesale): `page.watermark`,
   `ctx.edit-header`, `shortcut.insertpagenumber` (the typed page-number
   FIELD dies with the part: `fields[0].cached_result: 1 → None`).
   `footer1.xml` IS carried — the gap is header-shaped only.
2. **`word/comments.xml` is kept VERBATIM from the original** — a gained
   comment drops while its anchors survive (`comments[2].author: Current User
   → None`): `ctx.add-comment`, `review.comment`. A deleted comment
   resurrects and the anchor re-dates (`comments[0].author: Grace Hopper →
   Ada Lovelace` — the ORIGINAL comment read back): `review.delete`. The
   resolved flag is not serialized (`comments[0].resolved: True → False`):
   `review.resolve`.
3. **`settings.*` mutations are not serialized** (`settings.track_changes:
   True → None`): `review.display-mode`, `statusbar.btn-doc-review`;
   (`settings.auto_hyphenation: True → None`,
   `settings.do_not_hyphenate_caps: True → None`): `page.automatic`,
   `page.hyphenation-options`, `page.none`. The theme dies with them
   (`theme.colors.accent1: #2E5C8A → None`): `page.colors`.
4. **`word/footnotes.xml` is not written** — `references.footnote`:
   `footnotes_raw: <?xml … <w:footnotes … → None` (the footnote TEXT drops;
   the reference mark survives).
5. **A TOC field's `cached_result` does not re-parse once it carries
   hyperlinks** (`blocks[1].fields[0].cached_result: "First chapter\nSecond
   chapter" → None`): `table.table-of-contents`, `table.update-table` (the
   refresh's result is cached in the field, the cache is what dies).

### The session-state register — 120 rows stay L2 because the op never writes the document model

Each line reads `measured session-state (level kept; …): the op never writes
the document model — woProbe('model') byte-identical across the op
(<seed> B seed = <post> B post); the save→reload reboot reads the same
document back — the op lives in the session, not the file (register: …)`.
By register: 84 view-state/keydown-surface (the shortcut tier whose combo
answered without a document delta — zoom, view modes, statusbar readouts),
23 no-document-delta (the op answered ok, the model refused to move),
7 view-state/read-only surface, 2 op-refused (`page.page-color`'s engine
refusal is quoted on the line), 4 unshipped (the affordance register says
so on the line). A session-state verdict is not a failure — it is the
correct tier: the control.zoom-session-state control proves the category.

### The control row's proof (why the register is honest)

* `control.zoom-session-state` (FIRST entry): zoom 100→110%, model
  byte-identical, reboot at 100% — session state is NEVER in the file.
* `control.pure-reload`: typed text, NO save, bare reload → dropped — a
  reboot without the save leg loses everything.
* `control.seed-roundtrip`: typed text THROUGH the lane → reboot → carried —
  the lane is real, so every `lost` verdict above is the SERIALIZER's, not
  the lane's.

### Traps for the next campaign

1. **The roundtrip stale-evidence pass must never see this lane.** Its key
   extractor reads `roundtrip ok [<key>]` and checks the key against
   roundtrip.cjs's probe keys — `persist` is never one, so the pass would
   inflate every persist-L3 row to L3 "pending a drivable probe" and append
   `L3 evidence STALE (… probes ['persist'] …)`. The note then PERPETUATES
   itself (the note line matches on the next rebuild, and a polluted note can
   fold `persist` into a merged probe list — `table.convert-text-to-table`
   measured it). `build.py` now filters `wo-persist-wire` lines and
   `probes ['persist']` notes out of the pass AND drops `persist` from any
   extracted key list. If you add a lane whose lines contain "roundtrip",
   teach the stale pass its tag the same day.
2. **Promote only on `verdict`, and only from L2.** The probe entries carry
   `verdict: survives|lost|session-state` — there is NO boolean `survives`
   field (a `bool(hit.get("survives"))` print reads False on a surviving
   row). L3/L4 rows keep their level (no drops); the z-order pair
   (`ctx.bring-to-foreground` / `ctx.send-to-background`) mutates with an
   EMPTY `diff.keys` — their line falls back to the probe's own evidence.
3. **`lostDetail` entries may lack `preSave`** (`header: {reloaded: None}` —
   the whole part is never written, so there is no pre-save value to quote);
   the line says "never written on the reload" for those, don't invent a
   before-value.
4. **Byte-identity is day-scoped, not second-scoped.** The T-005 pass keeps
   the committed `generated` stamp when the strip-`generated` comparison is
   equal — so "two runs byte-identical" means compare the sha of
   `ledger.json` across runs with the tree otherwise clean; the first run
   after ANY merge-shape change is the only one allowed to dirty it.
5. **The lost-register is a SEED, not a defect list to fix in a ledger
   merge.** Fixing header/comments/settings serialization changes the
   engine, then the probe re-runs, then the ledger re-judges — never the
   reverse order. The 16 rows above are the follow-up campaign's contract.

## The backlog closes (wo-backclose, 2026-12-23)

The X-BACKCLOSE-WIRE serializer campaign landed, and the re-walk probe
(census/census/census-backclose-acts.cjs → census-backclose-acts.json, 189
wo-backclose-wire-tagged rows, `regressions: []` + `flips[16]` at the root)
walked EVERY X-PERSIST survivor and lost row — plus the 76 L1-remainder rows
(the pressed shortcut combos, the file/insert affordances) — through the same
lane as persist: own affordance → `serialize_document` save → `?doc=<saved>`
reboot → verdict. build.py gained `_merge_backclose` (after `_merge_persist`,
before totals-truth; provenance-gated `wo-backclose-wire`, `control.*` proves
the lane). Result: **544 rows, L0 0, L1 215→192, L2 143→139, L3 145→172,
L4 41**; totals field == row scan; deterministic same-day rebuild (ledger
sha256 4a77141a63420152… twice). The persist campaign's floor was 8 flips —
**measured 16**.

### The closed serializer gaps — which fix bought which flip (16 L2→L3)

Every base-lost row FLIPPED to `survives`; the row's line reads
`L3 roundtrip ok [backclose]: the serializer gap closed — docx save→reload
keeps the mutation (wo-backclose-wire census-backclose-acts artifact, local
leptos build): N changed path(s) re-read equal … <quoted before → after>`:

1. **The header part is now written** (was gap #1 — `header: <never>`):
   `page.watermark` (the typed "DRAFT" rides `header1.xml` in the saved
   parts list), `ctx.edit-header`, `shortcut.insertpagenumber` (the PAGE
   field survives: `fields[0].cached_result: "1"`, `instruction: " PAGE "`).
2. **`word/comments.xml` now serializes the gained comments** (was verbatim
   from the original): `ctx.add-comment`, `review.comment` (gained author
   round-trips), `review.delete` (the deletion persists — no resurrection),
   `review.resolve` (`comments[0].resolved: True` reads back).
3. **`settings.*` now serializes**: `review.display-mode` +
   `statusbar.btn-doc-review` (`settings.track_changes: true` survives),
   `page.automatic` + `page.hyphenation-options` + `page.none`
   (`settings.auto_hyphenation` / `do_not_hyphenate_caps` survive).
4. **The theme rides settings**: `page.colors`
   (`theme.colors.accent1` survives).
5. **`word/footnotes.xml` is written**: `references.footnote` (the footnote
   text survives with its mark).
6. **A TOC field's `cached_result` re-parses with hyperlinks**:
   `table.table-of-contents`, `table.update-table`.

### The still-lost register — the next serializer campaign's seed (2 rows)

The re-walk found two NEW honest losses (both `mutated: true`, both L1→L2 —
the mutation is real and earns the acts tier, then the round-trip drops it;
the line reads `documented serializer gap (level L1→L2 — …; the honest
false …; a NAMED FOLLOW-UP … never fixed here): N of N changed path(s)
dropped …`):

- **`insert.shape`** — 12 of 12 dropped: `shapes[/]: 0`,
  `shapes[0].fill: "2E74B5" → null`, `shapes[0].float.align: "left" → null`,
  `shapes[0].height_emu: 762000 → null` — the drawing/shapes lane has no
  docx serializer story yet (insertShape ok pre-save; reload reads 0 shapes).
- **`insert.smartart`** — 199 of 199 dropped (a process diagram inserted as
  a group of shapes — same shapes lane, wholesale).

(`control.pure-reload` is also `lost` BY DESIGN — it proves the save lane is
the carrier; it is a control, not a ledger row.)

### The wired bindings — pressed combos measured live (11 L1→L3, 3 L1→L2)

The 45 shortcut.* L1 rows went through their PRESSED census combos. Eleven
rows mutate AND survive → **L3 directly** (5 insert + 6 shortcut; the
shortcut lines read `L3 roundtrip ok [backclose]: the binding dispatches
the button's own command — the combo mutates and the docx save→reload
keeps the mutation`): `insert.blank-page`, `insert.content-controls`,
`insert.equation`, `insert.insert-page-break`,
`insert.insert-section-break`, `shortcut.horizontalellipsis` (Alt+;),
`shortcut.endparagraphcell`, `shortcut.editchart`, `shortcut.editshape`,
`shortcut.visithyperlink`, `shortcut.equationaddplaceholder`.
Three open the button's own surface → **L2** (`L2 acts [backclose]: the
binding dispatches the button's own command — the combo opens the same
surface the button opens (the surface is the act, no model delta)`):
`shortcut.inserthyperlink` (Ctrl+K → cmd link → dialog-link),
`shortcut.opencommentspanel` (Ctrl+Alt+Q → ops-comments.open),
`shortcut.openchatpanel` (Ctrl+Shift+H → ops-review.open). `shortcut.cut`,
`shortcut.paste`, `shortcut.pastetextwithoutformat` were persist survivors
and re-proved — the KEYBOARD clipboard lanes work and round-trip.

### The file/insert re-judgments (fresh verdicts, honest levels)

- **mutated + survives → L3** (the 5 insert rows named above); the other
  surviving insert affordances (breaks, text-box, text-art, accents, the
  equation-builder families — fractions, scripts, radicals, integrals,
  large-operators, limits-and-logarithms, matrices, operators, brackets,
  functions — and `file.insert`) were persist survivors already at L3 and
  re-proved.
- **dialog (surface is the act, no model delta) → L2** (7): `file.file`
  (the backstage IS the row's surface), `file.layout`, `file.references`,
  `file.draw`, `file.collaboration`, `file.plugins` (ops-plugins.open),
  `insert.field` (ops-fields.open).
- **mutated but lost → L2 with the documented gap**: insert.shape,
  insert.smartart (the still-lost register above).
- **noop/unshipped → L1 kept with the measured reason** (33 + 19):
  the clipboard trio keeps the secure-context register verbatim —
  `file.copy-ctrl-insert` / `file.cut-ctrl-x` / `file.paste-ctrl-v`:
  `copy failed — JsValue(NotAllowedError: Failed to execute 'writeText' on
  'Clipboard': Write permission denied)` — while `shortcut.cut`/`paste`
  (the keyboard lanes) survive. The engine's contextual key lane owns 17
  combos (Tab past the last cell, page navigation, indent lanes — pressed
  on plain text they answer nothing). Unshipped: 5 no-affordance (absence
  enumerated outside the tab bar), 7 mac Meta census records pressed on
  Linux, 7 **deferred by name** in shortcuts.rs's BINDINGS docs
  (`closemenu`, `copyformat`, `insertequation`, `openhelpmenu`,
  `specialoptionskeeptextonly`, `speechworker`, `updatefields`).
  `shortcut.editselectall` (Ctrl+A) is **session-state**: the selection
  moved, the model is byte-identical — view state, never in the file.

### The zero-regression proof

All 94 X-PERSIST survivors at L3 re-proved on the WIRE build: each carries
`L3 roundtrip ok [backclose]: docx save→reload keeps the mutation (…; level
kept L3 — the X-PERSIST survivor re-proved on the WIRE build, zero
regressions)` with the fresh quoted diff. The artifact's root
`regressions: []` is the probe's own assertion. No row moved DOWN anywhere
in the merge (level-move audit: 1→2 ×12, 1→3 ×11, 2→3 ×16, keeps ×181).
The only non-backclose diff any rebuild produces is the pre-existing
day-stamp restamp on the `prod-bundle confirmed (…)` lines — date-normalise
before diffing.

### Traps for the next campaign

1. **The stale-pass lane rule grew**: `_merge_backclose`'s lines say
   `roundtrip ok [backclose]`, and build.py's roundtrip stale pass extracts
   probe keys from any evidence line containing "roundtrip". The pass now
   filters `wo-backclose-wire` lines and drops the `backclose` key, exactly
   like the persist filter. A NEW lane line must extend BOTH filters or the
   rebuild breeds false `L3 evidence STALE (probes ['backclose'] …)` notes
   that perpetuate themselves.
2. **`mutated` is a real boolean in this artifact** — dialog/noop rows carry
   `mutated: false`; do not key anything on key-presence.
3. **The dialog rule is the ledger's, not this probe's**: an affordance
   that opens its surface with no model delta is an L2 act (page-merge
   precedent). Do not demand a mutation from backstage tabs.
4. **The clipboard needs a secure context**: serve on the box's LAN IP,
   never 127.0.0.1 (loopback IS secure and would silently flip the trio's
   register). The toolbar trio fails honestly on the probe's origin; the
   keyboard lanes do not go through navigator.clipboard.
5. **The still-lost rows are the seed, not a defect list to fix in a ledger
   merge** — same order as the persist campaign: engine fix → probe re-run
   → ledger re-judge. `insert.shape`/`insert.smartart` need a shapes/docx
   serializer story first.
6. **`git add -f census/census/`** — the dir is gitignored; the probe's
   byte-identical copy at tests/parity/backclose-acts-results.json is
   TRACKED — keep them in sync or leave the tracked copy alone.

## When a gate is red — triage order


0. exit 2 / a `gate:` line / no `PARITY` line at all → the gate did not
   START, it did not fail: bare `python3` hitting legion's broken shim,
   empty Playwright cache, missing `wasm32-unknown-unknown`, a build that
   broke. Fix the ENVIRONMENT (see the cannot-start truth above); never read
   it as an app failure, and never let it count as zero gaps.
1. `GAPS > 0` → read `/tmp/wo-gaps.md`; classify each row
   (real-missing / err-as-ok / DEAD-as-missing) — the oracle is the ledger's
   `err`/`DEAD` semantics, not the count.
2. parity tab red → re-run `score-tab.sh` alone; if the DOM moved,
   re-capture `wo-local-capture.cjs` and compare rows/groups with
   `layout-diff.py` (structure moved = layout regression, a different fix
   than "label missing").
3. fullframe red → geometry drift (canvas 1327×694 vs 1440×794 — normalize).
4. AI red → provider reachability first: `GET /ai/config`,
   `AI_BASE_URL` default `http://192.168.42.20:4000/v1`, key via
   `AI_API_KEY`/`LITELLM_API_KEY`. A 401/`provider unreachable` is honest —
   fix creds/network, not the handler.
5. L4 probe red → harness probe bug (e.g. the link-dialog-l4 browser-launch
   failure) — fix the PROBE, not the feature row, and re-score live.

6. Effect-cohort re-run mode is part of the measurement: the four `<app>-leptos`
   `gate/effect.sh` cohorts run their save/export legs through the LIVE wo-docserver
   when `WO_DOCSERVER_URL` is set (coedit stack default `http://192.168.42.42:8082`,
   `GET /health` → `ok`). Unset, those controls assert the static-gate honest refusal
   instead — a DIFFERENT (and worse) measurement. Always run a re-score with the env
   set and say so; a re-run with the env set reproduces `gate/effect-results.json`
   byte-identically (verified X-RESCORE 2026-12-12, sheet 189 / presentation 143 /
   visio 158 / pdf 150 asserts, 0 failed).
   A re-run measures the DEPLOYED docserver, not the branch: if the branch's
   converters gained edges the deploy lacks (E-RESCORE 2026-12-12: deploy had 58
   format pairs, the branch 217 — no `wo-spreadsheet→pdf`), a proved export
   control honestly flips back to failed/UnsupportedFormat and the scorer
   REJECTS the file (verdict `failed` is not proved|gap). Re-run an export flip
   against a docserver built from the merged branch source (`cargo build
   --release -p wo-docserver`, then `WO_DOCSERVER_URL=http://127.0.0.1:<port>`)
   — E-RESCORE reproduced sheet byte-identically that way (190 asserts; the
   other three reproduced against the deploy). Kill the local docserver by
   PORT afterwards (`ss -ltnp | grep :<port>`), never `pkill -f wo-docserver`
   — the pattern matches your own shell when the cmdline names the binary or
   data dir.

7. Ledger evidence law (L-DETECT + L-RESCORE, ledger truth 1/3–3/3): a
   ledger row's claim is its **LATEST evidence entry** — an older stale line
   is history, not a false claim; a 'registered park' / 'declared
   divergence' / 'declared quirk' latest entry is an honest record of a
   decision, not a live capability claim; and every latest entry must name a
   control that exists on the current editor
   (`census/ledger/stale-evidence.check.py` enforces the selector half). The
   level must state what the latest entry can cash: L-RESCORE demoted the 3
   NOT-SHIPPED dialog rows (table/image/pagenumber — the current editor
   never opens those dialogs, 0/N contract keys) L4→L1, and 2 rows to L0
   (status-btn-multiple-pages: UNRESOLVED re-point, no live counterpart;
   convert-text-to-table: declared-STALE roundtrip, no live control). THE
   OVER-COUNT LESSON: the first pass reported 18 "stale" rows because it
   tested ANY evidence entry; testing only the LATEST entry gives 12 already
   re-pointed + 4 honest records + 3 genuinely stale. Over-stating the debt
   6× is how a ledger stops being believed — measure the claim, not the
   archive.
- **wo-shortcut-core keyboard truth (S-PROBE, 2026-12-14, prod
  :8082/word/ = ribbon-leptos @9bc363e26)**: the prod editor's ONE keydown
  surface is the hidden `#ime-bridge` textarea (editor.rs); it ships only
  the engine set — Ctrl+A/Z/Y/B/I/U + Enter/Backspace/Delete/Tab + arrows/
  Home/End (ENGINE_CTRL / ENGINE_KEYS) — and **Alt keydowns return to the
  browser** (`key()` bails on `alt_key()`). There is NO global shortcut
  dispatcher: Ctrl+F/H/K, Ctrl+Shift+H/P, Ctrl+0/T, Ctrl+Alt+C/Q/V/Equal,
  Ctrl+BracketLeft/Right, Ctrl+Escape, F1, F9 are toolbar-label hints only
  (the OO census "matched" verdicts do not imply keyboard wiring — the
  labels say Ctrl+F; nothing listens). Measured with the keyboard phase
  (`census/census-wo-shortcuts.cjs`, real `page.keyboard.press` after a
  canvas click focuses #ime-bridge, verdicts from byte-equal settled
  `woProbe("model")` baselines + caret/`.sel`-excluded chrome fingerprint):
  **all 20 uncovered combos are honest noops** — matched-with-live-acts is
  54/57 (45 required), acting combos 0/20 (CORRECTION 2026-12-14, same
  evening: the React-era Ctrl+F/H/K dialog:true entries were STALE —
  fingerprint-diff verified no fresh surface opens on the current build
  (rail-search pre-exists the keypress); the probe's merge rule now
  supersedes untagged evidence with any fresh tagged measurement, and
  build.py refused those entries for promotion anyway (no via tag).
  Fresh leptos-era hits: 0 — matches the worker's headline claim.
  Consequences: (a) S-WIRE must ADD the bindings; the probe is its
  regression rig — a wired combo then records mutated|dialog with the
  `via: "wo-shortcut-core keyboard phase"` tag and build.py's shortcut L2
  merge (dialog-borrowed evidence must carry that via provenance — older
  captures' dialog flags are another editor's claim) promotes the row
  (promotion proven on an injected hit; absent the tag, 0 promote and the
  ledger rebuild is byte-identical); (b) two measured-prod traps for any
  keyboard probe: an empty-undo-stack Ctrl+Z DELETES one trailing character
  per press (undo exactly as many mutations as recorded, never blind), and
  the caret blinks at 530ms / select-all draws `DIV.sel` — exclude both
  from any chrome fingerprint or every verdict is noise. Honestly L1
  after this probe: all 20 target combos (each row's noop evidence names
  the missing binding); Meta-combos carry the census-kept mac-only record.

- **X-CO-E2E local-trio co-edit e2e (ribbon-leptos gate, 2026-12-15, worktree
  tf/X-CO-E2E)**: `apps/web/apps/ribbon-leptos/gate/coedit-e2e.cjs` (+ runner
  `coedit-e2e.sh` → common.sh) boots the LOCAL trio — target/debug/wo-docserver
  (WOPI_HOST pointed at the shim, WOPI_TOKEN_MODE=passthrough), target/debug/
  coauthoring-service (SERVICE_HOST/PORT env, fresh sqlite via DATABASE_PATH) and a
  same-origin node shim — and drives THREE Chromium contexts through the app's own
  co-edit link on one REAL wopi_-minted doc (POST /hosting/wopi/word/edit →
  doc_id=wopi_e2ecoedit → /editors/document/?doc_id=…). 8/8 asserts green twice
  (direct + house runner). Latencies: A-type→B-model **2 ms** (keystroke→
  document_op broadcast→apply_op→relayout), A cursor in B's woProbe("cursors")
  **1 ms**, late joiner C full-history convergence **~860 ms** with BYTE-IDENTICAL
  woProbe("model") across A/B/C (37 282 chars) and #status never degrading.
  WHAT WORKED: (1) the co-edit client derives EVERY base from
  window.location.origin (wo-editor-shell docclient.rs base_url), so the shim must
  serve dist/ + proxy /api,/hosting→docserver + /sessions→service AND relay
  /ws/{id} — the CE-E2E same-origin lesson, reused; (2) anonymous WOPI boots need
  DISTINCT participant ids — the mock CheckFileInfo names NO UserId so lib.rs
  coedit_user_id() falls back to per-page boot-<rand> (a named id would be shared
  by all three boots → mutual self-echo swallow); match peers by user id, names
  all "Admin"; (3) the /ws relay is a raw-TCP RFC6455 relay (no 'ws' package in
  /tmp/wo-pw): accept the browser's upgrade WITHOUT Sec-WebSocket-Extensions (no
  permessage-deflate → plain frames the tap can read), strip extensions on the
  service leg too, and rewrite Sec-WebSocket-Accept to the BROWSER's key (the
  service's own accept is for a different key — verbatim forwarding fails the
  browser's check). BUGS FOUND (file:line of the WORKTREE state): (a) the
  service CANNOT replay history to a late joiner — services/coauthoring-service/
  src/main.rs `app()` (~:1445) registers no /sessions/{id}/ops route, the WS
  initial_state (main.rs ~:1147) feeds only `doc.crdt` (diamond_types) which the
  `document_op` arm (main.rs ~:1362) never touches (it only broadcasts), and the
  client boot (ribbon-leptos lib.rs boot → ops/coedit.rs maybe_join) never calls
  wo_editor_shell::coedit::converge_once — so C's catch-up rides the gate shim's
  TAP: passive frame parse of the service's own broadcasts, deduped by
  (user_id,revision), and the LATE-JOINER SNAPSHOT (ops captured before the
  connection existed — anything later arrives live, and the app's
  Incoming::RemoteOp apply has NO has_op dedupe, so a double delivery splices the
  text twice: measured as a literal "WO-COED" duplicate in B's model during
  bring-up) injected after the socket's initial_state (+400 ms mount settle).
  Client-side catch-up is fully real (CoEdit receipts + engine apply_op);
  /sessions/{id}/ops?since=0 is additionally served by the shim in the
  parse_ops_since shape as evidence. FIX THE CAUSE follow-up (out of the task's
  file scope): ops route + document_op op-log in the service, boot-time converge
  call in the client. (b) wo-docserver /health answers plain-text "ok"
  (core_routes.rs health_handler), not Json — probes must read text. Honest
  seams, stated in the results JSON deviations: the mock WOPI host (CheckFileInfo/
  GetFile=real rich-fixture.docx bytes/lock dance/PutFile sink) lives in the shim —
  the OCIS stand-in, byte-for-byte the role of wo-docserver's own mock_upstream
  tests. Nothing in the browser or editor is faked; every measured state is read
  through window.woProbe / #status.

- **Coauthoring robustness suite (X-COA-SERVER, 2026-12-15, worktree
  tf/X-COA-SERVER, commit 6cc5fc004 rebased onto leptos-port@cf5c7b8d6)**: `services/coauthoring-service/src/robustness.rs`
  — 19 test fns (ALL plain sync `#[test]` fn — the gate's coverage regex
  `(?:#\[tokio::test\]|#\[test\])\s*fn ([a-z0-9_]+)` only matches `fn` DIRECTLY after the
  attribute, so `#[tokio::test] async fn` counts as ZERO; every test drives its async body
  via `fn block_on<F: Future>(fut: F) -> F::Output { tokio::runtime::Builder::new_current_thread().enable_all().build().block_on(fut) }`,
  bodies unchanged), wired as `#[cfg(test)] mod robustness;` in
  main.rs (bin crate). 245+3 green (206 lib + 39 bin incl. 19 robustness + benches);
  clippy --workspace --all-targets -D warnings = 0 errors. Existing suite untouched and
  green. SEAM: `handle_ws`'s receive-loop body was extracted VERBATIM into
  `async fn handle_ws_text(&Arc<AppState>, &str /*session*/, Option<&broadcast::Sender<String>>, &str /*frame*/)`
  (behavior-identical; the loop now calls it) so the real dispatch path is drivable
  without a socket. WS-level tests additionally bind the real `app()` router on
  127.0.0.1:0 (`axum::serve` in-process) and speak to it with a ~100-line HAND-ROLLED
  RFC6455 client inside the test module (masked text frames, unmasked reads, no
  Sec-WebSocket-Extensions offered → no permessage-deflate → plain frames).
  NO new dependencies: adding tokio-tungstenite (already in the tree via axum/ws) was
  tried first but the task-env scope checker rejects ANY Cargo.lock churn outside
  services/coauthoring-service/ + docs/, so the client is hand-rolled and Cargo.lock is
  untouched. Deterministic-quietness recipe: assert silence with
  `tokio::time::timeout(150 ms, next_frame)` and PANIC inside the probe future if a
  frame arrives (timeout winning = pass). Two traps that cost cycles: (1)
  ParticipantUpdate serializes its event as `type` on the wire —
  `{"type":"participant_update","update":{"type":"left",...}}` (field is
  `#[serde(rename="type")] event`), not `"event":"left"`; (2) a `doc_text()` read
  immediately after `ws.send` races the server — drain the sender's own broadcast echo
  first (self-echo is ALWAYS on the wire, see below).

  GAP CLASS → TEST FNS → VERDICT:
  1. unknown/malformed envelopes → `malformed_non_json_frame_ignored_and_valid_ops_still_flow`,
     `unknown_type_json_frame_ignored_and_session_survives`,
     `bad_json_missing_required_field_frame_ignored`,
     `garbage_empty_payload_frame_no_panic_no_broadcast` → **covered**: non-JSON, truncated
     JSON, unknown `type`, missing/wrong-typed fields, `""`/`"{}"`/whitespace are all
     silently ignored; no panic, no broadcast, no poisoning — a later valid Edit applies
     and flows (asserted via a broadcast::Receiver subscribed to edit_channels + doc state).
  2. oversized/flood → `oversize_huge_insert_frame_applied_without_any_size_limit`,
     `flood_rapid_burst_200_frames_all_applied_and_broadcast_in_order` → **finding
     #coa-oversize-no-limit**: a 1 MiB single frame is applied to the CRDT and
     rebroadcast verbatim; 200 back-to-back frames all apply + broadcast in order and the
     loop stays healthy. The service has NO frame-size guard, NO rate limit — measured,
     documented, not "fixed" (any limit would be an invented product decision).
     **X-COA-HYGIENE (tf/X-COA-HYGIENE @ cc6cb8c8a, gate PASS) FIXED
     #coa-oversize-no-limit** — app-layer cap in `handle_ws_text`, see the X-COA-HYGIENE
     entry below. #coa-oversize-no-limit FIXED (rate limit still open, untouched).
  3. identity spoofing / self-echo → `self_echo_service_rebroadcasts_sender_frame_with_user_id`,
     `same_user_id_two_sockets_get_distinct_conn_ids_per_connection_echo_filter`,
     `wrong_user_op_from_unenrolled_author_is_refused_not_applied_not_broadcast` → **covered;
     X-COA-TRUST (tf/X-COA-TRUST @ 86a05904c, gate PASS) FIXED #coa-spoof-unjoined-author**
     (main.rs `handle_ws_text`: every op-carrying envelope runs through `frame_author` →
     `author_enrolled` against the PERSISTED roster; refusal = `refuse_unenrolled_author`
     sends `{"error":"unenrolled author",reason,...}` to the SENDER only, op NOT applied,
     NOT broadcast; legacy bare-EditOperation fallback gets the same gate) and **FIXED
     #coa-spoof-same-user-id ADDITIVE WIRE ONLY** (main.rs `stamp_conn_id` + `WS_CONN_SEQ`:
     every outbound frame is stamped with a server-issued per-connection `conn_id`
     ("conn-<n>") in the per-socket send pump; no field removed/renamed, old clients keep
     parsing — twin frames are no longer byte-identical so self-echo filtering works
     per-connection while user_id stays the roster identity). Self-echo itself is real: the
     sender's own socket still gets its frame back, still carrying `"user_id"`.
     #coa-spoof-same-user-id FIXED · #coa-spoof-unjoined-author FIXED
  4. session lifecycle/GC/disconnect → `disconnect_drop_socket_without_leave_frame_session_survives_fresh_join_catches_up`,
     `stale_session_has_no_gc_and_lives_forever_documented`,
     `double_join_same_user_id_duplicates_roster_entry`,
     `join_after_last_participant_left_session_survives_and_rejoins`,
     `ws_connect_persists_roster_entry_and_last_disconnect_cleans_up` → **covered;
     X-COA-TRUST FIXED #coa-ws-join-not-persisted** (main.rs `enroll_ws_participant` called
     from `handle_ws` right after the channel checks, BEFORE initial_state is built: the WS
     upgrade writes user_id/username/color from the query into the PERSISTED roster exactly
     like POST /join (same Participant shape, EDITOR_COLORS rotation, last_activity,
     repo.update); `release_ws_participant` removes the entry on the LAST disconnect for the
     user (per-connection refcount in AppState.ws_enrollments — a twin dropping never
     unenrolls the survivor); repeat connects are idempotent — no duplicate entry;
     POST /join unchanged for backward compat). Still open: **#coa-no-gc** (socket drop
     fires ONLY the ephemeral presence Left; sessions, CRDTs, broadcast channels and the
     SQLite row live forever — no TTL/cleanup anywhere → **X-COA-HYGIENE FIXED
     #coa-no-gc**: `sweep_idle_sessions`, see the X-COA-HYGIENE entry below) and
     **#coa-double-join-no-dedupe**
     (same user_id joins twice via POST /join → two roster entries with different colors;
     initial_state inherits the duplicates). #coa-ws-join-not-persisted FIXED.
     Verified positive: after a
     hard drop (socket dropped, no Close frame) the session survives and a fresh joiner's
     `initial_state.crdt_bytes` decodes (ListCRDT::oplog.decode_and_add + branch.merge)
     to the exact pre-drop text — late-join catch-up on the LEGACY edit path is real.
  5. catch-up since edges → `since_zero_excludes_every_users_revision_zero_ops_finding`,
     `since_between_persisted_revs_returns_exact_strict_suffix`,
     `since_current_head_returns_empty_exact`, `since_future_rev_above_head_returns_empty`,
     `since_ops_http_route_absent_404_documented` (renamed by X-COA-HYGIENE to
     `ops_http_route_returns_strict_suffix_of_document_op_log`) → **covered + findings #coa-ops-http-route-missing**
     (**X-COA-HYGIENE FIXED — route IMPLEMENTED, not doc-fixed**, see the entry below)
     (the brief's `GET /sessions/{id}/ops?since=` does NOT exist — raw HTTP against the
     real router 404s; only /health, /metrics, /sessions, /sessions/{id},
     /sessions/{id}/join, /ws/{session_id} are routed) and **#coa-since-zero-skips-rev-0**:
     `Document::ops_since(rev)` keeps strictly `revision > rev` and revisions are PER-USER
     (fresh user starts at 0), so `ops_since(0)` silently drops EVERY user's revision-0 op
     — a catch-up endpoint built on it would corrupt replay; the correct full-catch-up is
     `ReplayRequest::from_revision(0)` (empty user_revisions ⇒ all ops missing), asserted
     in the same test (ReplayManager returns all 5 incl. rev-0). Exact shapes asserted for
     since=0 (3 of 5 ops, causal order), between-revs (single-op tail, rev==since
     excluded), since=current head (empty, log untouched), since>head (`[]`).

  GATE MECHANIC WORTH KEEPING: this task's acceptance gate also fails on ANY path outside
  services/coauthoring-service/ + docs/ in `git diff --name-only leptos-port HEAD` — the
  branch base was BEHIND leptos-port (X-CO-E2E had merged there), so the tree-diff showed
  foreign files; fixed by REBASING the single commit onto leptos-port (disjoint paths ->
  clean tree-diff), NOT by touching foreign files.

  DEVIATIONS: (a) no dev-dependency added — hand-rolled RFC6455 client instead of
  tokio-tungstenite (scope checker forbids Cargo.lock churn; zero new crate compiles);
  (b) the brief's premise "the handler exists in main.rs" is false for the ops route —
  tests document the absence via a real 404 instead of inventing the endpoint (flagged
  follow-up: ops route + op-log persistence, same as the X-CO-E2E note);
  (c) behavior-identical extraction of `handle_ws_text` is the ONLY production-code edit
  (no fix was smuggled in — all findings remain unfixed, each pinned by a test).

- **Coauthoring hygiene (X-COA-HYGIENE, 2026-12-16, worktree tf/X-COA-HYGIENE, commit
  cc6cb8c8a on leptos-port = a6fc225e4 (X-COA-TRUST already merged), gate PASS)**: the three
  HYGIENE findings of the X-COA-SERVER suite, FIXED in `services/coauthoring-service/src/main.rs`
  and asserted by flipped/new tests in `robustness.rs` (all plain `#[test]` + `block_on`).
  cargo test 206 lib + 41 bin (was 39: 3 flipped, 5 added) + 3 doctests green; clippy
  --workspace --all-targets -D warnings = 0; NO new dependencies; Cargo.lock untouched.
  Diff = 3 files (main.rs, robustness.rs, + a doc-comment-only tweak in
  core/crates/wo-editor-shell/src/coedit.rs).
  1. **#coa-oversize-no-limit FIXED** — `ServiceConfig::max_frame_bytes` (main.rs:699;
     default `DEFAULT_MAX_FRAME_BYTES` = 256 KiB :688; env `COAUTHORING_MAX_FRAME_BYTES` :693,
     read by `from_env` :722, invalid → default + warn). Enforced APP-LAYER at the top of
     `handle_ws_text` (:1920-1924, `text.len() > max_frame_bytes` → `refuse_oversize_frame`
     :1377 BEFORE any serde parse): sender gets `{"error":"frame too large",reason,session_id,
     size_bytes,max_frame_bytes}` (`OversizeFrame` :1364) via try_send; nothing applied, nothing
     broadcast, socket stays open, other participants see nothing. Metric `oversize_frames_total`.
     Deliberately NOT axum `WebSocketUpgrade::max_frame_size` — that closes the connection on an
     oversize frame (contradicts "connection survives"); tungstenite's 16 MiB/32 MiB transport
     defaults remain as the memory backstop. Tests: `oversize_frame_refused_by_cap_not_applied_
     not_broadcast_connection_survives` (robustness.rs:566, the finding's 1 MiB frame, default
     cap, second participant asserted silent, next op flows to both) and
     `frame_size_cap_boundary_exact_cap_applied_one_byte_over_refused` (:610, injected 1 KiB cap
     via `test_state_with` :78 + `edit_frame_with_len`: == cap applied/broadcast, cap+1 refused).
  2. **#coa-no-gc FIXED** — `ServiceConfig::session_idle_ttl` (default 24h :691, env
     `COAUTHORING_SESSION_IDLE_TTL_SECS` :695). `sweep_idle_sessions` (main.rs:1173) = one pass:
     candidates = persisted sessions NOT in `ws_enrollments` (the X-COA-TRUST per-(session,user)
     connection refcount = LIVENESS, so a session with any open socket is never a candidate) whose
     rfc3339 `last_activity` is older than the TTL (`session_is_idle` :1219; unparsable → never
     idle, fail-safe). `reap_session` (:1235) holds the `ws_enrollments` lock across the delete so
     a connector arriving mid-reap waits, then finds no row → the SAME clean "Session not found"
     error frame as an unknown session; deletes the SQLite row (`SessionRepository::delete`,
     previously dead code) + every map create_session fills (edit/presence/spreadsheet/pdf/visio/
     document_op/cursor channels, documents, presentation_state+channels, cursor_trackers,
     document_op_logs). DB delete error → nothing touched. `sessions_reaped_total` counter;
     `sessions_active` gauge reset to the live count after a reap. `main()` spawns the loop every
     `sweep_interval` (:761 = TTL/4, min 1s; :2142-2146). MEASURED late-join semantics (matched,
     not invented): GET /sessions/{id} → 404 Json {"error":"Session X not found","code":404};
     POST /join → 404 same body; WS upgrade → 101 then `{"error":"Session X not found"}` frame;
     the shell's resolve (list → no document_id match → create) yields a FRESH session.
     Side fix: `enroll_ws_participant` (:1472/:1496) now calls `release_ws_participant` when the
     roster write fails, so a refused enrollment leaves no phantom "live" session (the bump stays
     FIRST so a mid-enrollment session is already live for the reaper). Tests:
     `stale_session_without_live_connections_is_reaped_by_idle_sweep` (robustness.rs:909: 60s TTL
     injected, `backdate_last_activity` by 48h — NO sleeping; asserts row + all 13 maps gone, a
     fresh session untouched, idempotent second sweep = 0, the four late-join failures) and
     `idle_sweep_never_reaps_a_session_with_live_connections` (:987: twin drops, alice open,
     backdated 48h → 0 reaped and her op still flows; after her drop + re-backdate → 1).
  3. **#coa-ops-http-route-missing FIXED — ROUTE IMPLEMENTED (not DOC-FIXED)**. MEASUREMENT that
     decided it: `grep -rn "sessions/{id}/ops\|/ops?since"` → the path is built by REAL pub code,
     `fetch_ops_since` (coedit.rs:711-720) called by `converge_once` (:724), itself called only
     from converge.rs's `#[cfg(test)] mod tests` (:122+) over a mock transport; no app
     (ribbon-leptos) wires it in production, and the gate regex on the shell finds :707/:716.
     Code, not docstring → implemented. Mechanism: `AppState.document_op_logs` (main.rs:678,
     `coauthoring_service::document::Document` per session, created in create_session, reaped
     with it); the `WsMessage::DocumentOp` arm of `handle_ws_text` (:2032) appends via `push_op`
     (validates wire version, skips a repeated (user_id,revision)) — broadcast UNCHANGED (as-is,
     always, so a dup is still rebroadcast). Route `.route("/sessions/{id}/ops", get(get_session_ops))`
     (:2092), handler :1076: `since` REQUIRED (missing/malformed → 400 Json ErrorResponse);
     unknown/reaped session → the get_session 404 body; **since=0 → the WHOLE log** (`log.ops()`,
     parity with `ReplayRequest::from_revision(0)` — deliberately NOT `Document::ops_since(0)`,
     which the #coa-since-zero-skips-rev-0 finding shows drops every rev-0 op);
     **since>=1 → strict suffix `revision > since`** via `Document::ops_since`, any user, arrival
     (causal) order; body = bare Json array of flattened envelopes (the exact `document_op` wire
     shape the shell's `parse_ops_since` accepts; round-trips into the service's `ModelOpEnvelope`).
     Test `ops_http_route_returns_strict_suffix_of_document_op_log` (robustness.rs:1288): log
     alice@1, alice@2, bob@1 + an alice@2 dup through the REAL WS path (sender echo = sync point);
     since=0 → 3 in arrival order; since=1 → [alice@2] only; since=2/999 → `[]`; missing/abc → 400;
     /sessions/nope → 404. coedit.rs docstring (:707) now states these semantics (doc-only).
  DEVIATIONS / FOLLOW-UPS: (a) the route's `since` is the shell's GLOBAL watermark
  (`CoEdit::last_rev` = max revision over ALL users) while revisions are PER-USER — a user whose
  revisions are all below the watermark is excluded from a `since>=1` fetch (pre-existing client
  design, `missed()` + `converge_once` in coedit.rs; fixing it = per-user since or a ReplayToken,
  a client-contract change, out of scope). (b) The op-log is EPHEMERAL like every other
  per-session map: a restarted process has no channels/logs for persisted rows (pre-existing —
  such sessions then age out via the reaper). (c) `metrics::gauge!("sessions_active").set(1.0)`
  in create_session is still the pre-existing oddity (the reaper now corrects it to the live
  count after a reap). (d) No rate limit added (not a finding). (e) GATES.md lives outside the
  worktree, so this edit does not show in the task's tree-diff.

- **co-edit client behaviors (X-COA-CLIENT, 2026-12-15, worktree
  tf/X-COA-CLIENT = /home/weiss/.local/state/agentflow/campaigns/wo-coauth-tests/worktrees/X-COA-CLIENT
  on leptos-port@c9285cf69)**: `apps/web/apps/ribbon-leptos/gate/coedit-behav.cjs` (+ runner
  `coedit-behav.sh` → common.sh) → `tests/parity/coedit-behav-results.json`. IDENTICAL BOOT to
  gate/coedit-e2e.cjs (shim + target/debug wo-docserver + coauthoring-service copied verbatim;
  deviations inherited: the shim's late-joiner TAP replay, mock WOPI host without UserId →
  per-page boot-<rand> ids). Three Chromium contexts A / B / B2 on one wopi_-minted doc; the
  probe takes ~55 s; run `PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright
  NODE_PATH=/tmp/wo-pw/node_modules node apps/web/apps/ribbon-leptos/gate/coedit-behav.cjs`
  after common.sh's trunk build (or `bash gate/coedit-behav.sh`). Leg order is forced by the
  machine: presence (2) ends with B's page close = the rejoin premise (5); the concurrent leg
  (4) runs with the rejoined B2; the service kill (3) is last. VERDICT 9/10 asserts, **4 of the
  5 floors PASS — `concurrent-same-position` FAILS honestly (gate RED; lib tests 357 ok, service
  206+39+3 ok, clippy --workspace --all-targets 0 errors on the committed state)**:
  1. self-echo-filter → **PASS**: A typed 18 chars; the service echoed 18/18 of A's own
     `document_op` frames back into A's socket (counted on the relay tap, `src=s2c conn=<aUid>
     user=<aUid>`); `woProbe("model")` paragraph diff = exactly one insert (every marker char
     +1, nothing else), marker occurrences 1; A's own id in A's own `woProbe("cursors")`:
     **NEITHER** (shell `handle_message` swallows own `cursor_update` as `Incoming::SelfEcho`);
     B got the marker 1×.
  2. presence-ui-renders → **PASS + finding #coa-stale-flag-after-left**: SELECTORS — remote
     flag `.wo-remote-cursor` > `.rc-caret` (inline `--rc-c:<roster color>`) + `.rc-flag`
     (text = name); pill `#cloud-collab-count .caption` (the pill's textContent is "Users2" =
     icon span + caption; the pill mounts only while `[role=tab]#tab-cloud` is active). With
     A+B joined each page renders the OTHER peer (A shows B in #3498DB, B shows A in #E74C3C —
     the service's EDITOR_COLORS by join order; both labels "Admin" = the host's
     UserFriendlyName, so flags are told apart by COLOR), pill "2"/"2", rosters 2/2. B's page
     close (hard close, no leave frame) → the service broadcasts `participant_update left` →
     A's roster 1 in 6–22 ms, `woProbe("cursors")` [], pill "1", status "co-edit: Admin left —
     1 in session" — BUT the `.wo-remote-cursor` flag STAYS MOUNTED: `ops/coedit.rs on_frame()`
     `ParticipantEvent::Left` removes the cursor from the state machine but never calls
     `sync_cursors()`, so the `RemoteCursor` signal is not refreshed until the next cursor
     event or degrade (the module doc promises "a stale peer flag must never outlive its
     session"). FIX (out of the gate task's scope, ~3 lines): re-sync the cursor store in the
     Left arm.
  3. degrade-once-stays-solo → **PASS**: `SIGKILL` on the coauthoring-service → relay drops →
     `#status` "co-edit offline — solo (socket closed)" entered EXACTLY ONCE (100 ms sampler:
     1 run over 50 samples / 5 s; in-page MutationObserver on #status: 1; first 3–10 ms after
     the kill; same on B2); `woProbe("coedit")` = "degraded: co-edit offline — solo (socket
     closed)"; NO retry spin — 0 new /ws relays, 0 /sessions requests, 0 document_op frames
     after the kill (shim counters); typing after the kill → "insert ok", marker once, the
     sentence count still 1× 1.2 s later.
  4. concurrent-same-position → **FAIL at first measure (finding
     #coa-same-position-diverges), FIXED GREEN by X-COA-CONV 2026-12-16 — UPDATE block at
     the end of this section**: same caret
     path confirmed from the probe (`{"char":4,"kind":"text","para":1,"run":0}` — each side's
     `woProbe("cursors")` carries the OTHER side's anchor; compare with JSON.stringify, the
     anchor is a Json VALUE, not a string). Both type 15 chars at 40 ms (`Promise.all` of
     `keyboard.type`), 30 ops, first pair serialized (7 ms apart, each op landed at the peer
     before the peer's next key), and BOTH SIDES PUBLISHED THE IDENTICAL PATH SEQUENCE
     p1/c4…c18 — yet DIVERGENT (A=B2=37342 chars): A's paragraph "FirsCCB…BBBBAAAAlqbx7pAxmCC…"
     vs B2's "FirsCCB…BBBBAAAAlbxq7pxmACC…" (A's own marker scrambled into reversed chunks,
     differently on each side). MECHANISM: each side computes its next keystroke's path against
     ITS OWN document (its own chars sit first at that path) and `wo_renderer_wasm::apply_op`
     neither transforms the remote path against the local state nor shifts the local caret
     (it drops the selection-store entry; the caret used by `cursor_path_json` keeps advancing
     by 1 per own keystroke, ignoring remote inserts) → interleaved same-position typing
     diverges even with a fully serialized wire order. The client's DECLARED contract (shell
     coedit.rs doc: "clients that apply the ops in the SAME order converge") holds only when
     the streams do not interleave — which is exactly why the late-joiner/rejoin replay (one
     apply order) converges byte-identically. A fix is a client/engine design change (OT or
     CRDT, or caret-transform + a same-position tie-break) in
     apps/web/apps/ribbon-leptos/src/ribbon/ops/coedit.rs `apply_remote_op` +
     core/crates/wo-renderer-wasm `apply_op` — outside the task's file scope (gate/,
     tests/parity/, docs/), so the floor stays RED rather than "fixed". A caret-preserving
     `apply_remote_op` (shift the collapsed local caret by a remote insert at/before it) would
     make the SERIALIZED interleaving converge; truly simultaneous first keystrokes still need
     a tie-break.
  5. rejoin-catches-up → **PASS**: B closed, A typed 18 chars alone, B2 = fresh context on the
     same editorUrl (new boot id) → model byte-identical to A's in 1.5–2.3 s (37312 chars; the
     relay replayed 54 captured envelopes from 2 users [A, old B] — the X-CO-E2E deviation;
     `GET /sessions/{id}/ops?since=0` 54 ops from the same log); B2 `woProbe("coedit")`
     "joined (socket open: true)", #status 55–56 transitions, 0 solo/offline, final
     "co-edit: applied <A>'s edit (rev 36)"; B2's roster from the service = 3 while A sees 2
     (the departed B stays in the persisted roster, #coa-no-gc).
  **UPDATE (X-COA-CONV, 2026-12-16, leptos-port worktree tf/X-COA-CONV): the floor is
  GREEN — `concurrent-same-position` now converges BYTE-IDENTICALLY, deterministically (two
  independent suite runs: 10/10 asserts each, merged paragraph "FirsCCA…AAAACCB…BBBB" = A's
  block then B's block on both sides, A=B2=37342 chars; quiesce ~1 s). The fix mechanism,
  measured and then implemented (all file:line of the committed state):**

  - **MEASURED MECHANISM (confirmed the first session's reading)**: each op's path is in its
    AUTHOR's coordinate space (own chars first at that path); the peer applied it literally
    after its own concurrent typing, and the engine neither transformed the remote path nor
    moved the local caret — position-based ops are order-dependent for same-position inserts,
    and each site applies its own ops at generation, out of relay order.
  - **THE FIX — vector-stamped OT, smallest seam**: (1) every envelope carries `seen`
    (core/crates/wo-editor-shell/src/coedit.rs, `ModelOpEnvelope.seen`): the author's per-user
    receive heads (`CoEdit::heads`) at generation — an additive wire field the service ignores
    and relays verbatim (its own typed envelope drops it only in the `/ops` replay, where it
    is not needed: a fresh joiner has no history, so replay stays literal and converges).
    (2) `core/crates/wo-editor-shell/src/transform.rs` (`TransformLog`): every site keeps a
    history of applied ops (own at `CoEdit::note_local_op`, remotes at
    `CoEdit::note_remote_applied`, in application order); an incoming op is transformed
    against every entry CONCURRENT with it — exact vector-clock test `covers(stamp, author,
    rev)` both directions; causally-ordered entries are skipped (their effect is already in
    the path). Concurrent same-position inserts are ordered by the deterministic comparator
    `(author user id, revision)` — timing cannot change the merged order. Entry spans are
    REBASED against every applied op (own and remote) so they always carry
    current-document coordinates (without the rebase the transforms drift — that exact bug
    was caught by the sim: bob rebasing alice's a4 against his stale b4 span shifted it +8).
    (3) `ops/coedit.rs apply_converged_op`: transform → `apply_op_ordered` → record.
    (4) `core/crates/wo-renderer-wasm/src/lib.rs move_cursor_for_remote_op` (via the new
    `apply_op_ordered(handle, op_json, caret_after_remote)`; plain `apply_op` delegates with
    the neutral rule — every other caller and existing test unchanged): the DOCX caret moves
    with the applied text (insert before the caret pushes it; delete subtracts its overlap;
    `==` shifts iff `(self, next_gen)` merges after the remote key —
    `CoEdit::self_merges_after`), so the next local keystroke ships a path naming the same
    logical spot (the suite's B2 now types p1/c4,c6,c8… — the caret tracking A's chars).
  - **PROOF**: `transform.rs` hosts a two-site simulation (`Site` = CoEdit + TransformLog +
    the engine caret rule; relay = ship-order delivery with randomized lag, self-echo
    filtered) — 300+ randomized schedules in `two_sites_converge_over_random_interleavings`
    + uneven-run shapes in `two_sites_converge_with_uneven_runs`, all asserting
    byte-identical convergence, order preservation and no duplication; plus deterministic
    unit tests for the causal skip, the tie-break mirror, shift/clamp and format-range
    rules. Lib tests: shell 100 ok, ribbon 357 ok, renderer-wasm 552+6+5+4 ok, service
    206+39+3 ok, clippy --workspace --all-targets -D warnings 0 errors.
  - **FIXED ALONGSIDE — #coa-stale-flag-after-left**: `ops/coedit.rs` `ParticipantEvent::Left`
    now calls `sync_cursors()` (the suite's presence leg measures "rendered flags still []"
    on roster drop).
  - **DEVIATIONS / LIMITS (all honest)**: (a) concurrency detection via one stamp map is
    exact for the seeing-definition modulo a 3+-user cross-stream edge (author's global head
    raised by a third user while missing a specific op of mine → one missed transform →
    pre-fix behavior, i.e. possible divergence, never corruption; not exercised by the suite).
    (b) Concurrent DELETE/insert overlap uses deterministic delete-wins expansion; concurrent
    delete pairs use overlap-merge — deterministic but NOT proven convergent by the sim (the
    randomized legs ship inserts only, like the suite; the deterministic unit tests pin the
    shift rules). (c) Paragraph-splitting keystrokes (Enter) are engine-local and still not
    shipped as ops — unchanged pre-existing gap. (d) The service's `/ops` HTTP replay loses
    the stamp (its own envelope type re-serializes) — harmless: a late joiner has an empty
    history and must apply literally anyway. (e) Cursor events (presence paths) are not
    transformed against concurrent ops — presence flags may be a few chars off during heavy
    concurrent typing; not asserted by any floor. (f) The catch-up path for mid-session gaps
    (missed old ops replayed over a doc that already has later ops) is unchanged — heals via
    the ops log, positions best-effort as before.
  - **SCOPE NOTE**: the whole fix lives in apps/web/apps/ribbon-leptos/src/,
    core/crates/wo-editor-shell/src/, core/crates/wo-renderer-wasm/src/ — the coauthoring
    service is untouched (it relays `document_op` frames verbatim, which is what makes the
    additive envelope field possible).

  TRAPS: (a) the isolated task HOME has an EMPTY rustup — the first cargo/rustup call
  auto-installs nightly and two parallel first calls race ("could not rename downloaded file"
  for clippy); fix with `rustup component add clippy` + `rustup target add wasm32-unknown-unknown`
  (trunk needs the wasm std). X-COA-HYGIENE variant (2026-12-16): a backgrounded `cargo test
  --no-run` + a foreground `cargo --version` as the FIRST two calls left a half-installed
  toolchain ("missing manifest in toolchain 'nightly…'", "could not rename 'component' file …
  Directory not empty") — recovery that worked: `rustup toolchain uninstall nightly && rustup
  toolchain install nightly`, strictly one cargo/rustup call at a time; and NEVER clean up with
  `pkill -f "cargo|rustup"` from the same shell (its own command line matches → kills itself,
  exit "?"); (b) clicking a ribbon tab moves focus to the tab BUTTON — click
  the canvas again before `keyboard.type`; (c) `#cloud-collab-count` textContent includes the
  icon span — read `.caption`; (d) a transition counter must take the sample OBJECTS, not the
  pre-mapped strings (cost one run: 0× sampled vs 1× observed); (e) switch A's ribbon back to
  `#tab-home` before comparing caret paths across pages.
## L1 closes (wo-l1-close, 2026-12-24)

The L1 tier's terminal: **L1 = 0**. The 192 rows the X1-WIRE campaign left at
L1 are each landed on their measured verdict by two dedicated merge passes in
`ledger/build.py` (the chart3/ctx2/persist/backclose pattern — a dedicated
merge per artifact, inserted after the backclose merge, before the
totals-truth block, so the `totals` field equals the row scan):

- **THE PROMOTION PASS** — `census-l1-reprobe.json`, the wired rows' fresh
  acts on the FIXED X1-WIRE dist (X1-REPROBE), provenance-gated on via
  `wo-l1-wire reprobe`: verdict `mutated` → L2 ("the control acts through its
  own affordance"), `dialog` → L2 ("the dialog opens — the dialog's depth is
  the dialog campaigns' scope"), `session-state` → L2 with the quoted
  UI-state reason. **L3 is not this campaign's scope** — persistence needs
  the round-trip walks; nothing promotes to L3 here.
- **THE RE-TIER PASS** — `census-l1-acts.json` (X1-MEASURE, the 192-row
  verdict profile), applied to EVERY row still at L1 (the roadmap's ledger
  policy: L1-with-reason is not terminal): act verdicts promote to L2 with
  the quoted evidence; deferral verdicts retire honestly to L4 —
  `noop` → "L4 deferred [l1]: the control exists but produces no measured
  change" (the quoted equality), `unshipped` → "L4 deferred [l1]: the control
  does not exist in this build" (the quoted absent selector),
  `probe-invisible` WITHOUT a quoted act → L4 with the quoted constraint.
  The re-tier is NOT a demotion: L1→L4 is honest retirement with evidence,
  and the row's older evidence lines are preserved (the stale-evidence check
  enforces it).

### The wired rows — the reprobe's promotions (3)

The X1-WIRE dist fixed what X1-MEASURE measured on the pre-wire build; the
reprobe supersedes those stale verdicts (the artifact's own `staleMeasure`
names them), and the re-tier's `level != 1` gate can never retire them:

| row | reprobe verdict | act | landed |
|---|---|---|---|
| `ctx.undo` | mutated | real right-click → ctx-menu [undo] after a Ctrl+B bold — the model reverts to baseline | L2 |
| `ctx.redo` | mutated | ctx-menu [redo] — the bold delta re-applied | L2 |
| `file.find-ctrl-f` | dialog | Ctrl+F through #ime-bridge — #dialog-search OPEN ('Find'), status 'find ok (0 of 0)' | L2 |

Each had measured `unshipped`/`noop` pre-wire; the wire added the affordance
and it now answers. The reprobe's control (`control.bold-ctrl-b`, Ctrl+B
MUST mutate) frames the run and proves the keydown lane.

### The acts promotions — 45 rows L1→L2 (verdict profile of the 192)

- **mutated → L2 (5)**: pagenumber-dialog.l4, bring-forward, send-backward, add-comment, track-changes
- **dialog → L2 (22)**: image-dialog.l4, table-dialog.l4, dlg-menu-item-more-colors, field, image, chatbot, summarization, translation, normal, background-plugins, mendeley, ocr, plugin-manager, speech, speech-input, translator, youtube, zotero, add-text, bookmark, grammar-spelling, thesaurus
- **session-state → L2 (15)**: the op answered in UI state only — the active
  tab moved / aria moved, model byte-identical (the quoted UI-state reason
  rides on each row): home, nonprinting-characters-ctrl-shift-8, select-all-ctrl-a, editselectall, zoom100, btn-doc-spell, btn-zoom-down, btn-zoom-topage, btn-zoom-towidth, btn-zoom-up, dark-document, fit-to-page, fit-to-width, multiple-pages, zoom-to-100
- **probe-invisible WITH a quoted act → L2 (3)**: the clipboard class — the
  control fires, the constraint is the census's, not the control's (headless
  cannot read navigator.clipboard), the feature ships: copy, paste, cut-ctrl-x

### The named deferral register — 144 rows retired L1→L4 (the X4/X5 seed)

Every line quotes its measurement: noop rows quote the equality (status
pre = post, woProbe('model') seed = post bytes, 0 changed paths); unshipped
rows quote the absent selector (0 hits for the pattern, N visible controls
scanned). This IS the won't-ship/deferred catalog now — the completion
roadmap's seed for X4/X5.

**noop — the control exists but produces no measured change (53):**
- chart: gridlines, update-data
- ctx: center, chart.datatable, cut, distribute-columns, distribute-horizontally, distribute-rows, distribute-vertically, edit-data, left, merge-shapes, print-selection, right, square, tight
- file: copy-ctrl-insert, copy-style-ctrl-alt-c, download-as, paste-ctrl-v, protect, save
- headerfooter: close
- insert: eraser, select, text-from-file
- macros: dlg-macros, macros
- other: create-ai-assistant
- page: align, group, merge-shapes
- shortcut: addnewrow, equationchangealignmentleft, equationchangealignmentright, inserttab, mixedindent, mixedunindent, movetonextcell, movetonextpage, movetonextrow, movetopreviouscell, movetopreviouspage, movetopreviousrow, movetostartnextpage, movetostartpreviouspage, opencontextmenu, pasteformat, selecttobeginnextpage, selecttobeginpreviouspage, startindent, startunindent
- view: pause-recording

**unshipped — the control does not exist in this build (91):**
- ctx: actual-size, add-to-dictionary, adjust-list-indents, align-bottom, align-middle, align-top, behind-text, bottom, bullets-and-numbering, cell, cells, clear-field, column, column-left, column-right, content-control-settings, continue-numbering, convert-to-shape, copy-hyperlink-address, create-new-style, crop, drop-cap-settings, edit-field, edit-link, edit-object, edit-points, edit-wrap-boundary, equation-settings, follow-move, frame-advanced-settings, group, horizontal, ignore, ignore-all, in-front-of-text, merge-cells, middle, remove-content-control, remove-link, replace-image, resize-to-cell, rotate, rotate-text-down, rotate-text-up, row, row-above, row-below, save-as-picture, select, set-numbering-value, several-rows-columns, spellcheck, split-cell, start-new-list, table-advanced-settings, table-of-contents-settings, text-alignment, text-direction, through, toggle-field-codes, top, ungroup, update-1-style, update-entire-table, update-field, update-page-numbers-only, update-table-of-contents
- file: ai, editing, suggest-a-feature
- insert: insert-column-break, insert-spreadsheet
- page: left, right
- shortcut: closefile, closemenu, copyformat, insertequation, littlemoveobjectdown, littlemoveobjectleft, littlemoveobjectright, littlemoveobjectup, opencommentfield, openexistingfile, openhelpmenu, specialoptionskeeptextonly, speechworker, updatefields
- statusbar: status-btn-multiple-pages
- table: draw-table, erase-table

### Numbers

544 rows kept, L0 = 0, **L1 192 → 0**, L2 139 → 187, L3 172 (no drops — the
chart 17 guard holds), L4 41 → 185. 192 rows carry `wo-l1-wire` evidence.
Rebuild deterministic same-day: run 1 ≡ run 2 byte-identical — ledger sha256
`c55a265a1f0993876c7caedbc9208d1c03e409cd2e4e184d8ae9fdf3b76d8868` (both runs), LEDGER-REPORT.md sha256 `047bf375ecc55f2fb38adbf22b7e1cac632c8082a7c5b64d5a4df3dc8cb556c1` (both runs); the 47
level-kept rows that differ from the prior committed ledger are the
pre-existing `date.today()` prod-bundle re-stamp (same deploy shas, new
date), not a measurement change. Checks: coverage-check / test-no-parked /
stale-evidence all green; totals field == row scan after the pass.

### Traps for the next campaign

1. **The re-tier must run AFTER the promotion pass and gate on
   `level != 1`** — the wired rows' acts verdicts are stale pre-wire
   (`ctx.undo`/`ctx.redo` measured `unshipped`, `file.find-ctrl-f` measured
   `noop`); re-tiering before the reprobe would retire rows the fixed dist
   proves act. The level gate makes supersession structural, not ordered by
   luck.
2. **L4 here is a RETIREMENT tier for this campaign's L1 leftovers, not the
   dialog-parity fidelity tier** — the two L4 populations coexist (41
   fidelity rows + 144 deferred rows). Do not "reconcile" them into one
   meaning; the evidence line (`L4 deferred [l1]:`) is the discriminator.
3. **The word "parked" never appears** — build.py's PKG-001 guard hard-fails
   any ledger containing it; the deferral register says "deferred".
4. **`probe-invisible` with a quoted act is an L2, not an L4** — the clipboard
   trio ships and works in a real browser; the headless probe just cannot
   quote the effect. Without the `hit.get("acts")` gate the trio would have
   been retired dishonestly.
5. **The reprobe line quotes the entry's own narrative** (supersession
   included — "the X1-MEASURE verdict for this row was noop … the wire
   dispatched ops::find_replace's `find`"), capped at 700; the acts lines
   quote the structured capture (acts, status pre→post, model bytes, absent
   pattern, register), capped at 460 — long enough to carry the quoted
   evidence, short enough to stay one line.

## L2 settles (wo-l2-terminal, 2026-12-24)

The L2 tier's terminal: every non-shortcut L2 row now carries either the
round-trip promotion (the mutation survives the docx save+reboot) or a QUOTED
terminal reason. Two dedicated merge passes in `ledger/build.py` (the
l1-close pattern, inserted after the L1 terminal merge, before the
totals-truth block) consume this campaign's two artifacts:

- **THE PROMOTION PASS** — `census-l2-reprobe.json` (X2-REPROBE), provenance-
  gated on via `wo-l2-term reprobe`, skips `control.*`: verdict `survives` →
  L3 with the task's literal phrase — "L3 persists [l2]: the mutation
  survives the docx save+reboot — quoted diff" — followed by the quoted
  per-path diff (before → after, `(+N more)` past 6) and the reboot's byte
  story (`save X B → reboot Y B (rebootSameDocument=true)`).
- **THE REASON PASS** — `census-l2-acts.json` (X2-MEASURE, the 98-row
  non-shortcut L2 verdict profile; 91 session-state / 5 survives / 2 lost /
  2 defer-x3 over the walked set incl. controls), via `wo-l2-term measure`:
  `survives` → L3 (the quoted round-trip diff), `session-state` → L2 kept
  with the quoted byte-identity register, `defer-x3` → L2 kept on the named
  X3 routing, `lost` → L2 kept ONLY with the named deferral quote (a lost
  leg the WIRE could not close — none today) or the supersession story when
  the reprobe already closed it. A non-shortcut L2 row with NO quoted reason
  is a failure; the pass ends with a loud named audit of any that would.

### Numbers

544 rows; **L0 = 0, L1 = 0 (X1's terminal holds), L2 187→181 (89 shortcut +
92 non-shortcut), L3 172→178, L4 185**; `totals` == the row scan (the
totals-truth block sits after both passes); 100 evidence lines carry
`wo-l2-term` (floor 50); chart L3 = 17 untouched (no chart row is in either
artifact); no row moved down. Deterministic same-day rebuild — run 2 ≡ run 3
byte-identical: ledger sha256 `757ca8e70ac5827c620c445ec3ad2ce04bbd47c91576ff
5f710fcbe281b6ab92`, LEDGER-REPORT.md sha256 `a72c5d91be5fc37ecc7e781503ccc0c
cd908e9a447f61a65ae0fdad5797095b1`.

### The six promotions (L3 172→178)

| row | source | quoted round-trip |
|---|---|---|
| `page.bring-forward` | reprobe (X2-WIRE dist) | `shapes[0].float.offset_y: 1362000 → 300000` + the mirror swap — the rebooted model re-reads both equal |
| `page.send-backward` | reprobe (X2-WIRE dist) | `shapes[0].float.offset_y: 300000 → 1362000` + the mirror swap — re-reads equal |
| `ctx.undo` | measure | `blocks[5].runs[0].text` re-reads equal (the undo's restore is IN the docx) |
| `review.add-comment` | measure | 76 changed paths (comment anchors, runs) re-read equal — comments.xml holds them |
| `review.track-changes` | measure | `settings.track_changes` re-reads equal |
| `dialog.pagenumber-dialog.l4` | measure | 294 changed paths (header + PAGE field) re-read equal |

### The fixed legs — the measure's lost verdicts, superseded

X2-MEASURE (pre-wire, server `566ee1836`) honestly recorded
`page.bring-forward` / `page.send-backward` as **lost** (4 of 4 changed paths
dropped — the generated `<wp:anchor>` drawings never reached the package).
X2-WIRE closed the leg (the generated-anchor writer), and X2-REPROBE re-walked
both rows on the merged dist: both **survive**. The promotion pass carries the
fresh proof; the reason pass appends the supersession line ("the measure's
lost verdict is superseded … the L3 persists [l2] line above is the round-trip
proof") so the stale story is history, not a claim. Had the wire NOT closed a
lost leg, the reason pass keeps it at L2 under "documented serializer gap
deferred (… the WIRE could not close this leg — a NAMED FOLLOW-UP …)": the
named deferral quote — never a silent keep.

### The session-state register (the 90 kept L2 rows)

Every one quotes the byte-identity: `woProbe('model')` byte-identical across
the op (`seed B = post B`), the quoted status, and the register —

- **9 tab/backstage navigation** — the backstage tabs `file.file`, `file.home`,
  `file.draw`, `file.layout`, `file.references`, `file.collaboration`,
  `file.protection`, `file.view`, `file.plugins`: the tab move is view state;
  the model untouched.
- **23 view-state / read-only surface** — the zoom family
  (`statusbar.btn-zoom-*`, `view.zoom-to-100`, `view.fit-to-page/-width`) with
  the quoted zoom lane ("zoom 100% → 110% across the op and reads 100% after
  the reboot — view state, the file never carried it"), dark-document,
  interface-theme, multiple-pages, select-language, thesaurus…
- **42 no document delta** — the op answered without writing the model
  (plugins.*, protect.encrypt, other.*, macros.record-macro, page.line-numbers…).
- **7 not a word-document op** — `nondocx.sheet/slide.l4`, `pdf/sheet/
  presentation/visio.ribbon.leptos`, `word-dom.flows.gate`: another app's
  conformance census, not a word-document control.
- **5 op refused** — the clipboard/writeText `NotAllowedError` family
  (`ctx.copy`, `ctx.paste`, `file.cut-ctrl-x`…): the status quotes the
  engine's refusal — nothing written.
- **4 unshipped** — the entry names it; the row keeps L2 on the prior act
  evidence, the walk adds the honest nothing-to-write.

### The defer-x3 routing

`insert.shape` and `insert.smartart` are **deliberately NOT judged on this
lane** ("defer-x3 (level kept L2 …): the row's round-trip is the X3
campaign's scope — the docx serializer lacks the shape/diagram parts"). No
walk, no verdict on the serializer's behalf: their mutations are real on the
live model (X-BACKCLOSE measured shape 12/12 and smartart 199/199 dropped on
the save) and their round-trip belongs to the X3 campaign's shape/diagram
work. GATES.md names the routing here so the next campaign inherits the
judgment, not the gap.

### Traps

1. **The roundtrip stale pass never sees this lane** — its extractor splits
   evidence on `roundtrip ok [`; the L2 lane's phrase is "L3 persists [l2]",
   which contains neither "roundtrip" nor the bracket marker, so no
   `probes ['l2']` pollution and no false STALE notes (the persist/backclose
   landmine does not recur). Any FUTURE lane phrase must keep avoiding the
   `roundtrip ok [` shape or extend BOTH filters in the stale pass.
2. **Promotion order is load-bearing**: the reprobe pass runs BEFORE the
   reason pass, so the two fixed rows are already at L3 when the reason pass
   meets their stale `lost` verdicts — the level gate turns the supersession
   structural (the same trick as X1's `level != 1` re-tier).
3. **`survives` on the measure artifact is a verdict string, not a boolean**
   (`bool(hit.get("survives"))` is always False); the artifacts carry
   `verdict` + `mutated`.
4. **"defer-x3" is the verdict, "deferred" is the word** — "parked" is a
   banned substring (PKG-001 hard-fails the build); the routing note says
   "deferred"/"the X3 campaign's scope".
5. **The shortcut.session-state rows are out of scope by prior measurement**
   — the X-BACKCLOSE keyboard walk measured them; this merge never re-walks
   them and the shortcut L2 count is asserted unchanged (89→89) in the build
   log. The audit's "non-shortcut L2 row with no wo-l2-term reason" check is
   the honesty bar: if honest work ever leaves a row reasonless, it prints
   the named list loudly for the floors gate to reject — never a fake quote.


## The still-lost register empties (wo-shape-persist, 2026-12-24)

The X3 probe (`wo-shape-wire probe`, census/census/census-shape-acts.cjs →
.json) walked the two defer-x3 rows through the editor's own
save→reboot on the merged dist (server HEAD 53c54036c carrying X3-WIRE's
shape serializer parts: the generated-anchor writer + the SHAPES-MODEL
parser, proof gate `gate/shape-roundtrip.cjs`). The register X-BACKCLOSE
named — insert.shape 12/12 dropped, insert.smartart 199/199 dropped — is now
settled: one promotion, one honest retirement. `ledger/_merge_shape`
(X3-LEDGER) consumes the artifact, placed AFTER the L2 terminal merge so the
defer-x3 routing lines are superseded at the latest-evidence position.

### The promotion: insert.shape L2→L3

"L3 persists [shape]: the shape survives the docx save+reboot — kind+geometry
quoted from census-shape-acts.json". Measured: insert a rect, save with the
app's own `serialize_document` (handle 1000 discovered by
`dump_model(h) === woProbe('model')`), reboot on `?doc=shape-probe.docx` —
the shapeFields re-read EQUAL: rect 1143000×762000 EMU, float
left/0/300000, fill 2E74B5, wrap square; `shapes[N].selected` excluded BY
NAME as view state (the gate's rule, counted under
`diff.normalized.shapesSelected`). The package carries 1 `<wp:anchor>` /
`<wps:wsp>` (save 8057 B, sha 07f84595eaf15ea2) — the generated shape
drawing reaches the docx and the model reloads it whole. The lane control
(control.bold-ctrl-b) proves the save→reboot lane itself survives.

### The honest retirement: insert.smartart L2→L4

"L4 deferred [shape]: the diagram model + layout engine is a product of its
own; the measured drop is quoted — the register keeps the diff". The 4
shapes (3 roundRect 300000×200000 + 1 group 1020000×200000) DO reach the
package (4 `<wp:anchor>` / 4 `<wps:wsp>`, sha e46a90de1c144afc) and
round-trip as shapes; what drops is the group's member bindings — THE DROP
DIFF, verbatim: `shapes[3].members[0]: 0 → null`,
`shapes[3].members[1]: 1 → null`, `shapes[3].members[2]: 2 → null` (3 of
195 changed paths) — the diagram reloads as 4 loose shapes, no longer one
unit. L4 is the honest tier for this: the row is not a serializer gap to
patch next week but the deferral of a product-sized engine (OO's diagram
data model + layout engine), named in the row's evidence, never faked as a
round-trip it does not have. A future wire fix would bridge the group
members in the shape writer/parser — the shapes themselves already travel.

### Fidelity note — the model-truth bar

L3 here means the MODEL truth survives: kind, geometry (EMU), anchored
position, fill, wrap — what `dump_model` holds before the save reads back
equal after the reboot. It does NOT claim style/raster polish: line styling,
theme variants, shadows, text-in-shape fidelity, raster export quality are
later campaigns' scope and no row claims them. The same bar demarcates the
smartart L4: the diagram's DATA binding drops; nobody claimed the diagram
renders identically.

### The X2 'lost' rows disposition

census-l2-acts.json's two `lost` verdicts are page.bring-forward and
page.send-backward — OTHER rows, not shape/smartart. They were already
superseded at L3 by the X2-WIRE reprobe (the measure's lost verdict lost to
the reprobe's survives), and X3 leaves them exactly as they stand: their
deferral quotes stand from X2. The register that empties here is the
X-BACKCLOSE still-lost pair (insert.shape / insert.smartart) — after this
landing the docx lane is complete at the model-truth bar.

### Traps

1. **Lane grammar vs the roundtrip stale pass** — the phrase is "L3 persists
   [shape]" / "L4 deferred [shape]", deliberately neither `roundtrip ok [`
   nor containing the word "roundtrip" (the artifact's own evidence uses the
   hyphenated "round-trip"): the odt roundtrip stale pass's extractor splits
   on `roundtrip ok [` and filters on the bare word, so no `probes ['shape']`
   pollution and no false STALE notes (the persist/backclose landmine does
   not recur).
2. **The lostDetail key is `postReboot` here, not `reloaded`** — the persist
   merge's quote helper reads `p.get("reloaded")`; quoting this artifact with
   the wrong key prints `0 → null` nonsense the other way. Shape's drop
   quotes `preSave → postReboot`.
3. **Promotion placement is load-bearing** — the shape merge runs AFTER the
   L2 terminal merge, so the defer-x3 line ("level kept L2") is history and
   the promotion is the LATEST evidence (the stale-evidence check reads only
   the latest entry). It also runs BEFORE totals-truth, so `totals` == the
   row scan by construction.
4. **Never promote on stale provenance** — the merge hard-fails the build
   (`SystemExit`) unless insert.shape actually measured survives-with-equal-
   fields on this artifact at L3 with wo-shape-wire evidence, and fails if
   any row beyond insert.shape/insert.smartart moved or a chart row changed.
   If a future probe contradicts the WIRE gate, the build stops at the cause
   and reports the divergence — it never promotes.
5. **"parked" is a banned substring (PKG-001)** — the retirement says
   "deferred"/"retires to L4"; the row is a scored L4 with a named deferral,
   not a park.
6. **Deterministic same-day rebuild** — two same-day runs of build.py land
   byte-identical ledgers, both sha256 99563979b98d17c6… (the `generated`
   stamp is kept when nothing else changed; 544 rows, L0=0, L1=0, L2=179,
   L3=179, L4=186; chart L3 17→17 — the 17 guard holds). The three checks
   (coverage-check.py, test-no-parked.py, stale-evidence.check.py) green on
   the rebuilt artifact.


## the dialog tier re-decided (wo-dialog-depth-2, 2026-12-24)

The dialog L4 tier (27 rows) was re-decided on fresh evidence, not carried
forward. THE LESSON RECORDED: **a deferral is a claim about the engine at a
moment — when the engine grows, deferrals re-verify.** The X4-WIRE depth
completions grew the engine (six dialogs' NEW fields now write their model
slots); the stale L4 deferral reasons ("MS Word additionally offers X; WO
defers — not gated") could no longer be quoted as the current truth. Two
merge passes in `census/ledger/build.py`, the house x1/x2/x3 pattern:

### The promotion pass (wo-dialog2 reprobe) — 6 dialogs L4→L3

`census/census/census-dialog2-reprobe.json` (via `wo-dialog2 reprobe`,
merged dist @ server fa1d3a44d) re-probed the X4-WIRE-completed dialogs
through the app's OWN save lane (`serialize_document` → reboot `?doc=`):
margins (w:gutter="850" in the raw sectPr), page-size
(`<w:paperSrc w:val="3"/>`), paragraph-settings (tab_stops
`[{pos:1134,kind:center,leader:dot}]`), watermark (header run
`DRAFT PROBE X4` + the package GAINS word/header1.xml), text-to-table
(`<w:tblHeader/>` on the heading row), comment (w:author in comments.xml).
All six verdict **persists** → promoted L4→L3 with the quoted round trip as
the row's latest claim ("L3 roundtrip ok [dialog2]: docx save→reload keeps
the dialog's depth change"). A depth-applies-without-reload verdict would
have earned L2 ("the dialog applies its depth — quoted model effect"), not
L3 — the tier claim must match the proof. control.columns-dialog (a dialog
the WIRE did NOT touch) walked the same lane and persists too: the frame
proves the harness is not blind; it is counted as lane proof, never a row.

### The re-tier pass (wo-dialog2 measure) — the 21 L4s re-decided

`census/census/census-dialog2-acts.json` (27-dialog verdict profile:
23 closable-now / 3 needs-engine / 1 honest-defer). Every dialog still at
L4 after the promotions was re-decided with the FRESH measurement as the
row's latest claim (the stale reason superseded, history kept — the
stale-evidence doctrine: the LATEST entry is the claim):

- **honest-defer (1):** dialog.speech-dialog.l4 stays L4 — today's quoted
  why: the panel exposes 0 fields, "speech ok (no speech engine is wired)",
  model byte-identical — a UI-only surface, nothing in the document model
  to write.
- **needs-engine (3):** pagecolor / linenumbers / dropcap stay L4 with the
  named primitive gap quoted — pagecolor: the engine has no page background
  (`<w:background>` unwired); linenumbers: no numbering-position/start-at/
  distance fields; dropcap: no position/lines-to-drop/dropcap-font fields.
- **closable-now (17):** stay L4 — the dialog opens and writes its model,
  but the OO parity gap stands (each row's `oo_gap` quoted: gutter fields,
  ScreenTip targets, formula palette, table-style picker, …).

### Traps

1. **The stale-deferral lesson** — a deferral quote is only current until
   the engine changes underneath it. Any pass that grows the engine owes a
   re-probe of the rows it made stale; the ledger merge then supersedes,
   never appends a second live claim next to the old one.
2. **Control rows are lane proofs, not tiers** — `control.*` keys in a
   probe artifact prove the harness walked the lane; merging them onto
   ledger rows would promote a frame, not a dialog.
3. **Never demote, never fake** — the re-tier keeps honest defers and
   needs-engine rows at L4; if the honest promotion set had been <5 the
   build hard-fails ("STOP and report the measured set") instead of
   manufacturing completions to satisfy the floor.
4. **Floors are enforced at build time** (544 rows; L0 = 0; L1 = 0 — X1's
   terminal; every dialog L4 row carries wo-dialog2 evidence — the whole
   tier re-decided, 27 rows; chart L3 = 17; totals == the row scan), so
   the gate re-reading the ledger cannot drift from what the build proved.
5. **Deterministic same-day rebuild** — two same-day runs land
   byte-identical (the `generated` stamp is kept when nothing else
   changed); the three checks (coverage-check.py, test-no-parked.py,
   stale-evidence.check.py) green on the rebuilt artifact.

## the plugin surface is real (wo-plugins-ai, 2026-12-26)

The plugins plane was X1's stub quote — "registered park (plan C13):
plugins-dialog is a stub surface (capability plane)", every panel answering
"no X is wired". X5-WIRE wired translator + thesaurus + ocr through the
docserver's same-origin `/ai/generate` route ({prompt, format:'markdown'[,
image]} → {markdown}; text prompts ride glm-5.3-flash, an image body rides
glm-4.6V) and marked the wired plugins in the engine registry. The X5 walk
(`census/census/census-plugin-acts.cjs`, via `wo-plugin-ai probe`, merged
dist @ server 99c1fdaa61) measured the tier end-to-end, and build.py's
plugins merge pass re-tiered the rows on that proof:

### The live plugins — L3 (the round-trip tier, quoted)

Three plugins measured **persists** — the plugin acted on the live model AND
the house save lane (the app's own `serialize_document` → reboot `?doc=`)
re-reads the effect:

- **plugins.translator** — German seed translated in-place ("Der schnelle
  braune Fuchs…" → "The quick brown fox jumps over the lazy dog."), the
  rebooted document reads the English back.
- **review.thesaurus** — the engine's own `select_range` over "happy", 5
  synonym chips [joyful, cheerful, glad, delighted, content], the pick
  replaces the word, the rebooted document reads "joyful".
- **plugins.ocr** — the vision route is REAL: an image seeded via
  `apply_structure_op_with_value`, the recognised marker "WO-OCR-2026" read
  off it through /ai/generate, and BOTH the recognised text and the image
  itself travel in the docx (the rebooted document reads them back).

Evidence lines carry the literal claim: "L3 persists [plugins]: the plugin
works end-to-end through /ai/generate and its effect survives the docx
round-trip — quoted". `control.bold-ctrl-b` (plain bold mutation through the
same lane) walked it too — counted as lane proof, never a row.

### The manager — L2, and the listing IS the proof

`plugins.plugin-manager` stays L2 on a quoted listing, not a park quote:
meta "Registered plugins — 3 of 12 live (the switch is the enable/disable)",
wired/live [OCR, Translator, Thesaurus], 9 unavailable of 12 rows. A manager
is a UI surface; its honesty is the listing. The X1 "stub surface" park line
is dropped from the row — a registered-park quote next to a live listing is
the stale claim kept alive.

### The external surfaces — L4 on FRESH named gaps

Five rows re-tiered L2→L4 with the named external dependency quoted as the
row's LATEST claim ("L4 deferred [plugins]: needs the external
service/surface — named, quoted"), REPLACING the stale "no document delta"
L2 claims on those rows:

- **plugins.youtube** — the embed clip surface: the external video service +
  a clip surface the engine does not model (read-only preview at best).
- **plugins.zotero** — the citation service: Zotero's library API + auth are
  external, no citation store is wired.
- **plugins.mendeley** — the reference service: Mendeley's cloud library API
  + auth are external, no reference store is wired.
- **plugins.speech-input** — the mic/ASR surface: dictation needs a speech
  recognizer no gateway leg carries.
- **plugins.background-plugins** — a plugin RUNTIME beyond single AI calls:
  no background add-in service is wired.

The re-tier is honest arithmetic: the affordance and the panel are real (the
walk clicked every one and the panel answered), the SERVICE behind it is not
wired on this build. An L2 "acts" claim next to a defer verdict would be the
lie; the row re-earns L2/L3 when a walk measures an in-app effect, never on
the stub quote.

### Traps

1. **AI non-determinism → assert the EFFECT SHAPE** — the models vary run to
   run, so no verdict quotes an exact answer string as its claim: the
   translator asserts "the seed's words GONE, the answered English present",
   ocr asserts "the recognised marker present". A re-probe that quotes exact
   strings will flake; quote the shape.
2. **Vision-route honesty** — ocr earned L3 because the vision route was
   MEASURED (the image goes up through /ai/generate, the marker comes back,
   the docx round-trip holds); had the route been honestly absent, the row
   owed L4 with the named gap instead. Never assume the route from the panel.
3. **The stale-stub replacement is scoped** — the "no document delta" L2
   claims die only on the rows the walk re-measured as defers; live rows
   keep their history (the L3 line is the latest claim; the stale-evidence
   rule tests the LATEST entry only).
4. **Unmeasured family rows get provenance, not effects** — the gate
   requires every plugin-family row to carry wo-plugin-ai evidence;
   highlight-code and speech were NOT in the walk, so they carry the honest
   "NOT in this walk's measured set" note with level kept — never an
   invented effect.
5. **Floors are enforced at build time** — the honest live set <2 fails the
   build ("STOP and report the measured set"); every plugin-family row
   tagged; L3 ≥ 187; chart L3 = 17; 544 rows; L0/L1 = 0; totals == scan.
   Two same-day rebuilds land byte-identical.

## the canonical ODT save is scored (wo-odt-serde, 2026-12-27)

saveFile — the canonical save — writes ODT (`serialize_document_to_odt`, ops/file.rs
`doc_to_odt`), and a docx-lane L3 does not automatically carry through it. The X6 walk
(`census/census/census-odt-acts.cjs`, via `wo-odt-serde odt acts reprobe`, merged main
dist @ server e5a7261a3) re-measured all 94 docx-lane survivor rows through the ODT lane
(save → `?doc=<saved>.odt` reboot → the `odf_to_docx_body` bridge): **57/94 survive,
37 lost, 0 session-state** (the base, X-ODT-PROBE 2026-12-26, measured 15/94; X6-PAGE
carried the 23 sectPr page-geometry rows, X6-STYLES the 19 auto-style rows). build.py's
ODT merge pass re-scored the rows on that proof:

### Survivors — the ODT-lane evidence JOINS the row

57 rows carry "L3 persists [odt]: the mutation survives the CANONICAL ODT
save→reboot … — act + persist = L3 (the ledger's level rule)". The docx-lane L3
evidence above each line stands — a row is never demoted by a lane it survives.
The 42 rows that FLIPPED lost→survives since the base (page geometry, margins,
envelopes, font/color/highlight/shading/borders, text-box/text-art, captions,
cross-references, table-of-figures …) are the campaign's measured wins.

### Still-lost — L4-DEFERRED BY NAME on the fresh lost paths

All 37 still-lost rows re-tier L3→L4 with "L4 deferred [odt] (<family>) — named,
quoted … fresh lost path(s): <verbatim>", replacing the bare docx-lane claim as the
row's LATEST entry:

- **structure — math (11)** — `insert.{fractions,scripts,radicals,integrals,
  large-operators,brackets,functions,accents,limits-and-logarithms,operators,matrices}`;
  lost path `runs[0].math` — no `OdfTextContent::Math` variant in the bridge. The docx
  precedent: OO's math data model is a product of its own; document, never fake.
- **structure — embedded chart (8)** — `ctx.{axis-titles,chart-title,data-labels,
  error-bars,gridlines,legend,trendline,up-down-bars}`; lost path `charts[0].show_*` —
  no ODF chart part on the ODT side. OO's chart data model is a product of its own.
- **structure — tracked-changes (4)** — `ctx.{accept,reject}-change`,
  `review.{accept,reject}`; the accept/reject result text is not carried.
- **structure — draw:frame anchored (2 in the fresh walk)** — `ctx.in-line-with-text`,
  `ctx.top-and-bottom`; lost path `charts[0].wrap_mode` (the campaign scoped 4;
  `insert.text-box`/`insert.text-art` SURVIVED the fresh walk and promoted instead).
- **stragglers (12)** — block mapping (`page.breaks`, `insert.breaks`,
  `ctx.page-break-before`, `file.insert`), fields/hyperlink (`ctx.link`,
  `hyperlink_rid → text:a`), and the shared-fixture styles/comments losses
  (`formatting.{text-direction,replace-ctrl-h}`, `ctx.paragraph-advanced-settings`,
  `shortcut.{cut,endparagraph,insertlinebreak,insertlinebreakmultilineform}`). The
  policy: defer by name with the fresh evidence unless the fresh walk shows survival —
  every one of these measured lost, so every one defers by name.

### Traps

1. **The ledger's L3 is lane-scoped truth** — a row can be proven on the docx lane
   (95/95) and dropped by the canonical ODT lane; the ledger now says exactly that:
   docx-lane evidence above, "L4 deferred [odt]" as the latest claim, "re-earns L3
   when the ODT round-trip re-reads every changed path equal". Not a regression —
   the honest two-lane record.
2. **The keep-rate denominator excludes controls** — 94 measured rows; `control.
   pure-reload` (the base's 95th survivor, re-proven through the ODT lane) and
   `control.zoom-session-state` (session state must NOT survive) prove the lane and
   never count. ODT-PLANE.md is GENERATED (`census/census/gen-odt-plane.py`) —
   rerun the probe, then the generator; never hand-edit it.
3. **A lost row with no lost-path list fails the build** — the merge refuses an
   unnamed defer ("fresh quoted lost paths" are the probe evidence), and an unknown
   verdict fails loudly instead of silently keeping a stale claim.
4. **Floors are enforced at build time** — 94 measured rows re-scored; ≥30 rows
   tagged wo-odt-serde with ≥40-char fresh evidence; the flipped survivors stay L3
   (page.margins, formatting.font …); the named defers sit at L4 (insert.fractions,
   ctx.gridlines, review.accept, ctx.link, page.breaks …); chart L3 = 17; 544 rows;
   L0/L1 = 0; totals == scan. Every tagged row's provenance greps wo-odt-serde.

## The pdf ribbon ledger — wo-app-pdf campaign (X7-PROBE + X7-LEDGER, 2026-12-28)

The pdf-leptos ribbon census was re-walked on the merged dist and landed in the
ledger. Numbers a gate can re-derive, all measured (never hand-tiered —
`census/ledger/build.py`'s ribbon ladder decides):

- **Fresh census** (`census/ledger/pdf-ribbon-leptos.json`, probe
  `pdf-ribbon-leptos.test.mjs` + `ribbon-app-probes.cjs`, vendored spec
  `ledger/specs/pdf-ribbon.ts` sha `f698aaad…`): **presence 57/57 spec controls
  (100%), 0 missing, 0 absent**, ok-acks 34/67 (50.7%), 33 honest refusals,
  12 extra-live controls (declared in findings[]), 0 missing spec tabs. The
  insert/redact/forms tabs MOUNT this time (the edit-mode gate is entered —
  the previous walk's "missing spec tabs: insert/redact/forms" is gone).
- **Ladder outcome**: `pdf.ribbon.leptos` stays **L2** (presence 100% but
  ok-acks 50.7% — full presence + full ok-acks + zero extra-live = the L4
  ceiling, not reached). The row carries the fresh score string plus the
  re-vendored effect cohort's verdicts — **the effect-probe snapshot was
  re-vendored from `/home/weiss/git/World-Office/server`** (the campaign repo,
  recorded in the artifact's `server_repo` field; the old default checkout
  server-leptos-port still carries the legacy 20-control pdf cohort and is
  NOT the ledger's source): pdf cohort now **65 controls, 40 PROVED, 25
  honest refusals** (the Insert/Redact/Forms planes refuse loudly — page
  content is immutable, no AcroForm field model, no redaction burn-in — each
  refusal names the boundary and the model stays byte-identical).
- **Campaign gate repo pin**: every wo-app-pdf ledger command runs with
  `WO_SERVER_REPO=/home/weiss/git/World-Office/server` (build.py, the final
  `effect-probe.py --check`). `census/ledger/test-no-parked.py`'s synthetic
  build inherits that pin from the vendored snapshot's own `server_repo`
  field — the parked-guard assertion tests the GUARD, not the repo pin.
- **Ledger floors after the merge** (x7-ledger-check.py): 544 rows, L0 = 0,
  L1 = 0, totals == scan, zero row regressions, `pdf.ribbon.leptos` ≥ L2
  carrying the fresh evidence. Standing checks green: coverage-check.py,
  test-no-parked.py, stale-evidence.check.py.

## The sheet ribbon ledger — wo-app-sheet campaign (X8-PROBE + X8-LEDGER, 2026-12-28)

The sheet-leptos ribbon census was re-walked on the merged dist and landed in
the ledger. Numbers a gate can re-derive, all measured (never hand-tiered —
`census/ledger/build.py`'s ribbon ladder decides):

- **Fresh census** (`census/ledger/sheet-ribbon-leptos.json`, probe
  `sheet-ribbon-leptos.test.mjs` + `ribbon-app-probes.cjs`, vendored spec
  `ledger/specs/spreadsheet-ribbon.ts` sha `526c2823…` unchanged): **presence
  67/67 spec controls (100%), 0 missing, 0 absent** (was 49/67), every
  per-tab row fully present (home 28/28, insert 18/18, layout 11/11, formula
  10/10 — the insert/layout spec-gated tabs MOUNT this time), 0 missing spec
  tabs, ok-acks 57/89 (64%), 32 honest refusals (each names its boundary),
  0 silent (was 1), 0 placement drift (was 33), 0 shared ids (was 1), **32
  extra-live controls** — real live buttons (cmd-new/cmd-save, the export
  verbs, sort/filter/group, the formula bar's function inserts…) with no
  counterpart in the pinned spec, declared in findings[] (kind
  `extra-live`), never hidden.
- **Ladder outcome**: `sheet.ribbon.leptos` stays **L2** — full presence, but
  ok-acks 64% and 32 extra-live controls, so the L4 ceiling (full presence +
  full ok-acks + zero missing AND zero extra-live) is not reached; presence
  AND ok-acks both ≥ 50% is the L2 floor, both met. The row carries the fresh
  score string plus the re-vendored effect cohort's verdicts — the
  effect-probe snapshot was re-vendored from
  `/home/weiss/git/World-Office/server` (the campaign repo, recorded in the
  artifact's `server_repo` field; `effect-probe.py --check` fails the build
  on any drift): sheet cohort now **100 controls, 89 PROVED, 11 honest
  refusals** (was 82/82) — the ten unwired insert-plane/trace-arrow commands
  (table/shape/picture/link/icons/header/footer, trace-precedents/-dependents:
  the bus refuses them by name with the revision unchanged) plus
  Home:cmd-clear-format, the control the pinned-spec reshape RETIRED (its
  honest record is the asserted absence in `woProbe("bar")` and BAR_SPEC).
- **Campaign gate repo pin**: every wo-app-sheet ledger command runs with
  `WO_SERVER_REPO=/home/weiss/git/World-Office/server` (build.py, the final
  `effect-probe.py --check`; the legacy default server-leptos-port is NOT the
  ledger's source). `census/ledger/test-no-parked.py`'s synthetic build
  inherits that pin from the vendored snapshot's own `server_repo` field.
- **Ledger floors after the merge** (x8-ledger-check.py): 544 rows, L0 = 0,
  L1 = 0, totals == scan, all four `<app>.ribbon.leptos` rows present,
  `sheet.ribbon.leptos` ≥ L2 carrying fresh (≥40-char) evidence quoting the
  fresh present/67, and `pdf.ribbon.leptos` ≥ L2 (the X7 outcome stays
  landed). Standing checks green: coverage-check.py, test-no-parked.py,
  stale-evidence.check.py.

## The presentation ribbon ledger — wo-app-presentation campaign (X9-PROBE + X9-LEDGER, 2026-12-28)

The presentation-leptos ribbon census was re-walked on the merged dist and
landed in the ledger. Numbers a gate can re-derive, all measured (never
hand-tiered — `census/ledger/build.py`'s ribbon ladder decides):

- **Fresh census** (`census/ledger/presentation-ribbon-leptos.json`, probe
  `presentation-ribbon-leptos.test.mjs` + `ribbon-app-probes.cjs`, vendored
  spec `ledger/specs/presentation-ribbon.ts` sha `91bb1e3b…`): **presence
  111/111 spec controls (100%), 0 missing, 0 absent** (was 20/111 — the
  insert/design spec-gated tabs MOUNT this time and the animation tab is no
  longer missing), every per-tab row fully present (home 40/40, insert 22/22,
  design 13/13, transitions 22/22, animation 14/14), 0 missing spec tabs,
  ok-acks 68/120 (56.7%), 52 honest refusals, 0 silent (was 5),
  0 placement drift (was 5), 0 shared ids (was 2), **17 extra-live controls**
  (the state-dependent animation/timing option rows the woSetup hook arms —
  real live controls with no counterpart in the pinned spec, declared in
  findings[], never hidden; the cloud tab stays excluded from the census
  contract as the declared WOPI-gated divergence).
- **Ladder outcome**: `presentation.ribbon.leptos` stays **L2** — full
  presence, but ok-acks 56.7% and 17 extra-live controls, so the L4 ceiling
  (full presence + full ok-acks + zero missing AND zero extra-live) is not
  reached; presence AND ok-acks both ≥ 50% is the L2 floor, both met. The row
  carries the fresh score string plus the re-vendored effect cohort's
  verdicts — the effect-probe snapshot is vendored from
  `/home/weiss/git/World-Office/server` (the campaign repo, recorded in the
  artifact's `server_repo` field; `effect-probe.py --check` fails the build
  on any drift): presentation cohort **128 controls, 104 PROVED, 24 honest
  refusals** (was 34/34) — the unwired planes refuse by name with the deck
  byte-identical (bullets/numbering need the a:buChar/a:buAutoNum body this
  flat TextBody does not install; vertical align/distribute ride the bodyPr
  anchor/algn="dist" planes; insert-link needs the slide relationship part
  the writer does not emit yet; the animation pane, format painter and the
  slideshow player have no lane — each refusal is asserted through woProbe).
- **Campaign gate repo pin**: every wo-app-presentation ledger command runs
  with `WO_SERVER_REPO=/home/weiss/git/World-Office/server` (build.py, the
  final `effect-probe.py --check`; the legacy default server-leptos-port is
  NOT the ledger's source). `census/ledger/test-no-parked.py`'s synthetic
  build inherits that pin from the vendored snapshot's own `server_repo`
  field.
- **Ledger floors after the merge** (x9-ledger-check.py): 544 rows, L0 = 0,
  L1 = 0, totals == scan, all four `<app>.ribbon.leptos` rows present,
  `presentation.ribbon.leptos` ≥ L2 carrying fresh (≥40-char) evidence
  quoting the fresh present/111, and `pdf.ribbon.leptos` / `sheet.ribbon.leptos`
  ≥ L2 (the X7/X8 outcomes stay landed). Standing checks green:
  coverage-check.py, test-no-parked.py, stale-evidence.check.py.

## The visio ribbon ledger — wo-app-visio campaign (X10-PROBE + X10-LEDGER, 2026-12-28)

The visio-leptos ribbon census was re-walked on the merged dist (trunk build
--release, `?doc=sample.vsdx` fixture boot: 1 page(s), 4 shape(s)) and landed
in the ledger. Numbers a gate can re-derive, all measured (never hand-tiered
— `census/ledger/build.py`'s ribbon ladder decides):

- **Fresh census** (`census/ledger/visio-ribbon-leptos.json`, probe
  `visio-ribbon-leptos.test.mjs` + `ribbon-app-probes.cjs`, vendored spec
  `ledger/specs/visio-ribbon.ts` sha `ff1e6fe0…`): **presence 12/12 spec
  controls (100%), 0 missing, 0 absent** (was 7/12 — the five X10-RIBBON spec
  controls mount: editor-mode, word-wrap, show-toolbar/statusbar/left-panel),
  every per-tab row fully present (view 12/12), 0 missing spec tabs,
  **placement 0** (was 1 — cmd-export-svg now mounts on the spec's own view
  tab, ops.rs BAR_SPEC), **0 silent** (was 1), ok-acks 27/34 (79.4%),
  7 honest refusals (each names its reason ≥ 30 chars: docserver-unreachable
  new/save round-trips, the conversion matrix's 404 for svg/png, editor-mode /
  left-panel naming the unshipped surfaces, connect's 0-selected plane),
  0 shared ids, **23 honest extra-live controls** (the spec-unclaimed
  survivors the X10-RIBBON bar grew 30 → 35 with: file verbs, home
  palette/selection/history, zoom steps, edit clipboard/text — the app's
  declared-divergence register; real live controls with no counterpart in the
  pinned spec, declared in findings[], never hidden; the cloud tab stays
  excluded from the census contract as the declared WOPI-gated divergence).
- **Ladder outcome**: `visio.ribbon.leptos` stays **L2** — full presence
  (100%) and ok-acks 79.4% both ≥ 50% (the L2 floor, both met), but the 23
  extra-live findings and 7 refusals keep the L4 ceiling (full presence +
  full ok-acks + zero missing AND zero extra-live) out of reach. The row
  carries the fresh score string plus the re-vendored effect cohort's
  verdicts — the effect-probe snapshot is vendored from
  `/home/weiss/git/World-Office/server` (the campaign repo, recorded in the
  artifact's `server_repo` field; `effect-probe.py --check` fails the build
  on any drift): visio cohort **35 controls, 31 PROVED, 4 honest refusals**
  (was 30/30) — cmd-export-png/svg (the LIVE docserver has no vsdx→png/svg
  conversion), cmd-show-left-panel and cmd-toggle-editor-mode (no such
  surface exists in this port to show/toggle — each refusal is asserted
  through woProbe with the model byte-identical).
- **Campaign gate repo pin**: every wo-app-visio ledger command runs
  with `WO_SERVER_REPO=/home/weiss/git/World-Office/server` (build.py, the
  final `effect-probe.py --check`; the legacy default server-leptos-port is
  NOT the ledger's source). `census/ledger/test-no-parked.py`'s synthetic
  build inherits that pin from the vendored snapshot's own `server_repo`
  field.
- **Ledger floors after the merge** (x10-ledger-check.py): 544 rows, L0 = 0,
  L1 = 0, totals == scan, all four `<app>.ribbon.leptos` rows present,
  `visio.ribbon.leptos` ≥ L2 carrying fresh (≥40-char) evidence quoting the
  fresh present/12, and `pdf.ribbon.leptos` ≥ L2 (the X7 outcome stays
  landed). Standing checks green: coverage-check.py, test-no-parked.py,
  stale-evidence.check.py.

## Complete-gate (X11-AUDIT, 2026-12-28)

The completion roadmap's terminal audit, MEASURED on merged HEAD. Machine
register: `census/ledger/complete-gate-results.json`; human register:
`census/ledger/COMPLETE-GATE.md`; walk logs:
`census/ledger/complete-gate-logs/`.

- Ledger: 544 rows, L0 0 / L1 0 / L2 171 / L3 151 / L4 222 — the L1=0 terminal
  condition HOLDS; guards build/coverage/no-parked/stale rc
  0/0/0/0 (re-run at emit time).
- ODT lane: keep-rate 57/94 (57 survives / 37 lost / 0 session-state) — the X6
  base reproduced; the 37 still-lost stay the named structural register
  (ODT-PLANE.md §4). census/census/census-odt-acts.json.
- Effect cohorts (proved/committed): sheet 89/89 · presentation 104/104 ·
  visio 31/31 · pdf 40/40 — 0 verdict-less, floors held
  (census/ledger/effect-probe-results.json).
- Ribbon: `GAPS 0 of 207 controls (ok 160) — full report: /tmp/x11-gaps.md` (rc 0); `gen-ribbon-spec: up to date (12 tabs, 56 groups, 217 controls)` (rc 0); fullframe match 97.0% (tolerance 40) (rc 0); ai-roundtrip ALL
  PASS (rc 0). FINDING: oosurface 0/10 — a uniform +26px ribbon-height
  finding (WO 142px vs OO 116px), coverage in-spec; owner track.
- word-dom: accept.sh --all ACCEPT --all: OK (22 flows) — **22/22** held;
  `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0`.
- Deploy: DEPLOY-APPSET OK (rc 0); parity-report TOTAL gaps=4 across 6
  editors, every gap NAMED (sheet-leptos Insert:cmd-insert-table (; presentation-leptos Home:cmd-format-painter (; visio-leptos View:cmd-toggle-editor-mode () — FINDING recorded, word-dom's enforced
  line is gaps=0.
- Roundtrip: committed evidence 28/29 (KNOWN-STALE runner, INDEX.md caveat);
  the re-pointed fresh walk on the merged dist measured 25/28 survived (commands 24/27), level3=25 — 3 NAMED
  (indent, insertPageNumber, outdent); feeding it to build.py trips the L3>=187 plugins floor (rc=1,
  recorded, never loosened).
- PROD :8082/word/: PROD-ODT-OK (fixture .odt through prod's own open leg,
  canvas paints, 0 page errors); PROD-FLIP page.a3 / page.custom-margins /
  page.us-letter each PROD-FLIP-STALE fa1d3a44 — the deployed dist predates the
  X6 flip carriers (d2c517538, e5a7261a3); DEPLOY-FRESHNESS FINDING for the
  owner track, recorded with the sha, never a faked OK.

## Ribbon-height closure (X12 wo-ribbon-height, 2026-12-28)

The X11 audit's one gate finding is CLOSED: oosurface went 0/10 → **10/10
PASS**, fresh on the merged dist (server main
`5fa10f21543935fce65a7338cce2a123a12087a8`, X12-WIRE's box-model fix, measured
by X12-PROBE 2026-12-28T21:07:43Z). The drift was uniform — every tab measured
height [116, 142] (WO ribbon bottom 142px vs the 116px OO golden, +26px of
document space); the fix moved every tab's pair to **[116, 116]** with the
baselines held (coverage 100.0 on home/draw/layout/links/protect/view/plugins/
ai, 92.86 on ins/review — the declared 1 missing each; extra-live ceilings and
per-tab rows unchanged). The height was a GATE finding, never a ledger row:
the ledger comes out of X12 byte-stable (544 rows, L0 0 / L1 0 / L2 171 /
L3 151 / L4 222; build.py / coverage-check.py / test-no-parked.py /
stale-evidence.check.py all rc 0, `ledger.json` untouched — a loosened line or
a re-tier here is a defect, not a win).

- Register: `knowledge/RIBBON-HEIGHT.md` (the before/after register; the
  per-tab table is generated from the vendored verdicts, no hand-copied
  numbers).
- Artifacts: `census/ledger/ribbon-height/` — `verdict-<tab>.json` ×10,
  `capture-wo.json` (capturedAt = the freshness evidence),
  `ribbon-height-results.json` (passTabs 10 of 10, floor "10/10 — fresh PASS
  on the merged dist"), emitted by `census/ledger/ribbon-height/emit.py`.
- Gate: `gate/oosurface/height-floor.sh` (one capture + score-tab ×10, the
  scorer's own bar — finding fires only above OO bottom + 6px, diff.py:263;
  the landed state is the measured-good 116, not a tolerance-riding 122).
- Campaign plan (server repo):
  `server docs/superpowers/plans/2026-12-28-wo-ribbon-height-campaign.md`
  (owner track of `2026-12-24-completion-roadmap.md` §X12).

## The review lands — dispositions, clippy delta, before/after, what was NOT done (X18-LEDGER, 2026-12-29)

X16-AUDIT named the findings; the tune track (wo-review-tune, X17) acted; this
ledger closes the review: every X16-named dead-code name now carries
REMOVED / ACCEPTED / DEFERRED **with its reason**, the clippy delta is quoted
from a FRESH run, the before/after is measured, and what the track deliberately
did NOT do is named with the measurement that closed it. Regenerated artifacts:
`census/ledger/REVIEW.md` + `census/ledger/review-audit-results.json` (driver
`census/ledger/review-audit.py`, X18 edition) at server base 7a8858b35 (post
X17/X19/X23/X24); the pinned pre-tuning lists live in
`census/ledger/review-audit-x16-baseline.json` (extracted verbatim from the X16
merge — every disposition diffs against that pin, none re-tiered by hand).

- **Dispositions** (REVIEW.md §2 + `results.dispositions`): 307 dead `pub fn`s —
  0 REMOVED / 0 ACCEPTED / **307 DEFERRED**, each "still dead at this base by
  the same pinned callers scan; removal is per-name source surgery no task in
  this track owns — recorded, not quietly dropped"; **13 unused-dependency
  notices: 12 REMOVED / 1 ACCEPTED** — each verified against the CURRENT
  manifest state (5 ABSENT, 2 DEV-DEPS, 2 TARGET-GATED to wasm32, 3
  workspace-level ABSENT since 7403faa62, 1 kept: webhook-service `tokio`, the
  measured `cargo::unused_dependencies` false positive whose removal breaks the
  build); **6 unreachable core crates DEFERRED** (still unreachable by the same
  cargo-tree union — dissolving a crate is an owner-level act).
- **Clippy delta 33 -> 4** (REVIEW.md §3, FRESH
  `cargo clippy --workspace --all-targets`, log regenerated at
  `census/ledger/review-audit-logs/clippy-workspace.txt`): 0 code lints + 1
  unused-dep notice + 1 manifest summary line + 2 pdfium build-script stderr
  lines — every one ACCEPTed with its reason (the tokio false positive
  evidence quoted inline). The 33 → 0-code-lints story: fixed at 7403faa62,
  deps resolved by X17-DEPS 4440e3d39 (5 deleted, 2 moved to dev-deps, 2
  target-gated), triage record verbatim at
  `review-audit-logs/x17-lints-triage.md`.
- **Before/after, measured** (REVIEW.md §6a, from X17's committed artifacts —
  evidence copies under `census/ledger/review-audit-logs/`):
  - compression + first paint (X17-COMPRESS gate output, `x17-gate-paint.log`):
    wire **3,142,638 B = 38.4% of raw 8,181,796 B** (floor ≤ 45%), median to
    ready **100 ms** over 3 runs 99/100/195 (floor ≤ 450; roadmap medians raw
    648, runtime-gzip 1635 = the FORBIDDEN 2.5x regression, precompressed 246);
    the gate's earlier pre-fix pass measured median 161 ms, quoted for the
    record.
  - paint bench (`x17-paint-profile.md`, X16-BENCH baseline vs X17-PAINT
    re-run): pixels-dispatch 213,376 → 115,937 ns; imagedata-copy 196,107 →
    124,002 ns; full-paint/page 497,810 → 288,452 ns (2008 → 3466 fps);
    full-paint/document 8,287,051 → 7,137,486 ns (120 → 140 fps, 20-page
    repaint); page_xy-click 9 → 8 ns. No paint code was touched — the honest
    reading is "same within machine-load noise", and the profile's recorded
    FINDING is that the shell's paint has nothing to tune (0 shell-side
    allocs; the 3,562,172 B/page alloc is the app's `page_rgba` contract
    clone; the DOM half is putImageData-bound, ~182 µs/page browser floor).
- **The v1.0.0 note — what was deliberately NOT done** (REVIEW.md §6b, each
  with its measurement): **wasm-opt** (binaryen sweep best case 1.9% at -Oz —
  the "30% win" folklore REJECTED on evidence; no re-sweep owed, the build
  pipeline untouched); **runtime gzip / CompressionLayer** (measured 2.5x
  first-paint regression, FORBIDDEN — the wire win is PREcompressed staging);
  **hand-refactors** of the big files/fns (named in §4, split needs profile
  evidence, and the one profile taken showed nothing shell-side); **"for
  later" abstractions** (buffer-reusing `PagePixels::write_into` — 40 ns of a
  213 µs op; cached `get_context` — measured NEUTRAL; persistent ImageData +
  `view.set` — measured ~2x SLOWER: all REJECTED on measurement, none
  parked); the 307 dead fns + 6 unreachable crates (dispositioned, never
  quietly retired); brotli/bounded_json/auth-audit are sibling tracks' acts
  (X19/X23/X24), recorded but not claimed here.
- **Ledger guards green on the regenerated state**: `/usr/bin/python3
  census/ledger/build.py` rc 0 — **544 rows, L1 0, totals == scan** (the
  campaign's invariants gate), coverage-check / test-no-parked /
  stale-evidence all rc 0; the ledger diff is build.py's own freshness stamps
  only — no row re-tiered by hand. X16's "paint bench missing" floor finding
  is CLOSED (X16-BENCH built `core/crates/wo-editor-shell/benches/paint_bench.rs`,
  the tree's second bench; measured in §6a).

## Complete-gate re-emit (X15-REEMIT, 2026-12-29)

The terminal audit re-emitted on the merged HEAD, after BOTH tracks (owner
X12/X13/X14; review X16/X17/X18) — every gate re-measured fresh, every number
from an artifact. Machine register:
`census/ledger/complete-gate-results.json`; human register:
`census/ledger/COMPLETE-GATE.md`; walk logs:
`census/ledger/complete-gate-logs/x15-*.log`.

- Ledger: 544 rows, L0 0 / L1 0 / L2 171 / L3 151 / L4 222 — the L1=0 terminal
  condition HOLDS; guards build/coverage/no-parked/stale rc
  0/0/0/0 (re-run at emit time).
- ODT lane: keep-rate 57/94 (57 survives / 37 lost / 0 session-state) — X11's
  base (57/94) reproduced; the still-lost stay the named structural register
  (ODT-PLANE.md §4). census/census/census-odt-acts.json (fresh walk).
- Effect cohorts (proved/committed): sheet 89/89 · presentation 104/104 ·
  visio 31/31 · pdf 40/40 — 0 verdict-less, floors held, fresh runs through
  the LIVE docserver :8082 (census/ledger/complete-gate-logs/x15-effect-*.log).
- Ribbon: `GAPS 0 of 207 controls (ok 160) — full report: /tmp/x15-gaps.md` (rc 0); `gen-ribbon-spec: up to date (12 tabs, 56 groups, 217 controls)` (rc 0); fullframe match 97.2% (tolerance 40) (rc 0); ai-roundtrip ALL
  PASS (rc 0). CLOSURE: oosurface 10/10 fresh — X11's uniform +26px
  ribbon-height finding is closed by X12's box-model fix and re-proven on
  every tab (fresh pairs [116, 116]).
- word-dom: accept.sh --all ACCEPT --all: OK (22 flows) — **22/22** held;
  `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0`.
- Deploy: DEPLOY-APPSET OK (rc 0); parity-report TOTAL gaps=4 across 6
  editors, every gap NAMED (sheet-leptos Insert:cmd-insert-table (; presentation-leptos Home:cmd-format-painter (; visio-leptos View:cmd-toggle-editor-mode () — FINDING carried, word-dom's enforced
  line is gaps=0.
- Roundtrip: the X13 re-bake (28/28 committed) REPRODUCED on merged server
  main — fresh walks 28/28 survived (commands 27/27), level3=28 / 28/28 survived (commands 27/27), level3=28 on the LOCAL merged-HEAD docserver, no regressions; the
  default staging converter :8086 still loses legs on the same bytes (26/28 survived (commands 25/27), level3=26,
  X13-REGRESS-FINDINGS #1 reproduced) — ops follow-up recorded, never
  loosened.
- Depth walkers on merged HEAD: word PASS / sheet PASS / slide PASS / pdf PASS (the
  X14 bounded walkers) — X11's 0/4 word finding and slide+pdf TIMEOUT finding
  stay closed, re-measured fresh.
- PROD :8082/word/: PROD-ODT-OK; PROD-FLIP page.a3 / page.custom-margins /
  page.us-letter each PROD-FLIP-STALE fa1d3a44 — the deployed dist predates the
  X6 flip carriers (d2c517538, e5a7261a3) and prod has NOT been redeployed;
  X11's DEPLOY-FRESHNESS FINDING carried with the sha, never a faked OK.
- Re-emission ledger: no regressions vs X11; closures: oosurface.tenOfTen False→True.

## The security findings become ledger rows (X27-SECLEDGER, 2026-12-29)

THE GAP: the five X24 security findings had NO ledger row — measured
`jq '[.features[] | select(.feature|test("X24-F"))] | length'
census/ledger/ledger.json` = **0** over the 544-row ledger (and no
auth/wopi/security feature row at all). They were documented in the server
repo's `docs/auth-wopi-security-properties.md` (the X24-AUDIT artifact, 248
lines, sha256 2ec13678…) and pinned by 31 tests, but the ledger is the
artifact every audit re-emits and every verdict quotes — a finding that is
not in it disappears at the next re-tier.

Landed (the CM-PDF-VISIO/X7 house pattern — build.py merge + coverage-check
reconcile over a committed artifact):

- `census/ledger/security-properties.json` — the committed transcription of
  the source doc's five property classes: claim, verdict, pins (every
  pinning test name), findings with their closures, the level rule. The
  build refuses to write the tier without it, so a silent drop (the exact
  gap) fails loudly.
- build.py security-tier merge: **one row per PROPERTY CLASS** —
  `security.auth.required` (P1), `security.token.validation` (P2),
  `security.wopi.locks` (P3), `security.path.traversal` (P4),
  `security.identity.sessions` (P5). Verdicts: P1/P2/P4 **FINDING-closed**
  (F1/F2 closed by X26-AUTHGAPS server f29e9c33f/cbb39f1e2, F4/F5 by
  X25-TRAVERSAL), P3/P5 **HOLDS**, and X24-F3 named in P1's evidence as the
  recorded deliberate-public decision with its state-growth vector bounded
  (`MAX_WOPI_DOC_SESSIONS = 1024`, server cd75feb91) — recorded, never
  dropped. Floors: all five findings F1..F5 quotable from the rows'
  evidence, rows == 549 (544 + exactly the 5 security rows, no other row
  touched), L0/L1 still 0.
- The level rules, applied HONESTLY: every class lands **L2 security-acts**
  (the pins fail the crate if the property regresses — the security
  analogue of "acts"). NOT L3/L4: the ledger's L3 is the document
  round-trip and L4 the OO-output fidelity — neither applies to the auth
  surface; a CLOSED hole is a security property WITH its proof, not an L3
  feature. An OPEN hole (verdict `FINDING-open`) makes build.py AND
  coverage-check.py refuse — an open hole is not a feature at all; it must
  be closed with its pin flipped (the X25/X26 pattern) or recorded as a
  decision.
- coverage-check.py security reconcile: security-properties.json must carry
  exactly 5 classes; each class's row must exist, sit in the `security`
  cluster at L2, and quote the verdict, the doc section, EVERY pin and
  EVERY finding id — 9 new --self-test reconcile cases (row missing /
  open hole / lost finding / L3 drift / malformed / artifact missing /
  wrong class count), so a class that loses its row (it would DISAPPEAR
  from the artifact every audit re-emits) fails by name.

Measured on the landed state: ledger **549 rows** (L0 0 / L1 0 / L2 176 /
L3 151 / L4 222, totals == scan), x27-check green (5 security rows, 549
total), guards build / coverage-check / test-no-parked / stale-evidence all
rc 0.

## Every allow-list entry gets a probe — the time-limited-waiver rule (X29-PREMISE, 2026-12-29)

THE RULE (the allow-list rule, restated as a standing gate): an entry in ANY
`.cargo/audit.toml` `ignore` list is a **CONTROL, not a conclusion**. Every
waiver carries the advisory ID, the reason, a premise a future reader can
RE-RUN as a command, and — where a probe exists — a probe that FAILS when the
premise breaks. An allow **without** a re-runnable premise is a **TIME-LIMITED
waiver**: it must say so in its own comment, and it must not be able to expire
silently. The day someone adds the call an allow premised away, the waiver is
VOID — the probe below is what notices; nothing else in the tree does.

The probe: **`census/audit-allow-probes.sh`** (bash, self-contained, no deps).
It re-runs, verbatim, the grep each allow cites (probe rc: 0 holds / 1 broke /
2 cannot-start, named):

- **A1** — the harness extract-family allows (`RUSTSEC-2026-0369` / `-0367` /
  `-0368` / `-0429` / `-0548` in the harness `.cargo/audit.toml`, measured 6
  allow entries total via `grep -cE '^ +"RUSTSEC' .cargo/audit.toml`):
  `grep -rnE 'ZipArchive::extract|ZipStreamReader::extract|zip::read'
  conformance/src conformance/tests conformance-docx/src sheet-oracle
  --include='*.rs'` must return nothing.
- **A2** — the harness read-path allow (`RUSTSEC-2026-0545`, AES-auth; the
  fixtures are write-only `zip::ZipWriter`): `grep -rnE 'ZipArchive|
  by_name\(|by_index\('` over the same dirs must return nothing.
- **S1** — the **server's** `.cargo/audit.toml` extract-family allows (the
  X23 audit: `RUSTSEC-2026-0367/-0368/-0369/-0429/-0548`, the same family the
  X28 disposition calls "grep-verified, no-extract premise"): the
  `ZipArchive::extract|ZipStreamReader::extract` grep against the server tree
  (`$WO_SERVER_DIR`, `../server`, or CI's `$GITHUB_WORKSPACE/server`,
  conformance.yml:97) must return nothing.

**Every probe carries a NEGATIVE test** (`NEG-A1` / `NEG-A2` / `NEG-S1`): the
probe is re-run against a **scratch copy** of the scanned tree with a
deliberately added `extract()`/read call and **must fail there** — a probe
that cannot fail is not a probe. Measured on the landed state (the run log):
`bash census/audit-allow-probes.sh` → rc 0, `A1 pass` (grep clean, 0 hits),
`A2 pass` (grep clean, 0 hits), `S1: FINDING-recorded` (see below), **3/3
negative tests caught the injected call** (scratch trees under mktemp,
deleted on exit). Strict mode `X29_REQUIRE_SERVER=1` without a server checkout
exits 2, named (the cannot-start rule).

**FINDING X29-F1 (recorded, never skipped):** at landing time the server
checkout is NOT present in this workspace (measured: `ls ../server` → "No such
file or directory"; CI materializes it at `$GITHUB_WORKSPACE/server`) — so S1
cannot be re-run in THIS checkout. The probe reports the named finding on
stderr and stays green on the premises it CAN see (A1/A2 + the negatives);
where the server tree exists it runs S1 for real. Until an S1 run on a server
checkout re-verifies the premise, the server's five extract-family allows
remain **TIME-LIMITED waivers** by the rule above — the premise was
hand-verified 2026-12-29 across wo-docx-renderer, wo-epub and wo-docserver,
but a hand verification is not a probe.

Wiring: the probe is census-resident, so any audit leg re-runs it with
`bash census/audit-allow-probes.sh`. The X28 probe
`scripts/audit-premises.sh` (P1/P2/P3) stays wired into
`scripts/dev-check.sh` [4/4] for the harness tree. Follow-up (outside this
task's `census/` + `knowledge/` scope): add the census probe to dev-check's
audit leg too, and to the CI job that checks out the server.
