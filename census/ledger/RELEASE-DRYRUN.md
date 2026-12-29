# RELEASE-DRYRUN — the release checklist walked, verdict per item, and the tag NOT cut (X32)

Campaign: wo-release-dryrun · task X32-DRYRUN · dry run started 2026-12-29.
Machine-readable artifact: `census/ledger/release-dryrun-results.json` · raw deciding logs:
`census/ledger/release-dryrun-logs/`.

**This is a dry run.** It measures readiness; it does not exercise the gate. Zero tags were
created, zero pushes, zero publishes, zero deploys, zero container recreates. The v1.0.0 tag
stays the owner's human gate (X15's rule, and the checklist's own READ FIRST paragraph).

## What was walked

The checklist is `release-checklist.md` in the wo-server tree
(`/home/weiss/git/World-Office/server`, `main` @ `211d11920`, `git status --porcelain` = empty),
last touched by commit `47bd6e688` (X31-ROLLBACK's rollback section).

MEASURED 2026-12-29: the checklist carries **38 checkbox items**, not the 32 the pre-X31
measurement recorded — X31-ROLLBACK added section 5 (rollback) with 6 more. All 38 are walked;
nothing is skipped (THE NO-SKIP RULE). The original 32 are items S1.01–S4.32 below; S5.33–S5.38
are the X31 additions.

The server tree is on `main`, not the checklist's named release branch `leptos-port`;
`origin/leptos-port` (`20a439d55`) is an ancestor of `main` (`git merge-base --is-ancestor` rc 0)
— the dry run walks the CURRENT merged tree, and the release-commit choice stays with the owner
(S3.25).

## Verdict vocabulary

- **PASS** — the deciding command was run against the tree and met the item's expectation.
- **FAIL** — the deciding command was run and did not meet the expectation. A FAIL is a FINDING:
  recorded, never fixed in a dry run, never loosened.
- **NOT-APPLICABLE** — the item cannot be decided from this tree (human gate, prod/owner
  credential, or a precondition that has not fired). Always carries the reason and the probe
  that decided applicability. Never a guessed PASS.

## The 38 items

| id | checklist item | verdict | deciding command (as run) |
|----|----------------|---------|---------------------------|
| S1.01 | `cargo test -p wo-renderer-wasm` | PASS (rc 0, 96 s) | `cargo test -p wo-renderer-wasm --locked` in the server tree |
| S1.02 | `cargo test -p wo-ooxml` | MEASURING | same `-p` form, `--locked` |
| S1.03 | `cargo test -p wo-ooxml-ops` | MEASURING | same `-p` form, `--locked` |
| S1.04 | `cargo test -p wo-x2t` | MEASURING | `-p` form if a workspace member (checked via `cargo metadata --locked`), else standalone `(cd core/crates/wo-x2t && cargo test)` |
| S1.05 | `cargo test --workspace` | MEASURING | `cargo test --workspace --locked` |
| S1.06 | `(cd apps/web/apps/ribbon-leptos && cargo test --lib)` | PASS (rc 0) | `cargo test --lib --locked` in the app crate — `test result: ok. 399 passed; 0 failed` (the R2 anchor) |
| S1.07 | `(cd apps/web/apps/sheet-leptos && cargo test)` | MEASURING | `cargo test --locked` in the app crate |
| S1.08 | `(cd apps/web/apps/presentation-leptos && cargo test)` | MEASURING | same |
| S1.09 | `(cd apps/web/apps/visio-leptos && cargo test)` | MEASURING | same |
| S1.10 | `(cd apps/web/apps/pdf-leptos && cargo test)` | MEASURING | same |
| S1.11 | `bash tests/parity/parity-report.sh` → `TOTAL gaps=0` | MEASURING | the script as-is (drives a real browser per editor; static serve, no docserver) |
| S1.12 | `bash tests/parity/roadmap-finish-report.sh` → `FINISH gaps=0` | MEASURING | the script as-is (note: it is bound to the `server-leptos-port` checkout, not this tree) |
| S1.13 | `bash apps/web/apps/ribbon-leptos/gate/docroundtrip.sh` | MEASURING | the script as-is (builds dist + docserver binary, runs on a free port — a process, not a container) |
| S1.14 | `bash scripts/build-editor-wasm.sh word /tmp/rel-check` | MEASURING | `bash scripts/build-editor-wasm.sh ribbon-leptos /tmp/rel-check/word` |
| S1.15 | `... sheet /tmp/rel-check` | MEASURING | `bash scripts/build-editor-wasm.sh sheet-leptos /tmp/rel-check/sheet` |
| S1.16 | `... presentation /tmp/rel-check` | MEASURING | `bash scripts/build-editor-wasm.sh presentation-leptos /tmp/rel-check/presentation` |
| S1.17 | `... visio /tmp/rel-check` | MEASURING | `bash scripts/build-editor-wasm.sh visio-leptos /tmp/rel-check/visio` |
| S1.18 | `... pdf /tmp/rel-check` | MEASURING | `bash scripts/build-editor-wasm.sh pdf-leptos /tmp/rel-check/pdf` |
| S2.19 | `pnpm install` (fresh lockfile install) | MEASURING | `corepack pnpm install --frozen-lockfile` (pnpm 10.4.1 per `packageManager`; frozen = CI parity, never rewrites the lock) |
| S2.20 | `pnpm typecheck` | MEASURING | `corepack pnpm typecheck` (root `package.json` `"typecheck": "turbo run typecheck"`) |
| S2.21 | `cargo build --workspace --release` | MEASURING | `cargo build --workspace --release --locked` |
| S2.22 | `cargo build -p wo-docserver --release` | MEASURING | `cargo build -p wo-docserver --release --locked` |
| S2.23 | `CHANGELOG.md` + `release-checklist.md` committed on the release branch | PASS | `git status --porcelain -- CHANGELOG.md release-checklist.md` (empty) + `git log -1 --format=%h -- CHANGELOG.md release-checklist.md` → `47bd6e688` |
| S2.24 | clean diff; `Cargo.lock` committed; `--locked` builds pass | MEASURING (half decided) | `git status --porcelain` → empty; `Cargo.lock` tracked; the `--locked` half rides S2.21's rc |
| S3.25 | HUMAN: confirm the branch tip is the reviewed release commit | NOT-APPLICABLE | `git log -1` on the tree (tip `211d11920`, clean; `origin/leptos-port` `20a439d55` an ancestor) — the "reviewed release commit" call is the owner's |
| S3.26 | HUMAN: `git tag -a v1.0.0 -m "World Office v1.0.0" <release-commit>` | NOT-APPLICABLE | `git tag -l 'v*'` → **0 tags** (measured; the gate was NOT exercised) |
| S3.27 | HUMAN: `git push origin v1.0.0` | NOT-APPLICABLE | zero `v*` tags exist to push; a push publishes — out of a dry run's scope by the checklist's own READ FIRST |
| S3.28 | Watch the Actions run | NOT-APPLICABLE | fires only on a `v*` push (S3.27 never performed); `.github/workflows/release.yml` measured present (jobs: `build-core`, `build-web`, `create-release`) |
| S4.29 | HUMAN: build desktop packages (`.deb`/AppImage) | NOT-APPLICABLE | `grep -ic "deb\|appimage" .github/workflows/release.yml` → 0 — no automated packaging job exists; maintainer/local step |
| S4.30 | HUMAN: smoke the packaged build | NOT-APPLICABLE | no package exists to smoke (rides S4.29) |
| S4.31 | HUMAN: publish/sign `.deb` + AppImage + announce | NOT-APPLICABLE | owner credential + publish action — never performed in a dry run |
| S4.32 | HUMAN: verify the deployed docserver reports version 1.0.0 | NOT-APPLICABLE | no v1.0.0 exists to verify. Measured prod (read-only): `/word/build-info.json` → `{"sha":"fa1d3a44","builtAt":"2026-12-26"}` on all six editors; `/health` → `ok`; `/api/version` → **404** (the endpoint the checklist names does not exist on the deployed docserver) |
| S5.33 | Rollback dry-run first | PASS (rc 0, 978 ms) | `bash scripts/rollback-legion.sh --dry-run` — prints every step, mutates nothing, and honestly previews the refusal: no history yet, a live run would REFUSE without `--to` |
| S5.34 | `bash scripts/rollback-legion.sh --list` | PASS (rc 0, 950 ms) | same script — serving now `editor-ui-fa1d3a44`; history: nothing on record; 10 candidate bundles by mtime |
| S5.35 | Roll back (real run — VPN/legion only) | NOT-APPLICABLE | restarts the prod docserver — a dry run never exercises the gate (THE PRODUCTION RULE); measured precondition: the refusal path is armed (no history, no `--to`), so nothing could roll back even if run |
| S5.36 | Expected duration (~1 ms flip; sub-second mechanism; ~10 s restart; budget under a minute + poll) | PASS | `date +%s%N` around the fresh `--test` run: **1094 ms** total, **199 ms** full flip+restart+verify against the stubbed sandbox (PROOF 2) — the mechanism cost reproduces sub-second; the ~10 s prod restart stays the number `scripts/deploy-legion.sh` recorded (not re-measured — that would restart prod) |
| S5.37 | Verification step — the old bundle SERVING again (curl per editor + health) | NOT-APPLICABLE | no rollback was performed, so there is no "previous sha" to prove; measured precondition (read-only curls): all six `build-info.json` report `fa1d3a44`, `/health` → `ok` |
| S5.38 | Mechanism proof without touching production | PASS (rc 0, 1094 ms) | `bash scripts/rollback-legion.sh --test` — sandbox self-test: refusal, flip, exact `docker compose restart docserver` argv, `--to`, missing-target refusal, auto-restore — all PROVEN; live symlink and containers untouched |

## Findings so far (the dry run's honest record; a red gate is a FINDING, never fixed here)

1. **The checklist grew 32 → 38** — X31-ROLLBACK's section 5 landed after the 32-item
   measurement. Both counts are recorded; all 38 are walked. An artifact that silently walked
   only 32 would have quietly retired 6 items (THE NO-SKIP RULE forbids exactly that).
2. **The release branch question** — the checklist's precondition is a clean checkout of
   `leptos-port`; the server tree is on `main` (clean), and `main` is ahead of
   `origin/leptos-port` (`20a439d55`) by the merged campaign work. The owner picks the release
   commit (S3.25); this is named, not guessed.
3. **`/api/version` does not exist on prod** (HTTP 404, measured) — the checklist's own
   suggested version probe (S4.32) has no endpoint to hit; the working equivalent measured today
   is `<app>/build-info.json` (sha + builtAt) and root `/health` → `ok`.
4. **The rollback refusal path is armed and honest** — no deploy history exists yet
   (`~/.editor-ui-history` empty for `fa1d3a44`), so a live rollback REFUSES without `--to`
   (measured via `--dry-run`, rc 0). The first post-fix deploy writes the history; until then the
   way back is `--to <sha>` — exactly as the checklist section records.

## What this file is not

It is not a release. The machine artifact (`release-dryrun-results.json`) carries the per-item
verdicts, expected vs observed, the deciding command, the evidence log, and the timing for all
38 items. Final section verdicts land in this file when the last measuring leg completes.
