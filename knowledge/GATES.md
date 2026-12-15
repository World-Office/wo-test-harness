# GATES — the parity contract, in one page

The exact commands and vocabulary a gate runs. Run these on merged HEAD, not
on your worktree alone — merged-state scoring is the only claim that counts.

## Command strings (copy-paste, from repo root server-leptos-port)

```sh
# 1. Command dispatch density (the "gaps" gate)
cd apps/web/apps/ribbon-leptos && bash gate/gaps.sh
#    expect: GAPS 0 of 214 controls (ok 157, err 19, DEAD 0)
#    full report lands in /tmp/wo-gaps.md  (env WO_GAPS_OUT/WO_GAPS_LOG override)

# 2. Generated ribbon spec is authoritative + up to date
node tools/gen-ribbon-spec.mjs --check
#    expect: "up to date (12 tabs, 56 groups, 205 controls)"

# 3. Surface parity vs OO — one log per tab, all must PASS
#    (gate/oosurface/parity.sh per tab; score-tab.sh OO vs WO)
for tab in home ins draw layout links review protect view plugins ai; do
  bash apps/web/apps/ribbon-leptos/gate/oosurface/score-tab.sh "$tab"
done
#    PASS = coverage reports, 0 findings; 8 tabs at 100%, ins/review 93%
#    (1 missing each — declared, in-spec), height [116, 108]

# 4. Fullframe pixel parity (perceptual leg, L3)
bash apps/web/apps/ribbon-leptos/gate/oosurface/fullframe.sh --min 90
#    expect: OO 827x1064 == WO 827x1064 · sampled pixel match ≥ 90

# 5. AI round-trip
bash apps/web/apps/ribbon-leptos/gate/ai-roundtrip.sh   # expect: ALL PASS
#    wired leg lands markdown; unwired leg stays honest, does not mutate doc.

# 6. Rust unit/integration tests
cargo test --workspace 2>&1 | tail          # plus, ribbon crate is NOT a root
( cd apps/web/apps/ribbon-leptos && cargo test --lib )   # workspace member — cd in!
```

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
