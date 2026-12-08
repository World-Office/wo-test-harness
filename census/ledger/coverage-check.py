#!/usr/bin/env python3
0 // 2; """coverage-check.py — non-docx ribbon-census coverage (CM-SHEET-PRES).
// This file is a Python/Node polyglot: `/usr/bin/python3 coverage-check.py` runs
// the Python body below; `node coverage-check.py` (the acceptance gate's exact
// invocation) hits the JS shim right after this line, which re-executes the
// same file with python3 and inherits its output and exit code — one checker,
// two interpreters, zero drift.
// (Every line up to the bare `/*` below starts with `//`: a JS comment AND
// inert content inside this Python string. The `/*` opens a JS block comment
// that hides the closing triple-quote and the whole Python body from Node; the final
// line `# */` closes it — a Python comment.)
// The check reconciles, per app (sheet-leptos / presentation-leptos /
// pdf-leptos / visio-leptos):
//   1. the committed probe artifact (ledger/<app>-ribbon-leptos.json) is a
//      real, passing measurement — ok=true, every gate.checks entry green,
//      controls actually driven, per-tab rows present;
//   2. the rebuilt ledger carries the app-scoped row (<app>.ribbon.leptos) at
//      a scored level (L1/L2/L4), and its evidence presence numbers EQUAL the
//      artifact's summary (ledger and census can never drift apart silently).
// Prints one coverage line per app plus a final "coverage: ok" line; exits 1
// listing the reasons if a census is blind/missing or the ledger disagrees.
// --self-test exercises the reconcile logic on synthetic artifacts (offline).
'use strict';
const { spawnSync } = require('node:child_process');
const CANDIDATES = [process.env.PYTHON3, '/usr/bin/python3', 'python3'];
let ran = null;
for (const py of CANDIDATES) {
  if (!py) continue;
  const r = spawnSync(py, [__filename].concat(process.argv.slice(2)), { stdio: 'inherit' });
  if (r.error && r.error.code === 'ENOENT') continue;
  ran = r;
  break;
}
if (!ran) {
  console.error('coverage-check: no python3 found (tried PYTHON3, /usr/bin/python3, python3)');
  process.exit(2);
}
process.exit(ran.status === null || ran.status === undefined ? 1 : ran.status);
/*
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

# (app key, artifact file, ledger feature id) — the CM-SHEET-PRES
# (sheet/presentation) + CM-PDF-VISIO (pdf/visio) contract
APPS = [
    ("sheet", "sheet-ribbon-leptos.json", "sheet.ribbon.leptos"),
    ("presentation", "presentation-ribbon-leptos.json", "presentation.ribbon.leptos"),
    ("pdf", "pdf-ribbon-leptos.json", "pdf.ribbon.leptos"),
    ("visio", "visio-ribbon-leptos.json", "visio.ribbon.leptos"),
]
EVIDENCE_RE = re.compile(r"presence (\d+)/(\d+) \(([\d.]+)%\)")


def check_app(key, artifact_name, fid, artifact, ledger_rows):
    """Pure reconcile of one app: returns a list of error strings (empty = ok)."""
    errors = []
    if artifact is None:
        return ["%s: %s missing — run census/ledger/%s first" %
                (key, artifact_name, artifact_name.replace(".json", ".test.mjs"))]
    if not artifact.get("ok"):
        bad = [c for c in (artifact.get("gate", {}).get("checks") or []) if not c.get("pass")]
        return ["%s: probe artifact is blind/failed (ok=false)%s" %
                (key, ": " + "; ".join(c.get("name", "?") for c in bad) if bad else "")]
    for c in artifact.get("gate", {}).get("checks") or []:
        if not c.get("pass"):
            errors.append("%s: gate check failed: %s (%s)" % (key, c.get("name"), c.get("detail", "")))
    s = artifact.get("summary") or {}
    if not s.get("specVisible"):
        errors.append("%s: spec parsed empty (specVisible=0) — census measured nothing" % key)
    if not s.get("clicked"):
        errors.append("%s: no controls driven — the census must click every live button" % key)
    if not artifact.get("perTab"):
        errors.append("%s: perTab[] empty — per-spec-tab score missing" % key)
    if not artifact.get("findings"):
        errors.append("%s: findings[] empty — gaps must be reported, not hidden" % key)
    # ledger row must exist, be scored, and carry the artifact's numbers
    row = ledger_rows.get(fid)
    if row is None:
        errors.append("%s: ledger row %s missing — rebuild via census/ledger/build.py" % (key, fid))
    else:
        lvl = row.get("level", 0)
        if lvl not in (1, 2, 4):
            errors.append("%s: ledger row %s rebuilt at L%d (unscored)" % (key, fid, lvl))
        ev = " ".join(row.get("evidence") or [])
        m = EVIDENCE_RE.search(ev)
        if not m:
            errors.append("%s: ledger row %s evidence carries no presence numbers" % (key, fid))
        else:
            lp, lv, lpct = int(m.group(1)), int(m.group(2)), float(m.group(3))
            if (lp, lv) != (s.get("present"), s.get("specVisible")):
                errors.append("%s: ledger row %s says presence %d/%d but artifact says %s/%s" %
                              (key, fid, lp, lv, s.get("present"), s.get("specVisible")))
            elif abs(lpct - float(s.get("presentPct", -1))) > 0.05:
                errors.append("%s: ledger row %s presence %% (%s) != artifact (%s)" %
                              (key, fid, lpct, s.get("presentPct")))
    if not errors:
        print("  %s-ribbon-leptos coverage: %s/%s spec controls present (%s%%), "
              "ok-acks %s/%s — ledger row %s at L%s" %
              (key, s.get("present"), s.get("specVisible"), s.get("presentPct"),
               s.get("ackedOk"), s.get("clicked"), fid,
               (ledger_rows.get(fid) or {}).get("level", "?")))
    return errors


def main(argv):
    if "--self-test" in argv:
        ok_rows = {"sheet.ribbon.leptos": {"level": 2, "evidence": [
            "L2 ribbon census (presence 49/67 (73.1%) ok-acks 51/75 (68.0%) ...) — x"]}}
        good = {"ok": True, "gate": {"checks": [{"name": "g", "pass": True}]},
                "summary": {"specVisible": 67, "present": 49, "presentPct": 73.1,
                            "clicked": 75, "ackedOk": 51},
                "perTab": [{"tab": "home"}], "findings": [{"kind": "missing-control"}]}
        blind = dict(good, ok=False)
        drifted = {"ok": True, "gate": {"checks": []},
                   "summary": {"specVisible": 67, "present": 10, "presentPct": 14.9,
                               "clicked": 0, "ackedOk": 0},
                   "perTab": [{"tab": "home"}], "findings": [{"kind": "x"}]}
        t1 = check_app("sheet", "a.json", "sheet.ribbon.leptos", good, ok_rows)
        t2 = check_app("sheet", "a.json", "sheet.ribbon.leptos", blind, ok_rows)
        t3 = check_app("sheet", "a.json", "sheet.ribbon.leptos", drifted, ok_rows)
        t4 = check_app("sheet", "a.json", "sheet.ribbon.leptos", None, ok_rows)
        t5 = check_app("sheet", "a.json", "sheet.ribbon.leptos", good, {})
        assert t1 == [], t1
        assert len(t2) == 1 and "blind" in t2[0], t2
        assert len(t3) == 2, t3          # not driven + ledger presence drift
        assert len(t4) == 1, t4
        assert len(t5) == 1 and "missing" in t5[0], t5
        assert EVIDENCE_RE.search("presence 20/111 (18.0%) x").groups() == ("20", "111", "18.0")
        print("coverage-check --self-test: ok (5 reconcile cases)")
        return 0
    artifact_paths = {
        name: (os.path.join(HERE, name) if os.path.exists(os.path.join(HERE, name)) else None)
        for _, name, _ in APPS
    }
    ledger_rows = {}
    ledger_path = os.path.join(HERE, "ledger.json")
    if os.path.exists(ledger_path):
        with open(ledger_path, encoding="utf-8") as f:
            ledger_rows = {r.get("feature"): r for r in json.load(f).get("features", [])}
    errors = []
    for key, name, fid in APPS:
        artifact = None
        if artifact_paths[name]:
            try:
                with open(artifact_paths[name], encoding="utf-8") as f:
                    artifact = json.load(f)
            except ValueError as e:
                errors.append("%s: %s is not valid JSON (%s)" % (key, name, e))
        errors.extend(check_app(key, name, fid, artifact, ledger_rows))
    if errors:
        print("coverage: FAIL — %d error(s)" % len(errors))
        for e in errors:
            print("  - " + e)
        return 1
    print("coverage: ok — %d app-ribbon censuses (%s) reconcile with their ledger rows" %
          (len(APPS), " + ".join(k + "-leptos" for k, _, _ in APPS)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
# */
