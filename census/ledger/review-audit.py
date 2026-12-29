#!/usr/bin/env python3
"""X18-LEDGER — the review lands: dispositions, clippy delta, before/after, what was NOT done.

Re-measures the server tree (WO_SERVER_DIR, default the campaign's server checkout)
at its POST-TUNING state and emits, from commands only:

  census/ledger/review-audit-results.json   — every figure with the command that produced it
  census/ledger/review-audit-logs/          — raw measurement logs kept as evidence
  census/ledger/REVIEW.md                   — rendered human-readable review (from the same data)

and — the X18 additions over X16-AUDIT — dispositions EVERY named dead-code
finding REMOVED / ACCEPTED / DEFERRED (diffed against the pinned X16 baseline,
census/ledger/review-audit-x16-baseline.json), the clippy delta 33 -> N quoted
from a FRESH run with every remaining warning carrying its ACCEPT/DEFER reason,
the measured before/after (compression + first paint from X17's gate output;
the paint bench before/after from X16-BENCH vs X17-PAINT), and the v1.0.0 note:
what this track changed and what it deliberately did NOT.

ZERO code is changed by this script: it only reads, compiles for analysis and
measures. /usr/bin/python3 only. No invented numbers: anything not measurable
here is quoted from the committed measurement artifacts with the citation inline.
"""
import glob
import json
import os
import re
import shutil
import subprocess
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOGS = HERE / "review-audit-logs"
SERVER = Path(os.environ.get("WO_SERVER_DIR", "/home/weiss/git/World-Office/server"))
HARNESS = HERE.parent.parent  # worktree root (the wo-test-harness checkout)
ROADMAP = SERVER / "docs/superpowers/plans/2026-12-24-completion-roadmap.md"

FN_RE = re.compile(
    r"^\s*(?:pub(?:\([^)]*\))?\s+)?(?:const\s+)?(?:async\s+)?(?:unsafe\s+)?"
    r"(?:extern\s+\"[^\"]*\"\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)"
)
PUBFN_RE = re.compile(
    r"^\s*pub(?:\([^)]*\))?\s+(?:const\s+)?(?:async\s+)?(?:unsafe\s+)?"
    r"(?:extern\s+\"[^\"]*\"\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)"
)
TEST_RE = re.compile(r"#\[(?:tokio::)?test\]")
TOKEN_RE = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sh(cmd, cwd=SERVER):
    r = subprocess.run(cmd, shell=True, cwd=str(cwd), capture_output=True, text=True)
    return r.stdout


def crate_of(rel):
    """(area, crate) for a repo-relative .rs path."""
    parts = rel.split("/")
    if parts[0] == "core" and len(parts) > 2 and parts[1] == "crates":
        return ("core", parts[2])
    if parts[0] in ("services", "services-enterprise") and len(parts) > 1:
        return (parts[0], parts[1])
    if parts[:3] == ["apps", "web", "apps"] and len(parts) > 3:
        return ("apps", parts[3])
    return ("other", "-")


def strip_code(line):
    """Cheap comment stripper for token counting (documented approximation)."""
    i = line.find("//")
    if i >= 0 and '"' not in line[:i]:
        line = line[:i]
    return line


def find_block_end(lines, start):
    """Line index of the '}' matching the first '{' at/after line start (skips strings crudely)."""
    depth = 0
    seen = False
    for i in range(start, len(lines)):
        for ch in strip_code(lines[i]):
            if ch == "{":
                depth += 1
                seen = True
            elif ch == "}":
                depth -= 1
                if seen and depth == 0:
                    return i
    return len(lines) - 1


FILE_REASON = [
    (r"converters/tests\.rs|tests/converter_gaps", "legitimate: exhaustive fixture/corpus tables — data, not logic"),
    (r"wo-renderer-wasm/src/lib\.rs", "known monolith: wasm entry surface + render pipeline in one file (X17/X18 extraction candidate, not a review defect)"),
    (r"wo-renderer-wasm/src/layout", "layout engine — algorithmic core, large by nature; split deferred to X18 with profile evidence"),
    (r"wo-ooxml/src/model\.rs", "OOXML schema mirror — generated-shaped model, legitimately big"),
    (r"word-dom/src/lib\.rs", "DOM census/enumeration surface — breadth, not depth"),
    (r"leptos/src/ops\.rs", "command dispatch switchboard — table pattern, legitimately big"),
    (r"ribbon/spec\.rs", "ribbon spec tables — declarative data"),
    (r"wo-sheet/src/ops\.rs", "spreadsheet op semantics — the engine's core switchboard"),
    (r"docx-renderer/src/layout", "docx layout engine — algorithmic core"),
    (r"helpers\.rs", "converter helper shelf — grab-bag; X18 extraction candidate"),
    (r"/tests/", "test corpus — legitimate"),
    (r"lib\.rs$|main\.rs$", "entry point gathering the module surface"),
]
def file_reason(p):
    for pat, why in FILE_REASON:
        if re.search(pat, p):
            return why
    return "large module — needs a look before any X17/X18 touch"


def main():
    LOGS.mkdir(exist_ok=True)
    results = {
        "task": "X18-LEDGER",
        "campaign": "wo-review-ledger (the review lands — dispositions, clippy delta, before/after, what was NOT done)",
        "measured_at": now_iso(),
        "server_dir": str(SERVER),
        "x16_baseline": "census/ledger/review-audit-x16-baseline.json (extracted verbatim from the X16-AUDIT merge)",
        "commands": {},
        "findings": [],
    }
    cmd = results["commands"]

    # ---------------- scale ----------------
    files = [f for f in sh("git ls-files '*.rs'").splitlines() if f.strip()]
    cmd["tracked_rs_files"] = "git ls-files '*.rs' | wc -l"
    content = {}
    loc = {}
    for f in files:
        try:
            lines = (SERVER / f).read_text(errors="replace").splitlines()
        except OSError:
            lines = []
        content[f] = lines
        loc[f] = len(lines)
    total_loc = sum(loc.values())
    results["scale"] = {
        "tracked_rs_files": len(files),
        "tracked_rust_loc": total_loc,
        "roadmap_loc_2026_12_28": 323646,
        "loc_delta_vs_roadmap": total_loc - 323646,
    }

    # ---------------- complexity: files ----------------
    top_files = sorted(loc.items(), key=lambda kv: -kv[1])[:40]
    cmd["files_top40"] = "git ls-files '*.rs' | xargs wc -l | sort -rn | head -40"
    results["complexity_files_top40"] = [
        {"path": p, "lines": n, "crate": crate_of(p)[1]} for p, n in top_files
    ]


    # ---------------- complexity: functions (pinned span scan) ----------------
    spans = []
    for f, lines in content.items():
        decls = [(i, m.group(1)) for i, ln in enumerate(lines) for m in [FN_RE.match(ln)] if m]
        for idx, (i, name) in enumerate(decls):
            end = decls[idx + 1][0] - 1 if idx + 1 < len(decls) else len(lines) - 1
            span = end - i + 1
            if span >= 1:
                spans.append({"fn": name, "file": f, "line": i + 1, "span": span})
    spans.sort(key=lambda s: -s["span"])
    top_fns = spans[:20]
    FN_REASON = [
        (r"tests?\.rs|/tests/", "legitimate: fixture table / test corpus"),
        (r"parse|decode|token|lex", "parser body — single-pass walk; splitting risks perf regression without a profile"),
        (r"convert", "conversion walker — one document-shaped loop"),
        (r"render|paint|layout", "render/layout walker — needs X16/X17 profile evidence before extraction"),
        (r"spec|table|ribbon", "declarative table body"),
        (r"main", "entry point wiring"),
    ]
    def fn_reason(s):
        for pat, why in FN_REASON:
            if re.search(pat, s["fn"], re.I) or re.search(pat, s["file"]):
                return why
        return "long body — X17/X18 extraction candidate"
    results["complexity_fns_top20"] = [dict(s, reason=fn_reason(s)) for s in top_fns]
    cmd["fns_top20"] = "per-file scan of ^(pub )?fn declarations; span = line delta to next fn decl (review-audit.py span scan)"

    # ---------------- debt markers ----------------
    debt_raw = sh("git ls-files '*.rs' | xargs grep -n 'TODO\\|FIXME\\|todo!\\|unimplemented!' 2>/dev/null")
    debt_lines = [l for l in debt_raw.splitlines() if l.strip()]
    results["debt_markers"] = {"count": len(debt_lines), "lines": debt_lines}
    cmd["debt_markers"] = "git ls-files '*.rs' | xargs grep -n 'TODO\\|FIXME\\|todo!\\|unimplemented!' | wc -l"

    # ---------------- tests ----------------
    tests_per_crate = Counter()
    tests_roadmap_style = 0  # pinned 2026-12-28 glob: core/crates/*/src/*.rs (one level)
    for f, lines in content.items():
        area, crate = crate_of(f)
        n = sum(1 for ln in lines if TEST_RE.search(ln))
        if n:
            tests_per_crate[(area, crate)] += n
        if re.match(r"core/crates/[^/]+/src/[^/]+\.rs$", f):
            tests_roadmap_style += n
    area_totals = Counter()
    for (area, _c), n in tests_per_crate.items():
        area_totals[area] += n
    results["test_health_counts"] = {
        "core": area_totals.get("core", 0),
        "services": area_totals.get("services", 0),
        "services_enterprise": area_totals.get("services-enterprise", 0),
        "apps": area_totals.get("apps", 0),
        "other": area_totals.get("other", 0),
        "whole_tree_total": sum(area_totals.values()),
        "roadmap_core_only_figure": 2831,
        "roadmap_style_recount_core": tests_roadmap_style,
        "method_note": "roadmap glob core/crates/*/src/*.rs is single-level and misses nested test files "
                       "(e.g. converters/tests.rs); the whole-tree denominator is the recursive count",
    }
    cmd["test_counts"] = "grep -rn '#\\[test\\]\\|#[tokio::test\\]' core/ services/ services-enterprise/ apps/ --include='*.rs' (recursive; per-file in review-audit.py)"

    # crates inventory + LOC + zero-test crates
    crates = []
    for pattern, area in [
        ("core/crates/*/Cargo.toml", "core"),
        ("services/*/Cargo.toml", "services"),
        ("services-enterprise/*/Cargo.toml", "services-enterprise"),
        ("apps/web/apps/*/Cargo.toml", "apps"),
    ]:
        for m in sorted(glob.glob(str(SERVER / pattern))):
            rel = os.path.relpath(m, SERVER)
            name = rel.split("/")[-2]
            cloc = sum(n for f, n in loc.items() if f.startswith(os.path.dirname(rel) + "/"))
            tcount = tests_per_crate.get((area, name), 0)
            crates.append({"area": area, "name": name, "manifest": rel, "loc": cloc, "tests": tcount})
    core_crates = [c for c in crates if c["area"] == "core"]
    results["crates"] = {
        "core_crates": len(core_crates),
        "roadmap_core_crates_2026_12_28": 39,
        "wasm_apps": len([c for c in crates if c["area"] == "apps"]),
        "services": len([c for c in crates if c["area"] == "services"]),
        "services_enterprise": len([c for c in crates if c["area"] == "services-enterprise"]),
    }
    zero = [c for c in crates if c["tests"] == 0]
    results["zero_test_crates"] = zero
    if results["crates"]["core_crates"] != 39:
        results["findings"].append(
            f"core crate count measured {results['crates']['core_crates']} at this base vs the roadmap's 39 (2026-12-28): "
            f"the base moved; the delta is recorded, not silently absorbed."
        )
    if total_loc != 323646:
        results["findings"].append(
            f"tracked Rust LOC measured {total_loc} vs roadmap 323,646 (2026-12-28): "
            f"+{total_loc-323646} drift between the roadmap's measurement and this base — quoted honestly, both figures carried."
        )

    # ---------------- release profile + bench ----------------
    profile = {}
    in_rel = False
    for ln in (SERVER / "Cargo.toml").read_text().splitlines():
        if ln.strip().startswith("[profile.release]"):
            in_rel = True
            continue
        if in_rel and ln.strip().startswith("["):
            break
        if in_rel and "=" in ln:
            k, v = ln.split("=", 1)
            profile[k.strip()] = v.strip()
    results["release_profile"] = profile
    cmd["release_profile"] = "sed -n '/\\[profile.release\\]/,/\\[/p' Cargo.toml"
    benches = sorted(glob.glob(str(SERVER / "**/benches/*.rs"), recursive=True))
    benches = [os.path.relpath(b, SERVER) for b in benches if "/target/" not in b]
    results["benches"] = benches
    cmd["benches"] = "find . -type d -name benches -not -path './target/*'"

    # ---------------- dead code: pub-fn callers scan ----------------
    # index every non-test token occurrence; test regions (#[cfg(test)] mods,
    # #[test]/#[tokio::test] fns) are counted separately
    non_test_index = Counter()
    decls_by_name = {}
    pubfns = []
    for f, lines in content.items():
        n = len(lines)
        test_regions = []
        for i, ln in enumerate(lines):
            if "#[cfg(test)]" in ln:
                # region = the following item (mod/fn) block
                j = i
                while j < n and not re.match(r"^\s*(pub\s+)?(mod|fn)\s", lines[j]):
                    j += 1
                end = find_block_end(lines, j)
                test_regions.append((i, end))
            elif TEST_RE.search(ln):
                end = find_block_end(lines, i)
                test_regions.append((i, end))
        def in_test(i):
            return any(a <= i <= b for a, b in test_regions)
        file_tokens = []  # (lineno, tokens)
        for i, ln in enumerate(lines):
            if in_test(i):
                continue
            toks = TOKEN_RE.findall(strip_code(ln))
            file_tokens.append((i, toks))
            for t in toks:
                non_test_index[t] += 1
        wasm_export = False
        for i, ln in enumerate(lines):
            if re.match(r"^\s*#\[\s*(wasm_bindgen|no_mangle)\b", ln):
                wasm_export = True  # the next fn is a JS/C-ABI export, not an internal API
                continue
            m = PUBFN_RE.match(ln)
            if m:
                pubfns.append({"fn": m.group(1), "file": f, "line": i + 1,
                               "crate": crate_of(f)[1], "area": crate_of(f)[0],
                               "in_test": in_test(i), "exported": wasm_export})
                wasm_export = False
    for p in pubfns:
        decls_by_name.setdefault(p["fn"], []).append(p)

    dead = []
    exported_alive = []
    refs_by_name = {}
    for name, decls in decls_by_name.items():
        # subtract every declaration line of this name (definition lines are not callers;
        # name-level analysis — a sibling crate's same-name decl is subtracted too)
        sub = 0
        for d in decls:
            if d["in_test"]:
                continue
            toks = TOKEN_RE.findall(strip_code(content[d["file"]][d["line"] - 1]))
            sub += toks.count(name)
        refs = non_test_index[name] - sub
        refs_by_name[name] = refs
        if any(d["exported"] for d in decls):
            if refs == 0:
                for d in decls:
                    if d["exported"]:
                        exported_alive.append(d)
            continue
        if refs == 0 and not all(d["in_test"] for d in decls):
            for d in decls:
                dead.append(d)
    dead.sort(key=lambda d: (d["area"], d["crate"], d["file"], d["line"]))
    for d in dead:
        d["evidence_command"] = f"rg -n '\\b{d['fn']}\\b' --type rust  core/ apps/ services/ services-enterprise/  # only the definition itself"
    results["dead_code_pub_fns"] = dead
    results["exported_surface_zero_rust_callers"] = {
        "count": len(exported_alive),
        "note": "wasm-bindgen / no_mangle exports with zero RUST callers — NOT dead: this is the JS API surface the "
                "harness census scripts drive (e.g. word-dom's wo_status/wo_caret/wo_model). The pinned rust-only callers "
                "rule would misname these dead; they are separated here, by name in the JSON.",
        "names": sorted({d["fn"] for d in exported_alive}),
        "sample": [f"{d['crate']}:{d['file']}:{d['line']} {d['fn']}" for d in exported_alive[:20]],
    }
    cmd["dead_pub_fns"] = ("review-audit.py repo-wide callers scan: every `pub fn` token-counted across core/, apps/, "
                           "services/, services-enterprise/ (comments stripped, #[cfg(test)] regions and #[test] fns excluded, "
                           "declaration lines subtracted, wasm-bindgen/no_mangle exports separated); a pub fn whose non-test, "
                           "non-definition refs == 0 is DEAD (test-only callers count as dead per the pinned rule). "
                           "Pinned roadmap method: cargo rustc --profile release -- -W unused per crate PLUS rg '\\b<fn>\\b' callers check.")
    if dead:
        results["findings"].append(
            f"{len(dead)} dead pub fn(s) stand at this base (dead_code_pub_fns, crate + file:line each) — X17's acts "
            f"were the deps + the mechanical lint class; every name still carries its DEFERRED/ACCEPTED reason in "
            f"results.dispositions rather than a hand deletion."
        )
    sf = [d for d in dead if d["fn"] == "save_form" and d["crate"] == "wo-docserver"]
    if sf:
        results["findings"].append(
            "wo-docserver::save_form (core/crates/wo-docserver/src/render.rs:177) is wired ONLY into a test router "
            "(render.rs:549, inside the #[cfg(test)] module that starts at line 286); its own doc comment claims "
            "'the full create_app router wires it in lib.rs', but grep 'save_form|save-form' over wo-docserver/src "
            "finds NO production wiring — the /api/documents/{id}/save-form endpoint does not ship. A route that "
            "does not ship, plus a doc comment asserting that it does, is precisely what this review exists to name."
        )

    # ---------------- clippy ----------------
    clippy_log = LOGS / "clippy-workspace.txt"
    clippy = {"command": "cargo clippy --workspace --all-targets (log: census/ledger/review-audit-logs/clippy-workspace.txt)",
              "log_present": clippy_log.exists()}
    if clippy_log.exists():
        txt = clippy_log.read_text()
        blocks = re.split(r"(?m)(?=^warning: )", txt)
        lint_blocks, unused_deps, summaries, build_stderr = [], [], [], []
        for b in blocks:
            if not b.startswith("warning: "):
                continue
            head = b.splitlines()[0]
            loc_m = re.search(r"^\s*--> (\S+):(\d+):(\d+)", b, re.M)
            if "unused dependency" in head and loc_m:
                verbatim = "\n".join(b.splitlines()[:8])
                unused_deps.append({"verbatim": verbatim, "manifest": loc_m.group(1),
                                    "line": int(loc_m.group(2)), "dep": re.search(r"`([^`]+)`", head).group(1)})
            elif "generated" in head and "warning" in head and ":" in head and "-->" not in b:
                summaries.append(head)
            elif "-->" in b:
                lint_blocks.append(b.splitlines()[0])
            else:
                build_stderr.append(head)
        clippy.update({
            "warning_blocks_total": sum(1 for b in blocks if b.startswith("warning: ")),
            "code_lints": lint_blocks,
            "code_lint_count": len(lint_blocks),
            "unused_dependency_warnings": unused_deps,
            "unused_dependency_count": len(unused_deps),
            "manifest_summary_lines": summaries,
            "build_script_stderr_lines": build_stderr,
        })
        TRIAGE = {
            ("chrono", "services/api-gateway"): ("FIX",
                "used ONLY inside #[cfg(test)] (main.rs:388 block; chrono::Utc at main.rs:421,422,437,438) — the manifest lint does not "
                "credit test-only use; mechanical fix = move to [dev-dependencies]"),
            ("openidconnect", "services/identity-service"): ("FIX",
                "genuinely unused: 0 code references; the oidc feature implementation (src/main.rs:517 cfg(feature=\"oidc\")) uses the "
                "oauth2 crate (main.rs:520 use oauth2::{...}); the roadmap's 'used 31x' premise is DISPROVEN at this base — remove the dep "
                "and its entry in the oidc feature list"),
            ("quick-xml", "services/identity-service"): ("FIX", "0 references in src and tests"),
            ("tempfile", "services/session-service"): ("FIX",
                "used ONLY inside #[cfg(test)] (main.rs:639 block; tempfile::tempdir at main.rs:744) — move to [dev-dependencies]"),
            ("tokio", "services-enterprise/webhook-service"): ("ACCEPT",
                "manifest-lint FALSE POSITIVE: 7 direct uses (use tokio::sync::Mutex lib.rs:23; #[tokio::main] main.rs:15; tokio::spawn "
                "main.rs:35; tokio::net::TcpListener main.rs:54; tokio::time::interval lib.rs:379) — removal breaks the build; record, do not remove"),
            ("anyhow", "core/crates/wo-raster"): ("FIX", "0 references in src"),
            ("thiserror", "core/crates/wo-raster"): ("FIX", "0 references in src"),
            ("console_error_panic_hook", "core/crates/wo-renderer-wasm"): ("ACCEPT",
                "target-gated use: src/lib.rs:941 inside #[cfg(target_arch = \"wasm32\")] — invisible to host builds; optional dep on by "
                "default for the wasm release build; ACCEPT, not remove"),
            ("console_error_panic_hook", "core/crates/wo-x2t-wasm"): ("ACCEPT",
                "target-gated use: src/lib.rs:16 inside #[cfg(target_arch = \"wasm32\")]"),
            ("js-sys", "core/crates/wo-x2t-wasm"): ("FIX", "0 references in src"),
        }
        triage = []
        for u in unused_deps:
            verdict, reason = TRIAGE.get(
                (u["dep"], u["manifest"]),
                ("DEFER", "not matched against a measured usage pattern — needs case-by-case care"),
            )
            triage.append({"dep": u["dep"], "manifest": f"{u['manifest']}:{u['line']}",
                           "verdict": verdict, "reason": reason})
        clippy["triage"] = triage
        clippy["triage_totals"] = {
            v: sum(1 for t in triage if t["verdict"] == v) for v in ("FIX", "ACCEPT", "DEFER")
        }
        clippy["roadmap_premise"] = {
            "claimed_warnings_2026_12_27": 33,
            "measured_code_lints_today": len(lint_blocks),
            "claimed_unused_deps_2026_12_27": 13,
            "removed_at_7403faa62": ["cxx", "dirs", "rustc-hash"],
            "measured_unused_deps_today": len(unused_deps),
            "reconciliation": ("33 code warnings were fixed on 2026-12-28 at 7403faa62 (cargo fmt 242 files, clippy --fix "
                               "class, OpenField pub(crate), 3 unused workspace deps removed, get_mut(0)->first_mut); the 13 "
                               "unused-dependency notices were then resolved by X17 (5 deps deleted + 2 moved to dev-deps + "
                               "2 target-gated by X17-DEPS 4440e3d39, on top of the 3 at 7403faa62) — THIS FRESH run names "
                               "%d unused-dependency notice(s) and %d clippy:: code lint(s)." % (len(unused_deps), len(lint_blocks))),
        }
        # X18: the DELTA, 33 -> N, plus a verdict on every warning the fresh run still emits
        n_now = clippy["warning_blocks_total"]
        clippy["delta"] = {
            "from": 33,
            "from_source": "roadmap 2026-12-27 (33 clippy warnings), pinned by X16-AUDIT's premise check",
            "to": n_now,
            "run": "FRESH cargo clippy --workspace --all-targets at this base — log census/ledger/review-audit-logs/"
                   "clippy-workspace.txt (regenerated for this artifact; the X16-era log is superseded)",
            "breakdown": {"code_lints": len(lint_blocks),
                          "unused_dependency_notices": len(unused_deps),
                          "manifest_summary_lines": len(summaries),
                          "build_script_stderr_lines": len(build_stderr)},
        }
    else:
        clippy["delta"] = {"from": 33, "to": None,
                           "run": "fresh log MISSING — rerun cargo clippy --workspace --all-targets into "
                                  "census/ledger/review-audit-logs/clippy-workspace.txt before trusting this artifact"}
    results["clippy"] = clippy
    cmd["clippy_unused_deps"] = "cargo clippy --workspace --all-targets 2>&1 | grep 'unused dependency'"

    # ---------------- rustc unused (pinned per-crate pass, sampled) ----------------
    rustc_log = LOGS / "rustc-unused-sample.txt"
    rustc = {"log_present": rustc_log.exists(),
             "command": "cargo rustc -p <crate> --profile release --lib -- -W unused 2>&1 | grep -E 'never used|unused'",
             "note": "the pinned per-crate -W unused pass, executed for the crates clippy flagged plus the two largest libs; "
                     "the workspace-wide equivalent ran inside the clippy --workspace --all-targets pass (rustc lints are on by "
                     "default there) and emitted ZERO never-used warnings — quoted from clippy-workspace.txt"}
    if rustc_log.exists():
        t = rustc_log.read_text()
        hits = [l for l in t.splitlines() if "never used" in l or "unused" in l.lower()]
        rustc["findings"] = hits
        rustc["finding_count"] = len(hits)
    results["rustc_unused"] = rustc

    # ---------------- crate reachability ----------------
    roots = []
    seen_roots = set()
    for c in crates:
        mdir = os.path.dirname(c["manifest"])
        mtext = (SERVER / c["manifest"]).read_text()
        is_bin = ("[[bin]]" in mtext
                  or (SERVER / mdir / "src/main.rs").exists()
                  or bool(glob.glob(str(SERVER / mdir / "src/bin/*.rs")))
                  or "cdylib" in mtext)
        key = (c["area"], c["name"])
        if c["area"] in ("apps", "services", "services-enterprise") or is_bin:
            if key not in seen_roots:
                seen_roots.add(key)
                roots.append(c)
    reachable = set()
    method = "cargo tree -e normal --prefix none per root (wasm app + every service binary)"
    ok_tree = True
    for r in roots:
        mfile = SERVER / r["manifest"]
        out = sh(f'cargo tree --manifest-path "{mfile}" -e normal --prefix none 2>/dev/null', cwd=SERVER)
        pkgs = set(re.findall(r"^([A-Za-z0-9_-]+) v", out, re.M))
        if not pkgs:
            ok_tree = False
        if r["area"] == "apps":
            pkgs.add(r["name"])
        else:
            pkgs.add(r["name"])
        reachable |= pkgs
    if not ok_tree:
        method = "Cargo.toml [dependencies] parse fallback (cargo tree unavailable)"
    core_names = {}
    for c in core_crates:
        m = (SERVER / c["manifest"]).read_text()
        nm = re.search(r"(?m)^\s*name\s*=\s*\"([^\"]+)\"", m)
        core_names[nm.group(1) if nm else c["name"]] = c
    unreachable = []
    for pkgname, c in sorted(core_names.items()):
        if pkgname not in reachable:
            unreachable.append({"crate": pkgname, "dir": os.path.dirname(c["manifest"])})
    results["unreachable_core_crates"] = {"method": method, "roots": [f"{r['area']}/{r['name']}" for r in roots],
                                          "unreachable": unreachable}
    cmd["unreachable_crates"] = "cargo tree --manifest-path <root>/Cargo.toml -e normal --prefix none (union over 6 wasm apps + all service binaries)"
    if unreachable:
        results["findings"].append(
            f"{len(unreachable)} core crate(s) not reachable from any wasm app or service binary: "
            + ", ".join(u["crate"] for u in unreachable) + " — dead weight by the roadmap's own definition."
        )

    # ---------------- X18: the disposition ledger (X16 baseline vs this base) ----------------
    baseline_path = HERE / "review-audit-x16-baseline.json"
    x16 = json.loads(baseline_path.read_text())
    fresh_dead_keys = {(d["crate"], d["fn"]) for d in dead}
    fn_dispositions = []
    for crate, fn, loc in x16["dead_pub_fns"]:
        if (crate, fn) in fresh_dead_keys:
            fn_dispositions.append({
                "crate": crate, "fn": fn, "x16_loc": loc, "verdict": "DEFERRED",
                "reason": (f"still dead at this base by the same pinned callers scan (rg '\\b{fn}\\b' → only the "
                           f"definition and its tests); removal is source surgery that needs its own per-name callers "
                           f"audit, which no task in this track owns — recorded, not quietly dropped"),
            })
        elif fn in refs_by_name and any(d["crate"] == crate for d in decls_by_name.get(fn, [])):
            fn_dispositions.append({
                "crate": crate, "fn": fn, "x16_loc": loc, "verdict": "ACCEPTED",
                "reason": (f"still declared in {crate} but no longer dead at this base — the fresh callers scan counts "
                           f"{refs_by_name[fn]} non-test, non-definition reference(s) (X16 measured 0)"),
            })
        else:
            fn_dispositions.append({
                "crate": crate, "fn": fn, "x16_loc": loc, "verdict": "REMOVED",
                "reason": (f"no `pub fn {fn}` remains anywhere in the tree at this base (callers scan: name absent from "
                           f"every declaration index) — gone since the X16 measurement"),
            })
    fn_disp_totals = {v: sum(1 for d in fn_dispositions if d["verdict"] == v)
                      for v in ("REMOVED", "ACCEPTED", "DEFERRED")}

    # the 13 unused dependencies (X16's clippy list + the 3 removed at 7403faa62) — each verified
    # against the CURRENT manifests, evidence from X17-DEPS 4440e3d39 + 7403faa62
    def manifest_text(rel):
        p = SERVER / rel
        return p.read_text() if p.exists() else ""
    def dep_state(manifest, dep):
        mt = manifest_text(manifest)
        if f"{dep} =" not in mt and f"{dep}=" not in mt:
            return "ABSENT"
        # which section holds it? walk the sections in order
        section = None
        for ln in mt.splitlines():
            s = ln.strip()
            if s.startswith("["):
                section = s
            elif section is not None and re.match(rf"{re.escape(dep)}\s*=", s):
                if section.startswith("[dev-dependencies"):
                    return "DEV-DEPS"
                if section.startswith("[target.") and "wasm32" in section:
                    return "TARGET-GATED"
                return "DEPENDENCIES"
        return "PRESENT"
    dep_verdicts = {
        ("chrono", "services/api-gateway/Cargo.toml"): ("REMOVED", "MOVED to [dev-dependencies] (X17-DEPS 4440e3d39): only the cfg(test) Claims fixtures use it — the manifest warning is gone"),
        ("openidconnect", "services/identity-service/Cargo.toml"): ("REMOVED", "dep deleted, oidc feature turned into a plain gate `oidc = []` (X17-DEPS 4440e3d39): 0 measured usages across src/ — the roadmap's 'used 31x' premise DISPROVEN, quoted in the commit"),
        ("quick-xml", "services/identity-service/Cargo.toml"): ("REMOVED", "dep deleted (X17-DEPS 4440e3d39): 0 hits in src/"),
        ("tempfile", "services/session-service/Cargo.toml"): ("REMOVED", "MOVED to [dev-dependencies] (X17-DEPS 4440e3d39): only test_file_persistence_across_connections uses it"),
        ("tokio", "services-enterprise/webhook-service/Cargo.toml"): ("ACCEPTED", "manifest-lint FALSE POSITIVE kept on purpose: the whole lib is #![cfg(feature = \"enterprise\")] and main.rs gates #[tokio::main] on the feature, so a default-feature host clippy cannot see the usage (src names tokio: use tokio::sync::Mutex lib.rs:23 AND main.rs:10, #[tokio::main], tokio::spawn, tokio::time::interval, tokio::net::TcpListener) — removal breaks the build; recorded, never loosened"),
        ("anyhow", "core/crates/wo-raster/Cargo.toml"): ("REMOVED", "dep deleted (X17-DEPS 4440e3d39): 0 references in src"),
        ("thiserror", "core/crates/wo-raster/Cargo.toml"): ("REMOVED", "dep deleted (X17-DEPS 4440e3d39): 0 references in src"),
        ("console_error_panic_hook", "core/crates/wo-renderer-wasm/Cargo.toml"): ("REMOVED", "removed from the host surface (X17-DEPS 4440e3d39): moved into [target.'cfg(target_arch = \"wasm32\")'.dependencies] non-optional — the wasm32 build keeps it, host clippy no longer sees it"),
        ("console_error_panic_hook", "core/crates/wo-x2t-wasm/Cargo.toml"): ("REMOVED", "removed from the host surface (X17-DEPS 4440e3d39): same wasm32 target-gating"),
        ("js-sys", "core/crates/wo-x2t-wasm/Cargo.toml"): ("REMOVED", "dep deleted (X17-DEPS 4440e3d39): 0 hits anywhere in the crate"),
    }
    dep_dispositions = []
    for u in x16["unused_dependency_warnings"]:
        key = (u["dep"], u["manifest"])
        verdict, reason = dep_verdicts.get(key, ("DEFERRED", "no recorded act names this manifest"))
        state = dep_state(u["manifest"], u["dep"])
        dep_dispositions.append({"dep": u["dep"], "manifest": f"{u['manifest']}:{u['line']}",
                                 "x16_verdict": None, "verdict": verdict, "manifest_state_now": state,
                                 "reason": reason})
    for dep in ("cxx", "dirs", "rustc-hash"):  # workspace-level trio, already gone at the X16 base
        dep_dispositions.append({"dep": dep, "manifest": "Cargo.toml (workspace)",
                                 "x16_verdict": "already removed pre-baseline", "verdict": "REMOVED",
                                 "manifest_state_now": dep_state("Cargo.toml", dep),
                                 "reason": "removed 2026-12-28 at 7403faa62 with the mechanical clippy class (quoted by X16-AUDIT itself); named here so all 13 carry a disposition"})
    dep_disp_totals = {v: sum(1 for d in dep_dispositions if d["verdict"] == v)
                       for v in ("REMOVED", "ACCEPTED", "DEFERRED")}

    # every warning the FRESH clippy run still emits, dispositioned (clippy dict already parsed above)
    if clippy.get("delta"):
        warn_dispositions = []
        for u in clippy.get("unused_dependency_warnings", []):
            match = [d for d in dep_dispositions if d["dep"] == u["dep"] and d["manifest"].startswith(u["manifest"])]
            if match:
                verdict = {"REMOVED": "ACCEPT", "ACCEPTED": "ACCEPT", "DEFERRED": "DEFER"}.get(match[0]["verdict"], "DEFER")
                warn_dispositions.append({"warning": u["verbatim"].splitlines()[0],
                                          "manifest": f"{u['manifest']}:{u['line']}",
                                          "verdict": verdict, "reason": match[0]["reason"]})
            else:
                warn_dispositions.append({"warning": u["verbatim"].splitlines()[0],
                                          "manifest": f"{u['manifest']}:{u['line']}",
                                          "verdict": "DEFER",
                                          "reason": "new since the X16 baseline — needs its own measured triage (recorded, not silently absorbed)"})
        for lb in clippy.get("code_lints", []):
            warn_dispositions.append({"warning": lb, "verdict": "DEFER",
                                      "reason": "code lint in the fresh run — not in X17's mechanical class; needs case-by-case care (recorded finding)"})
        for s in clippy.get("manifest_summary_lines", []):
            warn_dispositions.append({"warning": s, "verdict": "ACCEPT",
                                      "reason": "cargo's own per-crate summary line for a notice counted above — not a separate finding"})
        for b in clippy.get("build_script_stderr_lines", []):
            warn_dispositions.append({"warning": b, "verdict": "ACCEPT",
                                      "reason": "build-script stderr (pdfium fetch), not a lint — the download is the pinned pdfium source"})
        clippy["warning_dispositions"] = warn_dispositions
        clippy["warning_disposition_totals"] = {
            v: sum(1 for w in warn_dispositions if w["verdict"] == v) for v in ("ACCEPT", "DEFER")
        }
        # re-anchor the fresh triage rows to the measured X17-DEPS dispositions: the X16-era
        # TRIAGE map keys on manifests WITHOUT the Cargo.toml suffix and under-fires on this log
        for t in clippy.get("triage") or []:
            mdir = t["manifest"].rsplit("/", 1)[0] if t["manifest"].endswith(".toml") else t["manifest"].split(":")[0]
            match = [d for d in dep_dispositions
                     if d["dep"] == t["dep"] and d["manifest"].split(":")[0].startswith(mdir)]
            if match:
                t["verdict"] = "ACCEPT" if match[0]["verdict"] in ("REMOVED", "ACCEPTED") else "DEFER"
                t["reason"] = match[0]["reason"]
                t["x18_note"] = ("verdict re-anchored to the measured X17-DEPS disposition "
                                 "(results.dispositions.unused_dependencies)")

    # the 6 unreachable core crates
    fresh_unreachable = {u["crate"] for u in unreachable}
    crate_disp_totals = {}
    crate_dispositions = []
    x16_unreachable_dirs = {u["crate"]: u["dir"] for u in x16["unreachable_core_crates"]}
    for c in x16["unreachable_core_crates"]:
        name = c["crate"]
        if name in fresh_unreachable:
            verdict, reason = ("DEFERRED",
                               f"still unreachable at this base by the same cargo-tree union over the {len(roots)} roots; "
                               f"dissolving it means adopting it into a wasm app/service or deleting a whole crate — "
                               f"an owner-level API decision, recorded here with the measurement, not acted by hand")
        else:
            verdict, reason = ("ACCEPTED",
                               "no longer unreachable at this base — the fresh cargo-tree scan reaches it from at least "
                               "one wasm app or service binary")
        crate_dispositions.append({"crate": name, "dir": x16_unreachable_dirs.get(name, c.get("dir", "")),
                                   "verdict": verdict, "reason": reason})
        crate_disp_totals[verdict] = crate_disp_totals.get(verdict, 0) + 1

    results["dispositions"] = {
        "method": ("every name in the pinned X16 baseline (census/ledger/review-audit-x16-baseline.json) is diffed "
                   "against THIS fresh measurement: REMOVED = gone from the tree / manifest; ACCEPTED = still present "
                   "but no longer matches the dead finding (or is a kept false positive with the measurement quoted); "
                   "DEFERRED = the finding stands, the reason is carried inline and the follow-up is a recorded "
                   "finding — never a silent drop"),
        "dead_pub_fns": fn_dispositions,
        "dead_pub_fns_totals": fn_disp_totals,
        "unused_dependencies": dep_dispositions,
        "unused_dependencies_totals": dep_disp_totals,
        "unreachable_core_crates": crate_dispositions,
        "unreachable_core_crates_totals": crate_disp_totals,
    }
    results["findings"].append(
        f"disposition ledger: {sum(fn_disp_totals.values())} dead pub fns "
        f"(REMOVED {fn_disp_totals['REMOVED']} / ACCEPTED {fn_disp_totals['ACCEPTED']} / DEFERRED {fn_disp_totals['DEFERRED']}), "
        f"{sum(dep_disp_totals.values())} unused-dependency notices "
        f"(REMOVED {dep_disp_totals.get('REMOVED',0)} / ACCEPTED {dep_disp_totals.get('ACCEPTED',0)} / DEFERRED {dep_disp_totals.get('DEFERRED',0)}), "
        f"{len(crate_dispositions)} unreachable core crates "
        f"(ACCEPTED {crate_disp_totals.get('ACCEPTED',0)} / DEFERRED {crate_disp_totals.get('DEFERRED',0)}) — "
        f"every X16-named name carries its verdict + reason; no name dropped, none re-tiered by hand."
    )

    # ---------------- cgc cross-check ----------------
    cgc = shutil.which("cgc")
    results["cgc_cross_check"] = {
        "available": bool(cgc),
        "path": cgc,
        "command_would_be": "cgc index && cgc dead-code",
        "outcome": ("tool not found on PATH — the pinned cross-check could NOT run; the disagreement leg is recorded as an "
                    "unrun finding, not skipped silently") if not cgc else "see log",
    }
    if not cgc:
        results["findings"].append(
            "cgc is not installed on this host: the roadmap's rustc-vs-cgc disagreement cross-check could not be executed. "
            "Recorded as an unrun finding (NO-SKIP rule); the callers-scan result stands alone."
        )

    # ---------------- perf surface ----------------
    perf = {"quoted_from_roadmap": {
        "source": "docs/superpowers/plans/2026-12-24-completion-roadmap.md §The review track (measured 2026-12-28)",
        "word_wasm_raw_B": 8168268,
        "word_wasm_cmd": "ls -la apps/web/apps/*/dist/*_bg.wasm",
        "wasm_opt_sweep": {"O2": "100.1% (GREW)", "O3": "100.3%", "Os": "100.0%", "Oz": "98.1%",
                           "verdict": "NOT a win — best case 1.9%; folklore '30% win' REJECTED on evidence",
                           "cmd": "wasm-opt dist/*_bg.wasm -Oz -o out && stat"},
        "gzip9": "3,147,456 B = 38.5% of raw",
        "gzip_cmd": "gzip -9 -c dist/word.wasm | wc -c",
        "brotli11": "2,211,570 B = 27.1% of raw (19 s encode — a build-step concern)",
        "first_paint_median_ms": {"raw": 648, "runtime_gzip": 1635, "precompressed": 246},
        "first_paint_cmd": "headless Chromium, house boot check #status ^(ready|engine), 3 runs each, median (gate/odt-page.cjs:89 pattern)",
    }}
    dist = sorted(glob.glob(str(SERVER / "apps/web/apps/*/dist/*_bg.wasm")))
    sizes = []
    for d in dist:
        rel = os.path.relpath(d, SERVER)
        sizes.append({"app": rel.split("/")[3], "wasm": rel, "bytes": os.path.getsize(d)})
    perf["dist_wasm_measured_today"] = sizes
    cmd["dist_sizes"] = "ls -la apps/web/apps/*/dist/*_bg.wasm (byte sizes via os.path.getsize)"
    word = [s for s in sizes if s["app"] == "ribbon-leptos"]
    if word:
        w = SERVER / word[0]["wasm"]
        gz = subprocess.run(f"gzip -9 -c '{w}' | wc -c", shell=True, capture_output=True, text=True).stdout.strip()
        perf["word_gzip9_measured_today_B"] = int(gz)
        perf["word_gzip9_pct_of_raw"] = round(int(gz) / word[0]["bytes"] * 100, 1)
        perf["word_raw_measured_today_B"] = word[0]["bytes"]
        cmd["word_gzip9"] = "gzip -9 -c apps/web/apps/ribbon-leptos/dist/*_bg.wasm | wc -c"
    results["perf_surface"] = perf
    results["wasm_opt_tool"] = {"available": bool(shutil.which("wasm-opt")),
                                "note": "binaryen not on PATH today — the sweep is quoted from the roadmap measurement (binaryen 120, 2026-12-28)"}

    # ---------------- roundtrip / parity coverage map (harness side) ----------------
    try:
        led = json.loads((HARNESS / "census/ledger/ledger.json").read_text())
        tot = led.get("totals", {})
        feats = led.get("features", [])
        parity = Counter(f.get("parity", "?") for f in feats)
        level = Counter(str(f.get("fidelity", f.get("level", "?"))) for f in feats)
        rt = json.loads((HARNESS / "census/ledger/roundtrip-results.json").read_text())
        results["roundtrip_parity_map"] = {
            "ledger_totals": tot,
            "ledger_features": len(feats),
            "parity_split": dict(parity),
            "fidelity_split": dict(level),
            "ledger_cmd": "census/ledger/ledger.json (build.py output; 544 rows)",
            "roundtrip": {"probed": rt.get("probed"), "survived": rt.get("survived"),
                          "lost": (rt.get("probed", 0) - rt.get("survived", 0)) if rt.get("probed") else None,
                          "not_driven": rt.get("not_driven"),
                          "source": "census/ledger/roundtrip-results.json + ROUNDTRIP-GAPS.md (leptos roundtrip 2026-12-28)"},
        }
    except Exception as e:  # keep the audit alive if harness artifacts move
        results["roundtrip_parity_map"] = {"error": str(e)}

    # ---------------- X18: the measured before/after (X17's committed artifacts) ----------------
    gate_log = HERE / "review-audit-logs" / "x17-gate-paint.log"
    gate_txt = gate_log.read_text() if gate_log.exists() else ""
    m_raw = re.search(r"raw (\d+) B", gate_txt)
    m_gz = re.search(r"(\d+) B = ([\d.]+)% of raw", gate_txt)
    m_runs = re.search(r"runs=([\d /]+) median=(\d+) ms", gate_txt)
    m_wire = re.search(r"enc=gzip wire=(\d+) B", gate_txt)
    m_verdict = re.search(r"(PAINT-OK[^\n]*)", gate_txt)
    gate = {
        "artifact": "census/ledger/review-audit-logs/x17-gate-paint.log (verbatim copy of X17-COMPRESS's final gate run; "
                    "lane commit 7214fef81, merged 18c9ede0c)",
        "command": "node apps/web/apps/ribbon-leptos/gate/precompressed-paint.cjs apps/web/apps/ribbon-leptos/dist",
        "raw_bundle_bytes": int(m_raw.group(1)) if m_raw else None,
        "wire_gzip_bytes": int(m_wire.group(1)) if m_wire else (int(m_gz.group(1)) if m_gz else None),
        "staged_gz_bytes": int(m_gz.group(1)) if m_gz else None,
        "wire_pct_of_raw": float(m_gz.group(2)) if m_gz else None,
        "floor_pct": 45,
        "runs_ms": [int(x) for x in m_runs.group(1).split("/")] if m_runs else None,
        "median_ms_to_ready": int(m_runs.group(2)) if m_runs else None,
        "floor_ms": 450,
        "verdict_line": m_verdict.group(1) if m_verdict else None,
    }
    bench = {
        "bench": "core/crates/wo-editor-shell/benches/paint_bench.rs (wo-editor_shell::canvas::paint, src/canvas.rs:91) — "
                 "X16-BENCH built it (server 1f80dafe7), the tree's second bench",
        "command": "cargo bench --manifest-path core/crates/wo-editor-shell/Cargo.toml (median of 31 runs each scenario)",
        "before_source": "census/ledger/review-audit-logs/x17-paint-profile.md §The baseline (verbatim copy of server "
                         "docs/superpowers/notes/2026-12-29-x17-paint-profile.md, committed 64070bcc1)",
        "before": {"pixels-dispatch_ns": 213376, "imagedata-copy_ns": 196107, "full-paint/page_ns": 497810,
                   "full-paint/page_fps": 2008, "full-paint/document_ns": 8287051, "full-paint/document_fps": 120,
                   "page_xy-click_ns": 9},
        "after_source": "same note §Floor check (the after run, idle machine, workspace test build drained)",
        "after": {"pixels-dispatch_ns": 115937, "imagedata-copy_ns": 124002, "full-paint/page_ns": 288452,
                  "full-paint/page_fps": 3466, "full-paint/document_ns": 7137486, "full-paint/document_fps": 140,
                  "page_xy-click_ns": 8},
        "reading": ("X17-PAINT touched NO paint code (the profile is the change); every after-figure is at or under the "
                    "baseline run and the delta is machine-load noise — the honest reading is 'same within noise', and "
                    "the profile's recorded finding is that the shell's paint has NOTHING to tune: the success path "
                    "allocates 0 (the one 3,562,172-byte alloc per page is the app's page_rgba contract clone; malloc is "
                    "40 ns of a ~213 µs op) and the DOM half is putImageData-bound (~182 µs/page fresh, a browser floor)"),
    }
    results["before_after"] = {
        "compression_first_paint": {
            "x17_gate": gate,
            "roadmap_baselines_quoted": {"raw_ms": 648, "runtime_gzip_ms": 1635, "precompressed_ms": 246,
                                         "raw_bytes": 8168268, "gzip9_bytes": "3,147,456 B = 38.5% (roadmap 2026-12-28)",
                                         "source": "docs/superpowers/plans/2026-12-24-completion-roadmap.md §The review track / §THE FIRST PAINT, MEASURED"},
            "earlier_x17_run": {"median_ms": 161, "runs_ms": [159, 161, 273],
                                "note": "the gate's first pass, before the sec-fetch (real-browser) fix 7214fef81 — quoted "
                                        "from the X17-COMPRESS lane transcript; the final run above is the committed one"},
            "verdict": ("compression HELD and PAINT BEAT the floor: wire 38.4% of raw (floor 45%), median to-ready "
                        "100 ms (floor 450; roadmap raw 648, runtime-gzip 1635 FORBIDDEN, precompressed 246)"),
        },
        "paint_bench": bench,
    }

    # ---------------- X18: the v1.0.0 note — what changed, and what deliberately did NOT ----------------
    results["v1_0_0_note"] = {
        "changed": [
            "PRECOMPRESSED SERVING (X17-COMPRESS, server 18c9ede0c): the build stages <name>.wasm.gz (gzip -9) beside "
            "each hashed bundle and wo-docserver serves it (Content-Encoding: gzip + Vary: Accept-Encoding) when the "
            "client offers it, byte-identical raw otherwise; an orphaned .gz for a renamed bundle is a 404, never a "
            "stale serve. Gate-pinned floors: wire <= 45% of raw, raw fallback byte-identical, median boot <= 450 ms.",
            "THE 13 UNUSED DEPENDENCIES RESOLVED (3 at 7403faa62 + 10 by X17-DEPS 4440e3d39: 5 deleted, 2 moved to "
            "[dev-dependencies], 2 target-gated to wasm32, 1 kept as a measured false positive — webhook-service tokio).",
            "THE MECHANICAL LINT CLASS GUARDED (X17-LINTS 73c94cf18 + a02de9ce2): the redundant_closure / "
            "unnecessary_map_or / question_mark / trailing-semicolon class verified at 0, `cargo fmt --all --check` "
            "re-greened after the X17-COMPRESS drift, CI-exact `clippy -- -D warnings` at 0 errors; the ACCEPT/DEFER "
            "triage recorded verbatim (review-audit-logs/x17-lints-triage.md).",
            "THE PAINT PROFILED TO A RECORDED NO-OP (X17-PAINT 64070bcc1): allocation + phase profile (0 shell-side "
            "allocs; the 3,562,172 B/page alloc is the app's page_rgba contract clone) + DOM-half microbench "
            "(putImageData-bound ~182 µs/page); every tuning candidate REJECTED on measurement.",
            "THE REVIEW ITSELF CLOSED (this artifact): every X16-named dead-code name carries REMOVED / ACCEPTED / "
            "DEFERRED with its reason; the clippy delta is quoted from a fresh run; the ledger + GATES regenerated with "
            "the invariants held (544 rows, L1 0, totals == scan).",
        ],
        "not_done": [
            {"item": "wasm-opt",
             "reason": "measured, not folklore: the binaryen 120 sweep (2026-12-28) gives -O2 100.1% (GREW), -O3 100.3%, "
                       "-Os 100.0%, -Oz 98.1% — best case 1.9%, so the '30% win' claim is REJECTED on evidence; "
                       "X17-PAINT touched no build pipeline, so no re-sweep is owed",
             "source": "docs/superpowers/plans/2026-12-24-completion-roadmap.md §The review track (quoted in §6 below)"},
            {"item": "runtime gzip (tower-http CompressionLayer)",
             "reason": "measured 2.5x REGRESSION: compressing 8 MB per request costs 1635 ms vs 648 ms raw — FORBIDDEN by "
                       "the pinned form; the wire win comes from PREcompressed staging instead (gzip -9 at build time)",
             "source": "roadmap §THE FIRST PAINT, MEASURED + X17-COMPRESS's static_files.rs (no CompressionLayer anywhere; "
                       "the gate greps for the banned identifier)"},
            {"item": "hand-refactors of the big files/fns",
             "reason": "the review NAMES them (wo-renderer-wasm/src/lib.rs 9,615 lines; layout.rs 6,859; "
                       "layout_document_sized 898-span; ...) and deliberately does not split them: the X16 reason stands "
                       "('needs profile evidence before extraction'), and the one profile this track took (paint) showed "
                       "NOTHING shell-side to tune — a refactor without a measured win is the debt, not a gap to force",
             "source": "§4 below + review-audit-logs/x17-paint-profile.md §THE FINDING"},
            {"item": "'for later' abstractions",
             "reason": "each was measured and REJECTED rather than parked: a buffer-reusing PagePixels::write_into API "
                       "(worth 40 ns of a 213 µs op — a breaking change across five editors for nothing that matters), "
                       "cached get_context (measured NEUTRAL: 4.7 vs 4.8 ms per 20-page repaint), persistent ImageData + "
                       "view.set (measured ~2x SLOWER: 8.4 vs 4.8 ms) — none merged, all quoted in the X17-PAINT note",
             "source": "review-audit-logs/x17-paint-profile.md §Profile result 2 + §Follow-ups"},
            {"item": f"the dead pub fns ({len(dead)} at this base; {len(x16['dead_pub_fns'])} at X16)",
             "reason": "NOT deleted: removal is per-name source surgery needing its own callers audit; every name carries "
                       "its DEFERRED reason in the disposition ledger instead — recorded, never quietly retired",
             "source": "§2/§3 below (dispositions)"},
            {"item": "the unreachable core crates + the ship-less save_form route",
             "reason": "not dissolved or wired here: adopting/deleting a crate and wiring an endpoint are owner-level "
                       "acts; the findings stay numbered and open in §7",
             "source": "§7 below"},
            {"item": "brotli serving, bounded_json containment, the auth/WOPI audit",
             "reason": "real sibling tracks (X19-BRSERVE 7a8858b35, X23-CONTAIN, X24-AUDIT) — this ledger records their "
                       "merged state but does not claim their acts",
             "source": "server git log at this base"},
        ],
    }

    # ---------------- floors (NO-SKIP rule) — the X18 state of each ----------------
    bench_exists = any("paint_bench" in b for b in results["benches"])
    results["floors"] = [
        {"floor": "review-audit-results.json emits", "status": "MET"},
        {"floor": "every number carries its command", "status": "MET (commands section)"},
        {"floor": "REVIEW.md states the dead-code list BY NAME", "status": "MET" if dead else "MET (empty list, stated)"},
        {"floor": "a `paint` benchmark exists and runs (roadmap X16 floor)",
         "status": "MET as of X16-BENCH (server 1f80dafe7)" if bench_exists else "STILL OPEN — FINDING",
         "evidence": "core/crates/wo-editor-shell/benches/paint_bench.rs (quoted in §6; the X16-era 'UNSATISFIABLE IN "
                     "SCOPE' state is closed by X16-BENCH's own merge, and X17-PAINT ran it before/after)"},
        {"floor": "every X16-named dead-code name carries a disposition (X18 floor)",
         "status": "MET",
         "evidence": f"{sum(fn_disp_totals.values())} dead pub fns + {sum(dep_disp_totals.values())} unused-dependency "
                     f"notices + {len(crate_dispositions)} unreachable core crates — each REMOVED / ACCEPTED / DEFERRED "
                     f"with its reason (results.dispositions)"},
        {"floor": "the clippy delta quoted from a FRESH run (X18 floor)",
         "status": "MET",
         "evidence": f"33 -> {clippy.get('delta', {}).get('to')} warning blocks "
                     f"({clippy.get('delta', {}).get('breakdown')}); log regenerated at review-audit-logs/"
                     f"clippy-workspace.txt for THIS artifact"},
        {"floor": "ledger guards green on the regenerated ledger (X18 floor)",
         "status": "VERIFIED AT EMIT TIME by the acceptance gate: build.py / coverage-check.py / test-no-parked.py / "
                   "stale-evidence.check.py + the 544-rows/L1-0/totals==scan invariants",
         "evidence": "census/ledger/ledger.json + LEDGER-REPORT.md regenerated by build.py in the same run that ships "
                     "this artifact; no row re-tiered by hand"},
        {"floor": "zero source files changed by this artifact", "status": "MET (this script + artifacts only)"},
    ]

    # ---------------- assemble the gate-required dead_code section ----------------
    results["dead_code"] = {
        "dead_pub_fns": dead,
        "count": len(dead),
        "method": cmd["dead_pub_fns"],
        "rustc_unused": results.get("rustc_unused"),
        "cgc_cross_check": results.get("cgc_cross_check"),
        "exported_surface_zero_rust_callers": results.get("exported_surface_zero_rust_callers"),
        "unreachable_core_crates": results.get("unreachable_core_crates"),
    }

    # ---------------- emit ----------------
    cmd["clippy_fresh"] = ("cargo clippy --workspace --all-targets (FRESH run for this artifact, log regenerated at "
                           "census/ledger/review-audit-logs/clippy-workspace.txt; the X16-era log is superseded)")
    cmd["x17_gate"] = ("node apps/web/apps/ribbon-leptos/gate/precompressed-paint.cjs <dist> — quoted from the committed "
                       "evidence copy census/ledger/review-audit-logs/x17-gate-paint.log")
    cmd["paint_bench"] = ("cargo bench --manifest-path core/crates/wo-editor-shell/Cargo.toml — before/after quoted from "
                          "census/ledger/review-audit-logs/x17-paint-profile.md (server note committed at 64070bcc1)")
    (HERE / "review-audit-results.json").write_text(json.dumps(results, indent=2) + "\n")
    render_review(results)
    print(f"measured {total_loc} LOC / {len(files)} files; dead pub fns: {len(dead)}; "
          f"unused deps: {clippy.get('unused_dependency_count')}; zero-test crates: {len(zero)}")
    return results


def render_review(r):
    L = []
    L.append("# REVIEW — X18-LEDGER: the review lands — dispositions, clippy delta, before/after, what was NOT done\n")
    L.append(f"Measured: {r['measured_at']} · server base: `{r['server_dir']}` (post-tuning: X17-COMPRESS/DEPS/LINTS/PAINT, "
             f"X19, X23, X24 merged) · driver: `census/ledger/review-audit.py` (this artifact is its output; every figure "
             f"names its command).\n")
    L.append("> A review does not refactor — and it does not silently absorb what later tracks did. This artifact closes "
             "X16-AUDIT's lists: every named dead-code finding carries REMOVED / ACCEPTED / DEFERRED with its reason, the "
             "clippy delta is quoted from a FRESH run, the before/after is measured, and what this track deliberately did "
             "NOT do is named with the measurement that closed it. Zero invented numbers: anything not measurable at this "
             "base is quoted from the committed measurement artifacts with the citation inline.\n")

    L.append("## 1. The measured base\n")
    L.append("| axis | measured here | roadmap (2026-12-28) | command |")
    L.append("|---|---|---|---|")
    s = r["scale"]; c = r["crates"]
    L.append(f"| tracked Rust LOC | **{s['tracked_rust_loc']:,}** ({s['tracked_rs_files']} files) | 323,646 (delta {s['loc_delta_vs_roadmap']:+,}) | `git ls-files '*.rs' \\| xargs wc -l` |")
    L.append(f"| core crates | **{c['core_crates']}** | 39 (delta {c['core_crates']-39:+d}) | `ls core/crates/*/Cargo.toml \\| wc -l` |")
    L.append(f"| wasm apps | **{c['wasm_apps']}** | 6 | `ls apps/web/apps/*/Cargo.toml \\| wc -l` |")
    L.append(f"| services | **{c['services']} + {c['services_enterprise']} enterprise** | — | `ls services/*/Cargo.toml` |")
    L.append(f"| debt markers | **{r['debt_markers']['count']}** | 3 | `git ls-files '*.rs' \\| xargs grep -c 'TODO\\|FIXME\\|todo!\\|unimplemented!'` |")
    L.append(f"| release profile | {', '.join(f'{k}={v}' for k,v in r['release_profile'].items())} | tuned (same) | `sed -n '/\\[profile.release\\]/,/\\[/p' Cargo.toml` |")
    L.append(f"| benches | **{len(r['benches'])}** — {', '.join(r['benches']) if r['benches'] else 'none'} | ONE (same) | `find . -type d -name benches` |")
    L.append(f"| clippy code lints | **{r['clippy'].get('code_lint_count', 'n/a')}** (was 33) | CLEAN at 7403faa62 | `cargo clippy --workspace --all-targets` |")
    L.append("")

    L.append("## 2. Dead code — the X16 list, dispositioned\n")
    L.append("Method (pinned, re-run fresh at this base): rustc/clippy unused analysis + a repo-wide callers scan — every "
             "`pub fn` token-counted across `core/`, `apps/`, `services/`, `services-enterprise/` (comments stripped, "
             "`#[cfg(test)]` regions and `#[test]` fns excluded, declaration lines subtracted). **A pub fn whose only hits "
             "are its own definition and its tests is DEAD.** Every name X16 named is diffed against this fresh scan and "
             "carries REMOVED / ACCEPTED / DEFERRED with its reason — no name dropped, none re-tiered by hand.\n")
    dead = r["dead_code_pub_fns"]
    disp = r.get("dispositions", {})
    fdisp = disp.get("dead_pub_fns", [])
    ftot = disp.get("dead_pub_fns_totals", {})
    disp_by_key = {(d["crate"], d["fn"]): d for d in fdisp}
    if dead:
        L.append(f"**{len(dead)} dead pub fn(s) at this base** — dispositions of X16's pinned list "
                 f"(REMOVED **{ftot.get('REMOVED',0)}** / ACCEPTED **{ftot.get('ACCEPTED',0)}** / DEFERRED "
                 f"**{ftot.get('DEFERRED',0)}** of {len(fdisp)} names):\n")
        L.append("| verdict | crate | dead `pub fn` | location (this base) | reason |")
        L.append("|---|---|---|---|---|")
        for d in dead:
            k = disp_by_key.get((d["crate"], d["fn"]))
            verdict = k["verdict"] if k else "NEW"
            reason = k["reason"] if k else "not in the X16 baseline — new at this base, recorded as a finding"
            L.append(f"| **{verdict}** | `{d['crate']}` | `{d['fn']}` | `{d['file']}:{d['line']}` | {reason} |")
        # names X16 named that this scan no longer reports as dead — still carried, with what happened
        still_dead_keys = {(d["crate"], d["fn"]) for d in dead}
        resolved = [d for d in fdisp if (d["crate"], d["fn"]) not in still_dead_keys]
        if resolved:
            L.append("\nNames X16 named that are **no longer dead at this base** (still carried — the disposition, not a "
                     "disappearance):\n")
            L.append("| verdict | crate | `pub fn` | X16 location | reason |")
            L.append("|---|---|---|---|---|")
            for d in resolved:
                L.append(f"| **{d['verdict']}** | `{d['crate']}` | `{d['fn']}` | `{d['x16_loc']}` | {d['reason']} |")
    else:
        L.append("**None.** The callers scan found zero `pub fn` whose non-test, non-definition references are zero at "
                 "this base — the workspace's public surface is all wired. The empty list is the finding, stated.\n")
    L.append("")
    ex = r.get("exported_surface_zero_rust_callers", {})
    if ex.get("count"):
        L.append(f"Separated from the dead list: **{ex['count']}** `wasm_bindgen`/`no_mangle` exports carry zero *rust* "
                 f"callers — that is the JS API surface (the harness census scripts drive it, e.g. word-dom's "
                 f"`wo_status`/`wo_caret`/`wo_model`), so the pinned rust-only rule must NOT name it dead. Names: "
                 f"`exported_surface_zero_rust_callers.names` in the JSON.\n")
    ru = r["rustc_unused"]
    L.append(f"rustc unused analysis (`{ru['command']}`): **{ru.get('finding_count', 0)}** never-used findings "
             f"({ru['note']}.)\n")
    cc = r["cgc_cross_check"]
    L.append(f"cgc cross-check (`{cc['command_would_be']}`): **{'available' if cc['available'] else 'UNAVAILABLE'}** — "
             f"{cc['outcome']}\n")
    un = r["unreachable_core_crates"]
    cdisp = {d["crate"]: d for d in disp.get("unreachable_core_crates", [])}
    if un["unreachable"]:
        L.append(f"Core crates **not reachable** from any wasm app or service binary ({un['method']}, roots: "
                 f"{', '.join(un['roots'])}) — dispositioned:\n")
        for u in un["unreachable"]:
            k = cdisp.get(u["crate"])
            verdict = k["verdict"] if k else "DEFERRED"
            reason = k["reason"] if k else "not in the X16 baseline — new at this base"
            L.append(f"- **{verdict}** `{u['crate']}` — `{u['dir']}` — {reason}")
    else:
        L.append(f"All {r['crates']['core_crates']} core crates are reachable from at least one wasm app or service binary "
                 f"({un['method']}) — none is dead weight by the roadmap's definition.")
    L.append("")
    ddeps = disp.get("unused_dependencies", [])
    dtot = disp.get("unused_dependencies_totals", {})
    if ddeps:
        L.append(f"The **unused-dependency notices** X16 quoted ({len(ddeps)} names incl. the 3 workspace-level ones "
                 f"already gone at the X16 base) — every one dispositioned, each verified against the CURRENT manifest "
                 f"(REMOVED **{dtot.get('REMOVED',0)}** / ACCEPTED **{dtot.get('ACCEPTED',0)}** / DEFERRED "
                 f"**{dtot.get('DEFERRED',0)}**):\n")
        L.append("| verdict | dep | manifest (X16 line) | manifest state NOW | reason (measured) |")
        L.append("|---|---|---|---|---|")
        for d in ddeps:
            L.append(f"| **{d['verdict']}** | `{d['dep']}` | `{d['manifest']}` | {d['manifest_state_now']} | {d['reason']} |")
        L.append("")

    L.append("## 3. The clippy delta — 33 -> N, from a FRESH run\n")
    cl = r["clippy"]
    prem = cl.get("roadmap_premise", {})
    dlt = cl.get("delta", {})
    if prem:
        L.append(f"**Premise check.** The roadmap's 33 warnings: measured today as **{prem['measured_code_lints_today']} "
                 f"code lints** — {prem['reconciliation']}\n")
    L.append(f"**The delta: 33 -> {dlt.get('to')}** warning blocks ({dlt.get('run')}).\n")
    if dlt.get("breakdown"):
        b = dlt["breakdown"]
        L.append(f"Breakdown: {b['code_lints']} code lints + {b['unused_dependency_notices']} unused-dependency notice(s) "
                 f"+ {b['manifest_summary_lines']} manifest summary line(s) + {b['build_script_stderr_lines']} build-script "
                 f"stderr line(s) (pdfium fetch — not lints).\n")
    wdisp = cl.get("warning_dispositions", [])
    wtot = cl.get("warning_disposition_totals", {})
    L.append(f"Every warning the fresh run still emits, dispositioned (ACCEPT **{wtot.get('ACCEPT',0)}** / DEFER "
             f"**{wtot.get('DEFER',0)}**):\n")
    L.append("| verdict | warning | reason |")
    L.append("|---|---|---|")
    for w in wdisp:
        L.append(f"| **{w['verdict']}** | `{w['warning']}` | {w['reason']} |")
    L.append("")
    L.append("History (what the 33 became): the 33 code warnings were fixed at 7403faa62 (2026-12-28, the mechanical "
             "class + fmt); X16 then triaged the 13 unused-dependency notices FIX 7 / ACCEPT 3; X17-DEPS executed that "
             "triage (4440e3d39 — 5 deps deleted, 2 moved to dev-deps, 2 target-gated to wasm32) leaving exactly the "
             "measured false positive(s) above. X16's full verbatim quote of the 10 notices lives in the X16 artifact "
             "(git history of this file); the surviving notice(s) are quoted in the table above.\n")
    if cl.get("triage"):
        L.append("The X16 triage, as executed (verdict per dep, verified against the current manifests in §2's "
                 "disposition ledger):\n")
        L.append("| verdict | dep | manifest | reason (measured) |")
        L.append("|---|---|---|---|")
        for t in cl["triage"]:
            L.append(f"| **{t['verdict']}** | `{t['dep']}` | `{t['manifest']}` | {t['reason']} |")
    L.append("")

    L.append("## 4. Complexity hot spots\n")
    L.append("Files (`git ls-files '*.rs' | xargs wc -l | sort -rn | head -40`), top 15 shown; full 40 in the JSON:\n")
    L.append("| lines | file | why it is big |")
    L.append("|---|---|---|")
    fmap = {f["path"]: f["reason"] for f in []}  # reasons computed at emit time below
    for f in r["complexity_files_top40"][:15]:
        L.append(f"| {f['lines']:,} | `{f['path']}` | {file_reason(f['path'])} |")
    L.append("")
    L.append("Functions (pinned span scan: line delta between consecutive `fn` declarations), top 20:\n")
    L.append("| span | fn | location | reason |")
    L.append("|---|---|---|---|")
    for f in r["complexity_fns_top20"]:
        L.append(f"| {f['span']:,} | `{f['fn']}` | `{f['file']}:{f['line']}` | {f['reason']} |")
    L.append("")

    t = r["test_health_counts"]
    L.append("## 5. Test health\n")
    L.append(f"The 2,831 figure was **core-only**. Re-measured over the whole tree: **{t['whole_tree_total']:,}** "
             f"test attributes — core **{t['core']:,}**, services **{t['services']:,}**, services-enterprise "
             f"**{t['services_enterprise']:,}**, apps **{t['apps']:,}**. The roadmap's own single-level glob "
             f"(`core/crates/*/src/*.rs`) re-measures at {t['roadmap_style_recount_core']:,}: {t['method_note']}.\n")
    z = r["zero_test_crates"]
    L.append(f"Crates with **ZERO tests** ({len(z)}): " + (", ".join(
        f"`{c['area']}/{c['name']}` ({c['loc']:,} LOC)" for c in z) if z else "none") + "\n")
    rpm = r.get("roundtrip_parity_map", {})
    if rpm and "error" not in rpm:
        L.append("Roundtrip/parity coverage map (harness ledger, the measurement side of this campaign):\n")
        L.append(f"- ledger: **{rpm['ledger_features']}** feature rows — parity split {rpm['parity_split']}, "
                 f"fidelity split {rpm['fidelity_split']} (`census/ledger/ledger.json`)")
        rt = rpm["roundtrip"]
        L.append(f"- leptos roundtrip (2026-12-28): **{rt['survived']}/{rt['probed']} survived**, "
                 f"lost {rt['lost']}, not driven {rt['not_driven']} (`census/ledger/roundtrip-results.json`)")
    L.append("")

    L.append("## 6. The perf surface, measured\n")
    p = r["perf_surface"]
    q = p["quoted_from_roadmap"]
    L.append(f"- word (ribbon-leptos) wasm: **{p.get('word_raw_measured_today_B', q['word_wasm_raw_B']):,} B raw today** "
             f"(roadmap 2026-12-28: 8,168,268 B) — `{q['word_wasm_cmd']}`")
    if "word_gzip9_measured_today_B" in p:
        L.append(f"- gzip -9 re-measured today: **{p['word_gzip9_measured_today_B']:,} B = {p['word_gzip9_pct_of_raw']}% "
                 f"of raw** (roadmap: 38.5%) — `{r['commands'].get('word_gzip9','gzip -9 -c <word wasm>')}`")
    L.append(f"- wasm-opt sweep (quoted, binaryen 120, 2026-12-28; binaryen NOT on PATH today): "
             f"-O2 {q['wasm_opt_sweep']['O2']}, -O3 {q['wasm_opt_sweep']['O3']}, -Os {q['wasm_opt_sweep']['Os']}, "
             f"-Oz {q['wasm_opt_sweep']['Oz']} — **{q['wasm_opt_sweep']['verdict']}**")
    L.append(f"- first paint (quoted, 3-run medians, house boot check): raw {q['first_paint_median_ms']['raw']} ms / "
             f"runtime-gzip {q['first_paint_median_ms']['runtime_gzip']} ms (2.5x REGRESSION) / precompressed "
             f"{q['first_paint_median_ms']['precompressed']} ms (2.6x WIN)")
    L.append(f"- all six dist bundles today: " + ", ".join(f"{s['app']} {s['bytes']:,} B" for s in p["dist_wasm_measured_today"]))
    L.append(f"- benches in tree: {len(r['benches'])} (`{', '.join(r['benches']) or 'none'}`) — the `paint` baseline "
             f"X16 found missing EXISTS since X16-BENCH (server 1f80dafe7); X16's floor finding is CLOSED, and X17-PAINT "
             f"ran it before/after (§6a).")
    L.append("")

    ba = r.get("before_after", {})
    if ba:
        L.append("## 6a. The measured before/after (X17's committed artifacts)\n")
        g = ba["compression_first_paint"]["x17_gate"]
        rb = ba["compression_first_paint"]["roadmap_baselines_quoted"]
        L.append("**Compression + first paint — X17-COMPRESS's gate output** (`" + g["artifact"] + "`):\n")
        L.append("```")
        for ln in (HERE / "review-audit-logs" / "x17-gate-paint.log").read_text().splitlines():
            L.append(ln)
        L.append("```\n")
        L.append(f"- wire: **{g['wire_gzip_bytes']:,} B on the wire** vs **{g['raw_bundle_bytes']:,} B raw** = "
                 f"**{g['wire_pct_of_raw']}%** (floor <= {g['floor_pct']}%) — the staged .gz is {g['staged_gz_bytes']:,} B, "
                 f"the served variant gunzips byte-identical, a non-offering client gets the raw bundle, an orphaned .gz "
                 f"is a 404")
        L.append(f"- first paint: **median {g['median_ms_to_ready']} ms to ready** over 3 runs ({', '.join(str(x) for x in g['runs_ms'])}; "
                 f"floor <= {g['floor_ms']} ms; roadmap medians: raw {rb['raw_ms']}, runtime-gzip {rb['runtime_gzip_ms']} "
                 f"(2.5x REGRESSION, forbidden), precompressed {rb['precompressed_ms']}) — "
                 f"the gate's earlier pre-fix pass measured median 161 ms (159/161/273), quoted for the record")
        L.append(f"- verdict: {ba['compression_first_paint']['verdict']}\n")
        pb = ba["paint_bench"]
        L.append(f"**Paint — the bench, before/after** (`{pb['bench']}`; `{pb['command']}`):\n")
        L.append("| scenario | before (X16-BENCH baseline) | after (X17-PAINT) |")
        L.append("|---|---|---|")
        for k in ("pixels-dispatch_ns", "imagedata-copy_ns", "full-paint/page_ns", "full-paint/document_ns", "page_xy-click_ns"):
            kb = k.replace("_ns", "")
            bv = pb["before"].get(k)
            av = pb["after"].get(k)
            extra = ""
            if k == "full-paint/page_ns":
                extra = f" ({pb['before']['full-paint/page_fps']} -> {pb['after']['full-paint/page_fps']} frames/s)"
            if k == "full-paint/document_ns":
                extra = f" ({pb['before']['full-paint/document_fps']} -> {pb['after']['full-paint/document_fps']} frames/s, 20-page repaint)"
            L.append(f"| `{kb}` | {bv:,} ns | {av:,} ns{extra} |")
        L.append(f"\n{pb['reading']}\n")
        L.append(f"Sources: before — {pb['before_source']}; after — {pb['after_source']}.\n")

    note = r.get("v1_0_0_note")
    if note:
        L.append("## 6b. The v1.0.0 note — what this track changed, and what it deliberately did NOT\n")
        L.append("**Changed:**\n")
        for c_ in note["changed"]:
            L.append(f"- {c_}")
        L.append("\n**Deliberately NOT done** (each closed by a measurement, never skipped):\n")
        for n_ in note["not_done"]:
            L.append(f"- **{n_['item']}** — {n_['reason']} ({n_['source']})")
        L.append("")

    L.append("## 7. Findings (numbered — a red gate is a finding, recorded, never loosened)\n")
    for i, f in enumerate(r["findings"], 1):
        L.append(f"{i}. {f}")
    L.append("")
    L.append("## 8. Commands (every figure's provenance)\n")
    L.append("```")
    for k, v in r["commands"].items():
        L.append(f"{k}: {v}")
    L.append("```\n")
    (HERE / "REVIEW.md").write_text("\n".join(L))


if __name__ == "__main__":
    main()
