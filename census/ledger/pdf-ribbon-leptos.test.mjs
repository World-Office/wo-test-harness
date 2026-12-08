#!/usr/bin/env node
/* PDF ribbon census — WO wasm pdf app vs its own editor-common ribbon
 * spec. Task CM-PDF-VISIO. TEST ENTRY POINT.
 *
 * Twin of sheet-ribbon-leptos.test.mjs (same probe module, same contract):
 * drives the PDF app, writes ledger/pdf-ribbon-leptos.json (merged by build.py
 * as pdf.ribbon.leptos), and asserts the honest measurement contract before
 * exiting. The pdf port drives pdf.js over its own file/annotate/view/edit
 * bar, so the census EXPECTS a thin presence score vs the React parity spec —
 * what it must NOT tolerate is a blind run or an undriven one.
 *
 * Env: WO_PDF_DIST (dist dir), WO_E2E_NODE_MODULES (playwright).
 * Run: node census/ledger/pdf-ribbon-leptos.test.mjs
 */
'use strict';

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const probes = require('./ribbon-app-probes.cjs');

const result = await probes.runRibbonCensus('pdf');
/* write the measurement JSON first (even a failing run keeps its artifact —
 * honest measurement), then assert */
let code = probes.finalizeRibbon(result, probes.APPS.pdf.out);

const a = result;
const s = a.summary || {};
try {
  if (!a.gate) throw new Error('no gate — probe did not run (see the JSON gate.checks)');
  if (a.blind) throw new Error(`probe was BLIND — ${JSON.stringify(a.gate.checks.filter((c) => !c.pass))}`);
  if (a.ok !== true) throw new Error(`gate failed: ${JSON.stringify(a.gate.checks.filter((c) => !c.pass))}`);
  if (!(s.specVisible >= 20)) throw new Error(`spec parsed too small: ${s.specVisible} visible controls`);
  if (!(s.present >= 1)) throw new Error('no spec control matched a live control — census is deaf');
  if (!(s.clicked >= 10)) throw new Error(`only ${s.clicked} controls driven — the census must click every live button`);
  if (!(s.ackedOk >= 1)) throw new Error('no control acked ok — dispatch->effect evidence missing');
  if (!a.perTab.length) throw new Error('perTab[] empty — per-spec-tab score missing');
  if (!a.findings.length) throw new Error('findings[] empty — the census must report its measured gaps');
  if (!a.findings.some((f) => ['missing-control', 'extra-live', 'shared-control'].includes(f.kind)))
    throw new Error('findings[] carry no measured findings');
  if (!Array.isArray(a.controls) || a.controls.length !== s.specControls)
    throw new Error('controls[] / summary.specControls disagree');
  /* the written artifact must re-parse and agree with the in-memory run */
  const onDisk = JSON.parse(fs.readFileSync(probes.APPS.pdf.out, 'utf8'));
  if (onDisk.summary.present !== s.present || onDisk.ok !== a.ok)
    throw new Error('artifact on disk disagrees with the run');
  const okAcks = a.controls.filter((c) => c.ackKind === 'ok').length;
  console.log(`pdf-ribbon-leptos: measured ${s.present}/${s.specVisible} spec controls present ` +
    `(${s.presentPct}%), ${s.ackedOk}/${s.clicked} acked ok, ${s.absent} missing, ` +
    `${s.extraLive} extra live, ${okAcks} control rows carry ok evidence`);
  console.log(`pdf-ribbon-leptos: PASS (measurement honest; gaps live in findings[], not hidden)`);
} catch (e) {
  console.error('pdf-ribbon-leptos: FAIL —', e.message);
  code = 1;
}
process.exit(code);
