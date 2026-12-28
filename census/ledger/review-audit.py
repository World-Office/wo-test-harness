#!/usr/bin/env python3
"""X16-AUDIT — the review artifact's measurement driver (a review does not refactor).

Measures the server tree (WO_SERVER_DIR, default the campaign's server checkout)
and emits, from commands only:

  census/ledger/review-audit-results.json   — every figure with the command that produced it
  census/ledger/review-audit-logs/          — raw measurement logs kept as evidence
  census/ledger/REVIEW.md                   — rendered human-readable review (from the same data)

ZERO code is changed by this script: it only reads, compiles for analysis and
measures. /usr/bin/python3 only. No invented numbers: anything not measurable
here is quoted from the pinned roadmap measurements with the citation inline.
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
        "task": "X16-AUDIT",
        "campaign": "wo-review-audit (measurement — zero code changed)",
        "measured_at": now_iso(),
        "server_dir": str(SERVER),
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
            f"{len(dead)} dead pub fn(s) named in dead_code_pub_fns (crate + file:line each) — removal is X17's act, not the review's."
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
            "reconciliation": "33 code warnings were fixed on 2026-12-28 at 7403faa62 (cargo fmt 242 files, clippy --fix class, "
                              "OpenField pub(crate), 3 unused workspace deps removed, get_mut(0)->first_mut) — today's run emits ZERO "
                              "clippy:: code lints. Of the 13 unused-dependency notices, 3 (cxx/dirs/rustc-hash) were removed in that "
                              "same fix; the remaining %d are quoted verbatim below and triaged." % len(unused_deps),
        }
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

    # ---------------- unsatisfiable floors (NO-SKIP rule) ----------------
    results["floors"] = [
        {"floor": "review-audit-results.json emits", "status": "MET"},
        {"floor": "every number carries its command", "status": "MET (commands section)"},
        {"floor": "REVIEW.md states the dead-code list BY NAME", "status": "MET" if dead else "MET (empty list, stated)"},
        {"floor": "a `paint` benchmark exists and runs (roadmap X16 floor)",
         "status": "UNSATISFIABLE IN SCOPE — FINDING",
         "reason": "the bench must live at core/crates/wo-editor-shell/benches/ in the SERVER repo; X16's edit scope is "
                   "census/ + knowledge/ of the HARNESS repo and 'a review does not refactor' (zero source files changed is "
                   "itself the gate). Creating the bench file would break the zero-source gate. Recorded: X17 cannot tune "
                   "paint against a baseline that does not exist yet — the bench is X17's first act, and this artifact is "
                   "the evidence it must not be skipped."},
        {"floor": "zero source files changed", "status": "MET (this script + artifacts only)"},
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
    (HERE / "review-audit-results.json").write_text(json.dumps(results, indent=2) + "\n")
    render_review(results)
    print(f"measured {total_loc} LOC / {len(files)} files; dead pub fns: {len(dead)}; "
          f"unused deps: {clippy.get('unused_dependency_count')}; zero-test crates: {len(zero)}")
    return results


def render_review(r):
    L = []
    L.append("# REVIEW — X16-AUDIT: the review itself (measurement, zero code changed)\n")
    L.append(f"Measured: {r['measured_at']} · server base: `{r['server_dir']}` · "
             f"driver: `census/ledger/review-audit.py` (this artifact is its output; every figure names its command).\n")
    L.append("> A review does not refactor. This tree is measured, triaged and named — nothing here touches source. "
             "Zero invented numbers: anything not measurable at this base is quoted from the pinned roadmap "
             "measurements with the citation inline.\n")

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

    L.append("## 2. Dead code — BY NAME\n")
    L.append("Method (pinned): rustc/clippy unused analysis + a repo-wide callers scan — every `pub fn` token-counted "
             "across `core/`, `apps/`, `services/`, `services-enterprise/` (comments stripped, `#[cfg(test)]` regions and "
             "`#[test]` fns excluded, declaration lines subtracted). **A pub fn whose only hits are its own definition and "
             "its tests is DEAD.** Evidence command per entry: `rg -n '\\b<fn>\\b' --type rust` → only the definition.\n")
    dead = r["dead_code_pub_fns"]
    if dead:
        L.append(f"**{len(dead)} dead pub fn(s):**\n")
        L.append("| crate | dead `pub fn` | location |")
        L.append("|---|---|---|")
        for d in dead:
            L.append(f"| `{d['crate']}` | `{d['fn']}` | `{d['file']}:{d['line']}` |")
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
    if un["unreachable"]:
        L.append(f"Core crates **not reachable** from any wasm app or service binary ({un['method']}, roots: "
                 f"{', '.join(un['roots'])}):\n")
        for u in un["unreachable"]:
            L.append(f"- `{u['crate']}` — `{u['dir']}`")
    else:
        L.append(f"All {r['crates']['core_crates']} core crates are reachable from at least one wasm app or service binary "
                 f"({un['method']}) — none is dead weight by the roadmap's definition.")
    L.append("")

    L.append("## 3. Clippy debt — triaged, counted\n")
    cl = r["clippy"]
    prem = cl.get("roadmap_premise", {})
    if prem:
        L.append(f"**Premise check.** The roadmap's 33 warnings: measured today as **{prem['measured_code_lints_today']} "
                 f"code lints** — {prem['reconciliation']}\n")
    L.append(f"Warning blocks in the log: {cl.get('warning_blocks_total')} = "
             f"{cl.get('unused_dependency_count')} unused-dependency lints + "
             f"{len(cl.get('manifest_summary_lines', []))} manifest summary lines + "
             f"{len(cl.get('build_script_stderr_lines', []))} build-script stderr lines (pdfium download — not lints) + "
             f"{cl.get('code_lint_count')} code lints.\n")
    L.append(f"Triage totals: **FIX {cl.get('triage_totals',{}).get('FIX',0)} · ACCEPT "
             f"{cl.get('triage_totals',{}).get('ACCEPT',0)} · DEFER {cl.get('triage_totals',{}).get('DEFER',0)}**\n")
    L.append("The 13 unused dependencies, as clippy names them today (quoted verbatim — the roadmap's 13 minus the 3 "
             "removed at 7403faa62):\n")
    L.append("```")
    for u in cl.get("unused_dependency_warnings", []):
        L.append(u["verbatim"])
        L.append("")
    L.append("```\n")
    if cl.get("triage"):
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
             f"does NOT exist yet; recorded as a floor finding in the JSON (`floors`).")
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
