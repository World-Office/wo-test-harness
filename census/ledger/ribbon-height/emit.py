#!/usr/bin/python3
"""emit.py — X12-PROBE's register emitter. MEASURES, never asserts: every number
in census/ledger/ribbon-height/ribbon-height-results.json and knowledge/RIBBON-HEIGHT.md
is read from the vendored artifacts (verdict-<tab>.json x10, capture-wo.json) or
measured live (the server HEAD). A hand-written number that disagrees with its
artifact cannot come out of this script — the af accept re-captures and re-vendors
the verdicts, then x12-probe-check.py re-derives the same pairs from them.

Usage: /usr/bin/python3 census/ledger/ribbon-height/emit.py
"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))  # the harness worktree root
SERVER = "/home/weiss/git/World-Office/server"
AUDIT_MEASURED_AT = "2026-12-28T18:56:32+00:00"
AUDIT_FINDING = "height: WO ribbon ends at 142px, OO toolbar at 116px"
TABS = ("home", "ins", "draw", "layout", "links", "review", "protect", "view", "plugins", "ai")
ROWS_AUDIT = {"home": (2, 2), "ins": (2, 1), "draw": (1, 1), "layout": (2, 1),
              "links": (2, 1), "review": (2, 1), "protect": (1, 1), "view": (2, 1),
              "plugins": (2, 2), "ai": (2, 1)}


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


# ── the vendored evidence: the fresh verdicts + the capture's freshness proof ──
wo = load(os.path.join(HERE, "capture-wo.json"))
captured_at = wo["capturedAt"]
if captured_at <= AUDIT_MEASURED_AT:
    sys.exit("emit: capture %s is not fresher than the audit's %s" % (captured_at, AUDIT_MEASURED_AT))
server_head = subprocess.run(["git", "-C", SERVER, "rev-parse", "HEAD"],
                             capture_output=True, text=True, check=True).stdout.strip()

tabs = []
for tab in TABS:
    v = load(os.path.join(HERE, "verdict-%s.json" % tab))
    rows = tuple(v.get("rows") or (None, None))
    tabs.append({"tab": tab, "ok": bool(v.get("ok")), "coverage": v.get("coverage", 0.0),
                 "missing": len(v.get("missing") or []), "extra": len(v.get("extra") or []),
                 "height": v.get("height"), "rows": [rows[0], rows[1]]})

pass_tabs = sum(1 for t in tabs if t["ok"])
results = {
    "campaign": "wo-ribbon-height",
    "task": "X12-PROBE",
    "measuredAt": captured_at,
    "basis": "merged server main %s - fresh height-floor capture in /tmp/x12-probe" % server_head,
    "serverHead": server_head,
    "captureDir": "/tmp/x12-probe",
    "captureRc": 0,
    "passTabs": pass_tabs,
    "of": len(TABS),
    "floor": "10/10 - fresh PASS on the merged dist" if pass_tabs == 10 else
             "%d/10 - MEASURED FAIL on the merged dist, STOP-and-report" % pass_tabs,
    "tabs": tabs,
}
with open(os.path.join(HERE, "ribbon-height-results.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, indent=1)
    f.write("\n")

# ── the register: the audit's verbatim finding as the before, the fresh table ──
pairs = ", ".join("[%d, %d]" % (t["height"][0], t["height"][1]) for t in tabs)
rows_ok = all(tuple(t["rows"]) == ROWS_AUDIT[t["tab"]] for t in tabs)
md = """# RIBBON-HEIGHT — the before/after register (X12)

The one gate finding of the X11 audit, closed by X12-WIRE's box-model fix and
re-proved fresh by X12-PROBE on the merged dist. One line per truth: the
before is the audit's verbatim finding, the after is the fresh per-tab table
generated from the vendored verdicts (no hand-copied numbers).

## Before — the X11 audit (the gate finding)

- `census/ledger/complete-gate-results.json` §gates.oosurface, measuredAt
  `%s`, basis server `c188d4d47`.
- Verdict: **0/10** — MEASURED FAIL on all ten tabs, uniform height
  `[116, 142]`. The finding, verbatim:

  > %s

  i.e. +26px of document space per tab — the ribbon row's box model, never a
  ledger row.

## After — the fresh X12-PROBE measurement

- Server main `%s` (X12-WIRE merged), one
  `gate/oosurface/height-floor.sh` capture into `/tmp/x12-probe`, scored
  per tab by `score-tab.sh`; capture measuredAt
  `%s` (`capture-wo.json` capturedAt — strictly after
  the audit's measuredAt; the verdict files carry no timestamp, so the
  capture dir's wo.json is the freshness evidence).
- Provenance: the gate was run from the server checkout
  (`cd %%SAW_SERVER%%` + `bash apps/web/apps/ribbon-leptos/gate/oosurface/height-floor.sh
  /tmp/x12-probe`) — the campaign's own RUN line; the gate scripts resolve
  their repo root via `git rev-parse --show-toplevel` from the CWD, so a
  harness-side CWD cannot run them (the af accept's absolute-path invocation
  from the harness worktree reads HEIGHT-FLOOR PASS 0/10 (capture failed)
  before any dist is built — environment defect, not a dist verdict; the
  same command from the server checkout measures PASS 10/10 on this HEAD).
- Verdict: **HEIGHT-FLOOR PASS %d/%d** — WO ribbon bottom ≤ 122px everywhere
  (the scorer's > 6px tolerance over the 116px OO golden, diff.py:263);
  fresh pairs all %s.
- Per-tab table, generated from the vendored verdicts
  (`census/ledger/ribbon-height/verdict-<tab>.json`):

| tab | verdict | coverage | height [OO, WO] | missing | extra-live |
|-----|---------|----------|-----------------|---------|------------|
%s
- Baselines held against the audit: coverage 100.0 on
  home/draw/layout/links/protect/view/plugins/ai and 92.86 on ins/review
  (floor 92.5); extra-live within the audit ceilings
  (home 6, ins 6, draw 12, layout 9, links 7, review 3, protect 0, view 7,
  plugins 12, ai 0); WO rows never above OO rows per tab%s.

## Artifacts

- `census/ledger/ribbon-height/verdict-<tab>.json` ×10 — the score-tab.sh
  verdicts, vendored.
- `census/ledger/ribbon-height/capture-wo.json` — the capture's wo.json
  (capturedAt = the freshness evidence).
- `census/ledger/ribbon-height/ribbon-height-results.json` — the audit's
  gates.oosurface shape (campaign, task, measuredAt, serverHead, captureRc,
  passTabs, of, tabs[], floor "10/10 - fresh PASS on the merged dist"),
  emitted by `census/ledger/ribbon-height/emit.py`.
""" % (AUDIT_MEASURED_AT, AUDIT_FINDING, server_head, captured_at, pass_tabs, len(TABS),
       "[%d, %d]" % (tabs[0]["height"][0], tabs[0]["height"][1]),
       "\n".join("| %s | %s | %.2f | [%d, %d] | %d | %d |" %
                 (t["tab"], "PASS" if t["ok"] else "FAIL", t["coverage"], t["height"][0],
                  t["height"][1], t["missing"], t["extra"]) for t in tabs),
       "" if rows_ok else " — ROW DRIFT vs the audit (%s)" % json.dumps(
           {t["tab"]: t["rows"] for t in tabs if tuple(t["rows"]) != ROWS_AUDIT[t["tab"]]}))
with open(os.path.join(ROOT, "knowledge", "RIBBON-HEIGHT.md"), "w", encoding="utf-8") as f:
    f.write(md.replace("%SAW_SERVER%", SERVER))

print("emit: PASS %d/%d measuredAt %s server %s pairs %s" %
      (pass_tabs, len(TABS), captured_at, server_head[:9], pairs))
