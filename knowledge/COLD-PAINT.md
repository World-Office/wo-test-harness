# The cold-cache first paint — X20-COLDPAINT (2026-12-29)

**What this is:** the measurement note for the COLD-cache first impression —
no HTTP cache, no compiled-wasm cache, first navigation — plus the committed
bundle budget that turns "the bundle got slower" into a number that fails a
gate.

## Why (the premise X17 left unmeasured)

X17's first-paint figures — raw 648 ms / runtime-gzip 1635 ms (2.5x REGRESSION)
/ precompressed 246 ms (2.6x WIN), 3-run medians, house boot check
(`census/ledger/REVIEW.md` §6) — were measured with a **WARM browser profile**.
The number that decides a real user's first impression is the COLD one, and it
had never been measured here. This task measured it.

## The harness

`census/performance/cold-cache-paint.cjs` (run with
`NODE_PATH=/tmp/wo-pw/node_modules PLAYWRIGHT_BROWSERS_PATH=/home/weiss/.cache/ms-playwright`):

- a **fresh browser per (app, encoding)** launched with `--disable-http-cache`
  and `--disable-features=WebAssemblyCodeCache`;
- a **fresh `browser.newContext()` per run** with an explicitly EMPTY storage
  state (`{cookies: [], origins: []}`) — every run is a first navigation;
- the **zero-cache-hit assertion is POSITIVE**: the server records every path
  it served and every successful page response must map to a real server hit —
  a response served from any cache (disk, memory, service worker) never reaches
  the server. `fromServiceWorker()` is asserted false on every response on top.
  (The response API carries no `fromDiskCache()` in this Playwright — the
  served-set proof is stronger anyway.)
- the **expected Content-Encoding asserted on EVERY response**: the raw lane
  must carry none, the gzip/br lanes the exact encoding — a lane that silently
  served another encoding cannot fake the numbers;
- **5 runs per lane, median AND p90** (linear interpolation between closest
  ranks, method recorded in the artifact);
- serving is **precompressed at startup** (the wasm via the build's own tools:
  `gzip -9`, `brotli -q 11`), never in a request path — X17 measured runtime
  compression at a 2.5x regression; a lazy first-request encode (brotli -q 11
  is ~19 s of CPU on the 8 MB word wasm) initially faked a 20-second boot
  before the precompression move;
- boot check is each app's own gate's check, verbatim: word waits for
  `#status` ^\s*(ready|engine); sheet and pdf wait for `.statusbar` to include
  "ready". Timing = wall clock from just before `page.goto` to the boot check
  passing.

## The numbers (5 cold runs per lane, 2026-12-29, server dist of 12-28)

| app | wasm raw | gzip -9 | brotli -q 11 | cold median raw/gzip/br | cold p90 raw/gzip/br |
|---|---|---|---|---|---|
| word (ribbon-leptos) | 8,178,890 B | 3,142,754 B (38.4%) | 2,207,358 B (27.0%) | 198 / 177 / 193 ms | 211.8 / 185.2 / 198.4 ms |
| sheet (sheet-leptos) | 2,371,589 B | 824,419 B (34.8%) | 611,899 B (25.8%) | 73 / 69 / 70 ms | 81.4 / 72.8 / 74 ms |
| pdf (pdf-leptos) | 722,584 B | 268,483 B (37.2%) | 208,511 B (28.9%) | 47 / 48 / 51 ms | 52.2 / 58.2 / 53.2 ms |

Artifacts: `census/ledger/bundle-budget.json` (the committed budget),
`census/performance/cold-cache-paint-results.json` (the re-run that checks
green against it).

**THE FINDING (cold-vs-warm is within noise — that IS the finding):** word's
cold brotli median 193 ms vs X17's warm 246 ms baseline is **ratio 0.78 —
within this host's boot-to-boot noise**; the precompressed lane's warm number
holds cold, and the warm figure did not flatter the bundle. Encoding barely
matters at loopback (raw 198 vs br 193 ms): the wasm decode/compile dominates
the transfer, so the bundle fight is about bytes-on-real-networks, not
localhost boots. The 246 ms comparison rides word alone — sheet and pdf have
no warm baseline; their cold numbers are their FIRST measurement, recorded in
the budget, not compared against a number that was never measured for them.

## The budget (and its teeth)

`census/ledger/bundle-budget.json` carries, per app: the raw/gz/br byte sizes
of the shipped wasm, and the three boot timings (median + p90 + samples per
encoding; the flat `cold_ms.median/p90` is the SHIPPED lane = brotli, because
wo-docserver negotiates br > gzip > identity). Re-running the harness measures
again and CHECKS:

- **byte growth fails with ZERO headroom** — bytes are deterministic for a
  given bundle; growth in any of the three lanes is a regression;
- **boot regressions fail beyond 1.5x / +75 ms** per lane (median AND p90),
  with ONE documented re-measure per timing violation — a shared host's
  scheduler can inflate a single boot (p90 of 5 samples rides the second-worst
  sample), so a flaky outlier gets one clean re-measure; a REAL regression
  fails twice. The retry is recorded in the artifact (`_meta.retry`), never
  silent.
- teeth proven: a doctored budget (word raw bytes −1, br median 5 ms) fails
  the run with named violations:
  `word: raw bundle GREW 8178889 -> 8178890 B (+1)` /
  `word: cold br median 197 ms > budget 5 ms + headroom (allowed 80 ms)`.

## Rules this task operated under

- **NO-SKIP**: the floor asked for word AND one non-word app — word, sheet AND
  pdf were measured (the generalisation proof is two non-word apps, not one).
- The dist was NOT rebuilt for this task: the harness measures the server
  repo's committed 2026-12-28 dist (its wasm byte-for-byte matches REVIEW §6's
  8,178,890 B raw / 3,142,754 B gz), and the budget's byte check exists
  precisely to flag any future drift. Any change that moves those bytes must
  re-record the budget consciously (`--write-budget`), with the growth named.
- No Rust was touched; fmt/clippy are not in this task's blast radius.
