#!/usr/bin/python3
"""
ledger/leptos-contract.py — L4 re-score of the ledger's dialog rows from the
LEPTOS editor's dialog CONTRACT results (Spec §8, harness leg).

The legacy dialog-parity.py joins the two committed dialog censuses (OO-rig
census vs WO legacy-editor census) into dialog-parity.json. This script
re-scores the same dialog rows from the LEPTOS editor's dialog contract gate
results (server-leptos-port tests/parity/dialog-contract-results.json):
per dialog the row carries fields_total / covered / deferred[] / missing[] /
undeclared[] / behaviour, measured against the golden field contract
(apps/web/apps/ribbon-leptos/gate/dialogs/oo-contract.json) whose fields[]
name the live WO selector per OO key.

Contract:
  parity = true  when the row has no missing, no undeclared, and
                 behaviour == "pass" AND the golden declares the dialog
                 `shipped`. covered == fields_total - len(deferred)
                 is an invariant (a mismatch fails loud): deferred fields are
                 DECLARED deferrals with a reason in the golden — honesty
                 rule — not missing fields.
  NOT SHIPPED (L-CONTRACT, ledger truth 2/3): a golden with status "pending"
  (the Leptos editor does not open that dialog at all — the probe answers
  "PASS <dialog> not shipped yet (declared pending)" with behaviour "pass"
  and every key deferred) is NOT parity: 0/N fields carried is an honest
  record of an absent dialog, never an L4 claim. The entry carries
  shipped=false, parity=false, and the note says NOT SHIPPED; build.py
  appends it as evidence WITHOUT bumping the level.
  One entry per LEDGER FEATURE key the dialog maps onto (the primary row plus
  the dialog's other ledger rows), source "leptos-contract", mapping = the
  golden OO key -> WO selector join, note naming the dialog + deferred keys.
  The leptos entries SUPERSEDE legacy dialog-parity.py entries for the same
  feature key (one entry per feature, never double-counted); legacy entries
  for dialogs the legacy probe still covers and leptos does not map onto are
  KEPT untouched. build.py's L4 merge applies them LAST so the re-score wins.

Usage: /usr/bin/python3 census/ledger/leptos-contract.py   [--self-test]
       (paths anchor via __file__; also delegated to by ledger/dialog-parity.py)
Env  : WO_SERVER_REPO — server-leptos-port checkout carrying the dialog
       contract results (default /home/weiss/git/World-Office/server-leptos-port)
Reads: $WO_SERVER_REPO/tests/parity/dialog-contract-results.json
       $WO_SERVER_REPO/apps/web/apps/ribbon-leptos/gate/dialogs/oo-contract.json
       ledger/ledger.json (row existence guard), ledger/dialog-parity.json
Writes: ledger/dialog-parity.json (legacy entries + merged leptos-contract entries)
"""
import json
import os
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_SERVER_REPO = "/home/weiss/git/World-Office/server-leptos-port"
SOURCE_TAG = "leptos-contract"

# Dialog id in the Leptos dialog-contract results -> the ledger feature rows
# the dialog maps onto (primary row first; the further ids are the same
# dialog's other ledger rows — every listed row is re-scored, one entry per
# feature key). Measured pairing, do not guess: a row the ledger lost fails
# the build instead of silently shrinking the re-score.
DIALOG_FEATURES = {
    "search":    ["dialog.find-dialog.l4"],
    "paragraph": ["formatting.dlg-paragraph-advanced-settings",
                  "dialog.paragraph-settings-dialog.l4"],
    "link":      ["dialog.link-dialog.l4"],
    "margins":   ["page.dlg-margins", "dialog.margins-dialog.l4"],
    "size":      ["page.dlg-page-size", "dialog.page-size-dialog.l4"],
    "list":      ["formatting.dlg-list-settings"],
    "toc":       ["table.dlg-table-of-contents", "dialog.toc-dialog.l4"],
    "columns":   ["page.dlg-columns", "dialog.columns-dialog.l4"],
    # References-depth 7/7 (references campaign): six more dialogs scored from
    # the same contract results. One ledger row each — the legacy
    # *-dialog-l4 rows (dialog.caption-dialog.l4, dialog.crossref-dialog.l4,
    # dialog.bookmark-dialog.l4, dialog.tableoffigures-dialog.l4,
    # insert.dlg-date-time) stay on their legacy probes by design; the leptos
    # re-score re-points only the rows measured below (page.dlg-hyphenation
    # is already L4 from a legacy probe and keeps L4, evidence re-pointed).
    "caption":     ["references.dlg-insert-caption"],
    "crossref":    ["references.dlg-cross-reference"],
    "figures":     ["table.dlg-table-of-figures"],
    "bookmarks":   ["references.dlg-bookmarks"],
    "datetime":    ["headerfooter.dlg-date-time"],
    "hyphenation": ["page.dlg-hyphenation"],
    # L-CONTRACT (ledger truth 2/3): the three L4 rows whose dialogs the OO
    # source has but the Leptos editor does not open — their goldens are
    # declared pending (every key a declared deferral), so these entries are
    # NOT parity (shipped=false) and the rows keep the level their legacy
    # evidence earned. comment / textfromfile are NOT dialogs in OO's source
    # (a popover, a native file picker) and have no golden — build.py records
    # them as declared non-dialogs instead of mapping a contract row.
    "table":       ["dialog.table-dialog.l4"],
    "image":       ["dialog.image-dialog.l4"],
    "pagenumber":  ["dialog.pagenumber-dialog.l4"],
}


def fail(msg: str):
    raise SystemExit("leptos-contract: " + msg)


def results_path() -> Path:
    root = Path(os.environ.get("WO_SERVER_REPO") or DEFAULT_SERVER_REPO)
    return root / "tests" / "parity" / "dialog-contract-results.json"


def golden_path() -> Path:
    root = Path(os.environ.get("WO_SERVER_REPO") or DEFAULT_SERVER_REPO)
    return (root / "apps" / "web" / "apps" / "ribbon-leptos" / "gate" /
            "dialogs" / "oo-contract.json")


def _deferred_keys(gold_deferred) -> list:
    "golden deferred entries are {key,label,reason} dicts (or bare keys)"
    return sorted((d.get("key") if isinstance(d, dict) else d) or ""
                  for d in gold_deferred or [])


def build_entries(results: dict, golden: dict, ledger_ids: set) -> list:
    "Pure: results+golden rows -> leptos-contract dialog-parity entries."
    entries = []
    for dlg, fids in DIALOG_FEATURES.items():
        row = (results.get("dialogs") or {}).get(dlg)
        if row is None:
            fail("dialog-contract-results.json carries no %r row — run the "
                 "dialog contract gate for it in the server repo "
                 "(WO_SERVER_REPO=%s) or fix DIALOG_FEATURES here"
                 % (dlg, results_path()))
        gold = (golden.get("dialogs") or {}).get(dlg)
        if gold is None:
            fail("oo-contract.json golden carries no %r dialog — the golden "
                 "and the results have drifted; re-pin them together" % dlg)
        shipped = gold.get("status", "shipped") == "shipped"
        total = row.get("fields_total", 0)
        covered = row.get("covered", 0)
        deferred = list(row.get("deferred") or [])
        missing = list(row.get("missing") or [])
        undeclared = list(row.get("undeclared") or [])
        behaviour = row.get("behaviour")
        # reconcile the results row against the golden it was measured from
        gfields = [f for f in gold.get("fields") or [] if f.get("key")]
        gcount = gold.get("oo_key_count")
        if gcount is not None and total != gcount:
            fail("results row %r says fields_total=%d but the golden's "
                 "oo_key_count=%d — the results and the golden have drifted; "
                 "re-run the dialog contract gate" % (dlg, total, gcount))
        # honest arithmetic: covered = fields_total - deferred - missing
        # (the shipped dialogs carry missing=[], so this reads
        # covered == fields_total - len(deferred))
        expected = total - len(deferred) - len(missing)
        if covered != expected:
            fail("results row %r says covered=%d but fields_total=%d - "
                 "deferred=%d - missing=%d=%d — the row's counts disagree; "
                 "re-run the dialog contract gate"
                 % (dlg, covered, total, len(deferred), len(missing),
                    expected))
        if len(gfields) != covered:
            fail("results row %r says covered=%d but the golden carries %d "
                 "implemented fields — the golden and the results have "
                 "drifted; re-run the dialog contract gate"
                 % (dlg, covered, len(gfields)))
        gdef = _deferred_keys(gold.get("deferred"))
        if gdef != sorted(deferred):
            fail("results row %r deferred %s != golden deferred %s — the "
                 "declared-deferral sets disagree; re-pin oo-contract.json "
                 "and dialog-contract-results.json together"
                 % (dlg, sorted(deferred), gdef))
        parity = shipped and not missing and not undeclared and behaviour == "pass"
        mapping = {f["key"]: f["wo"] for f in gfields if f.get("wo")}
        if not shipped:
            if covered or gfields or missing or undeclared:
                fail("dialog %r golden is pending but the results row carries "
                     "%d covered / %d golden fields / missing %s / undeclared "
                     "%s — a dialog that does not open cannot carry fields; "
                     "re-pin the golden" % (dlg, covered, len(gfields), missing,
                                            undeclared))
            note = ("%s:%s — NOT SHIPPED on the Leptos editor (golden status "
                    "%s): 0/%d dialog-contract golden fields carried, %d "
                    "deferred declared with their measured reason: %s"
                    % (SOURCE_TAG, dlg, gold.get("status"), total, len(deferred),
                       ", ".join(deferred)))
        elif deferred:
            note = ("%s:%s — %d/%d golden fields carried (behaviour %s); %d "
                    "deferred declared: %s" % (SOURCE_TAG, dlg, covered, total,
                                               behaviour, len(deferred),
                                               ", ".join(deferred)))
        else:
            note = ("%s:%s — %d/%d golden fields carried (behaviour %s); no "
                    "deferred fields" % (SOURCE_TAG, dlg, covered, total,
                                         behaviour))
        for fid in fids:
            if fid not in ledger_ids:
                fail("dialog %r maps onto ledger row %r which the ledger does "
                     "not carry — fix DIALOG_FEATURES in "
                     "census/ledger/leptos-contract.py" % (dlg, fid))
            entry = {
                "feature": fid,
                "source": SOURCE_TAG,
                "dialog": dlg,
                "covered": covered,
                "total": total,
                "deferred": deferred,
                "missing": missing,
                "undeclared": undeclared,
                "behaviour": behaviour,
                "checks": row.get("checks", 0),
                "parity": parity,
                "mapping": mapping,
                "note": note,
            }
            if not shipped:
                entry["shipped"] = False  # only the NOT SHIPPED entries carry the flag
            entries.append(entry)
    return entries


def merge(prev: dict, entries: list) -> dict:
    "Pure: previous dialog-parity.json + leptos entries -> merged artifact."
    src = dict(prev.get("source") or {})
    src["leptos"] = {
        "results": ("server-leptos-port:tests/parity/dialog-contract-results"
                    ".json (absolute; WO_SERVER_REPO overrides, default " +
                    DEFAULT_SERVER_REPO + ")"),
        "golden": ("server-leptos-port:apps/web/apps/ribbon-leptos/gate/"
                   "dialogs/oo-contract.json"),
        "supersede": ("same ledger feature key -> the leptos-contract entry "
                      "wins; legacy dialog-parity.py entries are kept for the "
                      "dialogs it still probes"),
    }
    leptos_keys = {e["feature"] for e in entries}
    legacy = [e for e in prev.get("dialogs") or []
              if e.get("source") != SOURCE_TAG]
    kept = [e for e in legacy if e.get("feature") not in leptos_keys]
    dialogs = sorted({e["dialog"] for e in entries})
    summary = {
        "probed": len(kept),
        "parity": sum(1 for e in kept if e.get("parity")),
        SOURCE_TAG: {"dialogs": len(dialogs), "entries": len(entries),
                     "parity": sum(1 for e in entries if e.get("parity"))},
    }
    merged = sorted(kept + entries,
                    key=lambda r: (not r.get("parity"), -r.get("total", 0),
                                   r.get("source") or "", r.get("feature") or ""))
    return {
        "version": 1,
        "generated": datetime.now().isoformat(),
        "source": src,
        "summary": summary,
        "dialogs": merged,
    }


def write_merged(prev: dict, out: dict):
    "Idempotent generated-stamp guard (build.py precedent): keep the old stamp."
    if prev and prev.get("generated"):
        strip = lambda d: {k: v for k, v in d.items() if k != "generated"}
        if strip(prev) == strip(out):
            out["generated"] = prev["generated"]
    (HERE / "dialog-parity.json").write_text(
        json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")


def self_test() -> int:
    "Offline: parity formula + reconcile failures + supersede merge."

    def fixtures():
        gold = {"dialogs": {d: {"oo_key_count": 2, "fields": [
            {"key": "k1", "wo": "#a"}, {"key": "k2", "wo": "#b"}]}
            for d in DIALOG_FEATURES}}
        results = {"dialogs": {d: {"fields_total": 2, "covered": 2,
                                   "deferred": [], "missing": [],
                                   "undeclared": [], "behaviour": "pass",
                                   "checks": 1}
                               for d in DIALOG_FEATURES}}
        return results, gold

    ids = {fid for fids in DIALOG_FEATURES.values() for fid in fids}
    results, gold = fixtures()
    entries = build_entries(results, gold, ids)
    assert len(entries) == len(ids), entries
    assert all(e["parity"] and e["mapping"] == {"k1": "#a", "k2": "#b"}
               for e in entries)
    # deferred declared -> still parity (declared deferral, not missing)
    results["dialogs"]["search"].update(deferred=["k2"], covered=1)
    gold["dialogs"]["search"]["fields"] = [{"key": "k1", "wo": "#a"}]
    gold["dialogs"]["search"]["deferred"] = [{"key": "k2", "label": "K2",
                                              "reason": "r"}]
    e_def = {e["feature"]: e for e in build_entries(results, gold, ids)
             if e["dialog"] == "search"}
    assert all(e["parity"] for e in e_def.values())
    assert "k2" in e_def["dialog.find-dialog.l4"]["note"]
    # missing / undeclared / behaviour fail -> NOT parity
    for mutate, gfields, why in (
            ({"missing": ["k1"], "covered": 1},
             [{"key": "k2", "wo": "#b"}], "missing"),
            ({"undeclared": ["#rogue"]}, None, "undeclared"),
            ({"behaviour": "fail"}, None, "behaviour")):
        res, gld = fixtures()
        res["dialogs"]["search"].update(mutate)
        if gfields is not None:
            gld["dialogs"]["search"]["fields"] = gfields
        ent = [e for e in build_entries(res, gld, ids)
               if e["dialog"] == "search"]
        assert len(ent) == len(DIALOG_FEATURES["search"]) and \
            not any(e["parity"] for e in ent), (why, ent)
    # NOT SHIPPED (L-CONTRACT): a pending golden with every key deferred is an
    # honest record, never parity — shipped=false, level untouched by build.py.
    res, gld = fixtures()
    res["dialogs"]["search"].update(covered=0, deferred=["k1", "k2"],
                                    behaviour="pass", checks=1,
                                    notes="not shipped yet (declared pending)")
    gld["dialogs"]["search"].update(status="pending", fields=[],
                                    deferred=[{"key": "k1", "label": "K1", "reason": "r"},
                                              {"key": "k2", "label": "K2", "reason": "r"}])
    e_pend = {e["feature"]: e for e in build_entries(res, gld, ids)
              if e["dialog"] == "search"}
    assert e_pend and all(not e["parity"] and e["shipped"] is False
                          and "NOT SHIPPED" in e["note"] for e in e_pend.values()), e_pend
    assert all(e["mapping"] == {} for e in e_pend.values()), e_pend
    # a pending golden that pretends to carry a field fails loud (the
    # counts reconcile — only the pending rule trips)
    res, gld = fixtures()
    res["dialogs"]["search"].update(covered=1, deferred=["k2"])
    gld["dialogs"]["search"].update(status="pending",
                                    fields=[{"key": "k1", "wo": "#a"}],
                                    deferred=[{"key": "k2", "label": "K2", "reason": "r"}])
    try:
        build_entries(res, gld, ids)
        raise AssertionError("pending-with-fields did not trip")
    except SystemExit as exc:
        assert "cannot carry fields" in str(exc), exc
    # covered invariant must fail loud
    res, gld = fixtures()
    res["dialogs"]["search"].update(covered=2, deferred=["k2"])
    try:
        build_entries(res, gld, ids)
        raise AssertionError("covered invariant did not trip")
    except SystemExit as exc:
        assert "counts disagree" in str(exc), exc
    # golden deferred drift must fail loud
    res, gld = fixtures()
    res["dialogs"]["search"].update(deferred=["k2"], covered=1)
    gld["dialogs"]["search"]["fields"] = [{"key": "k1", "wo": "#a"}]
    try:
        build_entries(res, gld, ids)
        raise AssertionError("deferred drift did not trip")
    except SystemExit as exc:
        assert "deferred" in str(exc), exc
    # supersede merge: same feature key -> leptos wins, other legacy kept
    results, gold = fixtures()
    entries = build_entries(results, gold, ids)
    prev = {"version": 1, "generated": "stamp", "source": {"oo": "x"},
            "summary": {"probed": 2, "parity": 1},
            "dialogs": [
                {"feature": "dialog.find-dialog.l4", "parity": False,
                 "covered": 0, "total": 3, "source": None},
                {"feature": "insert.dlg-symbol", "parity": True,
                 "covered": 2, "total": 2, "source": None}]}
    out = merge(prev, entries)
    feats = [e["feature"] for e in out["dialogs"]]
    assert feats.count("dialog.find-dialog.l4") == 1, feats
    assert all(e["source"] == SOURCE_TAG for e in out["dialogs"]
               if e["feature"] == "dialog.find-dialog.l4")
    assert any(e["feature"] == "insert.dlg-symbol" and e.get("parity")
               for e in out["dialogs"])
    assert out["summary"]["probed"] == 1 and out["summary"]["parity"] == 1
    assert out["summary"][SOURCE_TAG]["entries"] == len(entries)
    print("leptos-contract --self-test: ok (parity formula, reconcile "
          "failures, supersede merge)")
    return 0



def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else list(argv)
    if "--self-test" in argv:
        return self_test()
    rp, gp = results_path(), golden_path()
    if not rp.exists():
        fail("dialog-contract-results.json missing at %s — set WO_SERVER_REPO "
             "to the server-leptos-port checkout that carries it (the dialog "
             "contract gates write it there)" % rp)
    if not gp.exists():
        fail("golden oo-contract.json missing at %s — the dialog contract "
             "golden must live next to the gate in the same server repo" % gp)
    try:
        results = json.load(open(rp, encoding="utf-8"))
        golden = json.load(open(gp, encoding="utf-8"))
    except ValueError as e:
        fail("server dialog contract artifacts are not valid JSON (%s)" % e)
    ledger_ids = {r.get("feature") for r in json.load(
        open(HERE / "ledger.json", encoding="utf-8")).get("features", [])}
    entries = build_entries(results, golden, ledger_ids)
    prev_path = HERE / "dialog-parity.json"
    prev = {}
    if prev_path.exists():
        prev = json.load(open(prev_path, encoding="utf-8"))
    out = merge(prev, entries)
    write_merged(prev, out)
    lc = out["summary"][SOURCE_TAG]
    legacy_kept = [e for e in out["dialogs"] if e.get("source") != SOURCE_TAG]
    superseded = sorted(
        {e["feature"] for e in prev.get("dialogs") or []
         if e.get("source") != SOURCE_TAG} -
        {e["feature"] for e in legacy_kept})
    print("leptos-contract: %d/%d dialog-contract rows at parity across %d "
          "dialogs (%d ledger rows re-scored); %d legacy entries kept, "
          "%d superseded%s"
          % (lc["parity"], lc["entries"], lc["dialogs"], len(entries),
             len(legacy_kept), len(superseded),
             (": " + ", ".join(superseded)) if superseded else ""))
    for dlg, fids in DIALOG_FEATURES.items():
        e0 = next(e for e in entries if e["dialog"] == dlg)
        flag = "OK " if e0["parity"] else "GAP"
        print("  %s %-9s %d/%d behaviour=%s -> %s"
              % (flag, dlg, e0["covered"], e0["total"], e0["behaviour"],
                 ", ".join(fids)))
    print("wrote", prev_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
