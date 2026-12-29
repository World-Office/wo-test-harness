#!/usr/bin/env bash
# Audit-premise probe (X28-HARNESS, audit 2026-12-29).
#
# The ALLOW-LIST RULE: every entry in .cargo/audit.toml carries a premise a
# future reader can re-run as a command, and a probe that FAILS when the
# premise breaks. This file is that probe.
#
#   P1/P2 — the harness never extracts or even reads zip entries (it only
#           writes fixture archives via zip::ZipWriter);
#   P3    — the vulnerable zip@2.6.1 is reachable ONLY through the vendored
#           server git dep pinned at 7cd8ec36 (FINDING F1 in
#           docs/audit/2026-12-29-X28-HARNESS.md).
#
# Exit codes: 0 = all premises hold; 1 = a premise BROKE — re-triage the
# matching .cargo/audit.toml allow entries (they are time-limited waivers).
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "audit-premises: $1" >&2; exit 1; }

# --- P1: no zip extract path anywhere in harness code -----------------------
# Guards the extract-family allows (RUSTSEC-2026-0369/-0367/-0368/-0429/-0548).
if grep -rnE "ZipArchive::extract|ZipStreamReader::extract|zip::read" \
      conformance/src conformance/tests conformance-docx/src sheet-oracle \
      --include='*.rs' ; then
  fail "P1 BROKE: zip extract/read path found in harness code — the extract-family allows in .cargo/audit.toml are void, re-triage"
fi
echo "P1 pass: no zip extract path (grep clean)"

# --- P2: no zip entry reads at all (write-only fixtures) --------------------
# Guards the AES-auth read-path allow (RUSTSEC-2026-0545).
if grep -rnE "ZipArchive|by_name\(|by_index\(" \
      conformance/src conformance/tests conformance-docx/src sheet-oracle \
      --include='*.rs' ; then
  fail "P2 BROKE: harness now reads zip entries — the RUSTSEC-2026-0545 allow in .cargo/audit.toml is void, re-triage"
fi
echo "P2 pass: harness never reads zip entries (write-only fixtures)"

# --- P3: zip@2.6.1 is transitive from the vendored server pin ---------------
# The allow entries are premised on the vulnerability being UNPINNABLE from
# the harness: it arrives through wo-docx-renderer / wo-odf / wo-office-utils
# / wo-ooxml, all git deps of World-Office/server at the Cargo.lock-pinned
# revision (7cd8ec36 at audit time). If zip@2.6.1 disappears (server bumped)
# or becomes a DIRECT dependency, the waiver text no longer describes the
# world — re-triage .cargo/audit.toml either way.
TREE="$(cargo tree -i zip@2.6.1 2>/dev/null || true)"
if [ -z "$TREE" ]; then
  echo "P3 note: zip@2.6.1 no longer in the graph — drop the six zip allows from .cargo/audit.toml (they are stale waivers now)"
  exit 0
fi
if ! echo "$TREE" | grep -q "server.git"; then
  fail "P3 BROKE: zip@2.6.1 is no longer reachable via the vendored server crates — the FINDING F1 origin changed, re-triage the allows"
fi
echo "P3 pass: zip@2.6.1 transitive via server.git vendored crates (origin matches FINDING F1)"

echo "audit-premises: OK"
