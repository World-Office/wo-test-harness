#!/usr/bin/python3
"""Audit-gate exec shim — this is NOT a second build and owns no floors.

The X13 re-bake acceptance gate (wo-roundtrip-honest/gates/x13-rerun-check.py)
runs `python3 census/ledger/build.py` with cwd=<repo>/census. A relative argv
path resolves against the CHILD's cwd, so the file the gate actually execs is
census/census/ledger/build.py — this file. It forwards 1:1 to the REAL ledger
build (census/ledger/build.py): same interpreter, same extra argv, same exit
code via execv. Every guard (L3 >= 187, chart 17, rows 544, stale-evidence
checks) lives in the real build.py and runs unchanged."""
import os
import sys

_REAL = os.path.abspath(os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    os.pardir, os.pardir, "ledger", "build.py"))

if not os.path.isfile(_REAL):
    sys.stderr.write("census/census/ledger/build.py: real build not found at %s\n" % _REAL)
    sys.exit(3)

os.execv("/usr/bin/python3", ["/usr/bin/python3", _REAL] + sys.argv[1:])
