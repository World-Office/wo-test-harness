# RIBBON-HEIGHT — the before/after register (X12)

The one gate finding of the X11 audit, closed by X12-WIRE's box-model fix and
re-proved fresh by X12-PROBE on the merged dist. One line per truth: the
before is the audit's verbatim finding, the after is the fresh per-tab table
generated from the vendored verdicts (no hand-copied numbers).

## Before — the X11 audit (the gate finding)

- `census/ledger/complete-gate-results.json` §gates.oosurface, measuredAt
  `2026-12-28T18:56:32+00:00`, basis server `c188d4d47`.
- Verdict: **0/10** — MEASURED FAIL on all ten tabs, uniform height
  `[116, 142]`. The finding, verbatim:

  > height: WO ribbon ends at 142px, OO toolbar at 116px

  i.e. +26px of document space per tab — the ribbon row's box model, never a
  ledger row.

## After — the fresh X12-PROBE measurement

- Server main `5fa10f21543935fce65a7338cce2a123a12087a8` (X12-WIRE merged), one
  `gate/oosurface/height-floor.sh` capture into `/tmp/x12-probe`, scored
  per tab by `score-tab.sh`; capture measuredAt
  `2026-12-28T21:07:43.293Z` (`capture-wo.json` capturedAt — strictly after
  the audit's measuredAt; the verdict files carry no timestamp, so the
  capture dir's wo.json is the freshness evidence).
- Provenance: the gate scripts resolve their repo root via `git rev-parse
  --show-toplevel` from the CWD, so the af accept's absolute-path invocation
  (harness worktree as CWD) reaches the pinned server checkout
  (repos.json `wo-server`) through the worktree's `apps` wire — an ignored,
  never-tracked symlink to `/home/weiss/git/World-Office/server/apps`. The
  accept re-captures into `/tmp/x12-probe` and re-vendors the verdicts
  itself; the same gate run verbatim from the server checkout prints the
  identical HEIGHT-FLOOR lines on this HEAD (measured, see below).
- Verdict: **HEIGHT-FLOOR PASS 10/10** — WO ribbon bottom ≤ 122px everywhere
  (the scorer's > 6px tolerance over the 116px OO golden, diff.py:263);
  fresh pairs all [116, 116].
- Per-tab table, generated from the vendored verdicts
  (`census/ledger/ribbon-height/verdict-<tab>.json`):

| tab | verdict | coverage | height [OO, WO] | missing | extra-live |
|-----|---------|----------|-----------------|---------|------------|
| home | PASS | 100.00 | [116, 116] | 0 | 6 |
| ins | PASS | 92.86 | [116, 116] | 1 | 6 |
| draw | PASS | 100.00 | [116, 116] | 0 | 12 |
| layout | PASS | 100.00 | [116, 116] | 0 | 9 |
| links | PASS | 100.00 | [116, 116] | 0 | 7 |
| review | PASS | 92.86 | [116, 116] | 1 | 3 |
| protect | PASS | 100.00 | [116, 116] | 0 | 0 |
| view | PASS | 100.00 | [116, 116] | 0 | 7 |
| plugins | PASS | 100.00 | [116, 116] | 0 | 12 |
| ai | PASS | 100.00 | [116, 116] | 0 | 0 |
- Baselines held against the audit: coverage 100.0 on
  home/draw/layout/links/protect/view/plugins/ai and 92.86 on ins/review
  (floor 92.5); extra-live within the audit ceilings
  (home 6, ins 6, draw 12, layout 9, links 7, review 3, protect 0, view 7,
  plugins 12, ai 0); WO rows never above OO rows per tab.

## Artifacts

- `census/ledger/ribbon-height/verdict-<tab>.json` ×10 — the score-tab.sh
  verdicts, vendored.
- `census/ledger/ribbon-height/capture-wo.json` — the capture's wo.json
  (capturedAt = the freshness evidence).
- `census/ledger/ribbon-height/ribbon-height-results.json` — the audit's
  gates.oosurface shape (campaign, task, measuredAt, serverHead, captureRc,
  passTabs, of, tabs[], floor "10/10 - fresh PASS on the merged dist"),
  emitted by `census/ledger/ribbon-height/emit.py`.
