#!/usr/bin/python3
# gen-odt-plane.py — knowledge/ODT-PLANE.md is GENERATED from the two measured census
# artifacts (census-odt-acts.json + census-persist-acts.json). Every number in the report
# is computed here from the artifacts; nothing measured is hand-copied. The original
# generator was a throwaway (/tmp/gen-odt-plane.py, X-ODT-REPORT); this is the same
# discipline checked into the repo so the report can be regenerated after any re-walk
# (wo-odt-serde X6-PROBE re-walked the lane after X6-PAGE + X6-STYLES landed).
#
# Run from the harness repo root:  /usr/bin/python3 census/census/gen-odt-plane.py
import json, collections, os

ODT = json.load(open("census/census/census-odt-acts.json"))
PER = json.load(open("census/census/census-persist-acts.json"))
odt = ODT["results"]
per = PER["results"]
probe = ODT.get("odtActsProbe", {})
kr = probe.get("keepRate", {})
base = probe.get("base", {})
build = probe.get("build", {})
via = ODT.get("via", "?")

measured = [k for k, v in odt.items() if not k.lower().startswith("control")]
controls = [k for k, v in odt.items() if k.lower().startswith("control")]
surv = [k for k in measured if odt[k].get("verdict") == "survives"]
lost = [k for k in measured if odt[k].get("verdict") == "lost"]
ss = [k for k in measured if odt[k].get("verdict") not in ("survives", "lost")]

# campaign constants (wo-odt-serde task prose — targets, not measurements; the fresh
# numbers below are all computed from the artifacts)
BASE_KEEP, BASE_DEN = 15, 94
FLOOR, TARGET = 45, 57

def docx_verdict(k):
    v = per.get(k) or {}
    return v.get("verdict", "—")

def esc(s):
    return s.replace("|", "\\|").replace("\n", " ")

def tail(k):
    ev = odt[k].get("evidence", "")
    i = ev.find("the live model")
    return ev[i:] if i >= 0 else ev

# per-family survival, generated (family = the ledger key's first dot-segment)
fam = collections.defaultdict(lambda: [0, 0])
for k in measured:
    f = k.split(".", 1)[0]
    fam[f][1] += 1
    if odt[k].get("verdict") == "survives":
        fam[f][0] += 1

MATH = {"insert.fractions", "insert.scripts", "insert.radicals", "insert.integrals",
        "insert.large-operators", "insert.brackets", "insert.functions", "insert.accents",
        "insert.limits-and-logarithms", "insert.operators", "insert.matrices"}
CHART = {"ctx.axis-titles", "ctx.chart-title", "ctx.data-labels", "ctx.error-bars",
         "ctx.gridlines", "ctx.legend", "ctx.trendline", "ctx.up-down-bars"}
FIELDS = {"ctx.insert-caption", "ctx.link", "references.caption",
          "references.cross-reference", "table.table-of-figures"}
TRACK = {"ctx.accept-change", "ctx.reject-change", "review.accept", "review.reject"}
FRAME = {"insert.text-box", "insert.text-art", "ctx.in-line-with-text",
         "ctx.top-and-bottom", "ctx.bring-to-foreground", "ctx.send-to-background"}

RUN_KEYS = ("bold", "italic", "underline", "strikethrough", "font_size", "font", "color",
            "highlight", "shading", "borders", "all_caps", "text_direction", "vert_align",
            "alternate_content", "double_strike")
PARA_KEYS = ("spacing_line", "bidi", "keep_lines", "contextual_spacing", "widow", "spacing_before")

def tags(k):
    keys = " ".join(p["path"] for p in odt[k].get("lostPaths", []))
    out = []
    if k in MATH:
        out.append("structure/math (no OdfTextContent::Math variant in the bridge)")
    elif k in CHART:
        out.append("structure/embedded chart (no ODF chart part on the ODT side)")
    elif k in TRACK:
        out.append("structure/tracked-changes (the accept/reject result text is not carried)")
    elif k in FRAME:
        out.append("structure/draw:frame anchored objects (wrap / z-order)")
    if k.startswith("page.") or "raw_sect_pr" in keys:
        out.append("structure/sectPr (page geometry → ODF page-layout in styles.xml)")
    if "page_break_before" in keys or ".kind" in keys or "outline_level" in keys:
        out.append("structure/block mapping (block kind, page_break_before, outline_level)")
    hits = [s for s in RUN_KEYS if s in keys] + [s for s in PARA_KEYS if s in keys]
    if (k.startswith("formatting.") or k.startswith("shortcut.")) and not hits:
        hits = ["(run/paragraph props)"]
    if hits:
        out.append("styles (run/paragraph auto-style props: " + ", ".join(hits[:6]) + ("…" if len(hits) > 6 else "") + ")")
    if "hyperlink_rid" in keys:
        out.append("fields/hyperlink (hyperlink_rid → text:a)")
    if ".fields[" in keys or ".fields/" in keys or "field." in keys or ".fields " in keys:
        out.append("fields (block field map / field instruction)")
    if "comment_anchor" in keys:
        out.append("comments (comment_anchor)")
    if not out:
        out.append("structure/block mapping")
    return out

def part(k):
    return tags(k)[0]

def bucket(k):
    p = part(k)
    for pre, b in (("structure/sectPr", "structure — sectPr → page-layout (styles.xml)"),
                   ("structure/math", "structure — math"),
                   ("structure/block", "structure — block mapping"),
                   ("structure/embedded", "structure — embedded chart"),
                   ("structure/draw:frame", "structure — draw:frame anchored objects"),
                   ("structure/tracked", "structure — tracked-changes"),
                   ("styles", "styles — run/paragraph auto-style props"),
                   ("fields", "fields (hyperlink / field instruction / sequence)"),
                   ("comments", "comments")):
        if p.startswith(pre):
            return b
    return p
groups = collections.Counter(bucket(k) for k in lost)

L = []
A = L.append

A("# ODT-PLANE — the ODT lane's honest report (and the next campaign's seed)")
A("")
A("Measured artifacts, quoted verbatim: `census/census/census-odt-acts.json` (the ODT walk) against")
A("`census/census/census-persist-acts.json` (the docx truth: 95 survivors). This file is the ODT lane's")
A("own record: what the canonical ODT save keeps, what it drops, and — in THE DROP REGISTER — the")
A("exact per-row diffs the ODT-serializer work must still fix. Nothing here is aspirational; every")
A("number is the measurement. **This edition is the wo-odt-serde (X6) re-walk**: the lane was")
A("re-measured after X6-PAGE + X6-STYLES landed on the merged server main (the base edition,")
A("X-ODT-PROBE 2026-12-26, measured " + str(BASE_KEEP) + "/" + str(BASE_DEN) + " — it lives in this file's git history).")
A("")
A("## 1. THE LANE")
A("")
A("- **saveFile (the canonical ODT save)** = the exported wasm binding `serialize_document_to_odt(<live handle>)`")
A("  — the exact export the ribbon's `saveFile` command runs (ops/file.rs `doc_to_odt`). The probe drives it")
A("  directly through the app's own bindings module, then boots the written `.odt` back.")
A("- **the open leg** = `Doc::open` sniffs the ODT mimetype → `create_odt_model` → the `odf_to_docx_body`")
A("  bridge → the same `DocxBody` JSON `woProbe('model')` reads. Probe seam note, verbatim:")
A("  > SAVE = bindings.serialize_document_to_odt(<live handle>) — the app's own exported engine binding (the exact wasm export saveFile runs for the canonical ODT save) → the bytes written to dist/wo-odt-saved-<row>.odt → REBOOT = the app boots ?doc=<saved>.odt through its own parse leg (the X-ODT-OPEN mimetype sniff → create_odt_model → the odf_to_docx_body bridge → the SAME DocxBody JSON woProbe('model') reads)")
A("- **the X-ODT-OPEN commit** (quoted from the artifact's `odtActsProbe.odtOpenFix`):")
A("  > " + probe.get("odtOpenFix", "?"))
A("- **measured**: " + ODT.get("generated", "?") + " (`" + via + "`, probe `census/census/census-odt-acts.cjs`, served from " + probe.get("url", "?") + ").")
om = probe.get("originMain")
if isinstance(om, str) and om.startswith("fetch failed"):
    heads = ("server HEAD " + str(probe.get("serverHead", "?")) +
             " (the probe's in-process `git fetch` failed — `originMain`: `" + om + "`; recorded honestly, cosmetic only)")
else:
    heads = ("server HEAD " + str(probe.get("serverHead", "?")) +
             " (`originMain` " + str(om) + ", `originMainCarriesOdtOpen` " + json.dumps(probe.get("originMainCarriesOdtOpen")) + ")")
A("- **repo HEADs**: " + heads + ".")
A("  Base docx-lane probe ran at server HEAD " + (PER.get("persistActsProbe") or {}).get("serverHead", "?") + ", generated " + PER.get("generated", "?") + ".")
A("  Dist sanity: js `" + build.get("js", "?") + "` (" + str(build.get("jsBytes", 0)) + " B) `jsHasOdtSave=" + str(build.get("jsHasOdtSave")).lower() + "`; wasm `" + build.get("wasm", "?") + "` (" + str(build.get("wasmBytes", 0)) + " B) `wasmHasOdtSniff=" + str(build.get("wasmHasOdtSniff")).lower() + "`; `distNewerThanHead=" + str(build.get("distNewerThanHead")).lower() + "` (the dist was rebuilt from the merged main for this walk — a stale dist is refused).")
A("- **fixture**: `" + probe.get("fixture", "?") + "`; walked rows: " + str(probe.get("walked", "?")) + " (the base's 95th survivor is `control.seed-roundtrip`, a control row, re-proven here by `control.pure-reload` and NOT double-counted).")
A("")
A("## 2. THE KEEP-RATE")
A("")
A("**" + str(kr.get("fraction", "?")) + " survives** — survives " + str(len(surv)) + " / lost " + str(len(lost)) + " / session-state " + str(len(ss)) + ", of the " + str(len(measured)) + " docx-lane survivors re-walked through the ODT lane (" + str(len(controls)) + " controls measured separately, excluded from the denominator).")
A("")
A("Campaign frame (wo-odt-serde X6): the base measurement was **" + str(BASE_KEEP) + "/" + str(BASE_DEN) + "** (X-ODT-PROBE, 2026-12-26); X6-PAGE carried the sectPr/page-geometry rows and X6-STYLES the run/paragraph auto-style rows; the campaign's hard floor was " + str(FLOOR) + "/" + str(BASE_DEN) + " and its arithmetic target " + str(TARGET) + "/" + str(BASE_DEN) + " (" + str(BASE_KEEP) + " base + 23 page + 19 styles). The fresh walk clears the floor by " + str(len(surv) - FLOOR) + (" and reaches the target" if len(surv) >= TARGET else " and sits " + str(TARGET - len(surv)) + " short of the target") + ". The artifact's own note, verbatim:")
A("")
A("> " + kr.get("note", "?"))
A("")
A("**Per-family survival (generated from the artifact)** — where the lane holds and where it still drops:")
A("")
for f in sorted(fam):
    s, n = fam[f]
    A("- `" + f + ".*` — " + str(s) + "/" + str(n) + " survive" + (" — fully carried" if s == n else (" — fully dropped" if s == 0 else "")))
A("")
A("Survivor rows (" + str(len(surv)) + "): " + (", ".join("`" + k + "`" for k in sorted(surv)) if surv else "none") + ".")
A("")
A("## 3. THE COMPARISON TABLE")
A("")
A("Per subject: the ledger id | the docx-lane verdict (the truth base) | the ODT-lane verdict | the quoted evidence delta (verbatim tail of the row's `evidence`, from \"the live model …\"; `|` inside quotes is markdown-escaped). All " + str(len(measured)) + " measured rows appear; the " + str(len(controls)) + " control rows follow, marked and excluded from the keep-rate.")
A("")
A("| ledger id | docx verdict | ODT verdict | quoted evidence delta (verbatim) |")
A("|---|---|---|---|")
for k in measured:
    A("| `" + k + "` | " + docx_verdict(k) + " | **" + odt[k].get("verdict", "?") + "** | " + esc(tail(k)) + " |")
for k in controls:
    A("| `" + k + "` | " + docx_verdict(k) + " | **" + odt[k].get("verdict", "?") + "** (control) | " + esc((odt[k].get("control") or odt[k].get("evidence", ""))[:200]) + " |")
A("")
A("## 4. THE DROP REGISTER")
A("")
A("Every lost row, with its quoted diff — **this is the seed for the remaining ODT serializer work** (the X6 campaign's L4 defers: math, embedded chart, draw:frame, tracked-changes — plus anything this walk still loses). Fix surface: `wo-odf`'s `serializer.rs` / `roundtrip.rs` plus the two bridge halves (`wo-renderer-wasm/src/odt_bridge.rs::docx_body_to_odf` on save, `wo-x2t`/`create_odt_model` `odf_to_docx_body` on reload — a drop can live on either leg). Per row: the suspected part, the verbatim evidence delta, and every lost path (path keys verbatim; the first three paths' pre-save → reloaded values verbatim — the full pre-save payloads live in the artifact).")
A("")
A("Suspected-part histogram over the " + str(len(lost)) + " lost rows:")
A("")
for g, n in groups.most_common():
    A("- " + str(n) + " × " + g)
A("")
order = {"structure — sectPr → ODF page-layout/master-page (styles.xml)": 0,
         "styles — run/paragraph auto-style properties": 1,
         "structure — math (no OdfTextContent::Math variant in the bridge)": 2,
         "structure — embedded chart (no ODF chart part on the ODT side)": 3,
         "fields": 4, "fields (field instruction / hyperlink_rid / sequence)": 4,
         "comments (comment_anchor)": 5,
         "structure — draw:frame anchored objects": 6,
         "structure — tracked-changes (the accept/reject edit itself is not carried)": 7,
         "structure — block kind/page-break (bridge block mapping)": 8}
if lost:
    for k in sorted(lost, key=lambda k: (order.get(part(k), 99), k)):
        v = odt[k]
        lps = v.get("lostPaths", [])
        tg = tags(k)
        also = (" — also: " + "; ".join(tg[1:])) if len(tg) > 1 else ""
        A("### `" + k + "` — suspected: " + tg[0] + also + " — docx verdict: " + docx_verdict(k) + " — " + str(len(lps)) + " lost path(s)")
        A("")
        A("```")
        A(tail(k))
        A("```")
        A("")
        A("lost paths (" + str(len(lps)) + "): " + ", ".join("`" + p["path"] + "`" for p in lps))
        A("")
        for p in lps[:3]:
            A("- `" + p["path"] + "`: pre-save `" + json.dumps(p.get("preSave"))[:160] + "` → reloaded `" + json.dumps(p.get("reloaded")) + "`")
        if len(lps) > 3:
            A("- (+" + str(len(lps) - 3) + " more; full pre-save payloads in `census/census/census-odt-acts.json` → `results[\"" + k + "\"].lostPaths`)")
        A("")
else:
    A("None — every measured row survived or was honestly session-state; nothing was dropped.")
    A("")
A("## 5. THE CONTROLS")
A("")
A("Two controls rode the same walk; neither counts in the keep-rate denominator.")
A("")
for k in controls:
    v = odt[k]
    A("### `" + k + "` — verdict **" + v.get("verdict", "?") + "** (register: " + str(v.get("register")) + ")")
    A("")
    if v.get("control"):
        A("Control statement, verbatim: *" + v["control"] + "*")
        A("")
    A("```")
    A(v.get("evidence", ""))
    A("```")
    A("")
A("The base docx lane's `control.seed-roundtrip` (its 95th survivor) is the row this lane re-proves as `control.pure-reload` — the lane smoke, not a subject row.")
A("")
A("## 6. THE TRAPS")
A("")
A("Rig facts the next ODT campaign must know (each one cost a probe real iterations):")
A("")
A("1. **The mimetype sniff is the only open seam.** `?doc=<saved>.odt` works ONLY because `Doc::open` sniffs the ODT mimetype (`PK` magic + `mimetype` + `opendocument` in the first 300 bytes) → `create_odt_model` → `odf_to_docx_body`. `new_document`'s default is still `docx` on purpose (protect/is_restricted flows read DOCX parts from stored bytes) — don't 'fix' that flip as a side effect.")
A("2. **The engine's ODT zip has EOCD entry-count = 0.** Count-based package readers silently return `{}` on ODT. Walk the central directory by the `PK\\x01\\x02` signature. The saved package is 5 parts with `mimetype` FIRST and stored uncompressed (method 0); there is no `settings.xml`.")
A("3. **Seeding goes through `.page canvas`.** Gestures are anchored by clicking `.page canvas` `first()` at hard-coded offsets (e.g. `{x:120,y:220}`, `{x:140,y:250}`) — a caret/selection seed that misses the canvas silently seeds nothing, and the row then 'loses' a mutation that never happened. Always assert `mutated=true` before trusting a verdict.")
A("4. **`#tab-collaboration`, not `#tab-review`.** Every review op (comment/accept/reject/compare/combine/chat/display-mode) is driven by clicking `#tab-collaboration`; there is no `#tab-review`. The ops panel is `#ops-review.open` *inside* the collaboration tab. Clicking a non-existent tab id throws — the row dies before the save leg.")
A("5. **The dist builds are flock'd and a merge makes the shared dist stale on contact.** Trunk rebuilds run under `flock /tmp/wo-trunk.lock` via `scripts/build-word-wasm.sh`; dist/ is gitignored, so the moment X6-PAGE/X6-STYLES merged, main's dist predated HEAD and the probe refused (`distNewerThanHead=false`) — that refusal is the guard that keeps a stale bundle from posing as the merged build. Assert the lane before walking: grep the dist JS for `serialize_document_to_odt` and the wasm for `application/vnd.oasis` (`jsHasOdtSave`/`wasmHasOdtSniff` in the artifact).")
A("6. **The handle scan is node-only-identifier poison.** The live handle is DISCOVERED by `dump_model(h) === woProbe('model')` over h=1000..1200, never assumed — and the `try` around it swallows errors, so a bare `Buffer` ReferenceError inside a page callback eats the scan and the probe reports 'no live handle matched'. NO node identifiers inside page callbacks; pass bytes back via btoa chunking (page callbacks stay Buffer-free).")
A("7. **Keep-rate bookkeeping.** Do NOT put control rows in the denominator: the base's 95th survivor is `control.seed-roundtrip` (a control), re-proven here as `control.pure-reload`. Denominator = the walked rows = " + str(len(measured)) + ".")
A("8. **Redirected-HOME shells cannot build the wasm.** The af worker HOME is a worktree home; rustup then finds no toolchains and cargo fails with `can't find crate for core` on the first wasm32 crate. Build with explicit `HOME=/home/weiss RUSTUP_HOME=/home/weiss/.rustup CARGO_HOME=/home/weiss/.cargo` (the probe's own in-process build already does this; the standalone script needs the env set around it).")
A("")
A("---")
A("")
A("*Generated by `census/census/gen-odt-plane.py` from `census/census/census-odt-acts.json` (" + ODT.get("generated", "?") + ") vs `census/census/census-persist-acts.json` (" + PER.get("generated", "?") + "). /usr/bin/python3 only; no measured number hand-edited.*")

open("knowledge/ODT-PLANE.md", "w").write("\n".join(L) + "\n")
print("wrote knowledge/ODT-PLANE.md, lines", len(L))
print("subjects", len(measured), "surv", len(surv), "lost", len(lost), "ss", len(ss), "controls", len(controls))
print("table rows", len(measured) + len(controls))
for f in sorted(fam):
    print("  fam", f, fam[f][0], "/", fam[f][1])
for k in lost:
    print("  LOST", k, "->", part(k))
