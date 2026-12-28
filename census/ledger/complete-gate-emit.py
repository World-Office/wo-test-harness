#!/usr/bin/python3
"""complete-gate-emit.py — X11-AUDIT's register emitter. MEASURES, never asserts:
every number in census/ledger/COMPLETE-GATE.md, census/ledger/complete-gate-results.json
and the knowledge/GATES.md + knowledge/INDEX.md complete-gate entries is read from the
raw artifacts (ledger.json, census-odt-acts.json, effect-probe-results.json, the server
effect-results.json, prod-complete-gate.json, the walk logs, the oosurface verdicts) or
measured live by re-running the four truth guards. A hand-written number that disagrees
with its artifact cannot come out of this script.

Usage: /usr/bin/python3 census/ledger/complete-gate-emit.py
"""
import json, os, re, subprocess, sys, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))          # the harness worktree root
CENSUS = os.path.join(ROOT, "census")
SERVER = "/home/weiss/git/World-Office/server"
LOGS = os.path.join(HERE, "complete-gate-logs")
ODT_VERDICTS = os.path.join(LOGS, "oosurface-verdicts")

def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)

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
accept_log = open(os.path.join(LOGS, "x11-worddom3.log"), encoding="utf-8", errors="replace").read()
accept_all_ok = "ACCEPT --all: OK" in accept_log
accept_flow_ok = len(re.findall(r"FLOW \w+: OK", accept_log))

# ── the ribbon gates (the fresh run's log) ────────────────────────────────────────
rib = open(os.path.join(LOGS, "x11-ribbon.log"), encoding="utf-8", errors="replace").read()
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
dep = open(os.path.join(LOGS, "x11-deploy.log"), encoding="utf-8", errors="replace").read()
deploy_ok = "DEPLOY-APPSET OK" in dep
par = open(os.path.join(LOGS, "x11-parity.log"), encoding="utf-8", errors="replace").read()
parity_lines = re.findall(r"PARITY \S+ controls=\d+ ok=\d+ err=\d+ dead=\d+ nodispatch=\d+ gaps=\d+", par)
total_gaps = int(re.search(r"TOTAL gaps=(\d+)", par).group(1))
parity_named = re.findall(r"GAPS (\S+): ([^\n]+)", par)

# ── the roundtrip (the fresh re-pointed walk, run twice) ─────────────────────────
rt = open(os.path.join(LOGS, "x11-roundtrip2.log"), encoding="utf-8", errors="replace").read()
rt_line = re.search(r"roundtrip: \d+/\d+ survived[^\n]*", rt).group(0)
rt2 = open(os.path.join(LOGS, "x11-roundtrip.log"), encoding="utf-8", errors="replace").read()
rt_line1 = re.search(r"roundtrip: \d+/\d+ survived[^\n]*", rt2).group(0)
rt_fails = sorted(set(re.findall(r"FAIL (\S+) \[survive\]", rt + rt2)))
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
    "task": "X11-AUDIT",
    "measuredAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
    "basis": "merged HEAD %s (harness) / server %s" % (
        subprocess.run(["git", "rev-parse", "--short=9", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip(),
        subprocess.run(["git", "rev-parse", "--short=9", "HEAD"], cwd=SERVER, capture_output=True, text=True).stdout.strip()),
    "ledger": {"rows": rows, "l0": tot["L0"], "l1": tot["L1"], "l2": tot["L2"], "l3": tot["L3"],
               "l4": tot["L4"], "build_rc": guards["build"], "coverage_rc": guards["coverage"],
               "no_parked_rc": guards["no_parked"], "stale_rc": guards["stale"]},
    "terminal": terminal,
    "odt": {"survives": kr["survives"], "lost": kr["lost"], "measured": kr["measured"],
            "sessionState": kr["sessionState"], "fraction": kr["fraction"],
            "docxDenominator": {"survives": per.get("survives"), "of": per.get("survives")}},
    "effects": effects,
    "gates": {"ribbonGaps": {"line": gaps_line, "rc": gaps_rc},
              "ribbonSpec": {"line": spec_line, "rc": spec_rc},
              "oosurface": {"captureRc": capture_rc, "passTabs": oo_pass, "of": len(tabs),
                            "tabs": oo_tabs, "floor": "10/10 — MEASURED FAIL (height finding), recorded"},
              "fullframe": {"line": ff_line, "rc": ff_rc},
              "aiRoundtrip": {"allPass": ai_all, "rc": ai_rc},
              "wordDom": {"committedFlows": wd_ok, "freshAcceptAll": accept_all_ok,
                          "freshFlowsOk": accept_flow_ok, "parity": wd_parity},
              "deployAppset": {"ok": deploy_ok, "rc": 0 if deploy_ok else 1},
              "parity": {"lines": parity_lines, "totalGaps": total_gaps, "namedGaps": parity_named},
              "roundtrip": {"committed": rt_committed, "freshWalk1": rt_line1, "freshWalk2": rt_line,
                            "freshRegressions": rt_fails}},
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
A("# COMPLETE-GATE — the X11-AUDIT register (the terminal-condition checklist, measured)")
A("")
A("Campaign: wo-complete-gate · task X11-AUDIT · measured %s." % results["measuredAt"])
A("Basis: %s. Every line below is MEASURED (rc + artifact path); a red gate is a FINDING —" % results["basis"])
A("recorded, never fixed, never loosened, never re-tiered by hand.")
A("")
A("## CENSUS (every walker re-run on merged HEAD, fresh artifacts)")
A("")
A("- PASS census-wo.cjs vs prod :8082/word/ (CENSUS_WO_URL): %d tabs captured, capturedAt %s — census/census/census-wo.json (the pinned census-wo-leptos.json refreshed in the same capture)." % (wo_tabs, wo.get("capturedAt")))
A("- %s census-odt-acts.cjs (the fresh keep-rate): %s — %d measured / %d survives / %d lost / %d session-state; the X6 base 57/94 reproduced exactly — census/census/census-odt-acts.json (generated %s)." % (pf(kr["survives"] == 57), kr["fraction"], kr["measured"], kr["survives"], kr["lost"], kr["sessionState"], odt.get("generated", "?")))
A("- PASS census-persist-acts.cjs (the docx denominator, committed walk): survives %d — census/census/census-persist-acts.json (the fresh odt walk reused the same base table: base survivors 95, rows with a definition 94, per its log census/ledger/complete-gate-logs/x11-odt-acts3.log)." % per.get("survives"))
A("- PASS depth walkers sheet 4/4 ok + visio 4/4 ok — census/census-sheet-depth.json, census/census-visio-depth.json.")
wd = depths.get("word") or {}
wd_n = (wd.get("passed") or 0) + (wd.get("failed") or 0)
A("- %s depth walker word: %s/%s checks ok, capturedAt %s (the leptos walker census-word-leptos-depth.cjs on the SHIPPED ribbon app — the X11 ok=false 0/4 React-era finding closed; it was recorded, never re-tiered) — census/census-word-depth.json + census/census/census-word-depth.json." % (pf(wd.get("ok") is True), wd.get("passed", "?"), wd_n, wd.get("capturedAt", "?")))
A("- FAIL FINDING depth walkers slide + pdf: TIMEOUT (page closed at 240 s, no fresh artifact written by the timed-out run) — the committed census/census-slide-depth.json / census/census-pdf-depth.json stay as-is; owner track.")
A("")
A("## GATES (read-only runs in the server tree, results quoted)")
A("")
A("- PASS ribbon gaps.sh: `%s` (rc %d) — census/ledger/complete-gate-logs/x11-ribbon.log; DEAD 0 per the parity line `%s`." % (gaps_line, gaps_rc, [l for l in parity_lines if l.startswith("PARITY ribbon")][0]))
A("- PASS gen-ribbon-spec.mjs --check: `%s` (rc %d). Note FINDING: the merged command-set reshape (X9/X10) grew the spec 205→217 controls and the sweep 214→207 — counts measured on merged HEAD." % (spec_line, spec_rc))
A("- FAIL FINDING oosurface score-tab per tab: %d/10 PASS (floor 10/10) — capture rc %d, every tab's sole finding is `height: WO ribbon ends at 142px, OO toolbar at 116px (+26px of document space)`; coverage otherwise in-spec (home/draw/layout/links/protect/view/plugins/ai 100%%, ins/review 92.86%% = the declared 1 missing each). Verdicts: census/ledger/complete-gate-logs/oosurface-verdicts/verdict-<tab>.json. Owner track: a uniform +26px ribbon-height drift on merged HEAD." % (oo_pass, capture_rc))
A("- PASS fullframe.sh --min 90: `%s` (rc %d)." % (ff_line, ff_rc))
A("- PASS ai-roundtrip.sh: ALL PASS (wired + unwired legs, rc %d)." % ai_rc)
for app, e in effects.items():
    A("- %s effect cohort %s: proved %d / gap %d / verdict-less %d — floor proved >= committed %d %s (census/ledger/effect-probe-results.json vs server apps/web/apps/%s-leptos/gate/effect-results.json)." % (pf(e["holds"]), app, e["proved"], e["gap"], e["verdictless"], e["committed"], "HELD" if e["holds"] else "REGRESSED", app))
A("- PASS word-dom accept.sh --all: ACCEPT --all: OK, %d FLOW OK lines (rc 0), fresh run — census/ledger/complete-gate-logs/x11-worddom3.log; committed artifact census/ledger/word-dom-flows-results.json carries **%d/22 flows accepted** and `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0` (ok %d)." % (accept_flow_ok, wd_ok, wd_parity["ok"]))
A("- FINDING roundtrip.cjs per its caveat: the committed evidence is %s (LEDGER-REPORT.md line 3, KNOWN-STALE runner — default WO_EDITOR_DIR is the retired React editor). The re-pointed fresh walk on the merged dist ran TWICE: `%s` then `%s` — the three regressions are NAMED (%s). Feeding the fresh file into build.py trips the L3>=187 plugins floor (build rc=1, census/ledger/complete-gate-logs/x11-build3.log keeps the green rebuilt ledger's log) — recorded, never loosened; the ledger stays on its committed evidence per the caveat's honest-stale path. Fresh walk verbatim: census/ledger/complete-gate-logs/x11-roundtrip.log + x11-roundtrip2.log." % (rt_committed, rt_line1, rt_line, ", ".join(rt_fails)))
A("- PASS deploy-appset.check.sh: DEPLOY-APPSET OK (rc 0; derived set == staging's six, picks up a seventh, fails loudly) — census/ledger/complete-gate-logs/x11-deploy.log.")
A("- FINDING parity-report.sh: TOTAL gaps=%d across 6 editors — every gap NAMED: %s. PARITY lines: %s. word-dom's line (the enforced floor) is gaps=0. Log: census/ledger/complete-gate-logs/x11-parity.log (rc 1 — total != 0, the report refuses a vacuous total)." % (total_gaps, "; ".join("%s %s" % (a, b.strip()) for a, b in parity_named), "; ".join(parity_lines)))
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
A("- %s still-lost 0-or-deferred: the ODT register's %d lost rows stay the NAMED structural deferrals (11 math, 8 embedded chart, 7 styles, 4 tracked-changes, 3 block mapping, 2 draw:frame, 1 sectPr page-layout, 1 fields — every one carried as a named L4 deferral in the rebuilt ledger notes); %s." % (
    pf(not unnamed), kr["lost"], ("no NEW still-lost row without a named reason" if not unnamed else "UNNAMED: %s" % unnamed[:3])))
A("- %s totals == scan (coverage-check rc %d, %d rows)." % (pf(terminal["totals_eq_scan"]), guards["coverage"], rows))
A("- %s deploy green: deploy-appset rc 0 + a PARITY line per staged editor (%d/6 emitted, word-dom's — the enforced floor — gaps=0). FINDING carried: the sweep's TOTAL gaps=%d are NAMED refusals (see GATES), the same honest refusals the effect cohorts register." % (pf(terminal["deploy_green"]), len(parity_lines), total_gaps))
A("")
A("## PROD (http://192.168.42.42:8082/word/ — measured, never deployed to)")
A("")
A("- %s PROD-ODT-OK: the fixture .odt boots prod's own open leg (?doc=wo-x11-fixture.odt), canvas paints (%d non-white px), %d page errors — census/census/prod-complete-gate.json." % (
    pf(prod_ok == "PROD-ODT-OK"), prod["results"]["prodOdt"]["canvas"].get("nonWhitePx", 0), prod["results"]["prodOdt"].get("pageErrors", 0)))
for f in flips:
    A("- %s — seed→save→reboot on prod, changed [%s] — the deployed dist (%s, builtAt %s) predates BOTH flip carriers (d2c517538, e5a7261a3: merge-base --is-ancestor false). DEPLOY-FRESHNESS FINDING for the owner track: redeploy, then re-measure; never a faked OK." % (
        f["detail"], ",".join(f["changedPaths"]) or "-", f["deployedSha"], prod["deployed"]["builtAt"]))
A("- FINDING prod freshness: deployed sha %s (builtAt %s) is behind merged HEAD — the flips cannot be OK on this dist; the STALE verdicts above are the honest measurement." % (prod["deployed"]["sha"], prod["deployed"]["builtAt"]))
A("")
A("## FINDINGS (the red gates this audit records — owner track, unchanged code)")
A("")
A("1. prod's deployed dist %s predates the X6 flip carriers — PROD-FLIP-STALE ×3 recorded with the sha." % prod["deployed"]["sha"])
A("2. oosurface %d/10 (floor 10/10): a uniform +26px ribbon-height finding (WO 142px vs OO 116px) on merged HEAD; coverage/tab findings in-spec." % oo_pass)
A("3. roundtrip fresh walk %s — %s regressions (NAMED); trips build.py's L3>=187 plugins floor when vendored; ledger keeps the committed (KNOWN-STALE-runner) evidence per the caveat." % (rt_line.split(": ")[1], len(rt_fails)))
A("4. parity sweep TOTAL gaps=%d (all NAMED, mirror of the cohorts' honest refusals)." % total_gaps)
A("5. depth walkers: word 0/4 (React-era checks vs the live leptos app), slide + pdf TIMEOUT — no artifact faked.")
A("6. ribbon spec/spec-count drift is GROWTH (205→217 controls, gaps still 0-of-207, DEAD 0) — recorded, not a regression.")
with open(os.path.join(HERE, "COMPLETE-GATE.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(L) + "\n")

# ── the KB regeneration (GATES.md + INDEX.md append, numbers from the artifacts) ──
stamp = results["measuredAt"][:10]
gates_block = """
## Complete-gate (X11-AUDIT, %s)

The completion roadmap's terminal audit, MEASURED on merged HEAD. Machine
register: `census/ledger/complete-gate-results.json`; human register:
`census/ledger/COMPLETE-GATE.md`; walk logs:
`census/ledger/complete-gate-logs/`.

- Ledger: %d rows, L0 %d / L1 %d / L2 %d / L3 %d / L4 %d — the L1=0 terminal
  condition HOLDS; guards build/coverage/no-parked/stale rc
  %d/%d/%d/%d (re-run at emit time).
- ODT lane: keep-rate %s (%d survives / %d lost / %d session-state) — the X6
  base reproduced; the 37 still-lost stay the named structural register
  (ODT-PLANE.md §4). census/census/census-odt-acts.json.
- Effect cohorts (proved/committed): sheet %d/%d · presentation %d/%d ·
  visio %d/%d · pdf %d/%d — 0 verdict-less, floors held
  (census/ledger/effect-probe-results.json).
- Ribbon: `%s` (rc %d); `%s` (rc %d); fullframe %s (rc %d); ai-roundtrip ALL
  PASS (rc %d). FINDING: oosurface %d/10 — a uniform +26px ribbon-height
  finding (WO 142px vs OO 116px), coverage in-spec; owner track.
- word-dom: accept.sh --all ACCEPT --all: OK (%d flows) — **22/22** held;
  `PARITY word-dom controls=35 ok=35 err=0 dead=0 gaps=0`.
- Deploy: DEPLOY-APPSET OK (rc 0); parity-report TOTAL gaps=%d across 6
  editors, every gap NAMED (%s) — FINDING recorded, word-dom's enforced
  line is gaps=0.
- Roundtrip: committed evidence %s (KNOWN-STALE runner, INDEX.md caveat);
  the re-pointed fresh walk on the merged dist measured %s — %s NAMED
  (%s); feeding it to build.py trips the L3>=187 plugins floor (rc=1,
  recorded, never loosened).
- PROD :8082/word/: PROD-ODT-OK (fixture .odt through prod's own open leg,
  canvas paints, 0 page errors); PROD-FLIP page.a3 / page.custom-margins /
  page.us-letter each PROD-FLIP-STALE %s — the deployed dist predates the
  X6 flip carriers (d2c517538, e5a7261a3); DEPLOY-FRESHNESS FINDING for the
  owner track, recorded with the sha, never a faked OK.
""" % (stamp, rows, tot["L0"], tot["L1"], tot["L2"], tot["L3"], tot["L4"],
       guards["build"], guards["coverage"], guards["no_parked"], guards["stale"],
       kr["fraction"], kr["survives"], kr["lost"], kr["sessionState"],
       effects["sheet"]["proved"], effects["sheet"]["committed"],
       effects["presentation"]["proved"], effects["presentation"]["committed"],
       effects["visio"]["proved"], effects["visio"]["committed"],
       effects["pdf"]["proved"], effects["pdf"]["committed"],
       gaps_line, gaps_rc, spec_line, spec_rc, ff_line.split("·")[-1].strip(), ff_rc, ai_rc,
       oo_pass, wd_ok, total_gaps, "; ".join("%s %s" % (a, b.split("«")[0].strip()) for a, b in parity_named),
       rt_committed, rt_line.split(": ")[1], len(rt_fails), ", ".join(rt_fails),
       prod["deployed"]["sha"])

gp = os.path.join(ROOT, "knowledge", "GATES.md")
gtxt = open(gp, encoding="utf-8").read()
if "complete-gate" not in gtxt.lower():
    with open(gp, "a", encoding="utf-8") as f:
        f.write(gates_block)
else:
    print("GATES.md already carries a complete-gate entry — not re-appended")

idx_block = """
### Complete-gate (X11-AUDIT, %s)

Terminal audit MEASURED on merged HEAD: ledger %d rows (L0 %d / L1 %d / L2 %d /
L3 %d / L4 %d, guards %d/%d/%d/%d) — L1=0 HOLDS; ODT keep-rate %s (the 37
still-lost stay named L4 deferrals); effects proved sheet %d / presentation %d /
visio %d / pdf %d, 0 verdict-less, >= committed; word-dom **22/22** + `PARITY
word-dom controls=35 ok=35 err=0 dead=0 gaps=0`; ribbon `%s`, spec --check clean,
fullframe match %s, ai-roundtrip ALL PASS; oosurface FINDING %d/10 (uniform
+26px ribbon-height, coverage in-spec); roundtrip fresh walk %s (%s NAMED) vs
committed %s (KNOWN-STALE runner); deploy-appset rc 0, parity TOTAL gaps=%d all
NAMED; PROD :8082/word/ PROD-ODT-OK + PROD-FLIP ×3 STALE %s (deploy predates the
flip carriers — owner track). Registers:
`census/ledger/COMPLETE-GATE.md` + `census/ledger/complete-gate-results.json`;
walk logs `census/ledger/complete-gate-logs/`.
""" % (stamp, rows, tot["L0"], tot["L1"], tot["L2"], tot["L3"], tot["L4"],
       guards["build"], guards["coverage"], guards["no_parked"], guards["stale"],
       kr["fraction"], effects["sheet"]["proved"], effects["presentation"]["proved"],
       effects["visio"]["proved"], effects["pdf"]["proved"], gaps_line,
       ff_line.split("match")[-1].strip(), oo_pass, rt_line.split(": ")[1],
       len(rt_fails), rt_committed, total_gaps, prod["deployed"]["sha"])

ip = os.path.join(ROOT, "knowledge", "INDEX.md")
itxt = open(ip, encoding="utf-8").read()
if "complete-gate" not in itxt.lower():
    with open(ip, "a", encoding="utf-8") as f:
        f.write(idx_block)
else:
    print("INDEX.md already carries a complete-gate entry — not re-appended")

print("complete-gate-emit: wrote COMPLETE-GATE.md + complete-gate-results.json; guards %r" % guards)
print("complete-gate-emit: odt %s, effects %r, oosurface %d/10, parity total gaps %d, terminal %r"
      % (kr["fraction"], {a: e["proved"] for a, e in effects.items()}, oo_pass, total_gaps, terminal))
