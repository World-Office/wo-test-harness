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
//      artifact's summary (ledger and census can never drift apart silently);
//   plus word-dom (W-RESCORE): its gate-flow artifact (ledger/word-dom-flows-
//      results.json) is a real run — every parity flow STARTED — and the
//      word-dom.flows.gate row carries the artifact's parity numbers at the
//      level the artifact dictates (parity_roles).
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
# word-dom's own gate flows (W-RESCORE): artifact, ledger feature id, and the
# evidence phrase build.py writes for the row.
FLOWS = ("word-dom", "word-dom-flows-results.json", "word-dom.flows.gate")
FLOWS_RE = re.compile(r"manifest checks (\d+)/(\d+) \(([\d.]+)%\) PASS, err (\d+) dead (\d+)")


def dict_level(artifact):
    """The level the gate-flow artifact dictates: the highest parity role whose
    flow accept.sh would accept (parity_roles: gui 1 = surface, table 2 = acts)."""
    flows = artifact.get("flows") or {}
    want = 0
    for f in artifact.get("parity_flows") or []:
        if (flows.get(f) or {}).get("accept_ok"):
            want = max(want, int((artifact.get("parity_roles") or {}).get(f, 1)))
    return want


def check_flows_app(key, artifact_name, fid, artifact, ledger_rows):
    """Pure reconcile of word-dom's gate-flow run vs its ledger row."""
    errors = []
    if artifact is None:
        return ["%s: %s missing — run census/ledger/word-dom-flows.py (vendor mode) first" %
                (key, artifact_name)]
    flows = artifact.get("flows") or {}
    p = artifact.get("parity") or {}
    if not flows or not p:
        return ["%s: %s carries no flows/parity — the run measured nothing" % (key, artifact_name)]
    pf = artifact.get("parity_flows") or []
    dead = [f for f in pf if (flows.get(f) or {}).get("cannot_run")]
    if dead:
        errors.append("%s: parity flow(s) %s could not START in the vendored run — a gate "
                      "that cannot start is not a measurement; re-run word-dom-flows.py"
                      % (key, ",".join(dead)))
    row = ledger_rows.get(fid)
    if row is None:
        errors.append("%s: ledger row %s missing — rebuild via census/ledger/build.py" % (key, fid))
    else:
        lvl, want = row.get("level", 0), dict_level(artifact)
        if lvl != want:
            errors.append("%s: ledger row %s at L%d but the artifact dictates L%d — rebuild "
                          "(or re-vendor: the run and the row disagree)" % (key, fid, lvl, want))
        m = FLOWS_RE.search(" ".join(row.get("evidence") or []))
        if not m:
            errors.append("%s: ledger row %s evidence carries no manifest-check numbers" % (key, fid))
        else:
            lok, lctl, lpct, lerr, ldead = (int(m.group(1)), int(m.group(2)), float(m.group(3)),
                                            int(m.group(4)), int(m.group(5)))
            pct = 100.0 * p.get("ok", 0) / max(p.get("controls", 1), 1)
            if (lok, lctl, lerr, ldead) != (p.get("ok"), p.get("controls"), p.get("err"), p.get("dead")):
                errors.append("%s: ledger row %s says manifest checks %d/%d err %d dead %d but "
                              "artifact says %s/%s err %s dead %s" %
                              (key, fid, lok, lctl, lerr, ldead, p.get("ok"), p.get("controls"),
                               p.get("err"), p.get("dead")))
            elif abs(lpct - pct) > 0.05:
                errors.append("%s: ledger row %s PASS %% (%s) != artifact (%s)" % (key, fid, lpct, pct))
    if not errors:
        s = artifact.get("suite") or {}
        print("  %s gate-flows coverage: PARITY %s controls=%s ok=%s err=%s dead=%s gaps=%s; "
              "suite %s/%s flows accepted — ledger row %s at L%s" %
              (key, "+".join(pf), p.get("controls"), p.get("ok"), p.get("err"), p.get("dead"),
               p.get("gaps"), s.get("accepted"), s.get("flows"), fid,
               (ledger_rows.get(fid) or {}).get("level", "?")))
    return errors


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


def check_totals(doc):
    """X-CTX2-LEDGER: the ledger's `totals` field must equal the ROW SCAN
    exactly, every level 0..4. build.py used to aggregate BEFORE the acts
    merges, so the field was a partial mid-build snapshot (measured
    226/233/52/33 vs the row scan 232/220/51/41) that could never agree with
    the features written. The computation is fixed at the source (the
    aggregation now runs after every merge); this keeps the COMMITTED
    artifact honest from the checker side — field and features can never
    drift apart silently again."""
    errors = []
    if not isinstance(doc, dict):
        return errors
    rows = doc.get("features") or []
    field = doc.get("totals") or {}
    scan = {}
    for r in rows:
        scan[r.get("level")] = scan.get(r.get("level"), 0) + 1
    for lv in (0, 1, 2, 3, 4):
        want = scan.get(lv, 0)
        got = field.get("L%d" % lv)
        if got != want:
            errors.append("totals: field L%d=%s != row scan %d — the totals "
                          "field and the features drifted apart (rebuild via "
                          "census/ledger/build.py; fix the computation, "
                          "never the rows)" % (lv, got, want))
    if sum(field.get("L%d" % lv, 0) for lv in (0, 1, 2, 3, 4)) != len(rows):
        errors.append("totals: field sums to %d but the ledger carries %d "
                      "features — the totals field is not the row scan"
                      % (sum(field.get("L%d" % lv, 0)
                             for lv in (0, 1, 2, 3, 4)), len(rows)))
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
        # word-dom gate-flow reconcile (W-RESCORE)
        def wf(accept=(True, True), cannot=(False, False), ok=35, ctl=35, err=0, dead=0):
            flows = {}
            for i, f in enumerate(("gui", "table")):
                flows[f] = {"accept_ok": accept[i], "cannot_run": cannot[i], "required": ctl if i else ctl}
            return {"parity_flows": ["gui", "table"], "parity_roles": {"gui": 1, "table": 2},
                    "parity": {"controls": ctl, "ok": ok, "err": err, "dead": dead,
                               "gaps": err + dead, "accepted": all(accept)},
                    "suite": {"flows": 22, "accepted": 22}, "flows": flows}
        good_wf = wf()
        wf_rows = {"word-dom.flows.gate": {"level": 2, "evidence": [
            "L2 gate-flows re-score: parity flows gui+table — manifest checks 35/35 (100.0%) PASS, "
            "err 0 dead 0 (parity-report.sh arithmetic: PARITY word-dom controls=35 ok=35 err=0 "
            "dead=0 gaps=0); every flow judged like gate/accept.sh — x"]}}
        f1 = check_flows_app("word-dom", "w.json", "word-dom.flows.gate", good_wf, wf_rows)
        f2 = check_flows_app("word-dom", "w.json", "word-dom.flows.gate", None, wf_rows)
        f3 = check_flows_app("word-dom", "w.json", "word-dom.flows.gate", good_wf, {})
        f4 = check_flows_app("word-dom", "w.json", "word-dom.flows.gate",
                             wf(cannot=(False, True)), wf_rows)          # table did not start
        f5 = check_flows_app("word-dom", "w.json", "word-dom.flows.gate",
                             wf(accept=(True, False)), wf_rows)          # row claims L2, acts flow rejected
        f6 = check_flows_app("word-dom", "w.json", "word-dom.flows.gate",
                             wf(ok=34, err=1), wf_rows)                  # ledger numbers drifted
        assert f1 == [], f1
        assert len(f2) == 1 and "missing" in f2[0], f2
        assert len(f3) == 1 and "missing" in f3[0], f3
        assert len(f4) == 1 and "START" in f4[0], f4
        assert len(f5) == 1 and "dictates L1" in f5[0], f5
        assert len(f6) == 1 and "35/35" in f6[0], f6
        assert dict_level(wf(accept=(True, False))) == 1 and dict_level(wf(accept=(False, False))) == 0
        # totals-field reconcile (X-CTX2-LEDGER): field == row scan, or fail
        g_doc = {"totals": {"L0": 0, "L1": 2, "L2": 1, "L3": 0, "L4": 0},
                 "features": [{"feature": "a", "level": 1}, {"feature": "b", "level": 1},
                              {"feature": "c", "level": 2}]}
        b_doc = {"totals": {"L0": 0, "L1": 1, "L2": 1, "L3": 0, "L4": 0},
                 "features": g_doc["features"]}
        t7 = check_totals(g_doc)
        t8 = check_totals(b_doc)
        assert t7 == [], t7
        assert len(t8) == 2 and "L1=1 != row scan 2" in t8[0] and "sums to 2" in t8[1], t8
        print("coverage-check --self-test: ok (5 ribbon reconcile cases + 6 gate-flow reconcile cases + the totals-field case)")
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
    _fk, _fname, _ffid = FLOWS
    _fart = None
    _fpath = os.path.join(HERE, _fname)
    if os.path.exists(_fpath):
        try:
            with open(_fpath, encoding="utf-8") as f:
                _fart = json.load(f)
        except ValueError as e:
            errors.append("%s: %s is not valid JSON (%s)" % (_fk, _fname, e))
    errors.extend(check_flows_app(_fk, _fname, _ffid, _fart, ledger_rows))
    # X-CTX2-LEDGER: the ledger's totals field must equal the row scan (the
    # committed artifact side of the totals-truth fix).
    _ledger_doc = None
    if os.path.exists(ledger_path):
        try:
            with open(ledger_path, encoding="utf-8") as f:
                _ledger_doc = json.load(f)
        except ValueError as e:
            errors.append("totals: ledger.json is not valid JSON (%s)" % e)
    errors.extend(check_totals(_ledger_doc))
    if errors:
        print("coverage: FAIL — %d error(s)" % len(errors))
        for e in errors:
            print("  - " + e)
        return 1
    print("coverage: ok — %d app-ribbon censuses (%s) + the %s gate-flow run reconcile with "
          "their ledger rows; totals field == row scan"
          % (len(APPS), " + ".join(k + "-leptos" for k, _, _ in APPS), FLOWS[0]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
# */
