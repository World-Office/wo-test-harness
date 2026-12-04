#!/usr/bin/env python3
"""reconcile.py — clear the parity ledger in one run.

Lives in wo-test-harness/census/ (the harness owns the census pipeline;
the OnlyOffice reference capture stays rig-side and only refreshes
census/census-oo.json via CENSUS_OUT).

One command turns "a stub button in the editor was promoted to a real
data-cmd" into "ledger cleared + register synced + graph green":

  1. capture   spawn the docserver from WO_SERVER_DIR (no docker / no rig /
               no WOPI bridge), create a store-backed doc, run census-wo.cjs
               in CENSUS_WO_URL mode, refresh census/census-wo.json
  2. diff      against census/census-wo.prev.json: every WO button that
               shipped a data-stub in the previous capture and now ships a
               data-cmd (stable id-or-label key) auto-flips every MAP row
               {"stub": <ref>} -> {"real": <cmd>} in census-diff.py; the
               previous capture is rotated so the delta is always the set
               of promotions since the last reconciled run
  3. join      census-diff.py -> census/ledger.json + LEDGER line
  4. gate      exit 0 iff stub == 0 and UNMATCHED == 0 and
               MISSING-STUB == 0; otherwise print exactly which decisions
               a human must still make
  5. register  --apply-register: flip parity absent/missing -> full on
               features.yaml rows whose divergence mentions the promoted
               data-stub ref (best effort; unknown refs are reported)
  6. seed      --seed-check: regenerate graph.json + drift gate

--check mode is the CI gate: it captures fresh into a throwaway dir, never
writes committed files, and exits 1 on any pending promotion, stub residue,
or unregistered drift — mirroring what `reconcile.py` would repair.

Semantic decisions (a genuinely new OO control, or deferring a stub like
ref.citation to the field engine) are NOT automated — the gate prints them
and exits 1 until a human edits MAP/a register row.

Usage:
  WO_SERVER_DIR=/path/to/World-Office/server /usr/bin/python3 census/reconcile.py \
      [--skip-capture] [--apply-register] [--seed-check] [--check] [--deep] [--self-test]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent          # wo-test-harness/census
HARNESS = HERE.parent                            # wo-test-harness repo root
CENSUS = HERE / "census"
WO_JSON = CENSUS / "census-wo.json"
WO_PREV = CENSUS / "census-wo.prev.json"
DIFF_PY = HERE / "census-diff.py"

# MAP rows look like:     "    \"insert-shape\": {\"stub\": \"insert.shape\"},\n"
MAP_ROW = re.compile(r'^(\s*)"([^"]+)":\s*\{"stub":\s*"([^"]+)"\},?[^\n]*$')


def resolve_server() -> Path:
    env = os.environ.get("WO_SERVER_DIR")
    if env:
        p = Path(env)
        if (p / "opencloud-docserver").is_dir():
            return p
        # Rust canonical server: has Cargo.toml workspace + core/crates/wo-docserver
        if (p / "Cargo.toml").is_file() and (p / "core" / "crates" / "wo-docserver").is_dir():
            return p
        raise SystemExit(f"WO_SERVER_DIR={env} is not a server checkout (no opencloud-docserver/ nor core/crates/wo-docserver/)")
    cand = HARNESS.parent / "server"
    if (cand / "opencloud-docserver").is_dir():
        return cand
    # Rust canonical server
    if (cand / "Cargo.toml").is_file() and (cand / "core" / "crates" / "wo-docserver").is_dir():
        return cand
    raise SystemExit(
        "Cannot locate server checkout: set WO_SERVER_DIR to the World-Office/server repo root"
    )


def _free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def _wait_health(base: str, timeout: float = 30.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{base}/health", timeout=2) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.2)
    raise RuntimeError(f"docserver did not become healthy at {base}")


def _kill(procs: list) -> None:
    for p in procs:
        p.terminate()
        try:
            p.wait(timeout=5)
        except subprocess.TimeoutExpired:
            p.kill()


def _rust_binary(server: Path) -> Path:
    """Locate (or build) the wo-docserver binary in the server checkout."""
    for profile in ("debug", "release"):
        p = server / "target" / profile / "wo-docserver"
        if p.exists():
            return p
    print("      cargo build -p wo-docserver (first rust-mode run) …", flush=True)
    subprocess.run(["cargo", "build", "-p", "wo-docserver"], cwd=server, check=True)
    return server / "target" / "debug" / "wo-docserver"


def _ui_source(server: Path) -> Path:
    """Locate the built react editor UI the rust docserver serves.

    The vanilla wysiwyg app (apps/web/apps/documenteditor-wysiwyg) was RETIRED
    from main on 2026-11-16 (moved to legacy/wysiwyg-python-editor); the
    canonical editor bundle now lives in frontend-dist/word (collected by
    scripts/collect-frontend-dist.mjs after `pnpm build`, what the Docker
    image COPYs to /app/editor-ui/). Fall back to the raw vite dist, then
    fail loud with a build hint instead of a silent 404 editor.
    """
    for cand in (server / "frontend-dist" / "word",
                 server / "apps" / "web" / "apps" / "documenteditor-react" / "dist"):
        if (cand / "index.html").is_file():
            return cand
    raise SystemExit(
        "reconcile: no built editor UI found — expected "
        "frontend-dist/word/index.html or documenteditor-react/dist/index.html. "
        "Build it in the server checkout: `pnpm exec turbo run build "
        "--filter=@world-office/documenteditor` then "
        "`node scripts/collect-frontend-dist.mjs`."
    )


def _spawn_rust(server: Path, workdir: Path):
    """Boot wo-docserver + a stub WOPI host (OCIS stand-in); return (base, procs)."""
    docs = workdir / "docs"
    (docs).mkdir(parents=True, exist_ok=True)
    (workdir / "data").mkdir(exist_ok=True)
    ui = workdir / "editor-ui" / "word"
    shutil.copytree(_ui_source(server), ui, dirs_exist_ok=True)
    if not (docs / "demo.docx").exists():
        shutil.copy(HERE / "rig" / "demo.docx", docs / "demo.docx")
    stub_port = _free_port()
    stub = subprocess.Popen([sys.executable, str(HERE / "wopi-stub.py"),
                             str(stub_port), str(docs)])
    port = _free_port()
    env = {**os.environ, "JWT_SECRET": "reconcile-secret", "DOCSERVER_PORT": str(port),
           "DOCSERVER_HOST": "127.0.0.1", "WOPI_TOKEN_MODE": "passthrough",
           "WOPI_HOST_URL": f"http://127.0.0.1:{stub_port}",
           "DOCSERVER_PUBLIC_URL": f"http://127.0.0.1:{port}",
           "EDITOR_UI_DIR": str(workdir / "editor-ui"),
           "DOCSERVER_DATA_DIR": str(workdir / "data"), "RUST_LOG": "warn"}
    proc = subprocess.Popen([str(_rust_binary(server))], env=env, cwd=workdir)
    try:
        _wait_health(f"http://127.0.0.1:{port}")
    except Exception:
        _kill([proc, stub])
        raise
    return f"http://127.0.0.1:{port}", [proc, stub]


def spawn_docserver(server: Path, workdir: Path, mode: str = "rust"):
    """Start a docserver on a free port; return (base_url, procs).

    python: uvicorn(create_app) on the opencloud-docserver REST surface.
    rust:   wo-docserver binary + wopi-stub.py host, vanilla UI copied to a
            scratch EDITOR_UI_DIR (canonical stack — the deployed editor)."""
    if mode == "rust":
        return _spawn_rust(server, workdir)
    docserver = server / "opencloud-docserver"
    port = _free_port()
    cfg = (
        f"port={port}, host='127.0.0.1', "
        f"database={str(workdir / 'db.sqlite')!r}, content_dir={str(workdir / 'content')!r}, "
        f"jwt_secret='reconcile-secret', public_url='http://127.0.0.1:{port}'"
    )
    code = (
        "import uvicorn;"
        "from src.main import create_app;"
        "from src.config import Config;"
        f"uvicorn.run(create_app(Config({cfg})), port={port}, host='127.0.0.1', "
        "log_level='warning', access_log=False)"
    )
    proc = subprocess.Popen([sys.executable, "-c", code], cwd=docserver)
    try:
        _wait_health(f"http://127.0.0.1:{port}")
    except Exception:
        proc.kill()
        raise
    return f"http://127.0.0.1:{port}", [proc]


def capture(server: Path, out: Path, script: str = "census-wo.cjs", mode: str = "rust") -> str:
    """Spawn a local docserver, run <script> (a census .cjs) against it, kill the
    server. The census JSON lands in out/ (census-wo.json for the structural
    census, interact-wo.json for the --interactions click-through)."""
    with tempfile.TemporaryDirectory(prefix="reconcile-") as td:
        base, procs = spawn_docserver(server, Path(td), mode)
        try:
            if mode == "python":
                with urllib.request.urlopen(
                    urllib.request.Request(
                        f"{base}/api/documents/new",
                        data=b"",
                        headers={"Content-Type": "application/json"},
                        method="POST",
                    ),
                    timeout=10,
                ) as r:
                    doc_id = json.loads(r.read())["doc_id"]
                url = f"{base}/editor/{doc_id}"
            else:
                url = f"{base}/word/?access_token=stub&file_id=demo.docx"
            out.mkdir(parents=True, exist_ok=True)
            try:
                npm_root = subprocess.run(
                    ["npm", "root", "-g"], capture_output=True, text=True, check=False,
                    timeout=15,
                ).stdout.strip()
            except (OSError, subprocess.SubprocessError):
                # no npm on PATH (Windows can't CreateProcess-search npm.cmd) —
                # census/node_modules already carries playwright
                npm_root = ""
            env = {**os.environ, "CENSUS_WO_URL": url, "CENSUS_OUT": str(out)}
            if npm_root:
                env["NODE_PATH"] = npm_root
            node = shutil.which("node") or "node"
            subprocess.run([node, script], cwd=HERE, env=env, check=True)
            return str(url)
        finally:
            _kill(procs)


def census_buttons(census: dict) -> list[dict]:
    out = []
    for data in {**census.get("tabs", {}), **census.get("surfaces", {})}.values():
        out.extend(data.get("buttons", []))
    return out


def diff_promotions(prev: dict, curr: dict) -> list[tuple[str, str, str]]:
    """Buttons that shipped a data-stub in prev and now ship a data-cmd in
    curr (keyed by id-or-label). Returns [(key, stub_ref, cmd)]."""
    def index(census: dict) -> dict:
        out = {}
        for b in census_buttons(census):
            key = b.get("id") or b.get("label")
            if key:
                out[key] = b
        return out

    prev_idx, curr_idx = index(prev), index(curr)
    curr_stubs = {b["stub"] for b in curr_idx.values() if b.get("stub")}
    out = []
    for key, pb in prev_idx.items():
        if not pb.get("stub"):
            continue
        ref = pb["stub"]
        cb = curr_idx.get(key)
        if not cb or not cb.get("cmd") or cb.get("stub"):
            continue
        if ref in curr_stubs:
            continue  # the stub is still shipped (under another button)
        out.append((key, ref, cb["cmd"].lower()))
    return sorted(out)


def read_map_rows() -> dict[str, str]:
    """MAP key -> stub ref, for keys currently declared as stubs."""
    rows = {}
    src = DIFF_PY.read_text(encoding="utf-8")
    for m in MAP_ROW.finditer(src):
        rows[m.group(2)] = m.group(3)
    return rows


def apply_map_flips(flips: list[tuple[str, str, str]]) -> list[str]:
    """Rewrite every {"stub": <ref>} row whose ref was promoted, to
    {"real": <cmd>}. Returns human-readable AUTO flip lines."""
    changed = []
    src = DIFF_PY.read_text(encoding="utf-8")
    lines = src.split("\n")
    touched = False
    for i, ln in enumerate(lines):
        m = MAP_ROW.match(ln)
        if not m:
            continue
        ind, key, ref = m.group(1), m.group(2), m.group(3)
        for _, fl_ref, cmd in flips:
            if ref == fl_ref:
                lines[i] = f'{ind}"{key}": {{"real": "{cmd}"}},   # AUTO by reconcile (was data-stub={ref})'
                changed.append(f'AUTO {key}: data-stub={ref} -> real {cmd}')
                touched = True
    if touched:
        DIFF_PY.write_text("\n".join(lines) + "\n")
    return changed


def rotate_prev() -> None:
    if WO_JSON.exists():
        shutil.copyfile(WO_JSON, WO_PREV)


def run_join(wo: Path, ledger_out: Path) -> dict:
    subprocess.run(
        [sys.executable, "census-diff.py", "--wo", str(wo), "--ledger", str(ledger_out)],
        cwd=HERE,
        check=True,
    )
    return json.load(open(ledger_out, encoding="utf-8"))


def gate(ledger: dict) -> bool:
    counts = ledger["counts"]
    bad = {k: v for k, v in counts.items() if k in ("stub", "UNMATCHED", "MISSING-STUB", "STALE-DEFERRED", "unverified") and v > 0}
    # file-menu surface must be captured: 0 rows means the census trigger is
    # broken (menu toggles on CLICK, not mousedown) and parity is blind to it
    if counts.get("menu-file", 0) == 0:
        print("  DECISION: file-menu census empty (0 rows) — census-wo.cjs trigger broken")
        return False
    if not bad:
        return True
    for row in ledger["ledger"]:
        if row["status"] == "unverified":
            print(f"  DECISION: [unverified] {row['tab']} {row.get('token')} — contract FAIL, presence does not count as parity (fix editor or override)")
        if row["status"] in ("stub", "UNMATCHED", "MISSING-STUB"):
            note = row.get("ref") or row.get("note") or row.get("token")
            print(f"  DECISION: [{row['status']}] {row['tab']} {note}")
        if row["status"] == "STALE-DEFERRED":
            tok = row.get("token")
            note = row.get("note") or row.get("reason")
            print(f"  PARITY UNDER-REPORT: [{row['status']}] {row['tab']} token={tok} -> {note}")
            print(f"      promote census-diff.py MAP['\"{tok}\"'] to {{\"real\": \"{((row.get('wo') or '').split(':')[-1] or '?')}\"}}")
    return False


def report_deferred(ledger: dict) -> None:
    """Print the deferred (declared-future-iteration) rows as visible parity
    debt. A green gate never fails on deferred -- that is their contract -- but
    a run that prints NOTHING about them makes the OO-gap invisible. Group by
    reason tag so the debt is auditable and track-to-zero."""
    from collections import defaultdict
    groups = defaultdict(list)
    for r in ledger["ledger"]:
        if r.get("status") == "deferred":
            reason = r.get("reason") or r.get("deferred") or "(no reason tag)"
            groups[reason].append(r.get("token") or r.get("icon") or r.get("label") or "?")
    if not groups:
        return
    print(f"\n  parity debt: {sum(len(v) for v in groups.values())} OO controls deferred (future-iteration):")
    for reason in sorted(groups):
        toks = sorted(set(str(t) for t in groups[reason]))
        print(f"    [{reason}] {len(toks)}: {', '.join(toks[:12])}")
        if len(toks) > 12:
            print(f"      +{len(toks)-12} more")


def apply_register(flips: list[tuple[str, str, str]]) -> list[str]:
    """Flip parity to full on features.yaml rows whose divergence still
    mentions the promoted data-stub ref. Best effort; unknown refs warn."""
    path = HARNESS / "harness-graph" / "features.yaml"
    text = path.read_text(encoding="utf-8")
    refs = {fl[1] for fl in flips}
    changed = []
    for ref in sorted(refs):
        needle = f"data-stub={ref}"
        occurrences = 0
        idx = text.find(needle)
        while idx != -1:
            occurrences += 1
            # the row is a 1-2 line YAML flow entry starting at "  - {id: F-###"
            row_start = text.rfind("\n  - {id: F-", 0, idx) + 1
            row_end = text.find("\n  - {id: F-", idx)
            if row_end == -1:
                row_end = len(text)
            block = text[row_start:row_end]
            m = re.search(r"id: F-(\d{3})", block)
            if not m:
                changed.append(f"(data-stub={ref}: row block has no F-id)")
                idx = text.find(needle, idx + 1)
                continue
            fid = m.group(1)
            block2 = re.sub(r"parity: (absent|missing)", "parity: full", block, count=1)
            block2 = re.sub(
                r"ref: absent",
                'ref: auto-flipped, justification: "Parity flipped mechanically by reconcile (button'
                f' promoted from data-stub={ref}); fidelity level and divergence prose still need a'
                ' human audit."',
                block2,
                count=1,
            )
            if block2 != block:
                text = text[:row_start] + block2 + text[row_end:]
                changed.append(f"features.yaml F-{fid}: parity -> full (was data-stub={ref})")
            idx = text.find(needle, idx + 1)
        if occurrences == 0:
            changed.append(f"(no features.yaml row references data-stub={ref})")
    if changed and any("features.yaml F-" in c for c in changed):
        path.write_text(text)
    return changed


def run_seed(check_only: bool = False) -> int:
    seed = HARNESS / "harness-graph" / "seed.py"
    cmds = []
    if not check_only:
        cmds.append([sys.executable, str(seed)])
    cmds.append([sys.executable, str(seed), "--check"])
    for c in cmds:
        rc = subprocess.run(c, cwd=HARNESS, env=os.environ).returncode
        if rc != 0:
            return rc
    return 0


def self_test() -> None:
    prev = {
        "tabs": {
            "insert": {"buttons": [
                {"id": "btn-dropcap", "label": "Drop Cap", "stub": "insert.dropcap"},
                {"id": "btn-hyp", "label": "Hyphenation", "stub": "layout.hyphenation"},
                {"id": "btn-kept", "label": "Citation", "stub": "ref.citation"},
            ]},
        },
        "surfaces": {},
    }
    curr = {
        "tabs": {
            "insert": {"buttons": [
                {"id": "btn-dropcap", "label": "Drop Cap", "cmd": "toggleDropcap"},
                {"id": "btn-hyp", "label": "Hyphenation", "cmd": "toggleHyphenation"},
                {"id": "btn-kept", "label": "Citation", "stub": "ref.citation"},
            ]},
        },
        "surfaces": {},
    }
    flips = diff_promotions(prev, curr)
    assert flips == [("btn-dropcap", "insert.dropcap", "toggledropcap"),
                     ("btn-hyp", "layout.hyphenation", "togglehyphenation")], flips
    # a stub that vanished without a replacement must NOT produce a flip
    prev["tabs"]["insert"]["buttons"].append({"id": "btn-gone", "label": "Gone", "stub": "ref.index"})
    assert diff_promotions(prev, curr) == flips
    print("self-test OK: promotions delta detected, silent disappearances ignored")

    # stale-deferred: a deferred MAP row whose feature the WO census now ships as
    # a real control must classify STALE-DEFERRED (parity under-report) and the
    # gate must fail. Pass a SYNTHETIC OO census + WO capture so the case is
    # self-contained (it no longer depends on which MAP token happens to be
    # deferred in the committed OO census). Use `content-controls`, a MAP row
    # that is genuinely deferred today (content-controls-unsupported): the fake
    # WO capture ships it as a real button, which must flip it to STALE-DEFERRED.
    import json as _json, pathlib as _pl, subprocess
    fake_oo = {
        "tabs": {
            "insert": {"buttons": [
                {"id": "id-toolbar-btn-content-controls", "label": "Content Controls"},
                {"id": "id-toolbar-btn-txt", "label": "Text"},
            ]},
        },
    }
    fake_wo = {
        "tabs": {
            "insert": {"buttons": [
                {"id": "btn-content-controls", "cmd": "insertContentControl"},  # MAP: deferred
                {"id": "btn-txt", "cmd": "insertSimple"},
            ]},
        },
        # a non-zero menu-file surface so the ledger is a realistic clean capture
        # (the gate fails menu-file==0 as a broken trigger, not for this test)
        "surfaces": {"menu-file": {"buttons": [{"id": "btn-new", "cmd": "new"}]}},
    }
    td = _pl.Path(tempfile.mkdtemp())
    oo_file = td / "oo.json"
    wo_file = td / "census-wo.json"
    oo_file.write_text(_json.dumps(fake_oo))
    wo_file.write_text(_json.dumps(fake_wo))
    led_file = td / "l.json"
    old_cwd = Path.cwd()
    os.chdir(HERE)
    try:
        r = subprocess.run([sys.executable, "census-diff.py", "--wo", str(wo_file),
                            "--oo", str(oo_file), "--ledger", str(led_file)],
                           capture_output=True, text=True)
    finally:
        os.chdir(old_cwd)
    assert r.returncode == 0, r.stderr
    led = _json.load(open(led_file, encoding="utf-8"))
    stale = [x for x in led["ledger"] if x["status"] == "STALE-DEFERRED"]
    assert any(x.get("token") == "content-controls" for x in stale), \
        f"expected content-controls STALE-DEFERRED, got {[x.get('token') for x in stale]}"
    assert led["counts"]["STALE-DEFERRED"] == 1, led["counts"]
    # gate must flag the under-report as a decision: STALE-DEFERRED counts as bad
    assert not gate({"counts": {"STALE-DEFERRED": 1, "menu-file": 1}, "ledger": [stale[0]]}), \
        "gate should FAIL while content-controls is STALE-DEFERRED"
    assert gate({"counts": {"menu-file": 1}, "ledger": []}), "clean ledger must pass"
    print("self-test OK: stale-deferred detected and gated")


def run_interactions(server: Path, out: Path, mode: str = "rust") -> int:
    """Click-through census (interact-wo.cjs) + join vs the committed OO
    reference. Returns 0 iff no missing/type/geometry interaction gaps."""
    capture(server, out, script="interact-wo.cjs", mode=mode)
    return subprocess.run(
        [sys.executable, "interact-diff.py", "--wo", str(out / "interact-wo.json"),
         "--ledger", str(Path(out) / "ledger.json"),
         "--out", str(out)],
        cwd=HERE,
    ).returncode


def run_fx(server: Path, out: Path, mode: str = "rust") -> int:
    """Functional census (fx-wo.cjs): every ribbon control must produce an
    observable effect (doc/menu/dialog/panel/status/chrome) when clicked.
    fx-wo.cjs exits non-zero on silent/unclickable beyond the documented
    EXPECTED_SILENT precondition no-ops — the loud-stub gate."""
    capture(server, out, script="fx-wo.cjs", mode=mode)
    return 0  # non-zero exit inside capture raises; green run writes fx-wo.json


def run_geometry(server: Path, out: Path, mode: str = "rust") -> int:
    """Geometry census (geom-wo.cjs) + gate vs the committed golden
    (geom-wo.json) with structural invariants. Returns 0 iff no drift beyond
    tolerance and no overlap/alignment/ordering violations."""
    capture(server, out, script="geom-wo.cjs", mode=mode)
    # goldens are per-build: the two stacks serve sibling UIs whose statusbar
    # geometry differs slightly (collab-badge, word-count). rust gets its own
    # deliberately-recaptured golden; python keeps the original.
    for name in (f"geom-wo.{mode}.{sys.platform}.json", f"geom-wo.{mode}.json",
                 f"geom-wo.{sys.platform}.json", "geom-wo.json"):
        gold = HERE / name
        if gold.exists():
            break
    return subprocess.run(
        [sys.executable, "geom-diff.py", "--wo", str(out / "geom-wo.json"),
         "--gold", str(gold)],
        cwd=HERE,
    ).returncode


def run_chrome(server: Path, out: Path, mode: str = "rust") -> int:
    """Ribbon-chrome pixel gate: capture the WO #toolbar and the OO rig #toolbar
    at the same viewport (1440 px) and diff them. The OO capture needs the rig
    (census/rig/rig-server.py + OO DS; set CHROME_OO_URL to override).
    Report-only unless CHROME_GATE is set; returns 0 iff the gate passes."""
    with tempfile.TemporaryDirectory(prefix="reconcile-chrome-") as td:
        base, procs = spawn_docserver(server, Path(td), mode)
        try:
            wo = out / "chrome-wo.png"
            subprocess.run(
                ["node", "chrome-wo.cjs"], cwd=HERE, check=True,
                env={**os.environ,
                     "CENSUS_WO_URL": f"{base}/word/?access_token=stub&file_id=demo.docx",
                     "CHROME_WO_OUT": str(wo)},
            )
        finally:
            _kill(procs)
    oo = out / "chrome-oo.png"
    subprocess.run(
        ["node", "chrome-oo.cjs"], cwd=HERE, check=True,
        env={**os.environ,
             "CHROME_OO_URL": os.environ.get("CHROME_OO_URL", "http://127.0.0.1:8735/rig-editor.html"),
             "CHROME_OO_OUT": str(oo)},
    )
    cmd = [_py_with_pil(server), "chrome-diff.py", "--wo", str(wo), "--oo", str(oo), "--bands", "6"]
    if os.environ.get("CHROME_GATE"):
        cmd += ["--gate", os.environ["CHROME_GATE"]]
    return subprocess.run(cmd, cwd=HERE).returncode


# --- deep point-probe tier (census/probe-inventory.md, "permanent · --deep") --
# The ad-hoc point probes that have become PERMANENT offline gates, consolidated
# here so one reconcile invocation (--deep) shells them all instead of N ad-hoc
# commands. Every entry is offline, deterministic and write-free, so
# `--check --deep` stays a zero-write CI gate. argv[0] "node" resolves to the
# PATH node at run time; everything else runs under sys.executable.
DEEP_PROBES = [
    # (name, argv) — what each asserts is documented in census/probe-inventory.md
    ("ctx-contract", ["node", "reconcile-ctx.cjs", "--offline"]),
    ("ledger-no-parked", [sys.executable, "ledger/test-no-parked.py"]),
    ("ledger-gap-selftest", [sys.executable, "ledger-gap.py", "--self-test"]),
    ("visual-triage-selftest", [sys.executable, "visual-triage.py", "--self-test"]),
]


def run_deep_probes() -> int:
    """Shell the permanent offline point probes and fold their pass/fail into
    the run: 0 iff every probe exits 0. Loud per-probe PASS/FAIL — a green run
    never hides which probe was skipped or broken."""
    node = shutil.which("node") or "node"
    rc = 0
    print("      deep: permanent point-probe tier (census/probe-inventory.md)")
    for name, argv in DEEP_PROBES:
        cmd = [node] + argv[1:] if argv[0] == "node" else argv
        r = subprocess.run(cmd, cwd=HERE, env=os.environ)
        if r.returncode == 0:
            print(f"      deep: {name}: PASS")
        else:
            print(f"      deep: {name}: FAIL (rc={r.returncode})")
            rc = 1
    return rc


# --- side-by-side (public compare page) --------------------------------------
def run_side_by_side(out: Path) -> int:
    """Live parity on the public compare page: the SAME .docx in OnlyOffice and the WO
    editor side by side at the same width (census/side-by-side.cjs), scored by
    side-by-side-diff.py (layout-diff.py's scorer + coverage + height + styles).
    Needs the network; env DEMO_URL, SIDEBYSIDE_WIDTH (e.g. 1600), SIDEBYSIDE_LOCALE,
    SIDEBYSIDE_GATE=1 (+ SIDEBYSIDE_MIN_COVERAGE=NN) to gate. Report + sheets go to
    <out>/<tag>/report.md. Returns the capture's 2 (WO editor never shown) or the gate's rc."""
    width, locale = os.environ.get("SIDEBYSIDE_WIDTH"), os.environ.get("SIDEBYSIDE_LOCALE", "de-DE")
    cmd = ["node", "side-by-side.cjs", "--out", str(out), "--locale", locale] + (["--width", width] if width else [])
    rc = subprocess.run(cmd, cwd=HERE, env={**os.environ, "DEMO_URL": os.environ.get("DEMO_URL", "https://world-office.graphwiz.ai/demo/")}).returncode
    if rc != 0:
        return rc
    cmd = ["/usr/bin/python3", "side-by-side-diff.py", "--dir", str(out / f"{'wide' + width if width else 'demo827'}-{locale}")]
    if os.environ.get("SIDEBYSIDE_GATE"):
        cmd += ["--gate"] + (["--min-coverage", os.environ["SIDEBYSIDE_MIN_COVERAGE"]] if os.environ.get("SIDEBYSIDE_MIN_COVERAGE") else [])
    return subprocess.run(cmd, cwd=HERE).returncode


# --- visual (pixel) gate ---------------------------------------------------
# docx stem -> committed OnlyOffice golden filename (goldens live in golden/docs/)
VISUAL_GOLDEN = {"visual-gate": "visual-gate-oo.png", "image-gate": "image-gate-oo.png",
                 "hf-gate": "hf-gate-oo.png"}


def _py_with_pil(server: Path) -> str:
    """pixel-diff needs PIL; prefer the docserver venv when present."""
    venv = server / "opencloud-docserver" / ".venv" / "bin" / "python"
    return str(venv) if venv.exists() else sys.executable


def _register_goldens(server: Path, database: Path, content: Path) -> None:
    """Seed a scratch store with the committed golden .docx files so the
    editor page can serve them (same registration the scratch rigs use)."""
    docserver = server / "opencloud-docserver"
    docs = sorted((HERE / "golden" / "docs").glob("*.docx"))
    steps = ";".join(
        f"s.init({json.dumps(d.name)}, {json.dumps(d.name)});"
        f"open(s.content_path({json.dumps(d.name)}),'wb').write("
        f"open({json.dumps(str(d))},'rb').read())"
        for d in docs
    )
    code = (
        "from src.config import Config; from src.lib.store import DocumentStore;"
        f"cfg = Config(database={str(database)!r}, content_dir={str(content)!r});"
        f"s = DocumentStore(cfg.database, cfg.content_dir);"
        + steps
    )
    subprocess.run([sys.executable, "-c", code], cwd=docserver, check=True)


def run_visual(server: Path, out: Path, mode: str = "rust") -> int:
    """Pixel gate: render each committed golden doc on a scratch docserver and
    compare sheet 1 against its OnlyOffice reference golden (pixel-diff.py:
    recorded baseline + slack + the baseline-relative ink flood line). The
    OO goldens (*-oo.png, captured by capture-oo-goldens.py from the local
    DS converter — the same engine the OO editor paints) replace the old
    LibreOffice PDF goldens. Returns 0 iff every doc passes."""
    rc = 0
    with tempfile.TemporaryDirectory(prefix="reconcile-visual-") as td:
        pd = Path(td)
        if mode == "python":
            content = pd / "content"
            content.mkdir(parents=True)
            _register_goldens(server, pd / "db.sqlite", content)
        base, procs = spawn_docserver(server, pd, mode)
        try:
            for stem, gold_name in sorted(VISUAL_GOLDEN.items()):
                docx = (HERE / "golden" / "docs") / f"{stem}.docx"
                gold = (HERE / "golden" / "docs") / gold_name
                if not docx.exists() or not gold.exists():
                    print(f"      visual: missing {stem} source/golden — skipping")
                    rc = 1
                    continue
                if mode == "rust":
                    shutil.copy(docx, pd / "docs" / docx.name)  # stub serves it as file_id
                png = pd / f"{stem}-wo.png"
                census_env = {"VISUAL_BASE": base, "VISUAL_DOC": docx.name, "VISUAL_OUT": str(png)}
                if mode == "rust":
                    census_env["VISUAL_URL"] = f"{base}/word/?access_token=stub&file_id={docx.name}"
                subprocess.run(
                    ["node", "visual-wo.cjs"], cwd=HERE, check=True,
                    env={**os.environ, **census_env})
                r = subprocess.run(
                    [_py_with_pil(server), "pixel-diff.py",
                     "--wo", str(png), "--gold", str(gold)], cwd=HERE)
                if r.returncode != 0:
                    rc = 1
                    # Advisory vision escalation on FAIL (SOTA two-stage pattern):
                    # classifies real-broken vs cross-engine cosmetics. Never
                    # gate-changing; loud SKIPPED line when no vision API key.
                    subprocess.run(
                        [_py_with_pil(server), "visual-triage.py",
                         "--wo", str(png), "--gold", str(gold)], cwd=HERE)
        finally:
            _kill(procs)
    return rc


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--skip-capture", action="store_true", help="reuse existing census-wo.json")
    ap.add_argument("--apply-register", action="store_true", help="flip features.yaml parity for flipped refs")
    ap.add_argument("--seed-check", action="store_true", help="regenerate graph.json + drift gate")
    ap.add_argument("--check", action="store_true", help="CI gate: no writes; fail on any pending promotion/residue")
    ap.add_argument("--interactions", action="store_true",
                    help="capture the click-through interaction census + gate on missing/type/geometry gaps")
    ap.add_argument("--fx", action="store_true",
                    help="capture the functional census + gate on silent/unclickable controls (loud-stub gate)")
    ap.add_argument("--geometry", action="store_true",
                    help="capture the geometry census + gate on drift/overlaps vs the committed golden")
    ap.add_argument("--visual", action="store_true",
                    help="pixel gate: render each golden doc and gate sheet 1 vs its OnlyOffice golden (visual-wo.cjs + pixel-diff.py)")
    ap.add_argument("--side-by-side", action="store_true",
                    help="live parity on the public compare page: OO vs WO with the same doc at the same width "
                         "(side-by-side.cjs + side-by-side-diff.py; needs the network; SIDEBYSIDE_WIDTH/LOCALE/GATE env)")
    ap.add_argument("--chrome", action="store_true",
                    help="ribbon-chrome pixel gate: WO #toolbar vs OO rig #toolbar (chrome-wo.cjs + chrome-oo.cjs + chrome-diff.py; needs the OO rig)")
    ap.add_argument("--deep", action="store_true",
                    help="deep probe tier: implies the docserver-backed census gates (--interactions --fx "
                         "--geometry --ai) AND shells the permanent offline point probes (see "
                         "census/probe-inventory.md: ctx-contract, ledger-no-parked, advisory self-tests), "
                         "folding every pass/fail into this run's exit code")
    ap.add_argument("--ai", action="store_true",
                    help="also run the AI spec-contract-test pyramid gate (census/ai-contracts.py)")
    ap.add_argument("--docserver", choices=["rust", "python"], default="rust",
                    help="which docserver stack to spawn (rust = canonical wo-docserver + stub WOPI; "
                         "python = REMOVED 2026-10-14 — the opencloud-docserver REST surface was "
                         "decommissioned; only rust works)")
    ap.add_argument("--self-test", action="store_true", help="run the delta-logic self-test and exit")
    args = ap.parse_args()

    if args.docserver == "python":
        print("ERROR: the Python docserver (opencloud-docserver) was decommissioned 2026-10-14; "
              "only the Rust wo-docserver exists. Drop --docserver python (or pass rust).",
              file=sys.stderr)
        return 2

    if args.self_test:
        self_test()
        return 0

    server = resolve_server()

    if args.deep:
        # --deep = the whole deep probe tier in one flag: the docserver-backed
        # census gates (each already consolidated behind its own flag) plus the
        # permanent offline point probes (run_deep_probes). Not passing --deep
        # leaves every code path byte-identical to before.
        args.interactions = args.fx = args.geometry = args.ai = True

    if args.check:
        # ── CI gate: fresh capture into a throwaway dir, zero writes ──
        with tempfile.TemporaryDirectory(prefix="reconcile-check-") as td:
            tmp = Path(td)
            if args.skip_capture:
                wo = WO_JSON
            else:
                print(f"[1/4] capture (check): spawning docserver from {server} …")
                print(f"      captured via {capture(server, tmp, mode=args.docserver)}")
                wo = tmp / "census-wo.json"
            prev = json.loads(WO_PREV.read_text(encoding="utf-8")) if WO_PREV.exists() else {"tabs": {}, "surfaces": {}}
            curr = json.load(open(wo, encoding="utf-8"))
            flips = diff_promotions(prev, curr)
            if flips:
                print("[2/4] diff: FAIL — unregistered promotions (run reconcile.py and commit):")
                for key, ref, cmd in flips:
                    print(f"      {key}: data-stub={ref} -> real {cmd}")
                return 1
            print("[2/4] diff: no unregistered promotions")
            ledger = run_join(wo, tmp / "ledger.json")
            print("[3/4] join: LEDGER", json.dumps(ledger["counts"]))
            ok = gate(ledger)
            report_deferred(ledger)
            print("[4/4] gate:", "PASS — ledger clear" if ok else "FAIL — decisions above remain")
            rc = 0 if ok else 1
            if args.side_by_side:
                print("      side-by-side: OO vs WO on the public compare page (same doc, same width)")
                if run_side_by_side(tmp / "side-by-side") != 0:
                    rc = 1
            if args.interactions:
                print("      interactions: click-through census vs OO reference")
                if run_interactions(server, tmp, mode=args.docserver) != 0:
                    rc = 1
            if args.fx:
                print("      fx: functional census (loud-stub gate)")
                try:
                    run_fx(server, tmp, mode=args.docserver)
                except SystemExit:
                    rc = 1
            if args.geometry:
                print("      geometry: drift + structural invariants vs golden")
                try:
                    if run_geometry(server, tmp, mode=args.docserver) != 0:
                        rc = 1
                except SystemExit:
                    rc = 1
            if args.visual:
                print("      visual: pixel gate vs OnlyOffice goldens (sheet 1)")
                try:
                    if run_visual(server, tmp, mode=args.docserver) != 0:
                        rc = 1
                except SystemExit:
                    rc = 1
            if args.ai:
                print("      ai: spec-contract-test pyramid (census/ai-contracts.py)")
                if subprocess.call([sys.executable, str(HERE / "ai-contracts.py")]) != 0:
                    rc = 1
            if args.deep:
                if run_deep_probes() != 0:
                    rc = 1
            if args.seed_check:
                print("      seed: drift gate (graph.json vs committed)")
                if run_seed(check_only=True) != 0:
                    rc = 1
            return rc

    # ── normal: repair + gate ──
    if not args.skip_capture:
        print(f"[1/4] capture: spawning docserver from {server} …")
        print(f"      census-wo.json refreshed via {capture(server, CENSUS, mode=args.docserver)}")
    else:
        print("[1/4] capture: --skip-capture, using existing census-wo.json")

    prev_exists = WO_PREV.exists()
    prev = json.loads(WO_PREV.read_text(encoding="utf-8")) if prev_exists else {"tabs": {}, "surfaces": {}}
    curr = json.load(open(WO_JSON, encoding="utf-8"))

    print("[2/4] diff: promotions since last reconciled capture")
    flips = diff_promotions(prev, curr) if prev_exists else []
    if not flips:
        print("      none (no stub->cmd promotions detected)")
    for line in apply_map_flips(flips):
        print("     ", line)
    rotate_prev()

    print("[3/4] join: census-diff -> ledger")
    ledger = run_join(WO_JSON, CENSUS / "ledger.json")
    counts = ledger["counts"]
    print("      LEDGER:", json.dumps(counts))
    report_deferred(ledger)

    if args.apply_register and flips:
        for line in apply_register(flips):
            print("     ", line)

    ok = gate(ledger)
    print("[4/4] gate:", "PASS — ledger clear" if ok else "FAIL — decisions above remain")

    interact_rc = 0
    if args.interactions:
        print("      interactions: click-through census (interact-wo.cjs)")
        interact_rc = run_interactions(server, CENSUS, mode=args.docserver)

    fx_rc = 0
    if args.fx:
        print("      fx: functional census (fx-wo.cjs, loud-stub gate)")
        try:
            run_fx(server, CENSUS, mode=args.docserver)
        except SystemExit:
            fx_rc = 1

    geom_rc = 0
    if args.geometry:
        print("      geometry: drift + structural invariants (geom-wo.cjs + geom-diff.py)")
        try:
            geom_rc = run_geometry(server, CENSUS, mode=args.docserver)
        except SystemExit:
            geom_rc = 1

    visual_rc = 0
    if args.visual:
        print("      visual: pixel gate vs OnlyOffice goldens (visual-wo.cjs + pixel-diff.py)")
        try:
            visual_rc = run_visual(server, CENSUS, mode=args.docserver)
        except SystemExit:
            visual_rc = 1

    chrome_rc = 0
    if args.chrome:
        print("      chrome: ribbon pixel gate (chrome-wo.cjs + chrome-oo.cjs + chrome-diff.py)")
        try:
            chrome_rc = run_chrome(server, CENSUS, mode=args.docserver)
        except SystemExit:
            chrome_rc = 1

    sbs_rc = 0
    if args.side_by_side:
        print("      side-by-side: OO vs WO on the public compare page (side-by-side.cjs + side-by-side-diff.py)")
        sbs_rc = run_side_by_side(HERE / "side-by-side")

    deep_rc = 0
    if args.deep:
        deep_rc = run_deep_probes()

    seed_rc = 0
    if args.seed_check:
        print("      seed: regenerate graph + drift gate")
        seed_rc = run_seed(check_only=False)
        if seed_rc != 0:
            print("      seed --check FAILED (commit the regenerated graph.json)")

    return 0 if (ok and seed_rc == 0 and interact_rc == 0 and fx_rc == 0 and geom_rc == 0 and visual_rc == 0 and chrome_rc == 0 and sbs_rc == 0 and deep_rc == 0) else 1


if __name__ == "__main__":
    sys.exit(main())
