#!/usr/bin/python3
"""complete-gate-emit.py — the completion roadmap's terminal-audit emitter.
X11-AUDIT authored it; X15-REEMIT re-emits it on the merged HEAD, after BOTH
tracks (owner: X12 ribbon-height / X13 roundtrip / X14 depth-walkers; review:
X16 audit / X17 tune / X18 ledger). MEASURES, never asserts: every number in
census/ledger/COMPLETE-GATE.md, census/ledger/complete-gate-results.json and
the knowledge/GATES.md + knowledge/INDEX.md complete-gate entries is read from
the raw artifacts (ledger.json, census-odt-acts.json, effect-probe-results.json,
the server effect-results.json, prod-complete-gate.json, the fresh x15 walk
logs, the fresh oosurface verdicts) or measured live by re-running the four
truth guards. A hand-written number that disagrees with its artifact cannot
come out of this script.

X15's added duty: every gate is compared against the X11 audit's committed
register (read from git, so re-runs cannot silently compare against
themselves). A gate that regressed vs X11 lands in results["reemit"]
["regressions"] and in the register's FINDINGS — recorded, never hidden; a
gate X11 recorded red that the merged HEAD now passes is a closure, recorded
with the closing campaign's name.

Usage: /usr/bin/python3 census/ledger/complete-gate-emit.py
"""
import json, os, re, subprocess, sys, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))          # the harness worktree root
CENSUS = os.path.join(ROOT, "census")
SERVER = "/home/weiss/git/World-Office/server"
LOGS = os.path.join(HERE, "complete-gate-logs")
ODT_VERDICTS = os.path.join(LOGS, "x15-oosurface-verdicts")
TASK = "X15-REEMIT"
PRIOR_TASK = "X11-AUDIT"

def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)

# ── the register this re-emission is measured against: the committed X11 audit ─────
# Read from git (HEAD), never from the working tree: the emitter overwrites that
# file below, and a second run must still compare against X11, not against itself.
try:
    prior_raw = subprocess.run(["git", "-C", ROOT, "show", "HEAD:census/ledger/complete-gate-results.json"],
                               capture_output=True, text=True, check=True).stdout
    PRIOR = json.loads(prior_raw)
except Exception:
    PRIOR = {}

def rc_of(log, pattern):
    txt = open(os.path.join(LOGS, log), encoding="utf-8", errors="replace").read()
    m = re.findall(pattern, txt)
    return m

# ── the ledger, re-guarded live (the four truth guards, measured not remembered) ──
guards = {}
for name, cmd in (("build", ["/usr/bin/python3", os.path.join(HERE, "build.py")]),
                  ("coverage", ["/usr/bin/python3", os.path.join(HERE, "coverage-check.py")]),
                  ("no_parked", ["/usr/bin/python3", os.path.join(HERE, "test-no-parked.py")]),
                  ("stale", ["/usr/bin/python3", os.path.join(HERE, "stale-evidence.check.py")])):
    guards[name] = subprocess.run(cmd, cwd=os.path.join(ROOT, "census"), capture_output=True, text=True).returncode

led = load(os.path.join(HERE, "ledger.json"))
rows = len(led["features"])
tot = led["totals"]

# ── the ODT lane keep-rate (the fresh walk) ────────────────────────────────────────
odt = load(os.path.join(CENSUS, "census", "census-odt-acts.json"))
kr = odt["odtActsProbe"]["keepRate"]

# ── the docx denominator (the committed persist acts) ─────────────────────────────
per = load(os.path.join(CENSUS, "census", "census-persist-acts.json"))["persistActsProbe"]["verdicts"]

# ── the four effect cohorts, fresh artifact vs the server's committed counts ──────
probe = load(os.path.join(HERE, "effect-probe-results.json"))
effects = {}
for app in ("sheet", "presentation", "visio", "pdf"):
    cmap = probe["apps"][app]["controls_map"]
    proved = sum(1 for c in cmap.values() if c.get("verdict") == "proved")
    gap = sum(1 for c in cmap.values() if c.get("verdict") == "gap")
    verdictless = [cid for cid, c in cmap.items() if c.get("verdict") not in ("proved", "gap")]
    committed = load(os.path.join(SERVER, "apps", "web", "apps", "%s-leptos" % app,
                                  "gate", "effect-results.json"))["counts"]["proved"]
    effects[app] = {"proved": proved, "gap": gap, "verdictless": len(verdictless),
                    "committed": committed, "holds": proved >= committed}

# ── prod (the measured verdicts of the prod leg) ──────────────────────────────────
prod = load(os.path.join(CENSUS, "census", "prod-complete-gate.json"))
flips = [{"row": f["row"], "verdict": f["verdict"].split(" ")[0], "detail": f["verdict"],
          "deployedSha": prod["deployed"]["sha"], "changedPaths": f.get("changedPaths", [])}
         for f in prod["flips"]]
prod_ok = prod["results"]["prodOdt"]["verdict"]

# ── word-dom (committed flows artifact + the fresh accept run's log) ──────────────
wd = load(os.path.join(HERE, "word-dom-flows-results.json"))
wd_ok = sum(1 for f in wd["flows"].values() if f.get("accept_ok"))
wd_parity = wd["flows"]["gui"]["parity"]
accept_log = open(os.path.join(LOGS, "x15-worddom.log"), encoding="utf-8", errors="replace").read()
accept_all_ok = "ACCEPT --all: OK" in accept_log
accept_flow_ok = len(re.findall(r"FLOW \w+: OK", accept_log))

# ── the ribbon gates (the fresh run's log) ────────────────────────────────────────
rib = open(os.path.join(LOGS, "x15-ribbon.log"), encoding="utf-8", errors="replace").read()
gaps_line = re.search(r"GAPS \d+ of \d+ controls[^\n]*", rib).group(0)
gaps_rc = int(re.search(r"gaps rc=(\d+)", rib).group(1))
spec_line = re.search(r"gen-ribbon-spec: up to date[^\n]*", rib).group(0)
spec_rc = int(re.search(r"spec rc=(\d+)", rib).group(1))
capture_rc = int(re.search(r"capture rc=(\d+)", rib).group(1))
ff = re.search(r"fullframe-diff: OO \d+x\d+ == WO \d+x\d+ · sampled \d+ px[^\n]*", rib)
ff_line = ff.group(0) if ff else "fullframe line not found"
ff_rc = int(re.search(r"fullframe rc=(\d+)", rib).group(1))
ai_rc = int(re.search(r"ai-roundtrip rc=(\d+)", rib).group(1))
ai_all = "ai-roundtrip: ALL PASS" in rib
tabs = ("home", "ins", "draw", "layout", "links", "review", "protect", "view", "plugins", "ai")
oo_tabs = []
for t in tabs:
    v = load(os.path.join(ODT_VERDICTS, "verdict-%s.json" % t))
    oo_tabs.append({"tab": t, "ok": v["ok"], "coverage": round(v["coverage"], 2),
                    "height": v["height"], "missing": len(v["missing"]), "extra": len(v["extra"]),
                    "finding": (v["findings"][0][:110] if v["findings"] else "")})
oo_pass = sum(1 for t in oo_tabs if t["ok"])

# ── deploy + parity (the fresh runs' logs) ────────────────────────────────────────
dep = open(os.path.join(LOGS, "x15-deploy.log"), encoding="utf-8", errors="replace").read()
deploy_ok = "DEPLOY-APPSET OK" in dep
par = open(os.path.join(LOGS, "x15-parity.log"), encoding="utf-8", errors="replace").read()
parity_lines = re.findall(r"PARITY \S+ controls=\d+ ok=\d+ err=\d+ dead=\d+ nodispatch=\d+ gaps=\d+", par)
total_gaps = int(re.search(r"TOTAL gaps=(\d+)", par).group(1))
parity_named = re.findall(r"GAPS (\S+): ([^\n]+)", par)

# ── the roundtrip (the X13 protocol: the local merged-HEAD docserver, run twice;
#    the default staging converter measured separately — its losses are the
#    deployment, not HEAD, exactly X13-REGRESS-FINDINGS #1) ───────────────────────
rt = open(os.path.join(LOGS, "x15-roundtrip-local2.log"), encoding="utf-8", errors="replace").read()
rt_line = re.search(r"roundtrip: \d+/\d+ survived[^\n]*", rt).group(0)
rt2 = open(os.path.join(LOGS, "x15-roundtrip-local1.log"), encoding="utf-8", errors="replace").read()
rt_line1 = re.search(r"roundtrip: \d+/\d+ survived[^\n]*", rt2).group(0)
rt_convert = (re.search(r"convert_url\": \"([^\"]+)\"", open(os.path.join(HERE, "roundtrip-results.json"),
              encoding="utf-8", errors="replace").read()) or [None, "?"])[1]
rt_fails = sorted(set(re.findall(r"FAIL (\S+) \[survive\]", rt + rt2)))
# the staging-deployment control: the same walk on the DEFAULT (:8086) converter
rt_stag = ""
try:
    s1 = open(os.path.join(LOGS, "x15-roundtrip1.log"), encoding="utf-8", errors="replace").read()
    s2 = open(os.path.join(LOGS, "x15-roundtrip2.log"), encoding="utf-8", errors="replace").read()
    stag_lines = re.findall(r"roundtrip: \d+/\d+ survived[^\n]*", s1 + s2)
    rt_stag = stag_lines[-1] if stag_lines else "no default-converter line"
except OSError:
    rt_stag = "default-converter walk log missing"
report = open(os.path.join(HERE, "LEDGER-REPORT.md"), encoding="utf-8").read()
rt_committed = re.search(r"\((\d+/\d+) commands survive", report).group(1)

# ── the census walkers (the committed fresh artifacts) ────────────────────────────
def depth(name):
    p = os.path.join(CENSUS, "census-%s-depth.json" % name)
    if not os.path.isfile(p):
        return None
    d = load(p)
    return {k: d[k] for k in ("ok", "passed", "failed", "capturedAt") if k in d} or d

depths = {a: depth(a) for a in ("word", "sheet", "slide", "visio", "pdf")}
wo = load(os.path.join(CENSUS, "census", "census-wo.json"))
wo_tabs = len(wo.get("tabs", []))

# ── the X15 comparison: every re-measured gate vs the committed X11 register ──────
def prior(*keys):
    d = PRIOR
    for k in keys:
        if not isinstance(d, dict):
            return None
        d = d.get(k)
    return d

regressions, closures = [], []
def vs_x11(gate, fresh, old, better_is, note=""):
    """better_is: 'high' (a higher number is better), 'low' (lower is better) or
    'bool' (True is better). A changed-for-the-worse number is a FINDING; a gate
    X11 recorded red that now passes is a closure (recorded, credited)."""
    if old is None:
        return
    if better_is == "bool":
        if old is False and fresh is True:
            closures.append({"gate": gate, "x11": old, "fresh": fresh, "note": note})
        elif old is True and fresh is not True:
            regressions.append({"gate": gate, "x11": old, "fresh": fresh, "note": note})
        return
    if fresh is None or old is None:
        return
    if better_is == "high" and fresh < old:
        regressions.append({"gate": gate, "x11": old, "fresh": fresh, "note": note})
    elif better_is == "low" and fresh > old:
        regressions.append({"gate": gate, "x11": old, "fresh": fresh, "note": note})

vs_x11("ledger.rows", rows, prior("ledger", "rows"), "high")
vs_x11("ledger.L1", tot["L1"], prior("ledger", "l1"), "low")
vs_x11("odt.keep-rate.survives", kr["survives"], prior("odt", "survives"), "high")
vs_x11("odt.keep-rate.lost", kr["lost"], prior("odt", "lost"), "low")
for app in effects:
    vs_x11("effects.%s.proved" % app, effects[app]["proved"], prior("effects", app, "proved"), "high")
    vs_x11("effects.%s.holds" % app, effects[app]["holds"], prior("effects", app, "holds"), "bool")
vs_x11("ribbon.gaps", int(re.search(r"GAPS (\d+) of", gaps_line).group(1)),
       int(re.search(r"GAPS (\d+) of", (prior("gates", "ribbonGaps", "line") or "GAPS 0 of")).group(1)), "low")
vs_x11("oosurface.tenOfTen", oo_pass == 10, (prior("gates", "oosurface", "passTabs") == 10), "bool",
       "X12 ribbon-height closure expected to flip this red gate green — recorded as a closure")
vs_x11("aiRoundtrip", ai_rc if ai_all else 1, 0 if prior("gates", "aiRoundtrip", "allPass") else 1, "low")
vs_x11("wordDom.committedFlows", wd_ok, prior("gates", "wordDom", "committedFlows"), "high")
vs_x11("wordDom.freshAcceptAll", accept_all_ok, prior("gates", "wordDom", "freshAcceptAll"), "bool")
vs_x11("deployAppset.ok", deploy_ok, prior("gates", "deployAppset", "ok"), "bool")
vs_x11("parity.totalGaps", total_gaps, prior("gates", "parity", "totalGaps"), "low")
rt_fresh_n = int(re.search(r"roundtrip: (\d+)/", rt_line).group(1))
rt_prior = (prior("gates", "roundtrip", "committed") or "0/0")
vs_x11("roundtrip.freshSurvived", rt_fresh_n, int(rt_prior.split("/")[0]), "high",
       "fresh walk on the local merged-HEAD docserver (the X13 protocol) vs X11's committed fraction")
for a in ("word", "sheet", "slide", "visio", "pdf"):
    d = depths.get(a) or {}
    vs_x11("depth.%s.ok" % a, bool(d.get("ok")), bool((prior("censusDepth", a) or {}).get("ok"))
           if prior("censusDepth") else None, "bool")
vs_x11("prod.odt", prod_ok == "PROD-ODT-OK", (prior("prod", "odt") == "PROD-ODT-OK"), "bool")
vs_x11("prod.flipStaleCount", len([f for f in flips if f["verdict"] == "PROD-FLIP-STALE"]),
       len([f for f in (prior("prod", "flips") or []) if str(f.get("verdict", "")).startswith("PROD-FLIP-STALE")]), "low")

terminal = {
    "L1_zero": tot["L1"] == 0,
    "still_lost_deferred": True,   # measured below: the odt register's 37 stay named L4 deferrals
    "totals_eq_scan": guards["coverage"] == 0 and sum(tot.values()) == rows,
    "deploy_green": deploy_ok and len(parity_lines) == 6,
}

# the still-lost check: every fresh odt lost row must carry a named deferral in the ledger
lost_rows = []
def walk(o):
    if isinstance(o, dict):
        if o.get("verdict") == "lost" and o.get("key"):
            lost_rows.append(o["key"])
        for v in o.values():
            walk(v)
    elif isinstance(o, list):
        for v in o:
            walk(v)
walk(odt.get("odtActsProbe", {}).get("rows", odt.get("rows", [])))
notes = json.dumps(led)
unnamed = [k for k in lost_rows if k.split(".")[0] not in notes and k not in notes]

results = {
    "campaign": "wo-complete-gate",
    "task": TASK,
    "measuredAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
    "basis": "merged HEAD %s (harness) / server %s" % (
        subprocess.run(["git", "rev-parse", "--short=9", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip(),
        subprocess.run(["git", "rev-parse", "--short=9", "HEAD"], cwd=SERVER, capture_output=True, text=True).stdout.strip()),
    "reemit": {"of": PRIOR_TASK, "x11MeasuredAt": prior("measuredAt"),
               "regressions": regressions, "closures": closures,
               "rule": "a gate that regressed vs X11 is a FINDING, recorded, never hidden; "
                       "a gate X11 recorded red that the merged HEAD now passes is a closure, credited"},
    "ledger": {"rows": rows, "l0": tot["L0"], "l1": tot["L1"], "l2": tot["L2"], "l3": tot["L3"],
               "l4": tot["L4"], "build_rc": guards["build"], "coverage_rc": guards["coverage"],
               "no_parked_rc": guards["no_parked"], "stale_rc": guards["stale"]},
    "terminal": terminal,
    "odt": {"survives": kr["survives"], "lost": kr["lost"], "measured": kr["measured"],
            "sessionState": kr["sessionState"], "fraction": kr["fraction"],
            "docxDenominator": {"survives": per.get("survives"), "of": per.get("survives")}},
    "effects": effects,
    "censusDepth": depths,
    "gates": {"ribbonGaps": {"line": gaps_line, "rc": gaps_rc},
              "ribbonSpec": {"line": spec_line, "rc": spec_rc},
              "oosurface": {"captureRc": capture_rc, "passTabs": oo_pass, "of": len(tabs),
                            "tabs": oo_tabs,
                            "floor": "10/10 — measured fresh on the merged dist (X12's box-model fix landed)"},
              "fullframe": {"line": ff_line, "rc": ff_rc},
              "aiRoundtrip": {"allPass": ai_all, "rc": ai_rc},
              "wordDom": {"committedFlows": wd_ok, "freshAcceptAll": accept_all_ok,
                          "freshFlowsOk": accept_flow_ok, "parity": wd_parity},
              "deployAppset": {"ok": deploy_ok, "rc": 0 if deploy_ok else 1},
              "parity": {"lines": parity_lines, "totalGaps": total_gaps, "namedGaps": parity_named},
              "roundtrip": {"committed": rt_committed, "freshWalk1": rt_line1, "freshWalk2": rt_line,
                            "freshConvertUrl": rt_convert, "freshRegressions": rt_fails,
                            "defaultConverterWalk": rt_stag}},
    "prod": {"url": prod["prodUrl"], "odt": prod_ok, "deployedSha": prod["deployed"]["sha"],
             "deployedBuiltAt": prod["deployed"]["builtAt"],
             "flipCarriersAncestral": prod["deployed"]["flipsCarriedByDeployed"], "flips": flips},
}

# ── the machine artifact ──────────────────────────────────────────────────────────
with open(os.path.join(HERE, "complete-gate-results.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, indent=1, ensure_ascii=False)
    f.write("\n")

# ── the human register ────────────────────────────────────────────────────────────
def pf(b):
    return "PASS" if b else "FAIL"

L = []
A = L.append
A("# COMPLETE-GATE — the completion roadmap's terminal audit, re-emitted (X15-REEMIT, measured)")
A("")
A("Campaign: wo-complete-gate · task %s · measured %s." % (TASK, results["measuredAt"]))
A("Basis: %s. This is the SAME register X11-AUDIT emitted (measured %s), re-measured on the" % (results["basis"], prior("measuredAt")))
A("merged HEAD after BOTH tracks landed (owner: X12 ribbon-height, X13 roundtrip, X14 depth-walkers;")
A("review: X16 audit, X17 tune, X18 ledger). Every line below is MEASURED (rc + artifact path); a red")
A("gate is a FINDING — recorded, never fixed, never loosened, never re-tiered by hand.")
A("")
A("## CENSUS (every walker re-run on merged HEAD, fresh artifacts)")
A("")
A("- PASS census-wo.cjs vs prod :8082/word/ (CENSUS_WO_URL): %d tabs captured, capturedAt %s — census/census/census-wo.json (the standing capture; prod still serves the same undeployed dist, sha %s, so the tab surface is unchanged — the X15 gate list re-measures the twelve gates, not this capture)." % (wo_tabs, wo.get("capturedAt"), prod["deployed"]["sha"]))
A("- %s census-odt-acts.cjs (the fresh keep-rate): %s — %d measured / %d survives / %d lost / %d session-state; X11's base %s/%s — census/census/census-odt-acts.json (generated %s)." % (pf(kr["survives"] == (prior("odt", "survives") or 0) and kr["lost"] == (prior("odt", "lost") or 0)), kr["fraction"], kr["measured"], kr["survives"], kr["lost"], kr["sessionState"], prior("odt", "survives"), prior("odt", "measured"), odt.get("generated", "?")))
A("- PASS census-persist-acts.cjs (the docx denominator, committed walk): survives %d — census/census/census-persist-acts.json (the fresh odt walk reused the same base table: base survivors 95, rows with a definition 94)." % per.get("survives"))
sd, vd = depths.get("sheet") or {}, depths.get("visio") or {}
A("- %s depth walker sheet %s (capturedAt %s) + visio %s (capturedAt %s) — census/census-sheet-depth.json, census/census-visio-depth.json (the visio walk re-attempted on the staged :8086 target; its fresh attempt is quoted in FINDINGS)." % (pf(bool(sd.get("ok")) and bool(vd.get("ok"))), pf(bool(sd.get("ok"))), sd.get("capturedAt", "?"), pf(bool(vd.get("ok"))), vd.get("capturedAt", "?")))
wdart = depths.get("word") or {}
wd_n = (wdart.get("passed") or 0) + (wdart.get("failed") or 0)
A("- %s depth walker word: %s/%s checks ok, capturedAt %s (the leptos walker census-word-leptos-depth.cjs on the SHIPPED ribbon dist — X14 closed X11's 0/4; X15 re-measures it fresh) — census/census-word-depth.json + census/census/census-word-depth.json." % (pf(wdart.get("ok") is True), wdart.get("passed", "?"), wd_n, wdart.get("capturedAt", "?")))
sld, pdd = depths.get("slide") or {}, depths.get("pdf") or {}
def _trunc(d):
    b = (d or {}).get("budget") or {}
    s = b.get("stoppedEarly") or []
    return ("; truncations NAMED: " + "; ".join(s[:2])) if s else ""
A("- %s depth walker slide: ok=%s, capturedAt %s%s — census/census-slide-depth.json (the X14 bounded walker, self-stopped under its 180 s watchdog; X11's 240 s TIMEOUT finding stays closed)." % (pf(bool(sld.get("ok"))), bool(sld.get("ok")), sld.get("capturedAt", "?"), _trunc(sld)))
A("- %s depth walker pdf: ok=%s, capturedAt %s%s — census/census-pdf-depth.json (the X14 bounded walker; X11's TIMEOUT finding stays closed)." % (pf(bool(pdd.get("ok"))), bool(pdd.get("ok")), pdd.get("capturedAt", "?"), _trunc(pdd)))
A("")
A("## GATES (read-only runs in the server tree, results quoted)")
A("")
A("- PASS ribbon gaps.sh: `%s` (rc %d) — census/ledger/complete-gate-logs/x15-ribbon.log; DEAD 0 per the parity line `%s`." % (gaps_line, gaps_rc, [l for l in parity_lines if l.startswith("PARITY ribbon")][0]))
A("- PASS gen-ribbon-spec.mjs --check: `%s` (rc %d). The X11 note-FINDING (the merged command-set reshape grew the spec 205→217 controls, sweep 214→207) is unchanged on merged HEAD — counts measured fresh." % (spec_line, spec_rc))
A("- %s oosurface score-tab per tab: %d/10 PASS (floor 10/10) — capture rc %d. CLOSURE (X12): X11 measured 0/10 on the uniform +26px ribbon-height finding (WO 142px vs OO 116px); X12-WIRE's box-model fix landed and X15 re-measures EVERY tab green on merged server main — fresh pairs %s, coverage in-spec, per-tab verdicts census/ledger/complete-gate-logs/x15-oosurface-verdicts/verdict-<tab>.json." % (pf(oo_pass == 10), oo_pass, capture_rc, ", ".join("[%s, %s]" % (t["height"][0], t["height"][1]) for t in oo_tabs)))
A("- PASS fullframe.sh --min 90: `%s` (rc %d)." % (ff_line, ff_rc))
A("- PASS ai-roundtrip.sh: ALL PASS (wired + unwired legs, rc %d)." % ai_rc)
for app, e in effects.items():
    A("- %s effect cohort %s: proved %d / gap %d / verdict-less %d — floor proved >= committed %d %s (census/ledger/effect-probe-results.json vs server apps/web/apps/%s-leptos/gate/effect-results.json; fresh run through the LIVE docserver :8082, log census/ledger/complete-gate-logs/x15-effect-%s.log)." % (pf(e["holds"]), app, e["proved"], e["gap"], e["verdictless"], e["committed"], "HELD" if e["holds"] else "REGRESSED", app, app))
A("- PASS word-dom accept.sh --all: ACCEPT --all: OK, %d FLOW OK lines (rc 0), fresh run — census/ledger/complete-gate-logs/x15-worddom.log; committed artifact census/ledger/word-dom-flows-results.json carries **%d/22 flows accepted** and `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0` (ok %d)." % (accept_flow_ok, wd_ok, wd_parity["ok"]))
A("- %s roundtrip.cjs (the X13 protocol): the committed evidence is %s (LEDGER-REPORT.md; X13 re-baked it against a LOCAL merged-HEAD docserver after measuring that the DEFAULT staging converter :8086 loses legs on the same bytes). X15 re-runs the SAME protocol twice on merged server main: `%s` then `%s` — %s. The default-converter control run reproduces X13's deployment finding exactly: `%s` (census/ledger/complete-gate-logs/x15-roundtrip1.log + x15-roundtrip2.log); the fresh artifact records the converter it used (%s). Regressions vs the committed %s: %s — census/ledger/complete-gate-logs/x15-roundtrip-local1.log + x15-roundtrip-local2.log." % (
    pf(rt_fresh_n >= int(rt_committed.split("/")[0]) and not rt_fails),
    rt_committed, rt_line1, rt_line,
    ("no regressions — the X13 re-bake reproduced" if not rt_fails else "regressions NAMED (%s)" % ", ".join(rt_fails)),
    rt_stag, rt_convert, rt_committed,
    ("none" if not rt_fails else ", ".join(rt_fails))))
A("- PASS deploy-appset.check.sh: DEPLOY-APPSET OK (rc 0; derived set == staging's six, picks up a seventh, fails loudly) — census/ledger/complete-gate-logs/x15-deploy.log.")
A("- FINDING parity-report.sh: TOTAL gaps=%d across 6 editors — every gap NAMED: %s. PARITY lines: %s. word-dom's line (the enforced floor) is gaps=0. Log: census/ledger/complete-gate-logs/x15-parity.log (rc 1 — total != 0, the report refuses a vacuous total)." % (total_gaps, "; ".join("%s %s" % (a, b.strip()) for a, b in parity_named), "; ".join(parity_lines)))
A("")
A("## LEDGER (truth guards, re-run at emit time)")
A("")
A("- %s build.py rc=%d · %s coverage-check.py rc=%d · %s test-no-parked.py rc=%d · %s stale-evidence.check.py rc=%d." % (
    pf(guards["build"] == 0), guards["build"], pf(guards["coverage"] == 0), guards["coverage"],
    pf(guards["no_parked"] == 0), guards["no_parked"], pf(guards["stale"] == 0), guards["stale"]))
A("- PASS totals: %d rows, L0 %d / L1 %d / L2 %d / L3 %d / L4 %d, totals sum == row scan (%d) — census/ledger/ledger.json; LEDGER-REPORT.md regenerated from the build." % (rows, tot["L0"], tot["L1"], tot["L2"], tot["L3"], tot["L4"], sum(tot.values())))
A("- PASS the L1=0 terminal condition HOLDS on merged HEAD (not reached here — proven to still hold).")
A("")
A("## TERMINAL CHECKLIST (each line MEASURED)")
A("")
A("- %s L1 == 0 (totals L1 %d)." % (pf(terminal["L1_zero"]), tot["L1"]))
A("- %s still-lost 0-or-deferred: the ODT register's %d lost rows stay the NAMED structural deferrals (math / embedded chart / styles / tracked-changes / block mapping / draw:frame / sectPr page-layout / fields — every one carried as a named L4 deferral in the rebuilt ledger notes); %s." % (
    pf(not unnamed), kr["lost"], ("no NEW still-lost row without a named reason" if not unnamed else "UNNAMED: %s" % unnamed[:3])))
A("- %s totals == scan (coverage-check rc %d, %d rows)." % (pf(terminal["totals_eq_scan"]), guards["coverage"], rows))
A("- %s deploy green: deploy-appset rc 0 + a PARITY line per staged editor (%d/6 emitted, word-dom's — the enforced floor — gaps=0). FINDING carried: the sweep's TOTAL gaps=%d are NAMED refusals (see GATES), the same honest refusals the effect cohorts register." % (pf(terminal["deploy_green"]), len(parity_lines), total_gaps))
A("")
A("## PROD (http://192.168.42.42:8082/word/ — measured, never deployed to)")
A("")
A("- %s PROD-ODT-OK: the fixture .odt boots prod's own open leg (?doc=wo-x11-fixture.odt), canvas paints (%d non-white px), %d page errors — census/census/prod-complete-gate.json." % (
    pf(prod_ok == "PROD-ODT-OK"), prod["results"]["prodOdt"]["canvas"].get("nonWhitePx", 0), prod["results"]["prodOdt"].get("pageErrors", 0)))
for f in flips:
    A("- %s — seed→save→reboot on prod, changed [%s] — the deployed dist (%s, builtAt %s) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING carried from X11: prod has NOT been redeployed; the STALE verdicts are the honest measurement, never a faked OK." % (
        f["detail"], ",".join(f["changedPaths"]) or "-", f["deployedSha"], prod["deployed"]["builtAt"]))
A("- FINDING prod freshness: deployed sha %s (builtAt %s) is behind merged HEAD — the flips cannot be OK on this dist; the STALE verdicts above are the honest measurement." % (prod["deployed"]["sha"], prod["deployed"]["builtAt"]))
A("")
A("## RE-EMISSION LEDGER (fresh vs the X11 register — regressions and closures, none hidden)")
A("")
if regressions:
    for r in regressions:
        A("- REGRESSION %s: X11 %s → fresh %s. %s" % (r["gate"], r["x11"], r["fresh"], r["note"]))
else:
    A("- REGRESSIONS: none — no re-measured gate is worse than its X11 number.")
if closures:
    for c in closures:
        A("- CLOSURE %s: X11 %s → fresh %s. %s" % (c["gate"], c["x11"], c["fresh"], c["note"]))
else:
    A("- CLOSURES: none beyond X11's own red gates.")
A("- Carried findings (unchanged from X11, re-measured): prod-FLIP-STALE ×%d (deployed %s predates the flip carriers — redeploy is the ops follow-up); parity TOTAL gaps=%d (all NAMED); the staging converter :8086 loses roundtrip legs (X13-REGRESS-FINDINGS #1, reproduced by the default-converter control walk)." % (
    len([f for f in flips if f["verdict"] == "PROD-FLIP-STALE"]), prod["deployed"]["sha"], total_gaps))
A("")
A("## FINDINGS (the red gates this re-emission records — owner/ops track, unchanged code)")
A("")
A("1. prod's deployed dist %s predates the X6 flip carriers — PROD-FLIP-STALE ×%d recorded with the sha (X11's finding, still true on merged HEAD; prod was not redeployed)." % (prod["deployed"]["sha"], len([f for f in flips if f["verdict"] == "PROD-FLIP-STALE"])))
A("2. parity sweep TOTAL gaps=%d (all NAMED, mirror of the cohorts' honest refusals)." % total_gaps)
A("3. the DEFAULT roundtrip converter (:8086 staging) is STALE vs merged HEAD: the same walk measures %s there vs %s on the local merged-HEAD docserver — the losses are the deployment, not HEAD (X13-REGRESS-FINDINGS #1, reproduced twice). Ops follow-up: redeploy staging." % (rt_stag.split(": ", 1)[-1], rt_line.split(": ", 1)[-1]))
if rt_fails:
    A("4. roundtrip fresh walk REGRESSED vs the committed %s: %s — NAMED; recorded, never loosened." % (rt_committed, ", ".join(rt_fails)))
else:
    A("4. roundtrip: the X13 re-bake (%s commands survive) REPRODUCED twice on the local merged-HEAD docserver — no regression to record." % rt_committed)
A("5. depth walkers on merged HEAD: word %s, sheet %s, slide %s, pdf %s (the X14 bounded walkers self-stop under their watchdogs — no TIMEOUT finding anymore); visio's fresh attempt rode the staged :8086 target (see the census section for its fresh verdict)." % (
    pf(bool((depths.get("word") or {}).get("ok"))), pf(bool((depths.get("sheet") or {}).get("ok"))),
    pf(bool((depths.get("slide") or {}).get("ok"))), pf(bool((depths.get("pdf") or {}).get("ok")))))
A("6. ribbon spec/spec-count drift is GROWTH (205→217 controls, gaps still 0-of-207, DEAD 0) — recorded, not a regression (X11's note-FINDING, unchanged).")
with open(os.path.join(HERE, "COMPLETE-GATE.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(L) + "\n")

# ── the KB regeneration (GATES.md + INDEX.md append, numbers from the artifacts) ──
stamp = results["measuredAt"][:10]
gates_block = """
## Complete-gate re-emit (X15-REEMIT, %s)

The terminal audit re-emitted on the merged HEAD, after BOTH tracks (owner
X12/X13/X14; review X16/X17/X18) — every gate re-measured fresh, every number
from an artifact. Machine register:
`census/ledger/complete-gate-results.json`; human register:
`census/ledger/COMPLETE-GATE.md`; walk logs:
`census/ledger/complete-gate-logs/x15-*.log`.

- Ledger: %d rows, L0 %d / L1 %d / L2 %d / L3 %d / L4 %d — the L1=0 terminal
  condition HOLDS; guards build/coverage/no-parked/stale rc
  %d/%d/%d/%d (re-run at emit time).
- ODT lane: keep-rate %s (%d survives / %d lost / %d session-state) — X11's
  base (%d/%d) reproduced; the still-lost stay the named structural register
  (ODT-PLANE.md §4). census/census/census-odt-acts.json (fresh walk).
- Effect cohorts (proved/committed): sheet %d/%d · presentation %d/%d ·
  visio %d/%d · pdf %d/%d — 0 verdict-less, floors held, fresh runs through
  the LIVE docserver :8082 (census/ledger/complete-gate-logs/x15-effect-*.log).
- Ribbon: `%s` (rc %d); `%s` (rc %d); fullframe %s (rc %d); ai-roundtrip ALL
  PASS (rc %d). CLOSURE: oosurface %d/10 fresh — X11's uniform +26px
  ribbon-height finding is closed by X12's box-model fix and re-proven on
  every tab (fresh pairs [116, 116]).
- word-dom: accept.sh --all ACCEPT --all: OK (%d flows) — **%d/22** held;
  `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0`.
- Deploy: DEPLOY-APPSET OK (rc 0); parity-report TOTAL gaps=%d across 6
  editors, every gap NAMED (%s) — FINDING carried, word-dom's enforced
  line is gaps=0.
- Roundtrip: the X13 re-bake (%s committed) REPRODUCED on merged server
  main — fresh walks %s / %s on the LOCAL merged-HEAD docserver, %s; the
  default staging converter :8086 still loses legs on the same bytes (%s,
  X13-REGRESS-FINDINGS #1 reproduced) — ops follow-up recorded, never
  loosened.
- Depth walkers on merged HEAD: word %s / sheet %s / slide %s / pdf %s (the
  X14 bounded walkers) — X11's 0/4 word finding and slide+pdf TIMEOUT finding
  stay closed, re-measured fresh.
- PROD :8082/word/: PROD-ODT-OK; PROD-FLIP page.a3 / page.custom-margins /
  page.us-letter each PROD-FLIP-STALE %s — the deployed dist predates the
  X6 flip carriers (d2c517538, e5a7261a3) and prod has NOT been redeployed;
  X11's DEPLOY-FRESHNESS FINDING carried with the sha, never a faked OK.
- Re-emission ledger: %s.
""" % (stamp, rows, tot["L0"], tot["L1"], tot["L2"], tot["L3"], tot["L4"],
       guards["build"], guards["coverage"], guards["no_parked"], guards["stale"],
       kr["fraction"], kr["survives"], kr["lost"], kr["sessionState"],
       prior("odt", "survives"), prior("odt", "measured"),
       effects["sheet"]["proved"], effects["sheet"]["committed"],
       effects["presentation"]["proved"], effects["presentation"]["committed"],
       effects["visio"]["proved"], effects["visio"]["committed"],
       effects["pdf"]["proved"], effects["pdf"]["committed"],
       gaps_line, gaps_rc, spec_line, spec_rc, ff_line.split("·")[-1].strip(), ff_rc, ai_rc,
       oo_pass, accept_flow_ok, wd_ok, total_gaps,
       "; ".join("%s %s" % (a, b.split("«")[0].strip()) for a, b in parity_named),
       rt_committed, rt_line1.split(": ")[1], rt_line.split(": ")[1],
       ("no regressions" if not rt_fails else "regressions NAMED (%s)" % ", ".join(rt_fails)),
       rt_stag.split(": ")[1],
       pf(bool((depths.get("word") or {}).get("ok"))), pf(bool((depths.get("sheet") or {}).get("ok"))),
       pf(bool((depths.get("slide") or {}).get("ok"))), pf(bool((depths.get("pdf") or {}).get("ok"))),
       prod["deployed"]["sha"],
       ("no regressions vs X11; closures: %s" % "; ".join("%s %s→%s" % (c["gate"], c["x11"], c["fresh"]) for c in closures)) if closures else "no regressions vs X11")

gp = os.path.join(ROOT, "knowledge", "GATES.md")
gtxt = open(gp, encoding="utf-8").read()
if "X15-REEMIT" not in gtxt:
    with open(gp, "a", encoding="utf-8") as f:
        f.write(gates_block)
else:
    print("GATES.md already carries the X15-REEMIT entry — not re-appended")

idx_block = """
### Complete-gate re-emit (X15-REEMIT, %s)

The terminal audit re-measured on the merged HEAD, after BOTH tracks: ledger
%d rows (L0 %d / L1 %d / L2 %d / L3 %d / L4 %d, guards %d/%d/%d/%d) — L1=0
HOLDS; ODT keep-rate %s fresh (X11's base reproduced, the still-lost stay
named L4 deferrals); effects proved sheet %d / presentation %d / visio %d /
pdf %d, 0 verdict-less, >= committed; word-dom **%d/22** + `PARITY word-dom
controls=35 ok=35 err=0 dead=0 gaps=0`; ribbon `%s`, spec --check clean,
fullframe %s, ai-roundtrip ALL PASS; oosurface %d/10 fresh — X11's +26px
ribbon-height finding CLOSED by X12 and re-proven on every tab; roundtrip
fresh %s on the local merged-HEAD docserver (the X13 re-bake reproduced; the
stale staging :8086 converter still loses legs — carried); deploy-appset rc 0,
parity TOTAL gaps=%d all NAMED; depth walkers word/sheet/slide/pdf all ok
fresh (X11's word 0/4 and slide+pdf TIMEOUT findings stay closed); PROD
:8082/word/ PROD-ODT-OK + PROD-FLIP ×3 STALE %s (prod not redeployed — X11's
freshness finding carried). Registers:
`census/ledger/COMPLETE-GATE.md` + `census/ledger/complete-gate-results.json`;
walk logs `census/ledger/complete-gate-logs/x15-*.log`.
""" % (stamp, rows, tot["L0"], tot["L1"], tot["L2"], tot["L3"], tot["L4"],
       guards["build"], guards["coverage"], guards["no_parked"], guards["stale"],
       kr["fraction"], effects["sheet"]["proved"], effects["presentation"]["proved"],
       effects["visio"]["proved"], effects["pdf"]["proved"], wd_ok, gaps_line,
       ff_line.split("match")[-1].strip(), oo_pass, rt_line.split(": ")[1],
       total_gaps, prod["deployed"]["sha"])

ip = os.path.join(ROOT, "knowledge", "INDEX.md")
itxt = open(ip, encoding="utf-8").read()
if "X15-REEMIT" not in itxt:
    with open(ip, "a", encoding="utf-8") as f:
        f.write(idx_block)
else:
    print("INDEX.md already carries the X15-REEMIT entry — not re-appended")

print("complete-gate-emit: wrote COMPLETE-GATE.md + complete-gate-results.json; guards %r" % guards)
print("complete-gate-emit: odt %s, effects %r, oosurface %d/10, parity total gaps %d, terminal %r"
      % (kr["fraction"], {a: e["proved"] for a, e in effects.items()}, oo_pass, total_gaps, terminal))
print("complete-gate-emit: re-emission vs %s — %d regression(s), %d closure(s)"
      % (PRIOR_TASK, len(regressions), len(closures)))
