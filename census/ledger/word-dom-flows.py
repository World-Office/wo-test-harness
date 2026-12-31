#!/usr/bin/python3
"""
ledger/word-dom-flows.py — W-RESCORE (word-dom wiring 4/4): run + vendor +
check word-dom's own gate flows for the ledger.

word-dom (the contenteditable semantic-DOM word editor,
apps/web/apps/word-dom) has no ribbon-spec census and no effect cohort — its
parity contract is its committed gate/<flow>.labels manifests (22): one full
check label per line, "#" a comment, "~<label>" a tolerated known failure.
tests/parity/parity-report.sh (W-PARITY) measures it through two of them —
`gui` (chrome census: toolbar/ribbon/statusbar at three window sizes) and
`table` (core editing through the model: caret, typing, bold, undo,
split/join, Save → reopen) — via the app's own gate/common.sh and prints

    PARITY word-dom controls=35 ok=35 err=0 dead=0 nodispatch=0 gaps=0

CI (.github/workflows/word-dom-gate.yml, W-CI) runs all 22 through
gate/accept.sh --all.

A flow prints `PASS <flow>: <check> — <detail>` / `FAIL <flow>: <check> — …`
per check and `FLOW <flow>: OK|<n> FAILED`; its exit code is the gate result;
common.sh prints `gate: …` lines (the wasm size, or the reason the gate could
not START — a build that failed, a server that did not come up, no
playwright — exit 2).

This scorer runs EVERY flow the way parity-report.sh does (common.sh per
flow, WO_E2E_NODE_MODULES passed per command, `timeout -k 5 400`), judges
each the way accept.sh does (every required label PASS, no FAIL unless the
manifest tolerates it with "~", exit < 2), computes the parity-report.sh
arithmetic for the two parity flows (ok/err = PASS/FAIL line counts capped at
the manifest, dead = the rest — never a silent zero), and vendors the
measurement as ledger/word-dom-flows-results.json — deterministic, no
timestamps — which build.py merges into the word-dom.flows.gate ledger row.

  vendor : /usr/bin/python3 census/ledger/word-dom-flows.py
           runs the 22 flows against the server checkout, rewrites the
           vendored artifact. A flow that cannot START is recorded as such
           (its checks are dead); a run in which NOTHING could start, or in
           which a parity flow's arithmetic disagrees with accept.sh's
           judgment, is REFUSED.
  --check: verify the vendored artifact against the live server files — the
           manifests, flow scripts, common.sh, lib.cjs, accept.sh and
           parity-report.sh it was measured with (sha256) and its own
           arithmetic. exit 0 fresh · exit 3 DRIFT (re-vendor) · exit 2 bad
           usage / artifact unreadable · exit 4 artifact missing
  --self-test: offline — judge/arithmetic trips + deterministic serialization

Env: WO_SERVER_REPO — server-leptos-port checkout (default
     /home/weiss/git/World-Office/server-leptos-port)
     WO_E2E_NODE_MODULES — playwright node_modules (default
     /tmp/wo-pw/node_modules, legion's)
     RUSTUP_HOME / CARGO_HOME / PLAYWRIGHT_BROWSERS_PATH are NOT set here on
     purpose: a campaign HOME lacks the wasm32 target and the browser cache,
     and a gate that cannot start must fail loudly (see the hint in the
     error) — export them in the shell that runs the vendor.
Runs: bash apps/web/apps/word-dom/gate/common.sh apps/web/apps/word-dom/gate/<flow>.cjs
Writes: ledger/word-dom-flows-results.json (vendor mode only)
"""
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_SERVER_REPO = "/home/weiss/git/World-Office/server-leptos-port"
DEFAULT_NODE_MODULES = "/tmp/wo-pw/node_modules"
VENDOR = HERE / "word-dom-flows-results.json"

APP = "word-dom"
GATE = "apps/web/apps/%s/gate" % APP
LEDGER_FEATURE = "word-dom.flows.gate"
# The flows tests/parity/parity-report.sh measures (its WD_FLOWS) — the
# parity number IS their manifest arithmetic. Mirror, do not guess.
PARITY_FLOWS = ("gui", "table")
PARITY_REPORT = "tests/parity/parity-report.sh"
# What each parity flow PROVES (parity-report.sh's own header) — the ledger
# level of the row is the highest role whose flow is accepted: gui is the
# chrome census (toolbar/ribbon/statusbar → L1 surface), table is core
# editing through the model incl. Save → reopen (→ L2 acts). Never L3: the
# ledger's L3 is the flatHtml→docx→reload roundtrip probe, which does not run
# on word-dom.
PARITY_ROLES = {"gui": 1, "table": 2}
# The gate's own runner + the judgment this scorer mirrors: a change to any
# of them is DRIFT of the measurement (re-vendor).
RUNNER_FILES = ("common.sh", "lib.cjs", "accept.sh")
FLOW_TIMEOUT = "400"          # parity-report.sh: timeout -k 5 400
EM = " \u2014 "               # the separator lib.cjs prints between check and detail
PASS, FAIL = "PASS ", "FAIL "

HINT = ("gate-START failure, not a flow failure — from a campaign HOME export "
        "RUSTUP_HOME=/home/weiss/.rustup CARGO_HOME=/home/weiss/.cargo (no wasm32 "
        "target in an isolated rustup home), make sure WO_E2E_NODE_MODULES holds "
        "playwright (%s) and never use bare python3 on legion (broken shim — "
        "/usr/bin/python3)" % DEFAULT_NODE_MODULES)


def fail(msg):
    raise SystemExit("word-dom-flows: " + msg)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def server_repo():
    return Path(os.environ.get("WO_SERVER_REPO") or DEFAULT_SERVER_REPO)


# ---------------------------------------------------------------- manifests
def parse_manifest(text):
    """-> (required labels, tolerated labels) — the accept.sh grammar.

    One full check label per line; "#" a comment; "~<label>" a tolerated
    known failure; blank lines are nothing. The parity-report.sh count of
    required checks is len(required).
    """
    required, tolerated = [], []
    for raw in text.splitlines():
        if not raw.strip():
            continue
        if raw.startswith("#"):
            continue
        if raw.startswith("~"):
            tolerated.append(raw[1:])
        else:
            required.append(raw)
    return required, tolerated


def check_label(line):
    """`PASS <flow>: <check> — <detail>` -> `<flow>: <check>` (accept.sh: strip
    everything from the first " — ")."""
    return line.split(EM, 1)[0]


def gate_files(repo):
    """{server-relative path: bytes} of every file the measurement rests on:
    the runner, every manifest and every manifest's flow script."""
    g = repo / GATE
    if not g.is_dir():
        fail("%s absent under %s — set WO_SERVER_REPO to a server-leptos-port "
             "checkout" % (GATE, repo))
    files = {}
    for name in RUNNER_FILES:
        p = g / name
        if not p.is_file():
            fail("%s missing — the gate runner changed; fix word-dom-flows.py" % p)
        files[GATE + "/" + name] = p.read_bytes()
    pr = repo / PARITY_REPORT
    if not pr.is_file():
        fail("%s missing — word-dom's parity flows are defined there; fix "
             "word-dom-flows.py" % PARITY_REPORT)
    files[PARITY_REPORT] = pr.read_bytes()
    manifests = sorted(g.glob("*.labels"))
    if not manifests:
        fail("no gate/*.labels manifests under %s — word-dom's parity contract "
             "is gone" % g)
    for m in manifests:
        flow = m.name[: -len(".labels")]
        rel = GATE + "/" + flow
        files[rel + ".labels"] = m.read_bytes()
        if not (g / (flow + ".cjs")).is_file():
            fail("%s.cjs missing — manifest %s.labels has no flow (accept.sh "
                 "--all rejects this too)" % (rel, flow))
        files[rel + ".cjs"] = (g / (flow + ".cjs")).read_bytes()
    return files


def flows_in(files):
    return sorted(k[len(GATE) + 1: -len(".labels")] for k in files
                  if k.startswith(GATE + "/") and k.endswith(".labels"))


# ---------------------------------------------------------------- judge
def judge(flow, manifest_text, out, rc):
    """One flow's measurement. Pure: (manifest, stdout+stderr, exit code) ->
    dict. Mirrors accept.sh judge() and parity-report.sh's WD arithmetic."""
    required, tolerated = parse_manifest(manifest_text)
    passes, fails = [], []
    flow_line, gate_line = "", ""
    for line in out.splitlines():
        if line.startswith(PASS):
            passes.append(check_label(line[len(PASS):]))
        elif line.startswith(FAIL):
            fails.append(check_label(line[len(FAIL):]))
        elif line.startswith("FLOW %s:" % flow) and not flow_line:
            flow_line = line
        elif line.startswith("gate:") and not gate_line:
            gate_line = line
    pass_set = set(passes)
    missing = [l for l in required if l not in pass_set]
    tolerated_set = set(tolerated)
    untolerated = sorted(set(l for l in fails if l not in tolerated_set))
    cannot_run = rc >= 2 or rc == 124
    accept_ok = (not cannot_run) and not missing and not untolerated
    # parity-report.sh: ok/err are the PASS/FAIL LINE counts capped at the
    # manifest; dead is the remainder — a check the flow failed to execute.
    req = len(required)
    ok, err = min(len(passes), req), min(len(fails), req)
    dead = max(req - ok - err, 0)
    return {
        "required": req,
        "tolerated": len(tolerated),
        "pass_lines": len(passes),
        "fail_lines": len(fails),
        "rc": rc,
        "cannot_run": cannot_run,
        "accept_ok": accept_ok,
        "missing": missing,
        "untolerated_fail": untolerated,
        "parity": {"ok": ok, "err": err, "dead": dead,
                   "gaps": err + dead},
        "flow_line": flow_line,
        "gate_line": gate_line,
        "passed": [l for l in required if l in pass_set],
    }


def totals(flows, names):
    """Sum the parity arithmetic over `names` (parity-report.sh's PARITY line)."""
    t = {"controls": 0, "ok": 0, "err": 0, "dead": 0}
    for n in names:
        p = flows[n]["parity"]
        t["controls"] += flows[n]["required"]
        t["ok"] += p["ok"]
        t["err"] += p["err"]
        t["dead"] += p["dead"]
    t["nodispatch"] = 0
    t["gaps"] = t["err"] + t["dead"]
    return t


def build_vendor(repo, files, flows, measured):
    """Deterministic vendor document (sorted keys, no timestamps anywhere)."""
    names = sorted(flows)
    parity = totals(flows, PARITY_FLOWS)
    parity["accepted"] = all(flows[n]["accept_ok"] for n in PARITY_FLOWS)
    suite = {
        "flows": len(names),
        "accepted": sum(1 for n in names if flows[n]["accept_ok"]),
        "cannot_run": [n for n in names if flows[n]["cannot_run"]],
        "rejected": [n for n in names if not flows[n]["accept_ok"]
                     and not flows[n]["cannot_run"]],
        "required": sum(flows[n]["required"] for n in names),
        "pass_lines": sum(flows[n]["pass_lines"] for n in names),
        "fail_lines": sum(flows[n]["fail_lines"] for n in names),
        "tolerated": sum(flows[n]["tolerated"] for n in names),
    }
    return {
        "version": 1,
        "note": ("Vendored measurement of word-dom's own gate flows (W-RESCORE, "
                 "word-dom wiring 4/4). Deterministic — no timestamps — so a re-run "
                 "does not churn the file; ledger/word-dom-flows.py --check "
                 "reconciles it against the live server manifests/flows it was "
                 "measured with, and build.py merges it into the "
                 "word-dom.flows.gate ledger row. Every flow was run through "
                 "gate/common.sh (the runner accept.sh uses), judged like "
                 "accept.sh (every required manifest check PASS, no FAIL unless "
                 "~-tolerated, exit < 2) and scored with parity-report.sh's "
                 "arithmetic (ok/err = PASS/FAIL lines capped at the manifest, "
                 "dead = the rest — never a silent zero)."),
        "scorer": "census/ledger/word-dom-flows.py",
        "server_repo": str(repo),
        "server_head": measured["head"],
        "ledger_feature": LEDGER_FEATURE,
        "parity_flows": list(PARITY_FLOWS),
        "parity_roles": {f: PARITY_ROLES[f] for f in PARITY_FLOWS},
        "parity_report": PARITY_REPORT,
        "manifest_grammar": ("one full check label per line; # starts a comment; "
                             "~<label> is a known failure tolerated until the gate "
                             "owner drops the ~ (the manifest is the contract)"),
        "runner": "bash %s/common.sh %s/<flow>.cjs  (timeout -k 5 %s)"
                  % (GATE, GATE, FLOW_TIMEOUT),
        "source": {rel: sha256(data) for rel, data in sorted(files.items())},
        "parity": parity,
        "suite": suite,
        "bundle": measured["bundle"],
        "flows": {n: flows[n] for n in names},
    }


# ---------------------------------------------------------------- run
def parse_bundle(gate_line):
    """`gate: wasm <n> B (<n> B gzip)  js <n> B` -> bytes (or None)."""
    m = re.match(r"gate: wasm (\d+) B \((\d+) B gzip\)\s+js (\d+) B$", gate_line or "")
    if not m:
        return None
    return {"wasm_bytes": int(m.group(1)), "wasm_gzip_bytes": int(m.group(2)),
            "js_bytes": int(m.group(3)), "source": "gate/common.sh gate: line"}


def vendor(repo):
    files = gate_files(repo)
    names = flows_in(files)
    env = dict(os.environ)
    env["WO_E2E_NODE_MODULES"] = os.environ.get("WO_E2E_NODE_MODULES") or DEFAULT_NODE_MODULES
    env["PATH"] = os.path.expanduser("~/.cargo/bin") + ":" + env.get("PATH", "")
    try:
        head = subprocess.run(["git", "-C", str(repo), "rev-parse", "--short=9", "HEAD"],
                              capture_output=True, text=True).stdout.strip() or "?"
    except OSError:
        head = "?"
    flows = {}
    for flow in names:
        cmd = ["timeout", "-k", "5", FLOW_TIMEOUT, "bash", GATE + "/common.sh",
               GATE + "/" + flow + ".cjs"]
        try:
            p = subprocess.run(cmd, cwd=str(repo), env=env, capture_output=True,
                               text=True, errors="replace")
            rc, out = p.returncode, p.stdout + p.stderr
        except subprocess.TimeoutExpired:
            rc, out = 124, ""
        flows[flow] = judge(flow, files[GATE + "/" + flow + ".labels"].decode("utf-8"), out, rc)
        f = flows[flow]
        print("  %-9s rc=%-3s %2d/%-2d required PASS, %d FAIL lines%s%s"
              % (flow, rc, len(f["passed"]), f["required"], f["fail_lines"],
                 "  ACCEPTED" if f["accept_ok"] else
                 "  COULD NOT RUN" if f["cannot_run"] else "  REJECTED",
                 "" if f["accept_ok"] else " — " + (f["gate_line"] or f["flow_line"])))
    if any(n not in PARITY_ROLES for n in PARITY_FLOWS):
        fail("parity flow without a role: %s — fix PARITY_ROLES in word-dom-flows.py"
             % [n for n in PARITY_FLOWS if n not in PARITY_ROLES])
    measured = [n for n in names if not flows[n]["cannot_run"]]
    if not measured:
        fail("NOTHING could start (%d flows, %s) — %s" % (len(names), flows[names[0]]["gate_line"], HINT))
    for n in PARITY_FLOWS:
        f = flows[n]
        if f["cannot_run"]:
            print("word-dom-flows: WARNING parity flow %s COULD NOT RUN (exit %s): %s "
                  "— its %d manifest checks are dead; build.py refuses this "
                  "measurement" % (n, f["rc"], f["gate_line"] or f["flow_line"], f["required"]))
        elif f["parity"]["gaps"] == 0 and not f["accept_ok"]:
            fail("parity flow %s: parity-report arithmetic says gaps=0 but accept.sh "
                 "rejects it (missing %s, untolerated FAIL %s) — the PARITY line would "
                 "overclaim; fix parity-report.sh, do not vendor this" % (n, f["missing"], f["untolerated_fail"]))
    bundle = None
    for n in PARITY_FLOWS:
        bundle = parse_bundle(flows[n]["gate_line"]) or bundle
    doc = build_vendor(repo, files, flows, {"head": head, "bundle": bundle})
    VENDOR.write_text(json.dumps(doc, sort_keys=True, indent=1, ensure_ascii=False) + "\n",
                      encoding="utf-8")
    p, s = doc["parity"], doc["suite"]
    print("word-dom-flows: vendored %d flows from %s@%s -> %s" % (len(names), repo, head, VENDOR.name))
    print("  parity (%s): controls=%d ok=%d err=%d dead=%d gaps=%d %s"
          % ("+".join(PARITY_FLOWS), p["controls"], p["ok"], p["err"], p["dead"], p["gaps"],
             "ACCEPTED" if p["accepted"] else "NOT accepted"))
    print("  suite: %d/%d flows accepted, %d cannot run, %d rejected — %d manifest checks "
          "required, %d PASS lines, %d FAIL lines, %d tolerated -> ledger row %s"
          % (s["accepted"], s["flows"], len(s["cannot_run"]), len(s["rejected"]),
             s["required"], s["pass_lines"], s["fail_lines"], s["tolerated"], LEDGER_FEATURE))
    if bundle:
        print("  bundle: wasm %d B (%d B gzip), js %d B" % (bundle["wasm_bytes"], bundle["wasm_gzip_bytes"], bundle["js_bytes"]))
    return 0


# ---------------------------------------------------------------- check
def check_vendor(repo):
    "--check: vendored artifact present, internally honest, byte-fresh vs the live files."
    if not VENDOR.is_file():
        print("word-dom-flows --check: %s missing — run word-dom-flows.py (vendor "
              "mode) before build.py" % VENDOR.name)
        return 4
    try:
        v = json.loads(VENDOR.read_text(encoding="utf-8"))
    except ValueError as e:
        print("word-dom-flows --check: vendored artifact is not valid JSON (%s)" % e)
        return 4
    bad = 0

    def drift(msg):
        nonlocal bad
        bad += 1
        print("word-dom-flows --check: " + msg)

    if v.get("ledger_feature") != LEDGER_FEATURE:
        drift("artifact maps onto %r, build.py expects %s — the scorer and the "
              "merge disagree; fix one" % (v.get("ledger_feature"), LEDGER_FEATURE))
    flows = v.get("flows") or {}
    if not flows:
        drift("artifact carries no flows — it measured nothing; re-vendor")
    # internal arithmetic: the summary blocks must equal the per-flow rows
    try:
        if list(v.get("parity_flows") or ()) != list(PARITY_FLOWS):
            drift("artifact parity_flows %r != %s (parity-report.sh WD_FLOWS) — re-vendor"
                  % (v.get("parity_flows"), list(PARITY_FLOWS)))
        if v.get("parity_roles") != {f: PARITY_ROLES[f] for f in PARITY_FLOWS}:
            drift("artifact parity_roles %r != %r — re-vendor"
                  % (v.get("parity_roles"), {f: PARITY_ROLES[f] for f in PARITY_FLOWS}))
        p = totals(flows, PARITY_FLOWS)
        if (v.get("parity") or {}) != dict(p, accepted=(v.get("parity") or {}).get("accepted")):
            drift("parity block %r != the per-flow arithmetic %r — the artifact's own "
                  "arithmetic lies; re-vendor" % (v.get("parity"), p))
        names = sorted(flows)
        s = v.get("suite") or {}
        want = {
            "flows": len(names),
            "accepted": sum(1 for n in names if flows[n]["accept_ok"]),
            "cannot_run": [n for n in names if flows[n]["cannot_run"]],
            "rejected": [n for n in names if not flows[n]["accept_ok"] and not flows[n]["cannot_run"]],
            "required": sum(flows[n]["required"] for n in names),
            "pass_lines": sum(flows[n]["pass_lines"] for n in names),
            "fail_lines": sum(flows[n]["fail_lines"] for n in names),
            "tolerated": sum(flows[n]["tolerated"] for n in names),
        }
        if s != want:
            drift("suite block %r != the per-flow arithmetic %r — the artifact's own "
                  "arithmetic lies; re-vendor" % (s, want))
        for n in names:
            f = flows[n]
            if not (f.get("pass_lines") or f.get("fail_lines") or f.get("cannot_run")):
                drift("flow %s ran but asserted nothing (no PASS/FAIL line) — a blind "
                      "measurement; re-vendor" % n)
            if f.get("parity", {}).get("gaps", 0) == 0 and not f.get("accept_ok") and not f.get("cannot_run"):
                drift("flow %s: parity arithmetic says gaps=0 but it is not accepted — "
                      "the PARITY line would overclaim" % n)
    except (KeyError, TypeError) as e:
        drift("artifact schema is not what this scorer wrote (%s) — re-vendor" % e)
    if not repo.is_dir():
        if bad:
            return 3
        print("word-dom-flows --check: server repo %s absent — the vendored snapshot "
              "stands (build.py merges the committed artifact)" % repo)
        return 0
    # Retirement freeze: the owner retired word-dom from the server repo
    # (b9f09c018, 2026-12-30). Once the crate is GONE from the live checkout, the
    # snapshot is a FROZEN HISTORICAL measurement — live-file drift is expected
    # (parity-report.sh legitimately measures 5 editors now), so the freshness
    # comparison is replaced by the named citation. Internal honesty (the
    # arithmetic above) is still enforced. Resurrect the crate and the freeze
    # stops applying — drift logic returns.
    marker = VENDOR.parent / "word-dom-RETIRED.json"
    if marker.is_file():
        try:
            r = json.loads(marker.read_text(encoding="utf-8"))
        except ValueError:
            r = {}
        if r.get("retired") and not (repo / "apps" / "web" / "apps" / "word-dom").is_dir():
            if bad:
                return 3
            p, s = v["parity"], v["suite"]
            print("word-dom-flows --check: RETIRED-FROZEN (historical measurement at %s — "
                  "%s retired the crate from the live repo; parity %s %d/%d, gaps %d; "
                  "suite %d/%d flows accepted; internal arithmetic verified)"
                  % (r.get("historical_head", "?"), r.get("commit", "?"),
                     "+".join(PARITY_FLOWS), p["ok"], p["controls"], p["gaps"],
                     s["accepted"], s["flows"]))
            return 0
    files = gate_files(repo)
    src = v.get("source") or {}
    for rel in sorted(set(src) | set(files)):
        if rel not in files:
            drift("DRIFT %s no longer exists in the server repo — re-run word-dom-flows.py" % rel)
        elif rel not in src:
            drift("DRIFT %s is new in the server repo (a manifest/flow the snapshot "
                  "never measured) — re-run word-dom-flows.py and rebuild" % rel)
        elif src[rel] != sha256(files[rel]):
            drift("DRIFT %s changed since the vendored run (live sha %s…, snapshot %s…); "
                  "the ledger row would cite a measurement of an older contract — re-run "
                  "word-dom-flows.py and rebuild" % (rel, sha256(files[rel])[:12], src[rel][:12]))
    if bad:
        return 3
    p, s = v["parity"], v["suite"]
    print("word-dom-flows --check: fresh (parity %s %d/%d, gaps %d; suite %d/%d flows "
          "accepted; %d measured files unchanged)"
          % ("+".join(PARITY_FLOWS), p["ok"], p["controls"], p["gaps"], s["accepted"],
             s["flows"], len(files)))
    return 0


# ---------------------------------------------------------------- self-test
def self_test():
    "Offline: the judge mirrors accept.sh; the arithmetic mirrors parity-report.sh."

    def out_(flow, passed, failed=(), verdict="OK", gate="gate: wasm 1 B (1 B gzip)  js 1 B"):
        lines = [gate if gate.startswith("gate:") else "gate: " + gate]
        lines += ["PASS %s: %s — {\"detail\": true}" % (flow, c) for c in passed]
        lines += ["FAIL %s: %s — nope" % (flow, c) for c in failed]
        lines.append("FLOW %s: %s" % (flow, verdict))
        return "\n".join(lines)

    man = "gui: a\ngui: b\n# comment\n~gui: c\n\n"
    f = judge("gui", man, out_("gui", ["a", "b", "c"]), 0)
    assert f["required"] == 2 and f["tolerated"] == 1, f
    # parity-report arithmetic caps the PASS lines at the manifest: 3 lines, 2 required
    assert f["parity"] == {"ok": 2, "err": 0, "dead": 0, "gaps": 0}, f
    assert f["accept_ok"] and f["passed"] == ["gui: a", "gui: b"], f
    # a FAIL the manifest tolerates (~) is accepted with exit 1 (accept.sh --all: own=0)
    f = judge("gui", man, out_("gui", ["a", "b"], ["c"], "1 FAILED"), 1)
    assert f["accept_ok"] and f["fail_lines"] == 1 and not f["untolerated_fail"], f
    # an untolerated FAIL is rejected even with every required check PASS
    f = judge("gui", man, out_("gui", ["a", "b"], ["zzz"], "1 FAILED"), 1)
    assert not f["accept_ok"] and f["untolerated_fail"] == ["gui: zzz"], f
    # a required check without a PASS line is missing — rejected, and dead in the arithmetic
    f = judge("gui", man, out_("gui", ["a"]), 0)
    assert not f["accept_ok"] and f["missing"] == ["gui: b"] and f["parity"]["dead"] == 1, f
    # the gate could not start: exit 2, every check dead, never a zero-gap flow
    f = judge("gui", man, "gate: SERVER DID NOT START — nothing is listening\n", 2)
    assert f["cannot_run"] and not f["accept_ok"], f
    assert f["parity"] == {"ok": 0, "err": 0, "dead": 2, "gaps": 2}, f
    f = judge("gui", man, "", 124)
    assert f["cannot_run"] and f["parity"]["gaps"] == 2, f
    # harness crash line: `FAIL gui: harness crashed — …` is an untolerated FAIL
    f = judge("gui", man, out_("gui", ["a", "b"], ["harness crashed"], "1 FAILED"), 1)
    assert f["untolerated_fail"] == ["gui: harness crashed"], f
    # PASS lines of ANOTHER flow never count (a flow's lines carry its own name)
    f = judge("gui", man, out_("table", ["a", "b"]), 0)
    assert not f["accept_ok"] and f["missing"] == ["gui: a", "gui: b"], f
    # totals mirror the PARITY line
    flows = {"gui": judge("gui", "gui: a\n", out_("gui", ["a"]), 0),
             "table": judge("table", "table: x\ntable: y\n", out_("table", ["x"]), 0),
             "zz": judge("zz", "zz: q\n", "", 2)}
    t = totals(flows, ("gui", "table"))
    assert t == {"controls": 3, "ok": 2, "err": 0, "dead": 1, "nodispatch": 0, "gaps": 1}, t
    assert parse_manifest("~a\n#b\n \nc\n") == (["c"], ["a"])
    assert parse_bundle("gate: wasm 2056619 B (805671 B gzip)  js 64410 B") == {
        "wasm_bytes": 2056619, "wasm_gzip_bytes": 805671, "js_bytes": 64410,
        "source": "gate/common.sh gate: line"}
    assert parse_bundle("gate: BUILD FAILED") is None
    # deterministic vendor: same inputs -> byte-identical document, no timestamp
    files = {GATE + "/common.sh": b"x", GATE + "/gui.labels": b"gui: a\n",
             GATE + "/gui.cjs": b"y", GATE + "/zz.labels": b"zz: q\n", GATE + "/zz.cjs": b"z",
             GATE + "/lib.cjs": b"l", GATE + "/accept.sh": b"a", PARITY_REPORT: b"p"}
    # the totals above need table; swap in a two-parity-flow set for the vendor shape
    fl = dict(flows, table=judge("table", "table: x\n", out_("table", ["x"]), 0))
    meas = {"head": "abc", "bundle": parse_bundle("gate: wasm 2 B (1 B gzip)  js 1 B")}
    v1 = json.dumps(build_vendor(Path("/srv"), files, fl, meas), sort_keys=True, indent=1)
    v2 = json.dumps(build_vendor(Path("/srv"), dict(reversed(list(files.items()))),
                                 dict(reversed(list(fl.items()))), meas), sort_keys=True, indent=1)
    assert v1 == v2, "vendor serialization is not deterministic"
    assert '"generated"' not in v1 and '"timestamp"' not in v1
    assert flows_in(files) == ["gui", "zz"]
    assert json.loads(v1)["parity_roles"] == {"gui": 1, "table": 2}
    assert json.loads(v1)["parity"] == {"controls": 2, "ok": 2, "err": 0, "dead": 0,
                                        "nodispatch": 0, "gaps": 0, "accepted": True}
    print("word-dom-flows --self-test: ok (judge mirrors accept.sh, arithmetic mirrors "
          "parity-report.sh, deterministic vendor)")
    return 0


def main(argv):
    if "--self-test" in argv:
        return self_test()
    repo = server_repo()
    if "--check" in argv:
        return check_vendor(repo)
    if argv:
        print(__doc__)
        return 2
    if not repo.is_dir():
        fail("server repo %s absent — set WO_SERVER_REPO or clone server-leptos-port "
             "(word-dom's gate/ lives there)" % repo)
    return vendor(repo)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
