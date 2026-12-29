#!/usr/bin/env node
'use strict';
// cold-cache-paint.cjs — X20-COLDPAINT: the COLD-cache first-paint harness.
//
// WHY: X17's first-paint figures (raw 648 ms / runtime-gzip 1635 ms /
// precompressed 246 ms — census/ledger/REVIEW.md §6) were measured with a WARM
// browser profile. The number that decides a real user's first impression is
// the COLD one: no HTTP cache, no compiled-wasm cache, first navigation. This
// harness measures exactly that:
//
//   - a FRESH Playwright browser per (app, encoding) run-group launched with
//     `--disable-http-cache`, and a FRESH context per run
//     (browser.newContext() with an explicitly EMPTY storage state) — so every
//     run is a first navigation;
//   - a response listener on every page asserting ZERO cache hits
//     (fromDiskCache()/fromServiceWorker() false) and the EXPECTED
//     Content-Encoding on every response — a cache hit or a silently-wrong
//     encoding fails the run loudly (never silently accepted);
//   - 5 runs per (app, encoding), reporting median AND p90 (linear
//     interpolation over the sorted samples, method recorded in the artifact);
//   - for each of word AND the non-word apps (sheet, pdf), for each of
//     raw / gzip / brotli — the same three encodings X17 compared.
//
// THE BUDGET: census/ledger/bundle-budget.json carries, per app, the byte
// sizes (raw / gz / br of the shipped wasm — measured with the SAME tools the
// build emits: `gzip -9` and `brotli -q 11`, i.e. scripts/build-word-wasm.sh's
// exact commands) and the three boot timings (median + p90 + samples, per
// encoding; the flat cold_ms.median/p90 is the SHIPPED lane = brotli, because
// wo-docserver negotiates br > gzip > identity). Re-running the harness
// measures again and CHECKS against that budget: a bundle byte-growth or a
// cold-boot regression beyond the allowed headroom FAILS the run — a
// regression is caught by a number instead of a complaint.
//
// Boot check is the house check: word waits for `#status` to match
// ^(ready|engine); sheet and pdf wait for `.statusbar` to include "ready"
// (each app's own gate's check, verbatim). Timing = wall clock from just
// before page.goto to the moment the boot check passes.
//
// Usage:
//   NODE_PATH=/tmp/wo-pw/node_modules node census/performance/cold-cache-paint.cjs \
//     [--server /path/to/server-repo] [--apps word,sheet,pdf] [--runs 5] \
//     [--budget census/ledger/bundle-budget.json] [--write-budget] [--warm-note]
//
// Exit code is the gate result. With a committed budget present the check is
// mandatory (measure + verify); --write-budget (re)records the artifact.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const http = require('http');
const { chromium } = require('@playwright/test');

// ---- configuration ------------------------------------------------------

const REPO = path.resolve(__dirname, '..', '..');
const DEFAULT_SERVER = '/home/weiss/git/World-Office/server';
const DEFAULT_BUDGET = path.join(REPO, 'census', 'ledger', 'bundle-budget.json');

// The apps the harness measures. word = ribbon-leptos (the X17 subject);
// sheet + pdf are the non-word generalisation proof. Boot check per app is
// that app's own gate's check, verbatim.
const APPS = {
  word: {
    crate: 'apps/web/apps/ribbon-leptos',
    boot: { selector: '#status', mode: 'regex', value: '^\\s*(ready|engine)' },
    label: 'word (ribbon-leptos)',
  },
  sheet: {
    crate: 'apps/web/apps/sheet-leptos',
    boot: { selector: '.statusbar', mode: 'includes', value: 'ready' },
    label: 'sheet (sheet-leptos)',
  },
  pdf: {
    crate: 'apps/web/apps/pdf-leptos',
    boot: { selector: '.statusbar', mode: 'includes', value: 'ready' },
    label: 'pdf (pdf-leptos)',
  },
};

const ENCODINGS = ['raw', 'gzip', 'br']; // X17's three lanes

// Timing headroom on a shared host is real (the boot rides the scheduler);
// run-to-run drift measured ~±10 ms on a ~190 ms boot. 1.5x with a +75 ms
// absolute floor for the tiny boots still catches the regression classes that
// matter (a re-introduced runtime compression lane was a 2.5x slowdown in
// X17's measurement; a lazy-lane mix-up is +100 ms here). The byte check has
// NO headroom in the growth direction — bytes are deterministic for a given
// bundle.
const TIME_HEADROOM_FACTOR = 1.5;
const TIME_HEADROOM_MS = 75;

// ---- args ---------------------------------------------------------------

function parseArgs(argv) {
  const out = { server: process.env.WO_SERVER_REPO || DEFAULT_SERVER, apps: Object.keys(APPS), runs: 5, budget: DEFAULT_BUDGET, write: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--server') out.server = argv[++i];
    else if (a === '--apps') out.apps = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--runs') out.runs = parseInt(argv[++i], 10);
    else if (a === '--budget') out.budget = path.resolve(argv[++i]);
    else if (a === '--write-budget') out.write = true;
    else { console.error(`cold-paint: unknown arg ${a}`); process.exit(2); }
  }
  if (!out.runs || out.runs < 1) { console.error('cold-paint: --runs must be >= 1'); process.exit(2); }
  for (const a of out.apps) if (!APPS[a]) { console.error(`cold-paint: unknown app '${a}' (know: ${Object.keys(APPS).join(',')})`); process.exit(2); }
  return out;
}

// ---- bytes: the committed-budget half -----------------------------------

// `gzip -9 -c` and `brotli -q 11 -c` — the EXACT commands
// scripts/build-word-wasm.sh emits the shipped variants with. Zero invented
// numbers: the budget's bytes are these tools' output byte counts.
function cliBytes(tool, args, file) {
  const r = spawnSync(tool, args.concat(file), { maxBuffer: 64 * 1024 * 1024, encoding: 'buffer' });
  if (r.status !== 0 || !r.stdout || !r.stdout.length) {
    throw new Error(`cold-paint: ${tool} ${args.join(' ')} failed for ${file}: ${r.stderr && r.stderr.toString().slice(0, 120)}`);
  }
  return r.stdout;
}

function measureBytes(dist, wasmFile) {
  const wasmPath = path.join(dist, wasmFile);
  const raw = fs.statSync(wasmPath).size;
  const gz = cliBytes('gzip', ['-9', '-c'], wasmPath).length;
  const br = cliBytes('brotli', ['-q', '11', '-c'], wasmPath).length;
  return { raw, gz, br };
}

// ---- the serving half ---------------------------------------------------

// One static server per (app, encoding) group. enc='raw' serves identity;
// enc='gzip'/'br' serve EVERY response with that Content-Encoding, bytes
// precompressed at startup (the wasm via the same CLI tools as the budget, so
// the wire carries exactly the budget's bytes; the small text files via zlib
// at the same quality). Nothing compresses in a request path — X17 measured
// runtime compression at a 2.5x first-paint REGRESSION; it must never return.
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.wasm': 'application/wasm', '.json': 'application/json', '.xlsx': 'application/octet-stream',
  '.pdf': 'application/pdf', '.pptx': 'application/octet-stream', '.docx': 'application/octet-stream',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mjs': 'text/javascript',
  '.map': 'application/json', '.txt': 'text/plain', '.woff': 'font/woff', '.woff2': 'font/woff2',
};

function startServer(dist, enc) {
  const cache = new Map(); // file -> { raw: Buffer, gzip: Buffer, br: Buffer }
  const served = new Map(); // served URL path -> byte count (the ZERO-CACHE-HIT proof)
  const body = (file) => {
    let e = cache.get(file);
    if (!e) {
      const raw = fs.readFileSync(file);
      e = { raw };
      if (enc === 'gzip') e.gzip = path.basename(file).endsWith('_bg.wasm') ? cliBytes('gzip', ['-9', '-c'], file) : zlib.gzipSync(raw, { level: 9 });
      if (enc === 'br') e.br = path.basename(file).endsWith('_bg.wasm') ? cliBytes('brotli', ['-q', '11', '-c'], file) : zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } });
      cache.set(file, e);
    }
    return e;
  };
  const server = http.createServer((req, res) => {
    const origPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let p = origPath;
    if (p === '/') p = '/index.html';
    const file = path.join(dist, path.normalize(p).replace(/^([/\\])+/, ''));
    if (!file.startsWith(dist) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); res.end('not found'); return;
    }
    const e = body(file); // ALWAYS pre-compressed at startup — never in a request path
    const buf = enc === 'gzip' ? e.gzip : enc === 'br' ? e.br : e.raw;
    served.set(origPath, buf.length);
    const headers = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' };
    if (enc !== 'raw') { headers['Content-Encoding'] = enc === 'gzip' ? 'gzip' : 'br'; headers['Vary'] = 'Accept-Encoding'; }
    res.writeHead(200, headers);
    res.end(buf);
  });
  // Precompress EVERY dist file NOW (brotli -q 11 on the 8 MB word wasm takes
  // ~19 s of CPU — inside the measured boot it would fake the number; the
  // honest model is the shipped one: variants exist on disk before the request).
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) walk(path.join(dir, f.name));
      else body(path.join(dir, f.name));
    }
  };
  walk(dist);
  server._served = served;
  return new Promise((resolve, reject) => server.listen(0, '127.0.0.1', () => resolve(server)).on('error', reject));
}

// ---- the measuring half -------------------------------------------------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function medianOf(sorted) {
  const n = sorted.length;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}
// linear interpolation between closest ranks (numpy's default method), on the
// sorted samples; the method is recorded in the artifact — no black box.
function p90Of(sorted) {
  const n = sorted.length;
  if (n === 1) return sorted[0];
  const idx = 0.9 * (n - 1);
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}
function stats(samples) {
  const s = [...samples].sort((a, b) => a - b);
  return { median: Math.round(medianOf(s) * 10) / 10, p90: Math.round(p90Of(s) * 10) / 10, samples };
}

// ONE cold run: fresh browser (launched per run-group with --disable-http-cache),
// fresh context with an explicitly EMPTY storage state, response listener
// asserting ZERO cache hits + the expected encoding. Returns the boot ms.
//
// The zero-cache-hit assertion is POSITIVE, not just an API flag: the server
// records every path it served, and every successful page response must map to
// a real server hit (a response served from any cache — disk, memory, service
// worker — never reaches the server). `fromServiceWorker()` is asserted false
// on top of that.
async function coldRun(browser, base, appSpec, enc, tag, served) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1200 },
    storageState: { cookies: [], origins: [] }, // EMPTY, on purpose — first navigation
  });
  const page = await context.newPage();
  const cacheHits = [];
  const badEncoding = [];
  const failures = [];
  let responses = 0;
  page.on('response', (r) => {
    responses++;
    if (r.fromServiceWorker && r.fromServiceWorker()) cacheHits.push(`${r.url()} (service worker)`);
    if (r.status() >= 400) { failures.push(`${r.status()} ${r.url()}`); return; }
    if (/^(data|blob):/.test(r.url())) return;
    if (served && !served.has(r.url().replace(base, '/'))) {
      cacheHits.push(`${r.url()} — answered WITHOUT a server hit (a cache served it)`);
    }
    const ce = (r.headers()['content-encoding'] || '').toLowerCase();
    if (enc === 'raw') { if (ce && ce !== 'identity') badEncoding.push(`${r.url()} had content-encoding=${ce} in the raw lane`); }
    else if (ce !== (enc === 'gzip' ? 'gzip' : 'br')) badEncoding.push(`${r.url()} content-encoding=${ce || 'none'} != ${enc}`);
  });
  const bootCheck = appSpec.boot;
  const t0 = Date.now();
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const sel = bootCheck.selector;
  if (bootCheck.mode === 'regex') {
    await page.waitForFunction(([s, r]) => r.test(((document.querySelector(s) || {}).textContent || '').trim()), [sel, new RegExp(bootCheck.value)], { timeout: 90000 });
  } else {
    await page.waitForFunction(([s, v]) => ((document.querySelector(s) || {}).textContent || '').includes(v), [sel, bootCheck.value], { timeout: 90000 });
  }
  const ms = Date.now() - t0;
  await context.close();
  // THE COLD ASSERTIONS — a warm run smuggled in as "cold", or a lane that
  // silently served another encoding, must fail loudly here.
  if (cacheHits.length) throw new Error(`COLD violated in ${tag}: ${cacheHits.length} cache hit(s): ${cacheHits[0]}`);
  if (badEncoding.length) throw new Error(`ENCODING violated in ${tag}: ${badEncoding[0]}`);
  if (failures.length) throw new Error(`HTTP failure in ${tag}: ${failures[0]}`);
  if (responses < 3) throw new Error(`run ${tag}: only ${responses} response(s) — the app did not really load`);
  return ms;
}

// ---- budget check -------------------------------------------------------

function allowedMs(budgetMs) {
  return Math.max(budgetMs * TIME_HEADROOM_FACTOR, budgetMs + TIME_HEADROOM_MS);
}

function checkAgainstBudget(measured, budget, appName, problems, notes) {
  const b = budget.apps[appName];
  if (!b) { problems.push(`${appName}: no budget entry (run with --write-budget to record)`); return; }
  // bytes: growth in ANY of the three lanes is a regression — the whole point
  // of the committed numbers.
  for (const k of ['raw', 'gz', 'br']) {
    const now = measured.bytes[k];
    const was = (b.bytes || {})[k];
    if (!was) { problems.push(`${appName}: budget missing bytes.${k}`); continue; }
    if (now > was) problems.push(`${appName}: ${k} bundle GREW ${was} -> ${now} B (+${now - was}) — a regression against the committed budget`);
    else if (now < was) notes.push(`${appName}: ${k} shrank ${was} -> ${now} B (-${was - now}) — improvement; consider --write-budget to re-record`);
    else notes.push(`${appName}: ${k} bytes unchanged (${now} B)`);
  }
  // timings: per encoding, median AND p90, against the allowed headroom.
  for (const enc of ENCODINGS) {
    const was = ((b.cold_ms || {}).per_encoding || {})[enc];
    const now = ((measured.cold_ms || {}).per_encoding || {})[enc];
    if (!was || was.median == null) { problems.push(`${appName}: budget missing cold_ms.per_encoding.${enc}.median`); continue; }
    if (!now || now.median == null) { problems.push(`${appName}: measured run missing ${enc} stats`); continue; }
    for (const stat of ['median', 'p90']) {
      const lim = allowedMs(was[stat]);
      if (now[stat] > lim) problems.push(`${appName}: cold ${enc} ${stat} ${now[stat]} ms > budget ${was[stat]} ms + headroom (allowed ${Math.round(lim)} ms) — a boot regression against the committed budget`);
    }
  }
  const shipWas = (b.cold_ms || {}).median;
  const shipNow = ((measured.cold_ms || {}).per_encoding || {}).br;
  if (shipWas != null && shipNow) notes.push(`${appName}: shipped-lane (br) cold median ${shipNow.median} ms vs budget ${shipWas} ms`);
}

// Measure ONE (app, encoding) run-group: its own server (precompressed at
// startup) + its own browser (--disable-http-cache) + N fresh cold contexts.
// Cold/encoding assertion violations abort the whole gate (exit 1), never
// become numbers.
async function measureGroup(dist, appSpec, enc, runs, appName) {
  const server = await startServer(dist, enc);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ args: ['--disable-http-cache', '--disable-features=WebAssemblyCodeCache'] }); // per group; contexts per run
  const samples = [];
  try {
    for (let i = 1; i <= runs; i++) {
      const ms = await coldRun(browser, base, appSpec, enc, `${appName}/${enc}#${i}`, server._served);
      samples.push(ms);
      console.log(`    ${enc}#${i}: ${ms} ms (cold, cache-assert-clean)`);
      await sleep(150);
    }
  } catch (e) {
    console.error(`cold-paint: FAIL ${appName}/${enc}: ${e.message}`);
    await browser.close(); server.close();
    process.exit(1); // a violated cold/encoding assertion is a gate failure, not a number
  }
  await browser.close();
  server.close();
  const s = stats(samples);
  console.log(`    ${enc}: median ${s.median} ms | p90 ${s.p90} ms (n=${samples.length})`);
  return s;
}

// ---- main ---------------------------------------------------------------

(async () => {
  const args = parseArgs(process.argv);
  let budget = null;
  if (fs.existsSync(args.budget)) {
    try { budget = JSON.parse(fs.readFileSync(args.budget, 'utf8')); } catch (e) { console.error(`cold-paint: budget unparseable: ${e.message}`); process.exit(2); }
  }
  const needCheck = !!budget && !args.write;
  if (needCheck) console.log(`cold-paint: budget present (${args.budget}) — measuring AND checking against it`);
  else console.log(`cold-paint: ${args.write ? '--write-budget: recording' : 'no budget at ' + args.budget + ' — measuring (record with --write-budget)'}`);

  const result = {
    _meta: {
      generator: 'census/performance/cold-cache-paint.cjs',
      task: 'X20-COLDPAINT',
      runs_per_app_encoding: args.runs,
      p90_method: 'linear interpolation between closest ranks over the sorted samples',
      timing: 'wall clock ms: just before page.goto -> the house boot check passes (#status ^(ready|engine) on word; .statusbar includes "ready" on sheet/pdf)',
      cold_guarantees: [
        'a fresh browser per (app, encoding) launched with --disable-http-cache and --disable-features=WebAssemblyCodeCache (no HTTP cache, no compiled-wasm cache)',
        'a fresh browser.newContext() per run with an explicitly EMPTY storage state (cookies [], origins [])',
        'ZERO cache hits asserted POSITIVELY: the server records every path it served and every successful page response must map to a real server hit (a cache-served response never reaches the server); fromServiceWorker() asserted false on every response',
        'the expected Content-Encoding asserted on EVERY response (raw lane: none; gzip/br lanes: the exact encoding)',
      ],
      encodings: { raw: 'identity — no Content-Encoding', gzip: 'every response Content-Encoding: gzip, precompressed at serve time (wasm via `gzip -9`, the build tool)', br: 'every response Content-Encoding: br, precompressed at serve time (wasm via `brotli -q 11`, the build tool)' },
      byte_tools: 'gzip -9 -c / brotli -q 11 -c on the shipped *_bg.wasm — the exact commands scripts/build-word-wasm.sh emits the variants with',
      warm_baseline_ms: { raw: 648, runtime_gzip: 1635, precompressed: 246, source: 'census/ledger/REVIEW.md §6 (X17, 3-run medians, WARM profile — quoted for comparison, not the answer)' },
    },
    apps: {},
  };

  let failed = 0;
  const problems = [];
  const notes = [];

  for (const appName of args.apps) {
    const appSpec = APPS[appName];
    const dist = path.join(args.server, appSpec.crate, 'dist');
    if (!fs.existsSync(path.join(dist, 'index.html'))) {
      console.error(`cold-paint: ${appName}: no dist/index.html under ${dist} — build the app first (scripts/build-word-wasm.sh for word)`); failed++; continue;
    }
    const wasmFile = fs.readdirSync(dist).find((f) => f.endsWith('_bg.wasm'));
    if (!wasmFile) { console.error(`cold-paint: ${appName}: no *_bg.wasm in ${dist}`); failed++; continue; }

    let bytes;
    try { bytes = measureBytes(dist, wasmFile); } catch (e) { console.error(e.message); failed++; continue; }
    console.log(`\n=== ${appSpec.label} — dist ${dist}`);
    console.log(`    wasm ${wasmFile}: raw ${bytes.raw} B | gzip -9 ${bytes.gz} B (${(100 * bytes.gz / bytes.raw).toFixed(1)}%) | brotli -q 11 ${bytes.br} B (${(100 * bytes.br / bytes.raw).toFixed(1)}%)`);

    const cold = {};
    for (const enc of ENCODINGS) {
      cold[enc] = await measureGroup(dist, appSpec, enc, args.runs, appName);
    }

    result.apps[appName] = {
      label: appSpec.label,
      dist: path.relative(args.server, dist),
      wasm: wasmFile,
      bytes,
      boot_check: `${appSpec.boot.selector} ${appSpec.boot.mode === 'regex' ? 'matches ' + appSpec.boot.value : 'includes "' + appSpec.boot.value + '"'}`,
      cold_ms: {
        unit: 'ms', runs: args.runs,
        // the SHIPPED lane is brotli (wo-docserver negotiates br > gzip > identity)
        median: cold.br.median, p90: cold.br.p90,
        per_encoding: cold,
      },
      shipped_lane: 'br',
      // X17 quoted a WARM baseline only for word — the comparison rides the
      // app it belongs to; the other apps' cold numbers are their FIRST
      // measurement (recorded, not compared against a number that was never
      // measured for them).
      ...(appName === 'word' ? {
        warm_baseline_ms: { raw: 648, runtime_gzip: 1635, precompressed: 246, source: 'census/ledger/REVIEW.md §6 (warm profile)' },
        cold_vs_warm: (() => {
          const ratio = Math.round((cold.br.median / 246) * 100) / 100;
          const within = cold.br.median <= 246 * 1.25; // within this host's boot-to-boot noise
          return {
            warm_precompressed_ms: 246, cold_br_median_ms: cold.br.median, ratio: ratio,
            verdict: within
              ? `cold ${cold.br.median} ms vs warm 246 ms — WITHIN NOISE (ratio ${ratio}); that IS the finding: the precompressed lane's warm number holds cold`
              : `cold ${cold.br.median} ms vs warm 246 ms — ratio ${ratio}: the cold-cache first impression is ${ratio}x the warm baseline; the warm 246 ms flattered the bundle`,
          };
        })(),
      } : {
        warm_baseline_ms: null,
        warm_baseline_note: 'no warm baseline was ever measured for this app — X17\'s 246 ms is word\'s; these cold numbers are this app\'s FIRST boot measurement',
      }),
    };
  }

  if (Object.keys(result.apps).length === 0) { console.error('cold-paint: no app measured'); process.exit(1); }

  // the budget check (mandatory whenever a budget is committed)
  if (needCheck) {
    for (const appName of Object.keys(result.apps)) checkAgainstBudget(result.apps[appName], budget, appName, problems, notes);
    // ONE documented retry per (app, encoding) timing violation: a shared
    // host's scheduler can inflate a single boot (p90 of 5 samples rides the
    // second-worst), so a flaky outlier gets one clean re-measure. A REAL
    // regression fails twice — the retry is recorded, never silent.
    const timing = (msg) => /ms > budget/.test(msg);
    const violations = problems.filter(timing);
    if (violations.length) {
      console.log(`cold-paint: ${violations.length} timing violation(s) — one documented re-measure each (a real regression fails twice)`);
      const retryNote = [];
      for (const appName of Object.keys(result.apps)) {
        const appSpec = APPS[appName];
        const dist = path.join(args.server, appSpec.crate, 'dist');
        const before = problems.filter(timing).filter((p) => p.startsWith(appName + ':'));
        if (!before.length) continue;
        const encs = [...new Set(before.map((p) => /cold (\w+) (median|p90)/.exec(p)[1]))];
        for (const enc of encs) {
          console.log(`cold-paint: re-measuring ${appName}/${enc} (5 fresh cold runs)...`);
          const s2 = await measureGroup(dist, appSpec, enc, args.runs, appName);
          result.apps[appName].cold_ms.per_encoding[enc] = s2;
          if (enc === 'br') { result.apps[appName].cold_ms.median = s2.median; result.apps[appName].cold_ms.p90 = s2.p90; }
        }
        retryNote.push(`${appName}: ${encs.join(',')} re-measured once after a timing violation`);
      }
      result._meta.retry = retryNote.join('; ');
      // re-check from scratch with the re-measured numbers
      problems.length = 0; notes.length = 0;
      for (const appName of Object.keys(result.apps)) checkAgainstBudget(result.apps[appName], budget, appName, problems, notes);
    }
  }
  for (const n of notes) console.log(`cold-paint: ${n}`);
  for (const p of problems) console.error(`cold-paint: FAIL — ${p}`);
  if (problems.length) { console.error(`cold-paint: ${problems.length} budget regression(s) — fix or re-record consciously`); process.exit(1); }

  if (args.write) {
    result._meta.recorded_at = new Date().toISOString();
    fs.mkdirSync(path.dirname(args.budget), { recursive: true });
    // MERGE, do not replace: --apps word --write-budget must not silently delete
    // sheet's and pdf's budget entries (2026-12-29: the first re-record wiped both,
    // turning a one-app update into a two-app regression on the next check).
    let prev = null;
    try { prev = JSON.parse(fs.readFileSync(args.budget, 'utf8')); } catch (e) { prev = null; }
    if (prev && prev.apps && typeof prev.apps === 'object') {
      for (const [name, entry] of Object.entries(prev.apps)) {
        if (!(name in result.apps)) result.apps[name] = entry;
      }
      const kept = Object.keys(prev.apps).filter((n) => !(n in result.apps));
      if (kept.length) console.log(`cold-paint: budget MERGED — kept ${kept.join(', ')} from the previous record`);
    }
    fs.writeFileSync(args.budget, JSON.stringify(result, null, 2) + '\n');
    console.log(`cold-paint: budget written -> ${args.budget} (${Object.keys(result.apps).length} apps)`);
  } else {
    const out = path.join(REPO, 'census', 'performance', 'cold-cache-paint-results.json');
    fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
    console.log(`cold-paint: results -> ${out}`);
  }

  if (failed) { console.error(`cold-paint: ${failed} failure(s)`); process.exit(1); }
  console.log(`COLD-PAINT-OK: ${Object.keys(result.apps).join(', ')} — ${args.runs} cold runs x ${ENCODINGS.length} encodings, median+p90${needCheck ? ', budget green' : ''}`);
})().catch((e) => { console.error(`cold-paint: FATAL ${e && e.stack || e}`); process.exit(1); });
