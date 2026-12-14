#!/usr/bin/python3
"""stale-evidence.check.py — THE ONE RULE: evidence must name something that exists.

A ledger row is a CLAIM about the CURRENT editor (L-DETECT, 2026-12-14). This
check fails when a row's LATEST evidence entry cites a selector the current
editor does not have.

  stale string = contains '.ribbon-tab' (the retired React ribbon's CSS
                 class), OR a 'btn-' selector with no 'leptos' in the string.

Rules (each measured against the 2026-12-14 baseline, do not loosen):

  * LATEST entry ONLY. An older stale line is history, not a claim. Measured:
    18 rows carry a stale string somewhere, but 12 of those were already
    re-pointed — their latest entry names the live control. Only the last
    evidence entry is the row's claim about the current editor.

  * EXEMPT, explicitly and narrowly: a latest entry that says 'registered
    park', 'declared divergence' or 'declared quirk' is an HONEST record of a
    decision, not a live capability claim. Do NOT widen this to a fuzzy match
    on the word 'retired' — measured, that exempted 7 rows whose latest
    evidence is a genuine (false) claim.

  * The row must actually be FALSE, not merely differently-named: every cited
    id is cross-checked against the current editor's source (server repo
    apps/web/apps/ribbon-leptos/src/ and
    packages/editor-common/src/ribbon/specs/) before the check fails. A cited
    id that still exists under some naming is reported as a warning, not a
    failure.

Proof the check can go red (a green check that cannot fail is worthless):
  --inject injects a stale latest-evidence row (dead selector) into a temp
  copy of the ledger — the stale injection MUST fail the check naming the
  injected row. Three injection cases run by default (unless --no-inject):
  red-on-dead-selector, exemption for a 'registered park' latest entry, and
  narrowness (a 'retired'-worded latest entry with a dead selector still
  fails). The temp copy is deleted; the checkout is never touched.

Usage:   /usr/bin/python3 census/ledger/stale-evidence.check.py [--no-inject]
Env:     WO_SERVER_REPO  server repo root
         (default /home/weiss/git/World-Office/server-leptos-port)
Exit:    0 green · 1 red (rows named) · 2 cannot verify (server source missing)
"""
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LEDGER = HERE / "ledger.json"
DEFAULT_SERVER = "/home/weiss/git/World-Office/server-leptos-port"
SOURCE_DIRS = ("apps/web/apps/ribbon-leptos/src",
               "packages/editor-common/src/ribbon/specs")

# THE exemption, spelled out: honest records of decisions, not live claims.
HONEST = ("registered park", "declared divergence", "declared quirk")

_CITED_RE = re.compile(r"[A-Za-z0-9_./#-]*btn-[A-Za-z0-9_-]+")


def stale(s):
    """The measured stale rule: a retired-React selector in an evidence line."""
    return ".ribbon-tab" in s or (re.search(r"btn-", s) is not None
                                  and "leptos" not in s.lower())


def source_lines(server):
    """The current editor's source, line by line, for cited-id probes.
    None when the server repo (or either source tree) is missing."""
    out = []
    for rel in SOURCE_DIRS:
        root = Path(server) / rel
        if not root.is_dir():
            return None
        for dirpath, _dirnames, filenames in os.walk(root):
            for fn in filenames:
                p = Path(dirpath) / fn
                try:
                    out.extend(p.read_text(encoding="utf-8",
                                           errors="replace").splitlines())
                except OSError:
                    pass
    return out


_COMMENT_MARKERS = ("//!", "///", "//", "*", "#", "<!--")


def present(lines, ident):
    """Does the current editor's source actually carry this id?

    A QUOTED occurrence anywhere counts (control registrations are string
    literals: id: "status-fit-page"). A BARE occurrence counts only outside
    comment lines — ops/*.rs carry 'Phase 0 Ledger Awareness' doc comments
    that name the LEDGER ITEM itself (e.g. spell.rs names the statusbar
    spell item while its status says 'not available — no dictionaries are
    embedded'); a comment naming a ledger row is not a live control.
    """
    quoted = ('"%s"' % ident, "'%s'" % ident)
    for ln in lines:
        if any(q in ln for q in quoted):
            return True
        s = ln.lstrip()
        if ident in ln and not s.startswith(_COMMENT_MARKERS):
            return True
    return False


def cited_ids(line):
    """Selector ids an evidence line cites: the full token and its trailing
    (most-specific) segment. Intermediate container words (e.g. 'statusbar'
    in 'statusbar.btn-doc-spell') do NOT rescue a dead selector — the cited
    SELECTOR is the token, and a generic container existing in the source
    says nothing about the control it names."""
    out = set()
    for tok in _CITED_RE.findall(line):
        tok = tok.lstrip("./#-")
        out.add(tok)
        seg = tok.split(".")[-1]
        if len(seg) >= 4:
            out.add(seg)
    if ".ribbon-tab" in line:
        out.add("ribbon-tab")
    return out


def scan(rows, lines):
    """Return (failures, warnings) for the given rows.

    failures: (feature, latest-evidence line, absent ids) — the claim is
    false on the current editor. warnings: cited id still exists somewhere
    in the source (differently-named, not false).
    """
    failures, warnings = [], []
    for row in rows:
        evs = [str(e) for e in row.get("evidence") or []]
        if not evs:
            continue
        latest = evs[-1]
        if not stale(latest):
            continue
        if any(h in latest for h in HONEST):
            continue  # honest record of a decision — exempt, visibly
        ids = cited_ids(latest)
        dead = sorted(i for i in ids
                      if lines is not None and not present(lines, i))
        if not ids:
            failures.append((row.get("feature"), latest, ["(no citable id)"]))
        elif dead:
            failures.append((row.get("feature"), latest, dead))
        else:
            warnings.append((row.get("feature"), sorted(ids)))
    return failures, warnings


def print_verdict(failures, warnings):
    for fid, line, dead in failures:
        print("  FAIL  %s — latest evidence cites a selector the current "
              "editor does not have: %s" % (fid, ", ".join(dead)))
        print("        '%s'" % line[:110])
    for fid, ids in warnings:
        print("  warn  %s — cited id(s) %s still exist in the editor source "
              "(differently-named, not false)" % (fid, ", ".join(ids)))


def inject_cases():
    """Prove the check goes red on an injected stale latest-evidence row.

    The stale injection writes into a TEMP copy of the ledger only; the
    checkout is untouched (reverted by deleting the temp dir).
    """
    lines = source_lines(os.environ.get("WO_SERVER_REPO", DEFAULT_SERVER))
    base = {"feature": "_inject", "level": 2,
            "evidence": ["old history line (fine, not the claim)"]}
    dead_ev = ("L2 acts (contract PASS): statusbar.btn-ldetect-stale-probe "
               "asserted via parity runner")
    cases = []

    # case 1 (red): a live-shaped row whose latest evidence cites a dead
    # selector — the exact shape the three pre-re-point statusbar rows had.
    red = json.loads(json.dumps(base))
    red["feature"] = "_inject_stale_row"
    red["evidence"].append(dead_ev)
    cases.append(("red-on-dead-selector", [red], 1))

    # case 2 (exempt): the same dead selector, but the latest entry is a
    # registered park — an honest record, must NOT fail.
    park = json.loads(json.dumps(base))
    park["feature"] = "_inject_park_row"
    park["evidence"] = ["registered park (plan C12): "
                        "statusbar.btn-ldetect-stale-probe is a marker stub"]
    cases.append(("exempt-registered-park", [park], 0))

    # case 3 (narrow): the fuzzy word 'retired' is NOT the exemption — a
    # 'retired'-worded latest entry carrying a dead selector still fails (the
    # loose 'retired' test was measured to exempt 7 genuine claims).
    fuzzy = json.loads(json.dumps(base))
    fuzzy["feature"] = "_inject_retired_wording"
    fuzzy["evidence"] = [
        "retired statusbar control — btn-ldetect-stale-probe was dropped in "
        "the editor rewrite"]
    cases.append(("narrow-not-fuzzy-retired", [fuzzy], 1))

    passed = 0
    for name, rws, want_fails in cases:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td) / "ledger.json"
            data = {"features": rws}
            tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            failures, _warn = scan(
                json.loads(tmp.read_text(encoding="utf-8"))["features"], lines)
        ok = len(failures) == want_fails and all(
            str(r[0]).startswith("_inject") for r in failures)
        if ok:
            passed += 1
            print("  ok    injection case %s: %s" % (
                name,
                ("check went RED naming %s (dead selector: %s)"
                 % (failures[0][0], ", ".join(failures[0][2]))) if failures
                else "check stayed GREEN (honest record exempt)"))
        else:
            print("  FAIL  injection case %s: wanted %d failure(s), got %d %s"
                  % (name, want_fails, len(failures), failures))
    return passed, len(cases)


def main(argv):
    no_inject = "--no-inject" in argv
    server = os.environ.get("WO_SERVER_REPO", DEFAULT_SERVER)
    lines = source_lines(server)
    if lines is None:
        print("stale-evidence: CANNOT VERIFY — editor source not found under "
              "%s (set WO_SERVER_REPO); refusing to vouch (fail-closed)"
              % server, file=sys.stderr)
        return 2
    data = json.loads(LEDGER.read_text(encoding="utf-8"))
    rows = data["features"] if isinstance(data, dict) else data
    failures, warnings = scan(rows, lines)
    print_verdict(failures, warnings)
    stale_any = sum(1 for r in rows
                    if (r.get("evidence") or []) and stale(str(r["evidence"][-1])))
    print("stale-evidence: %d latest-evidence claim(s) scanned, %d stale-"
          "string row(s) on the LATEST entry: %d false, %d differently-named; "
          "exemptions apply only to 'registered park' / 'declared divergence' "
          "/ 'declared quirk'"
          % (sum(1 for r in rows if r.get("evidence")), stale_any,
             len(failures), len(warnings)))
    if failures:
        print("stale-evidence: RED — %d row(s) name something that does not "
              "exist" % len(failures))
        return 1
    rc = 0
    if not no_inject:
        passed, total = inject_cases()
        if passed != total:
            rc = 1
    if rc == 0:
        print("stale-evidence: OK (green on the committed ledger; the stale "
              "injection proof holds — the check can go red)")
    return rc


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
