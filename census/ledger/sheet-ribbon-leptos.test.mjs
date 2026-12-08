#!/usr/bin/env node
/* SHEET ribbon census — WO wasm sheet app vs its own editor-common ribbon
 * spec. Task CM-SHEET-PRES. TEST ENTRY POINT.
 *
 * The probe implementation lives in census/ledger/ribbon-app-probes.cjs
 * (shared by both non-docx apps; full method header there). This entry drives
 * it for the SHEET app, then ASSERTS on the measured artifact before exiting —
 * the assertions re-check the honest measurement contract (mounted app, spec
 * parsed, controls driven, per-tab score, findings that report the gaps)
 * against the run's own results, so a probe that silently measured nothing
 * fails here.
 *
 * Output: ledger/sheet-ribbon-leptos.json (merged into the ledger by build.py
 * as the app-scoped row sheet.ribbon.leptos; coverage-check.py reconciles the
 * pair).
 *
 * Env: WO_SHEET_DIST (dist dir), WO_E2E_NODE_MODULES (playwright).
 * Run: node census/ledger/sheet-ribbon-leptos.test.mjs
 */
'use strict';

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const probes = require('./ribbon-app-probes.cjs');

const result = await probes.runRibbonCensus('sheet');
/* write the measurement JSON first (even a failing run keeps its artifact —
 * honest measurement), then assert */
let code = probes.finalizeRibbon(result, probes.APPS.sheet.out);

const a = result;
const s = a.summary || {};
try {
  if (!a.gate) throw new Error('no gate — probe did not run (see the JSON gate.checks)');
  if (a.blind) throw new Error(`probe was BLIND — ${JSON.stringify(a.gate.checks.filter((c) => !c.pass))}`);
  if (a.ok !== true) throw new Error(`gate failed: ${JSON.stringify(a.gate.checks.filter((c) => !c.pass))}`);
  if (!(s.specVisible >= 20)) throw new Error(`spec parsed too small: ${s.specVisible} visible controls`);
  if (!(s.present >= 1)) throw new Error('no spec control matched a live control — census is deaf');
  if (!(s.clicked >= 20)) throw new Error(`only ${s.clicked} controls driven — the census must click every live button`);
  if (!(s.ackedOk >= 1)) throw new Error('no control acked ok — dispatch->effect evidence missing');
  if (!a.perTab.length) throw new Error('perTab[] empty — per-spec-tab score missing');
  if (!a.findings.length) throw new Error('findings[] empty — the census must report its measured gaps');
  if (!a.findings.some((f) => ['missing-control', 'extra-live', 'shared-control'].includes(f.kind)))
    throw new Error('findings[] carry no measured findings');
  if (!Array.isArray(a.controls) || a.controls.length !== s.specControls)
    throw new Error('controls[] / summary.specControls disagree');
  /* the written artifact must re-parse and agree with the in-memory run */
  const onDisk = JSON.parse(fs.readFileSync(probes.APPS.sheet.out, 'utf8'));
  if (onDisk.summary.present !== s.present || onDisk.ok !== a.ok)
    throw new Error('artifact on disk disagrees with the run');
  const okAcks = a.controls.filter((c) => c.ackKind === 'ok').length;
  console.log(`sheet-ribbon-leptos: measured ${s.present}/${s.specVisible} spec controls present ` +
    `(${s.presentPct}%), ${s.ackedOk}/${s.clicked} acked ok, ${s.absent} missing, ` +
    `${s.extraLive} extra live, ${okAcks} control rows carry ok evidence`);
  console.log(`sheet-ribbon-leptos: PASS (measurement honest; gaps live in findings[], not hidden)`);
} catch (e) {
  console.error('sheet-ribbon-leptos: FAIL —', e.message);
  code = 1;
}
process.exit(code);
