# RELEASE-DRYRUN — the release checklist walked, verdict per item, and the tag NOT cut (X32)

Campaign: wo-release-dryrun · task X32-DRYRUN · walked 2026-12-29 (all 38 legs re-measured fresh on this date).
Machine-readable artifact: `census/ledger/release-dryrun-results.json` · raw deciding logs: `census/ledger/release-dryrun-logs/` (53 files: one .log + .rc per leg).

**This is a dry run.** It measures readiness; it does not exercise the gate. Zero tags created,
zero pushes, zero publishes, zero deploys, zero container recreates (asserted from the commit's
file list and message, and from `git tag -l 'v*'` = 0 on the server tree). The v1.0.0 tag stays
the owner's human gate (X15's rule, and the checklist's own READ FIRST paragraph).

## Verdict summary

**38 items: 27 PASS · 1 FAIL · 10 NOT-APPLICABLE.** The one FAIL is a named, honest,
previously-recorded gap — a FINDING for the owner, never fixed or loosened in a dry run. The
10 NOT-APPLICABLEs are the human/publish/owner-credential items the checklist itself reserves
to the release owner, each with the reason and the probe that decided applicability.

## What was walked

The checklist is `release-checklist.md` in the wo-server tree
(`/home/weiss/git/World-Office/server`, `main` @ `211d11920`, `git status --porcelain` = empty
before AND after the walk — the dry run left the tree clean), last touched by commit `47bd6e688`
(X31-ROLLBACK's rollback section).

MEASURED 2026-12-29: the checklist carries **38 checkbox items**, not the 32 the pre-X31
measurement recorded — X31-ROLLBACK added section 5 (rollback) with 6 more. All 38 are walked;
nothing is skipped (THE NO-SKIP RULE). The original 32 are items S1.01–S4.32 below; S5.33–S5.38
are the X31 additions.

The server tree is on `main`, not the checklist's named release branch `leptos-port`;
`origin/leptos-port` (`20a439d55`) is an ancestor of `main` (`git merge-base --is-ancestor` rc 0)
— the dry run walks the CURRENT merged tree, and the release-commit choice stays with the owner
(S3.25).

## The 38 items, verdict + deciding command

### Section 1 — Test matrix (18 items: 17 PASS, 1 FAIL)

| id | checklist item | verdict | deciding command (as run) → observed |
|----|----------------|---------|--------------------------------------|
| S1.01 | `cargo test -p wo-renderer-wasm` | PASS | `cargo test -p wo-renderer-wasm --locked` → rc 0 in 96 s, `test result: ok. 6 passed; 0 failed` |
| S1.02 | `cargo test -p wo-ooxml` | PASS | `cargo test -p wo-ooxml --locked` → rc 0 in 67 s, 0 failed |
| S1.03 | `cargo test -p wo-ooxml-ops` | PASS | `cargo test -p wo-ooxml-ops --locked` → rc 0 in 14 s, 0 failed |
| S1.04 | `cargo test -p wo-x2t` | PASS | `cargo test -p wo-x2t --locked` (a workspace member per `cargo metadata --locked`; the checklist's standalone note is outdated) → rc 0 in 36 s, `511 passed; 0 failed; 1 ignored` |
| S1.05 | `cargo test --workspace` | PASS | `cargo test --workspace --locked` → rc 0 in 240 s, every suite `ok`, 0 failed |
| S1.06 | `(cd apps/web/apps/ribbon-leptos && cargo test --lib)` | PASS | `cargo test --lib --locked` → rc 0, `test result: ok. 399 passed; 0 failed` — the R2 anchor green |
| S1.07 | `(cd apps/web/apps/sheet-leptos && cargo test)` | PASS | `cargo test --locked` → rc 0, 0 failed |
| S1.08 | `(cd apps/web/apps/presentation-leptos && cargo test)` | PASS | `cargo test --locked` → rc 0, 0 failed |
| S1.09 | `(cd apps/web/apps/visio-leptos && cargo test)` | PASS | `cargo test --locked` → rc 0, 0 failed |
| S1.10 | `(cd apps/web/apps/pdf-leptos && cargo test)` | PASS | `cargo test --locked` → rc 0, 0 failed |
| S1.11 | `bash tests/parity/parity-report.sh` → `TOTAL gaps=0` | **FAIL** | `bash tests/parity/parity-report.sh` → **rc 1 in 187 s, `TOTAL gaps=4 across 6 editors`** — every gap NAMED: sheet-leptos `Insert:cmd-insert-table` («insertTable — not wired yet — the worksheet-table object lay»); presentation-leptos `Home:cmd-format-painter` + `Insert:cmd-insert-icons`; visio-leptos `View:cmd-toggle-editor-mode`. The same four NAMED honest refusals X11/X15 recorded — reproduced fresh on merged main. ribbon-leptos gaps=0 (controls=207, err=1, dead=0), word-dom gaps=0 (35/35), pdf gaps=0 |
| S1.12 | `bash tests/parity/roadmap-finish-report.sh` → `FINISH gaps=0` | PASS | same script → rc 0 in 345 s, `FINISH gaps=0` (E1–E4, M1/M2, R1/R2 all PASS). NOTE: the script is bound to the `server-leptos-port` checkout (detached @ `99c1fdaa6`), where its R1 line quotes `TOTAL gaps=0` — see FINDING 3 |
| S1.13 | `bash apps/web/apps/ribbon-leptos/gate/docroundtrip.sh` | PASS | same script → rc 0 in 16 s: `ROUND-TRIP PERSISTED` — saved docx DIFFERS from pre-edit (1162 B → 1460 B), no page errors (the docserver ran as a process on a free port with temp staging — no container) |
| S1.14 | `bash scripts/build-editor-wasm.sh word /tmp/rel-check` | PASS | `bash scripts/build-editor-wasm.sh ribbon-leptos /tmp/rel-check/word` → rc 0 in 320 s, index.html + `*_bg.wasm` staged |
| S1.15 | `... sheet /tmp/rel-check` | PASS | → rc 0 in 78 s |
| S1.16 | `... presentation /tmp/rel-check` | PASS | → rc 0 in 104 s |
| S1.17 | `... visio /tmp/rel-check` | PASS | → rc 0 in 52 s |
| S1.18 | `... pdf /tmp/rel-check` | PASS | → rc 0 in 53 s |

### Section 2 — Typecheck / build (6 items: 6 PASS)

| id | checklist item | verdict | deciding command (as run) → observed |
|----|----------------|---------|--------------------------------------|
| S2.19 | `pnpm install` (fresh lockfile install) | PASS | `corepack pnpm install --frozen-lockfile` (pnpm 10.4.1 per `packageManager`; frozen = the CI-parity form, never rewrites the lock) → rc 0, `Done in 10.5s using pnpm v10.4.1` |
| S2.20 | `pnpm typecheck` | PASS | `pnpm typecheck` (root `package.json`: `turbo run typecheck`) → rc 0 in 61 s, 14 packages in scope |
| S2.21 | `cargo build --workspace --release` | PASS | `cargo build --workspace --release --locked` → rc 0 in 301 s, compiles clean |
| S2.22 | `cargo build -p wo-docserver --release` | PASS | `cargo build -p wo-docserver --release --locked` → rc 0 in 122 s |
| S2.23 | `CHANGELOG.md` + `release-checklist.md` committed on the release branch | PASS | `git status --porcelain -- CHANGELOG.md release-checklist.md` (empty — neither locally modified) + `git log -1 --format=%h -- CHANGELOG.md release-checklist.md` → `47bd6e688` |
| S2.24 | clean diff; `Cargo.lock` committed; `--locked` builds pass | PASS | `git status --porcelain | wc -l` → 0; `git ls-files --error-unmatch Cargo.lock` → tracked rc 0; the `--locked` build is S2.21's leg (rc 0). The tree was still clean after ALL 38 legs |

### Section 3 — Tag — MANUAL, human (4 items: 4 NOT-APPLICABLE)

| id | checklist item | verdict | probe + reason |
|----|----------------|---------|----------------|
| S3.25 | HUMAN: confirm the branch tip is the reviewed release commit | NOT-APPLICABLE | `git log -1` → tip `211d11920` on main, clean; `origin/leptos-port 20a439d55` IS an ancestor. Reason: the "reviewed release commit" call is the owner's human judgment — the dry run only measures the tip and the branch relation |
| S3.26 | HUMAN: `git tag -a v1.0.0 -m "World Office v1.0.0" <release-commit>` | NOT-APPLICABLE | `git tag -l 'v*'` → **0 tags (measured)**. Reason: creating the tag is a human/publish action, explicitly out of scope for any task or campaign (checklist READ FIRST; THE PRODUCTION RULE); the probe proves the gate was NOT exercised |
| S3.27 | HUMAN: `git push origin v1.0.0` | NOT-APPLICABLE | zero `v*` tags exist to push (measured). Reason: a push publishes the release; the gate stays the owner's |
| S3.28 | Watch the Actions run | NOT-APPLICABLE | `ls .github/workflows/release.yml` → present (jobs `build-core` / `build-web` / `create-release` measured in the YAML); it fires only on a `v*` push — which never happened. Reason: requires S3.27 plus GitHub Actions access |

### Section 4 — Publish — MANUAL, human (4 items: 4 NOT-APPLICABLE)

| id | checklist item | verdict | probe + reason |
|----|----------------|---------|----------------|
| S4.29 | HUMAN: build desktop packages (`.deb` / AppImage) | NOT-APPLICABLE | `grep -ic 'deb|appimage' .github/workflows/release.yml` → **0** (jobs measured: build-core, build-web, create-release). Reason: no automated packaging job exists — the checklist itself names it a local/packager step; the dry run ships no packages |
| S4.30 | HUMAN: smoke the packaged build | NOT-APPLICABLE | rides S4.29 — no package exists to smoke |
| S4.31 | HUMAN: publish/sign the `.deb` + AppImage and announce | NOT-APPLICABLE | owner credential + publish action; never performed in a dry run |
| S4.32 | HUMAN: verify the deployed docserver reports version 1.0.0 | NOT-APPLICABLE | no v1.0.0 exists to verify (0 `v*` tags). Measured prod, READ-ONLY: all six `build-info.json` → `{"sha":"fa1d3a44","builtAt":"2026-12-26"}` (word/sheet/slide/diagram/pdf/word-dom); `/health` → `ok`; **`/api/version` → 404** — the endpoint the checklist names does not exist on the deployed docserver |

### Section 5 — Rollback (X31-ROLLBACK's section; 6 items: 4 PASS, 2 NOT-APPLICABLE)

| id | checklist item | verdict | deciding command (as run) → observed |
|----|----------------|---------|--------------------------------------|
| S5.33 | Dry-run first | PASS | `bash scripts/rollback-legion.sh --dry-run` → rc 0 in 978 ms; prints every step, mutates nothing, and honestly previews the refusal: no history before `editor-ui-fa1d3a44`, no `--to` → a live run would REFUSE |
| S5.34 | `--list` | PASS | same script → rc 0 in 950 ms: serving now `editor-ui-fa1d3a44` (`~/editor-ui-latest` symlink), history: nothing on record, 10 candidate bundles by mtime |
| S5.35 | Roll back (real run — VPN/legion only) | NOT-APPLICABLE | probe: the `--dry-run` above. Reason: a real rollback restarts the prod docserver — a dry run never exercises the gate (THE PRODUCTION RULE); and the measured precondition is that the refusal path is armed (no history, no `--to`), so nothing could roll back even if run |
| S5.36 | Expected duration (~1 ms flip; sub-second mechanism; ~10 s restart; under a minute + poll) | PASS | `date +%s%N` around the fresh `--test` → **1094 ms** total; PROOF 2 quotes the full flip+restart+verify at **199 ms** against the stubbed sandbox — the mechanism cost reproduces sub-second. The ~10 s prod restart stays the number `scripts/deploy-legion.sh` recorded — NOT re-measured (that would restart prod) |
| S5.37 | Verification step — the old bundle SERVING again | NOT-APPLICABLE | probes: `curl http://192.168.42.42:8082/<app>/build-info.json` ×6 + `/health` (read-only). Reason: no rollback was performed, so there is no previous sha to prove; the measured precondition is recorded: all six editors serve `fa1d3a44` (2026-12-26), `/health` → `ok` |
| S5.38 | Mechanism proof without touching production | PASS | `bash scripts/rollback-legion.sh --test` → rc 0 in 1094 ms: refusal, flip, the exact `docker compose restart docserver` argv, `--to`, missing-target refusal, auto-restore on failed verification — all PROVEN; the live symlink and all containers untouched |

## FINDINGS (what the rehearsal actually surfaced)

1. **The ONE FAIL — S1.11, parity `TOTAL gaps=4`.** The checklist's own floor for the release
   is `TOTAL gaps=0`; the current merged tree measures 4 — all four NAMED honest refusals
   (insertTable / formatPainter / insertIcon / toggleEditorMode), the same four ROADMAP-VERDICT
   §3 item 2 already puts in front of the owner. The dry run does not fix, hide, or re-tier
   them: **an all-green checklist on this tree would have been fiction.**
2. **The checklist grew 32 → 38.** X31-ROLLBACK's section 5 landed after the 32-item
   measurement. Both counts are recorded; all 38 are walked. An artifact that silently walked
   only 32 would have quietly retired 6 items (THE NO-SKIP RULE forbids exactly that).
3. **The two parity verdicts diverge by tree.** S1.11 FAILs on server `main` (`211d11920`,
   gaps=4) while S1.12's finish gate PASSes with `TOTAL gaps=0` — because
   `roadmap-finish-report.sh` is hard-bound to the `server-leptos-port` checkout (detached @
   `99c1fdaa6`). The checklist's named release branch and the merged tree have diverged in
   exactly the place the release floor lives; the owner reconciles this at S3.25 (which commit
   is the release commit), and the divergence is now measured, not anecdotal.
4. **`/api/version` does not exist on prod** (HTTP 404, measured). The checklist's own
   suggested version probe (S4.32) has nothing to hit; the working equivalent measured today is
   `<app>/build-info.json` (sha + builtAt) plus root `/health` → `ok`. A pre-tag follow-up for
   the owner: ship a version endpoint or re-word the checklist.
5. **The rollback refusal path is armed and honest.** No deploy history exists yet
   (`~/.editor-ui-history` empty for `fa1d3a44`): a live rollback REFUSES without `--to`
   (measured, rc as designed). The first post-fix deploy writes the history; until then the way
   back is `--to <sha7>` — exactly as the checklist section records.
6. **Dry-run harness notes** (recorded so the next rehearsal doesn't rediscover them — none are
   release blockers): the campaign sandbox HOME has an empty cargo registry and no
   `wasm32-unknown-unknown` target, so the legs ran with `CARGO_HOME=/home/weiss/.cargo` +
   `RUSTUP_HOME=/home/weiss/.rustup`; pnpm came from corepack (`packageManager: pnpm@10.4.1`)
   with a shim dir on PATH for turbo and the real home's warm store; playwright browsers came
   from `/home/weiss/.cache/ms-playwright` (parity-report sets the fallback itself,
   docroundtrip needs `PLAYWRIGHT_BROWSERS_PATH` exported). First-stage failures caused by
   those environment gaps were re-run with the corrected env and the re-run's rc is what the
   artifact records.

## What happens next (owner decisions, not campaign work)

Sections 1–2 are the CI/agent-checkable half: 24/24 measured, 23 PASS, the single S1.11 FAIL
being the already-known four honest refusals that ROADMAP-VERDICT §3 item 2 puts in front of
the owner (ship v1.0.0 with named refusals, or scope a wiring campaign first). Sections 3–4
are the owner's runbook and were measured NOT-APPLICABLE with the gate unexercised. Section 5
proved the way back exists and refuses loudly when it has nothing to roll back to.

The v1.0.0 tag remains a human gate. This rehearsal does not cut it, push it, publish it, or
recreate anything — it records that the checklist is walkable end to end, exactly one red item
stands between the tree and the tag, and that item is already named in front of the owner.
