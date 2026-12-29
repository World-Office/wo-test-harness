#!/usr/bin/env bash
# census/audit-allow-probes.sh — X29-PREMISE (audit 2026-12-29).
#
# THE ALLOW-LIST RULE: an entry in a .cargo/audit.toml `ignore` list is a
# CONTROL, not a conclusion. Every waiver carries the advisory ID, the reason,
# a premise a future reader can RE-RUN as a command, and — where a probe
# exists — a probe that FAILS when the premise breaks. An allow WITHOUT a
# re-runnable premise is a TIME-LIMITED waiver and must say so. This file is
# the probe half of that rule: it re-runs, verbatim, the grep every allow
# cites, so an allow cannot expire silently — the day someone adds the call
# the allow premised away, this probe fails and the waiver is VOID.
#
# Premises guarded (quoted from the audit.toml comments):
#   A1 — harness .cargo/audit.toml extract-family allows (X28-HARNESS:
#        RUSTSEC-2026-0369 / -0367 / -0368 / -0429 / -0548): "the harness
#        never calls any zip extract path" —
#          grep -rnE 'ZipArchive::extract|ZipStreamReader::extract|zip::read' \
#            conformance/src conformance/tests conformance-docx/src sheet-oracle --include='*.rs'
#        returns nothing (measured 2026-12-29 by X28; re-measured every run).
#   A2 — harness RUSTSEC-2026-0545 (AES-auth READ-path allow): the harness
#        never READS zip entries at all — fixtures are write-only
#        zip::ZipWriter —
#          grep -rnE 'ZipArchive|by_name\(|by_index\('  <same dirs> --include='*.rs'
#        returns nothing.
#   S1 — the SERVER's .cargo/audit.toml extract-family allows (X23 audit:
#        RUSTSEC-2026-0367 / -0368 / -0369 / -0429 / -0548): "Codebase never
#        calls ZipArchive::extract / ZipStreamReader::extract
#        (grep-verified)" — hand-verified 2026-12-29 across wo-docx-renderer,
#        wo-epub and wo-docserver. Re-run here against the server tree
#        (WO_SERVER_DIR, ../server, or $GITHUB_WORKSPACE/server — CI checks
#        the server out there).
#
# NEGATIVE TESTS are built in (NEG-A1 / NEG-A2 / NEG-S1): each probe is also
# run against a scratch copy of the scanned tree with a deliberately added
# extract()/read call and MUST FAIL there — a probe that cannot fail is not
# a probe. Scratch trees live under mktemp and are deleted on exit.
#
# Probe rc convention (gate-natural): 0 = premise HOLDS, 1 = premise BROKE
# (the probe fails), 2 = probe could not start (fails loudly, named).
#
# Exit codes: 0 = every reachable premise holds (an unreachable one is a
#             recorded FINDING, never a silent skip);
#             1 = a premise BROKE, or a negative test proved the probe blind —
#                 the matching allow entries are VOID, re-triage
#                 .cargo/audit.toml now;
#             2 = a probe could not start (missing scan dirs, unreadable
#                 allow list), or X29_REQUIRE_SERVER=1 with no server tree —
#                 a gate that cannot start fails loudly, named.
set -u

fail() { echo "audit-allow-probes: $1" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || fail "cannot cd to the repo root at $ROOT"

SCRATCH="$(mktemp -d /tmp/x29-premise-scratch.XXXXXX)"
trap 'rm -rf "$SCRATCH"' EXIT

# --- the probes --------------------------------------------------------------
# Each takes a TREE ROOT (so the negative tests can point one at a scratch
# copy) and returns 0 = premise holds (grep clean), 1 = premise BROKE (hits
# printed to stdout), 2 = could not start. The premise is TEXTUAL on purpose:
# the allow entries cite a grep, so the probe is that exact grep.

probe_grep() {
  # probe_grep PATTERN DIRS... — shared runner: rc 0 clean / 1 hits / 2 error
  local PATTERN="$1"
  shift
  local GREP_OUT GREP_RC
  GREP_RC=0
  GREP_OUT="$(grep -rnE "$PATTERN" "$@" --include='*.rs')" || GREP_RC=$?
  if [ "$GREP_RC" -ge 2 ]; then
    echo "grep could not run over: $* (rc $GREP_RC)" >&2
    return 2
  fi
  if [ "$GREP_RC" -eq 0 ]; then
    printf '%s\n' "$GREP_OUT"
    return 1
  fi
  return 0
}

premise_a1() {
  probe_grep 'ZipArchive::extract|ZipStreamReader::extract|zip::read' \
    "$1/conformance/src" "$1/conformance/tests" "$1/conformance-docx/src" "$1/sheet-oracle"
}

premise_a2() {
  probe_grep 'ZipArchive|by_name\(|by_index\(' \
    "$1/conformance/src" "$1/conformance/tests" "$1/conformance-docx/src" "$1/sheet-oracle"
}

premise_s1() {
  probe_grep 'ZipArchive::extract|ZipStreamReader::extract' "$1"
}

server_tree() {
  if [ -n "${WO_SERVER_DIR:-}" ] && [ -d "$WO_SERVER_DIR" ]; then
    echo "$WO_SERVER_DIR"
    return 0
  fi
  if [ -d "$ROOT/../server" ]; then
    echo "$ROOT/../server"
    return 0
  fi
  if [ -n "${GITHUB_WORKSPACE:-}" ] && [ -d "$GITHUB_WORKSPACE/server" ]; then
    echo "$GITHUB_WORKSPACE/server"
    return 0
  fi
  return 1
}

echo "== X29-PREMISE: every allow-list entry gets a probe — the premise, re-run as a command =="

N_ALLOW=0
if [ -r .cargo/audit.toml ]; then
  N_ALLOW="$(grep -cE '^ +"RUSTSEC' .cargo/audit.toml || true)"
else
  fail "could not read .cargo/audit.toml — the control list itself is unreadable, no premise can be checked"
fi
echo "harness .cargo/audit.toml: $N_ALLOW allow entries (6 as of the X28 audit, 2026-12-29), guarded by A1 + A2"
echo "server  .cargo/audit.toml: the 5 extract-family entries (X23 audit), guarded by S1"
echo "scratch root for the negative tests: $SCRATCH"
echo ""

# --- A1 / A2 against THIS tree (the premises must hold) ----------------------
echo "-- A1 extract family (harness: RUSTSEC-2026-0369/-0367/-0368/-0429/-0548)"
A1_RC=0
A1_OUT="$(premise_a1 "$ROOT")" || A1_RC=$?
if [ "$A1_RC" -ge 2 ]; then
  fail "A1 could not START (rc $A1_RC, named): $A1_OUT — a gate that cannot start fails loudly, it never passes by accident"
fi
if [ "$A1_RC" -ne 0 ]; then
  echo "$A1_OUT" | head -10 >&2
  fail "A1 BROKE: a zip extract path appeared in the harness tree — the 5 extract-family allows in .cargo/audit.toml are VOID, re-triage now (they were time-limited waivers, and their time is up)"
fi
echo "A1 pass: no ZipArchive::extract / ZipStreamReader::extract / zip::read anywhere in the harness scan dirs (grep clean, 0 hits)"

echo "-- A2 read path (harness: RUSTSEC-2026-0545, write-only fixtures)"
A2_RC=0
A2_OUT="$(premise_a2 "$ROOT")" || A2_RC=$?
if [ "$A2_RC" -ge 2 ]; then
  fail "A2 could not START (rc $A2_RC, named): $A2_OUT — a gate that cannot start fails loudly, it never passes by accident"
fi
if [ "$A2_RC" -ne 0 ]; then
  echo "$A2_OUT" | head -10 >&2
  fail "A2 BROKE: the harness now reads zip entries — the RUSTSEC-2026-0545 allow in .cargo/audit.toml is VOID, re-triage now"
fi
echo "A2 pass: the harness never reads zip entries — no ZipArchive / by_name() / by_index() in the harness scan dirs (grep clean, 0 hits)"

# --- S1 against the server tree (must hold when the tree is present) ---------
echo "-- S1 extract family (server: RUSTSEC-2026-0367/-0368/-0369/-0429/-0548)"
S1_VERDICT="FINDING-recorded"
if SERVER="$(server_tree)"; then
  S1_RC=0
  S1_OUT="$(premise_s1 "$SERVER")" || S1_RC=$?
  if [ "$S1_RC" -ge 2 ]; then
    fail "S1 could not START (rc $S1_RC, named): $S1_OUT — a gate that cannot start fails loudly, it never passes by accident"
  fi
  if [ "$S1_RC" -ne 0 ]; then
    echo "$S1_OUT" | head -10 >&2
    fail "S1 BROKE: the server tree now calls a zip extract path — the 5 extract-family allows in the server's .cargo/audit.toml are VOID, re-triage now"
  fi
  S1_VERDICT="pass"
  echo "S1 pass: no ZipArchive::extract / ZipStreamReader::extract call anywhere under $SERVER (grep clean, 0 hits)"
else
  if [ "${X29_REQUIRE_SERVER:-0}" = "1" ]; then
    echo "audit-allow-probes: S1 could not START (exit 2, named): no server tree found (looked at \$WO_SERVER_DIR, ../server, \$GITHUB_WORKSPACE/server) — X29_REQUIRE_SERVER=1 forbids an unverified server premise; run this probe where the server is checked out" >&2
    exit 2
  fi
  cat >&2 <<'FINDING'
FINDING X29-F1 (recorded, never skipped): no server tree found (looked at
$WO_SERVER_DIR, ../server, $GITHUB_WORKSPACE/server). The server-side premise
S1 — "the server never calls ZipArchive::extract / ZipStreamReader::extract",
hand-verified 2026-12-29 across wo-docx-renderer, wo-epub and wo-docserver —
cannot be re-run in THIS checkout. The 5 extract-family allows in the server's
.cargo/audit.toml therefore remain TIME-LIMITED waivers until this probe runs
green on a server checkout (CI has it at $GITHUB_WORKSPACE/server; strict
mode: X29_REQUIRE_SERVER=1). Recorded per the no-skip rule: an unsatisfiable
floor is a finding, never a loosened assertion.
FINDING
  echo "S1 FINDING recorded (see stderr) — server premise not re-runnable in this checkout; the probe stays green on the premises it CAN see, the finding stays named"
fi

# --- NEGATIVE TESTS ----------------------------------------------------------
# A scratch COPY of the scanned tree, plus one deliberately added call per
# premise. Each probe MUST FAIL on its scratch copy (rc 1 = the break is
# caught); if a probe reports the violated copy clean, the probe is blind and
# the whole run fails. The negative-fixture files hold the exact call TEXT the
# grep hunts (the premises are grep premises), so the fixtures never need to
# compile.
echo ""
echo "-- NEGATIVE TESTS: scratch copies with a deliberately added extract()/read call — each probe MUST fail (a probe that cannot fail is not a probe)"

mkdir -p "$SCRATCH/harness/conformance/src" \
         "$SCRATCH/harness/conformance-docx/src" \
         "$SCRATCH/harness/sheet-oracle" \
         "$SCRATCH/server/wo-docx-renderer/src" \
  || fail "NEG setup failed: cannot build the scratch copies under $SCRATCH"
cp -r conformance/src/.    "$SCRATCH/harness/conformance/src/"  || fail "NEG setup failed: cannot copy conformance/src"
cp -r conformance/tests    "$SCRATCH/harness/conformance/"      || fail "NEG setup failed: cannot copy conformance/tests"
cp -r conformance-docx/src "$SCRATCH/harness/conformance-docx/" || fail "NEG setup failed: cannot copy conformance-docx/src"
cp -r sheet-oracle/.       "$SCRATCH/harness/sheet-oracle/"     || fail "NEG setup failed: cannot copy sheet-oracle"

cat > "$SCRATCH/harness/conformance/src/x29-negative-extract.rs" <<'EOF'
// X29-PREMISE NEGATIVE TEST (scratch copy, never compiled): deliberately
// added extract() calls — the premise break the A1 grep must catch.
zip::ZipArchive::extract(&mut archive, "scratch/negative-dest")
zip::ZipStreamReader::extract(&mut reader, "scratch/negative-dest")
use zip::read;
EOF

cat > "$SCRATCH/harness/conformance/src/x29-negative-read.rs" <<'EOF'
// X29-PREMISE NEGATIVE TEST (scratch copy, never compiled): deliberately
// added zip entry READs — the premise break the A2 grep must catch.
let mut archive = zip::ZipArchive::new(cursor);
let file = archive.by_name("scratch");
let file = archive.by_index(0);
EOF

cat > "$SCRATCH/server/wo-docx-renderer/src/x29-negative-extract.rs" <<'EOF'
// X29-PREMISE NEGATIVE TEST (scratch server tree, never compiled):
// deliberately added extract() call — the premise break the S1 grep must
// catch wherever the server tree exists.
zip::ZipArchive::extract(&mut archive, "scratch/negative-dest")
EOF

NEG_RC=0
NEG_OUT="$(premise_a1 "$SCRATCH/harness")" || NEG_RC=$?
if [ "$NEG_RC" -eq 0 ]; then
  fail "NEG-A1 FAILED: the A1 probe reported the scratch copy CLEAN despite a deliberately added extract() call — a probe that cannot fail is not a probe; fix the probe before trusting its green"
fi
if [ "$NEG_RC" -ge 2 ]; then
  fail "NEG-A1 could not START (rc $NEG_RC, named): $NEG_OUT — the negative test needs the probe to actually run over the scratch copy"
fi
echo "NEG-A1 pass: A1 FAILED on the scratch copy as it must — it caught the deliberately added extract() call (rc 1 = premise BROKE)"

NEG_RC=0
NEG_OUT="$(premise_a2 "$SCRATCH/harness")" || NEG_RC=$?
if [ "$NEG_RC" -eq 0 ]; then
  fail "NEG-A2 FAILED: the A2 probe reported the scratch copy CLEAN despite a deliberately added zip read — a probe that cannot fail is not a probe; fix the probe before trusting its green"
fi
if [ "$NEG_RC" -ge 2 ]; then
  fail "NEG-A2 could not START (rc $NEG_RC, named): $NEG_OUT — the negative test needs the probe to actually run over the scratch copy"
fi
echo "NEG-A2 pass: A2 FAILED on the scratch copy as it must — it caught the deliberately added zip read (rc 1 = premise BROKE)"

NEG_RC=0
NEG_OUT="$(premise_s1 "$SCRATCH/server")" || NEG_RC=$?
if [ "$NEG_RC" -eq 0 ]; then
  fail "NEG-S1 FAILED: the S1 probe reported the scratch server tree CLEAN despite a deliberately added extract() call — a probe that cannot fail is not a probe; fix the probe before trusting its green"
fi
if [ "$NEG_RC" -ge 2 ]; then
  fail "NEG-S1 could not START (rc $NEG_RC, named): $NEG_OUT — the negative test needs the probe to actually run over the scratch server tree"
fi
echo "NEG-S1 pass: S1 FAILED on the scratch server tree as it must — it caught the deliberately added extract() call (rc 1 = premise BROKE)"

echo ""
echo "audit-allow-probes: OK — A1 pass, A2 pass, S1: $S1_VERDICT (see above), 3/3 negative tests failed as they must (NEG-A1, NEG-A2, NEG-S1)"
exit 0
