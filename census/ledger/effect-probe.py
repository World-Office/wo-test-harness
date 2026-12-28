#!/usr/bin/python3
"""
ledger/effect-probe.py — B-LEDGER (multi-editor truth 5/5): vendor + check the
four non-docx editors' browser-level EFFECT-probe results for the ledger.

The four leptos editor apps (sheet-leptos / presentation-leptos / visio-leptos
/ pdf-leptos) each carry a browser-level effect cohort — gate/effect.sh →
gate/effects.cjs — that per command-bar control (1) arms the state the control
needs through window.woSetup, (2) drives the control through the REAL bus (a
click / a selectOption), and (3) reads the RESULT out of the engine with
window.woProbe (model / sheet / slides / page / annot / render). Verdict
"proved" = the effect was asserted in the engine; verdict "gap" = the control's
effect does not exist in this app and the probe asserts the HONEST refusal
instead (no docserver on the static gate, no floating objects in a grid, …).
Each run writes the app's gate/effect-results.json — sorted keys, static
strings, NO timestamps (a re-run does not churn the file).

This scorer reads those four files out of the server repo (the same absolute
default the leptos-contract.py scorer uses), validates them loud (counts must
reconcile with the verdict tallies — a silently lying file fails HERE), and
vendors the measurement as ledger/effect-probe-results.json — deterministic,
no timestamps — which build.py merges into the four <app>.ribbon.leptos ledger
rows. Rows the cohorts did not measure keep their level.

  vendor : /usr/bin/python3 census/ledger/effect-probe.py
           reads the live server files, rewrites the vendored artifact
  --check: verify the vendored artifact against the live files (no write).
           exit 0 vendor is fresh · exit 3 DRIFT (re-vendor) · exit 4 a live
           file is missing · exit 2 bad usage/unreadable
  --self-test: offline — validator trips + deterministic serialization

Env: WO_SERVER_REPO — server checkout carrying the four apps'
     gate/effect-results.json (default /home/weiss/git/World-Office/server —
     the merged main; measured 2026-12-28: server-leptos-port is the retired
     X5-era branch whose cohorts stopped at 166 controls, so a default there
     re-vendors a stale snapshot the floors refuse)
Reads: $WO_SERVER_REPO/apps/web/apps/<app>-leptos/gate/effect-results.json
       ledger/effect-probe-results.json (--check)
Writes: ledger/effect-probe-results.json (vendor mode only)
"""
import hashlib
import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_SERVER_REPO = "/home/weiss/git/World-Office/server"
VENDOR = HERE / "effect-probe-results.json"

# app -> (ledger feature row, server-relative results file). Measured pairing,
# do not guess: a feature row the ledger lost fails the BUILD (build.py's
# merge re-checks), a results file the app stopped emitting fails HERE.
APPS = {
    "sheet": ("sheet.ribbon.leptos",
              "apps/web/apps/sheet-leptos/gate/effect-results.json"),
    "presentation": ("presentation.ribbon.leptos",
                     "apps/web/apps/presentation-leptos/gate/effect-results.json"),
    "visio": ("visio.ribbon.leptos",
              "apps/web/apps/visio-leptos/gate/effect-results.json"),
    "pdf": ("pdf.ribbon.leptos",
            "apps/web/apps/pdf-leptos/gate/effect-results.json"),
}
VERDICTS = ("proved", "gap")


def fail(msg):
    raise SystemExit("effect-probe: " + msg)


def server_repo():
    return Path(os.environ.get("WO_SERVER_REPO") or DEFAULT_SERVER_REPO)


def validate(app, rel, raw):
    """Parse + loud-validate one app's effect-results.json -> normalized dict.

    Every defect fails HERE (never a silent partial vendor): the ledger row
    re-score must rest on a file whose arithmetic and verdicts are honest.
    """
    try:
        d = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError) as e:
        fail("%s gate/effect-results.json is not valid JSON (%s)" % (app, e))
    controls = d.get("controls")
    if not isinstance(controls, dict) or not controls:
        fail("%s effect results carry no controls map — the cohort measured "
             "nothing (refusing to vendor an empty measurement)" % app)
    tallies = {v: 0 for v in VERDICTS}
    for key, det in controls.items():
        if not isinstance(key, str) or ":" not in key:
            fail("%s effect control key %r is not 'Tab:control' — the cohort "
                 "schema changed; fix effect-probe.py" % (app, key))
        v = (det or {}).get("verdict")
        if v not in VERDICTS:
            fail("%s effect control %s has verdict %r (expected proved|gap) — "
                 "fix the cohort or effect-probe.py" % (app, key, v))
        eff = (det or {}).get("effect")
        if not isinstance(eff, str) or not eff.strip():
            fail("%s effect control %s carries no effect observation — the "
                 "honesty rule needs WHAT was asserted, not a bare verdict"
                 % (app, key))
        tallies[v] += 1
    counts = d.get("counts") or {}
    if counts.get("controls") != len(controls):
        fail("%s effect counts.controls=%r but %d controls are listed — the "
             "file's own arithmetic lies; fix the cohort"
             % (app, counts.get("controls"), len(controls)))
    if counts.get("proved") != tallies["proved"] or counts.get("gap") != tallies["gap"]:
        fail("%s effect counts proved/gap (%s/%s) != verdict tallies (%d/%d) — "
             "the file's own arithmetic lies; fix the cohort"
             % (app, counts.get("proved"), counts.get("gap"),
                tallies["proved"], tallies["gap"]))
    return {
        "file": rel,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "generated_by": d.get("generated_by") or "gate/effect.sh (unattributed)",
        "note": d.get("note") or "",
        "controls": len(controls),
        "proved": tallies["proved"],
        "gap": tallies["gap"],
        "controls_map": {k: {"verdict": controls[k]["verdict"],
                             "effect": " ".join(controls[k]["effect"].split())}
                         for k in sorted(controls)},
    }


def live_apps(repo):
    "Read + validate every app's live results file. Returns {app: validated}."
    out = {}
    for app, (fid, rel) in sorted(APPS.items()):
        p = repo / rel
        if not p.is_file():
            fail("%s is missing — the %s effect cohort never ran or the app "
                 "stopped emitting it; re-run %s gate/effect.sh"
                 % (p, app, app + "-leptos"))
        out[app] = validate(app, rel, p.read_bytes())
    return out


def build_vendor(apps, repo):
    """Deterministic vendor document (sorted keys, no timestamps anywhere)."""
    return {
        "version": 1,
        "note": ("Vendored snapshot of the four non-docx editors' browser-level "
                 "effect-probe results (B-LEDGER, multi-editor truth 5/5). "
                 "Deterministic — no timestamps — so a re-run does not churn the "
                 "file; ledger/effect-probe.py --check reconciles it against the "
                 "live server files and build.py merges it into the four "
                 "<app>.ribbon.leptos ledger rows."),
        "scorer": "census/ledger/effect-probe.py",
        "server_repo": str(repo),
        "source": {app: {"file": a["file"], "sha256": a["sha256"],
                         "generated_by": a["generated_by"], "note": a["note"]}
                   for app, a in sorted(apps.items())},
        "ledger_features": {app: APPS[app][0] for app in sorted(APPS)},
        "apps": {app: {"controls": a["controls"], "proved": a["proved"],
                       "gap": a["gap"], "controls_map": a["controls_map"]}
                 for app, a in sorted(apps.items())},
    }


def check_vendor(repo, apps):
    "--check: vendored artifact present + byte-fresh vs the live files."
    if not VENDOR.is_file():
        print("effect-probe --check: %s missing — run effect-probe.py (vendor "
              "mode) before build.py" % VENDOR.name)
        return 4
    try:
        v = json.loads(VENDOR.read_text(encoding="utf-8"))
    except ValueError as e:
        print("effect-probe --check: vendored artifact is not valid JSON (%s)" % e)
        return 4
    bad = 0
    for app, a in sorted(apps.items()):
        rec = ((v.get("source") or {}).get(app) or {})
        if rec.get("sha256") != a["sha256"]:
            print("effect-probe --check: DRIFT %s — live gate/effect-results.json "
                  "(sha %s…) != vendored snapshot (sha %s…); re-run "
                  "effect-probe.py and rebuild the ledger"
                  % (app, a["sha256"][:12], (rec.get("sha256") or "?")[:12]))
            bad += 1
        elif ((v.get("apps") or {}).get(app) or {}).get("controls") != a["controls"]:
            print("effect-probe --check: DRIFT %s — vendored controls map does "
                  "not match the live file; re-run effect-probe.py" % app)
            bad += 1
    if bad:
        return 3
    print("effect-probe --check: fresh (%d apps, %d controls, %d proved, %d "
          "honest refusals)"
          % (len(apps), sum(a["controls"] for a in apps.values()),
             sum(a["proved"] for a in apps.values()),
             sum(a["gap"] for a in apps.values())))
    return 0


def self_test() -> int:
    "Offline: validator arithmetic + honesty rules + deterministic vendor."

    def sample(proved=2, gap=1, lie_counts=False, no_effect=False, verdict="gap"):
        controls = {}
        for i in range(proved):
            controls["Home:cmd-ok%d" % i] = {
                "verdict": "proved",
                "effect": "A1 holds the formula; engine read back"}
        for i in range(gap):
            controls["File:cmd-gap%d" % i] = {
                "verdict": verdict,
                "effect": "" if no_effect else
                "GAP: needs the docserver — honest refusal asserted"}
        counts = {"controls": len(controls),
                  "proved": proved, "gap": gap}
        if lie_counts:
            counts["proved"] += 1
        raw = json.dumps({"counts": counts, "controls": controls}).encode()
        return raw

    # happy path tallies
    a = validate("t", "x/effect-results.json", sample())
    assert (a["proved"], a["gap"], a["controls"]) == (2, 1, 3), a
    # the file's own arithmetic must not lie
    for raw, why in ((sample(lie_counts=True), "count lie"),
                     (sample(no_effect=True), "bare verdict"),
                     (sample(verdict="ok"), "unknown verdict"),
                     (b"{}", "empty"), (b"not json", "broken")):
        try:
            validate("t", "x/effect-results.json", raw)
        except SystemExit as e:
            assert "effect-probe:" in str(e), e
        else:
            raise AssertionError("validator did not trip: " + why)
    # deterministic vendor: same inputs -> byte-identical document
    apps = {"t": validate("t", "x/effect-results.json", sample())}
    v1 = json.dumps(build_vendor(apps, Path("/srv")), sort_keys=True, indent=1,
                    ensure_ascii=False)
    v2 = json.dumps(build_vendor(dict(reversed(list(apps.items()))), Path("/srv")),
                    sort_keys=True, indent=1, ensure_ascii=False)
    assert v1 == v2, "vendor serialization is not deterministic"
    assert '"generated"' not in v1 and '"timestamp"' not in v1, (
        "vendor document grew a timestamp field — determinism broken")
    print("effect-probe --self-test: ok (validator trips + deterministic vendor)")
    return 0


def main(argv):
    if "--self-test" in argv:
        return self_test()
    repo = server_repo()
    if "--check" in argv:
        if not repo.is_dir():
            print("effect-probe --check: server repo %s absent — the vendored "
                  "snapshot stands (build.py merges the committed artifact)"
                  % repo)
            return 0
        return check_vendor(repo, live_apps(repo))
    if not repo.is_dir():
        fail("server repo %s absent — set WO_SERVER_REPO or clone "
             "/home/weiss/git/World-Office/server (the four effect-results.json files live on merged main)"
             % repo)
    apps = live_apps(repo)
    doc = build_vendor(apps, repo)
    # No generated-stamp guard needed: the document carries NO timestamp at
    # all — identical inputs yield identical bytes (idempotent by build).
    VENDOR.write_text(json.dumps(doc, sort_keys=True, indent=1,
                                 ensure_ascii=False) + "\n", encoding="utf-8")
    print("effect-probe: vendored %d apps / %d controls (%d proved, %d honest "
          "refusals) from %s -> %s"
          % (len(apps), sum(a["controls"] for a in apps.values()),
             sum(a["proved"] for a in apps.values()),
             sum(a["gap"] for a in apps.values()), repo, VENDOR.name))
    for app, a in sorted(apps.items()):
        print("  %-22s %d/%d proved, %d honest refusals -> ledger row %s"
              % (app + "-leptos", a["proved"], a["controls"], a["gap"],
                 APPS[app][0]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
