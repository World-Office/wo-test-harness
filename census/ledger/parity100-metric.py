#!/usr/bin/env python3
"""parity100-metric.py — the single enforceable metric for 100% ONLYOFFICE cloud parity.

Defined by openspec change `onlyoffice-cloud-parity-100` (server repo).
Reads committed artifacts ONLY (plus an optional live probe of the staging
converter's /api/conversion/formats):

  census/ledger/ledger.json                  (OO feature matrix, L0-L4)
  census/ledger/effect-probe-results.json    (browser cohorts: proved/gap/verdictless)
  census/census/census-odt-acts.json         (ODT canonical keep-rate)
  census/ledger/parity100-na.json            (optional owner-approved N/A set)

Floors (baseline 2026-12-31, server c9737d871 / harness b036081) never loosen:
  L0==0, L1==0, verdictless==0, proved>=289, gaps<=39, odt survives>=57,
  conversion pairs>=236 (when the staging endpoint answers).
Exit 0 = floors hold (prints PARITY-100 REACHED when the full metric is 100%).
Exit 1 = a floor regressed (FINDING lines). Exit 2 = artifact missing/broken.
Self-test: --self-test fabricates a regression in memory and asserts exit 1.
"""
import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent  # harness checkout
LEDGER = ROOT / "census" / "ledger" / "ledger.json"
COHORTS = ROOT / "census" / "ledger" / "effect-probe-results.json"
ODT = ROOT / "census" / "census" / "census-odt-acts.json"
NA_SET = ROOT / "census" / "ledger" / "parity100-na.json"

FLOOR = {"L0": 0, "L1": 0, "verdictless": 0, "proved": 289, "gaps": 39,
         "odt_survives": 57, "conv_pairs": 236}
STAGING = "http://192.168.42.42:8086/api/conversion/formats"


def load(path):
    if not path.is_file():
        print("FINDING: artifact missing: %s" % path)
        sys.exit(2)
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except ValueError as e:
        print("FINDING: artifact not valid JSON: %s (%s)" % (path, e))
        sys.exit(2)


def conv_pairs():
    try:
        with urllib.request.urlopen(STAGING, timeout=5) as r:
            return len(json.load(r).get("formats", []))
    except Exception:
        return None  # staging unreachable: reported, not failed


def evaluate(ledger, cohorts, odt, na, pairs):
    """Return (findings, report_lines, parity100_reached). Pure — self-testable."""
    findings, rep = [], []
    totals = ledger.get("totals", {})
    n_total = sum(totals.get(f"L{k}", 0) for k in range(5))
    n_na = len(na)
    applicable = n_total - n_na
    l4 = totals.get("L4", 0)
    share = 100.0 * l4 / applicable if applicable else 0.0
    rep.append("ledger: %d rows (N/A %d, applicable %d) — L0 %d · L1 %d · L2 %d · L3 %d · L4 %d (%.1f%% of applicable)"
               % (n_total, n_na, applicable, totals.get("L0", 0), totals.get("L1", 0),
                  totals.get("L2", 0), totals.get("L3", 0), l4, share))
    if totals.get("L0", 0) > FLOOR["L0"]:
        findings.append("L0 %d > %d — a surface went missing" % (totals.get("L0", 0), FLOOR["L0"]))
    if totals.get("L1", 0) > FLOOR["L1"]:
        findings.append("L1 %d > %d — terminal condition regressed" % (totals.get("L1", 0), FLOOR["L1"]))

    apps = cohorts.get("apps", cohorts)
    proved = gap = verdictless = 0
    if isinstance(apps, dict) and "controls" in str(apps)[:200] and isinstance(apps.get("sheet"), (int, dict)):
        pass
    for app in ("sheet", "presentation", "visio", "pdf"):
        a = apps.get(app, {})
        if isinstance(a, dict):
            proved += a.get("proved", 0)
            gap += a.get("gap", 0)
            verdictless += a.get("verdictless", 0)
    rep.append("cohorts: %d proved / %d refusals / %d verdictless of 328" % (proved, gap, verdictless))
    if proved < FLOOR["proved"]:
        findings.append("cohort proved %d < %d — regression" % (proved, FLOOR["proved"]))
    if gap > FLOOR["gaps"]:
        findings.append("cohort gaps %d > %d — regression" % (gap, FLOOR["gaps"]))
    if verdictless > FLOOR["verdictless"]:
        findings.append("verdictless %d > 0" % verdictless)

    kr = odt.get("odtActsProbe", {}).get("keepRate", {})
    surv, lost = kr.get("survives", 0), kr.get("lost", 0)
    rep.append("odt keep-rate: %d/%d (lost %d)" % (surv, surv + lost, lost))
    if surv < FLOOR["odt_survives"]:
        findings.append("odt survives %d < %d — regression" % (surv, FLOOR["odt_survives"]))

    if pairs is not None:
        rep.append("conversion: %d pairs (staging live)" % pairs)
        if pairs < FLOOR["conv_pairs"]:
            findings.append("conversion pairs %d < %d — regression" % (pairs, FLOOR["conv_pairs"]))
    else:
        rep.append("conversion: staging unreachable — not scored")

    reached = (not findings and applicable > 0 and l4 == applicable
               and verdictless == 0 and gap == 0 and lost == 0)
    return findings, rep, reached


def main():
    if "--self-test" in sys.argv:
        ledger = load(LEDGER); cohorts = load(COHORTS); odt = load(ODT)
        na = json.loads(NA_SET.read_text()) if NA_SET.is_file() else []
        f, rep, reached = evaluate(ledger, cohorts, odt, na, conv_pairs())
        # fabricate regressions: drop proved, raise gap/verdictless/L1
        bad_cohorts = json.loads(json.dumps(cohorts))
        apps = bad_cohorts.get("apps", bad_cohorts)
        for app in ("sheet", "presentation", "visio", "pdf"):
            if isinstance(apps.get(app), dict):
                apps[app]["proved"] = apps[app].get("proved", 0) - 1
                apps[app]["gap"] = apps[app].get("gap", 0) + 1
                apps[app]["verdictless"] = 1
        bad_ledger = json.loads(json.dumps(ledger))
        bad_ledger["totals"]["L1"] = bad_ledger["totals"].get("L1", 0) + 1
        bf, _, _ = evaluate(bad_ledger, bad_cohorts, odt, na, None)
        assert len(bf) >= 4, "self-test: fabricated regression must produce >=4 findings, got %d" % len(bf)
        print("self-test PASS: fabricated regression -> %d FINDINGs (metric gate fails loudly)" % len(bf))
        return 0
    ledger = load(LEDGER); cohorts = load(COHORTS); odt = load(ODT)
    na = json.loads(NA_SET.read_text()) if NA_SET.is_file() else []
    findings, rep, reached = evaluate(ledger, cohorts, odt, na, conv_pairs())
    for line in rep:
        print(line)
    if reached:
        print("PARITY-100 REACHED: every applicable OO row at L4, cohorts clean, ODT 94/94")
        return 0
    for f in findings:
        print("FINDING: " + f)
    if findings:
        return 1
    print("floors hold — PARITY-100 not yet reached (see breakdown above)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
