#!/usr/bin/env node
/* L4 CONFORMANCE probe — WO slide (presentation) editor vs the committed production
 * (React) reference. Task L4-NONDOCX-CONFORMANCE (M1). TEST ENTRY POINT.
 *
 * The probe implementation lives in census/ledger/l4-slide-probes.cjs
 * (the M1 probe-file contract: a .cjs per app whose filename carries 'l4' +
 * the app name; directly runnable, full method header there). This entry
 * drives it, then ASSERTS on the measured artifact before exiting — the
 * assertions below are the census/ledger gate: they re-check the honest
 * measurement contract (mounted app, paired fields probed, dispatch->effect
 * apply evidence, findings that report the gaps) against the run's own
 * results, so a probe that silently measured nothing fails here.
 *
 * Output: ledger/slide-l4-conformance.json (merged into the ledger by
 * build.py as the nondocx.slide.l4 row).
 *
 * Env: WO_SLIDE_DIST (dist dir), WO_E2E_NODE_MODULES (playwright).
 * Run: node census/ledger/slide-l4-conformance.test.mjs
 */
'use strict';

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const probes = require('./l4-slide-probes.cjs');

const result = await probes.runSlideL4Probe();
/* write the measurement JSON first (even a failing run keeps its artifact —
 * honest measurement), then assert */
let code = probes.finalizeSlideL4(result, probes.OUT_JSON);

const a = result.artifact;
try {
  if (!a) throw new Error('probe was BLIND — no artifact measured (see the JSON gate.checks)');
  if (a.ok !== true)
    throw new Error(`gate failed: ${JSON.stringify(a.gate.checks.filter((c) => !c.pass))}`);
  const s = a.summary;
  if (!(s.mappedFields >= 10)) throw new Error(`only ${s.mappedFields} paired fields probed`);
  if (!(s.present >= 0.5 * s.mappedFields))
    throw new Error(`presence ${s.present}/${s.mappedFields} below the honest gate`);
  if (!(s.applied >= 1)) throw new Error('no field apply was verified (dispatch -> observable effect)');
  if (a.fields.length !== s.mappedFields) throw new Error('fields[] / summary.mappedFields disagree');
  if (!a.gate.checks.every((c) => c.pass)) throw new Error('gate.checks carry failures');
  if (!a.findings.length) throw new Error('findings[] empty — the probe must report its measured gaps');
  if (!a.findings.some((f) => f.kind === 'missing-tabs'))
    throw new Error('the declared Transitions/Animation gap is not reported');
  if (a.summary.textSurface.present !== true)
    throw new Error('slide text surface (.text-panel) not measured');
  /* the written artifact must re-parse and agree with the in-memory run */
  const onDisk = JSON.parse(fs.readFileSync(probes.OUT_JSON, 'utf8'));
  if (onDisk.ok !== true || onDisk.summary.present !== s.present
      || onDisk.summary.applied !== s.applied) {
    throw new Error('measurement JSON on disk does not match the run');
  }
} catch (e) {
  process.stderr.write(`slide-l4-conformance: ASSERT ${e.message}\n`);
  code = 1;
}
process.exit(code);
