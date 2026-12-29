#!/usr/bin/env bash
# ci-gate.sh — the shared CI gate (X21-CIGATE). One command, three legs, named
# failures:
#   1. FMT    cargo fmt --all --check
#   2. CLIPPY cargo clippy --workspace --all-targets -- -D warnings  (CI-EXACT)
#   3. CI     gh run list --workflow ci.yml --limit 1 -> conclusion == success
#
# WHY: the red-CI incident (2026-12-28). GitHub CI was RED for the whole
# X1-X11 block because no af gate ran fmt or clippy; every gate ran
# `cargo test --lib`, which passes on unformatted, lint-broken code. The hand
# fix rewrote 242 files with fmt alone and CI only went green at run
# 52382879184. See knowledge/GATES.md ("The shared CI gate").
#
# usage: bash census/ledger/ci-gate.sh [/path/to/server-repo]
#   env: SERVER_REPO (fallback path), CI_GATE_WAIT_SECS (default 180 — how
#   long leg CI waits for an in-flight head run before judging the newest
#   COMPLETED run instead; a still-running run is not a conclusion and is
#   never treated as green).
set -u

SERVER="${1:-${SERVER_REPO:-/home/weiss/git/World-Office/server}}"
WAIT_SECS="${CI_GATE_WAIT_SECS:-180}"
POLL_SECS=20

# fail <LEG> <reason> — a gate failure must be NAMED.
fail () {
  echo "CI-GATE: FAIL leg=$1 — $2"
  exit 1
}

if [ ! -d "$SERVER" ]; then
  fail REPO "server repo not found: $SERVER (pass it as arg 1 or \$SERVER_REPO)"
fi
if [ ! -f "$SERVER/Cargo.toml" ]; then
  fail REPO "no Cargo.toml under $SERVER — not the server workspace"
fi
for tool in cargo gh; do
  if ! command -v "$tool" > /dev/null 2>&1; then
    fail TOOLING "'$tool' not on PATH — export PATH=\"\$HOME/.cargo/bin:\$HOME/.rustup/bin:\$PATH\""
  fi
done

# --- leg 1: FMT -----------------------------------------------------------
if ! (cd "$SERVER" && cargo fmt --all --check); then
  fail FMT "cargo fmt --all --check is dirty in $SERVER — run 'cargo fmt --all' (this is the leg that was missing during the red-CI incident)"
fi
echo "CI-GATE: leg FMT ok"

# --- leg 2: CLIPPY (CI-EXACT) ---------------------------------------------
# CI runs dtolnay/rust-toolchain@nightly — a floating, NEWER nightly than the
# local pinned one, so locally-clean does NOT prove CI-clean. This is the
# exact CI command, verbatim.
if ! (cd "$SERVER" && cargo clippy --workspace --all-targets -- -D warnings); then
  fail CLIPPY "cargo clippy --workspace --all-targets -- -D warnings is red in $SERVER (CI-EXACT command — fix it here, CI will fail the same way)"
fi
echo "CI-GATE: leg CLIPPY ok"

# --- leg 3: the CI conclusion ---------------------------------------------
run_line="$(cd "$SERVER" && gh run list --workflow ci.yml --limit 1 --json databaseId,status,conclusion --template '{{range .}}{{.databaseId}} {{.status}} {{.conclusion}}{{"\n"}}{{end}}' 2>/dev/null)" \
  || fail CI "gh run list --workflow ci.yml failed — gh not authenticated? (gh auth login)"
if [ -z "$run_line" ]; then
  fail CI "no ci.yml runs found on $SERVER — workflow name changed?"
fi
# bash read, not awk: awk would re-format the id; and gh 2.108 --template
# itself prints int64 ids in scientific notation (5.2423750782e+10), so
# fix_id restores the exact integer via printf %.0f (exact below 2^53).
fix_id () {
  case "$1" in
    *e*|*E*) printf '%.0f' "$1" ;;
    *) echo "$1" ;;
  esac
}
read -r run_id run_status run_concl <<EOF2
$run_line
EOF2
run_id="$(fix_id "$run_id")"

deadline=$(( $(date +%s) + WAIT_SECS ))
while [ "$run_status" != "completed" ]; do
  if [ "$(date +%s)" -ge "$deadline" ]; then
    break
  fi
  echo "CI-GATE: ci run $run_id is $run_status — waiting ${POLL_SECS}s for the conclusion (CI_GATE_WAIT_SECS=$WAIT_SECS)"
  sleep "$POLL_SECS"
  run_line="$(cd "$SERVER" && gh run list --workflow ci.yml --limit 1 --json databaseId,status,conclusion --template '{{range .}}{{.databaseId}} {{.status}} {{.conclusion}}{{"\n"}}{{end}}' 2>/dev/null)" \
    || fail CI "gh run list --workflow ci.yml failed mid-wait"
  read -r run_id run_status run_concl <<EOF2
$run_line
EOF2
  run_id="$(fix_id "$run_id")"
done

if [ "$run_status" != "completed" ]; then
  # The head run never concluded inside the wait window. Judge the newest
  # COMPLETED run instead — "still running" is not a conclusion and is never
  # green; a red conclusion below still fails the gate.
  hist="$(cd "$SERVER" && gh run list --workflow ci.yml --limit 30 --json databaseId,status,conclusion --template '{{range .}}{{.databaseId}} {{.status}} {{.conclusion}}{{"\n"}}{{end}}' 2>/dev/null)" \
    || fail CI "gh run list --workflow ci.yml failed while looking for the newest completed run"
  done_line="$(echo "$hist" | awk '$2 == "completed" {print; exit}')"
  if [ -z "$done_line" ]; then
    fail CI "no COMPLETED ci.yml run found in the last 30 runs — cannot judge the CI conclusion"
  fi
  read -r run_id _ws run_concl <<EOF2
$done_line
EOF2
  run_id="$(fix_id "$run_id")"
  echo "CI-GATE: head run still in flight — judging newest COMPLETED run $run_id ($run_concl)"
fi

if [ "$run_concl" != "success" ]; then
  fail CI "run $run_id concluded '$run_concl' — CI is RED on $SERVER (the exact condition this gate exists to catch)"
fi

# --- one summary line -----------------------------------------------------
echo "CI-GATE: PASS fmt=clean clippy=clean ci=success(run=$run_id) repo=$SERVER"
