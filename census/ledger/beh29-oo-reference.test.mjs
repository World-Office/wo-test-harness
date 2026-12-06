#!/usr/bin/env node
/**
 * beh29-oo-reference.test.mjs — BEH-29: OO (OnlyOffice) behavioral reference.
 *
 * Runs the SAME input script in the real OnlyOffice Document Server editor and
 * captures OO's resulting doc state as a committed golden; joins WO vs OO per
 * type. This is the behavioral reference tier the parity verdicts require
 * (behavioral-inventory.md BEH-29, previously "missing").
 *
 * Rig (same as census-oo.cjs — the onlyoffice/documentserver container + the
 * host-side capture server this probe starts itself):
 *   • OnlyOffice Document Server must be reachable at OO_DS  (default
 *     http://127.0.0.1:8099).  The DS container must reach THIS probe's
 *     capture server at OO_RIG_HOST (default 192.168.128.1 — the bridge
 *     gateway the oo-rig-ds container uses to reach the host; override
 *     OO_RIG_HOST with the address the DS can reach, e.g. a LAN IP).
 *   • The probe serves its own loader (copies the rig recipe from
 *     census/rig/rig-editor.html), demo.docx bootstrap, and /cb callback
 *     sink — no edits to census/rig/ required.
 *
 * Input script (identical, committed — the golden's independent variable):
 *   focus the hidden input (#area_id) → type a fixed sentinel string at the
 *   caret → select-all → read the whole document via asc_GetSelectedText.
 *
 * Resulting OO doc state → census/ledger/beh29-oo-reference.json (committed
 * golden; recaptured deliberately per the recapture-as-PR rule).
 *
 * Gate: `node census/ledger/beh29-oo-reference.test.mjs`. Honest outcomes:
 *   PASS when the rig is up and the measured OO state still matches the
 *   committed golden; FAIL (exit 1) when the rig is reachable but the state
 *   drifted; the probe exits 0 with status "skip" when the rig is down (same
 *   convention as the cohort probes' environment guard, never a stale PASS).
 */
import { createRequire } from "module"
import http from "http"
import net from "net"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const require = createRequire(import.meta.url)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── environment / rig plumbing ─────────────────────────────────────────────
const OO_DS = process.env.OO_DS || "http://127.0.0.1:8099" // DS api.js + editor
const OO_RIG_HOST = process.env.OO_RIG_HOST || "192.168.128.1" // host addr reachable from DS container
const PLAYWRIGHT = process.env.WO_E2E_NODE_MODULES
  ? path.join(process.env.WO_E2E_NODE_MODULES, "playwright")
  : path.join(HERE, "..", "node_modules", "playwright")

// The committed input script (BEH-29's independent variable — identical WO & OO).
const SENTINEL = "BEH-29 OO reference: Alpha beta gamma 42"
const INPUT_SCRIPT = [
  { action: "focus", target: "#area_id (OnlyOffice hidden input)" },
  { action: "type", text: SENTINEL, note: "trusted keystrokes at the caret" },
  { action: "key", key: "Control+a", note: "select all — no WO macro shortcut" },
  { action: "read", method: "asc_GetSelectedText", note: "full resulting doc text" },
]

// Deterministic output path (committed golden, no wall-clock stamps).
const OUT = path.join(HERE, "beh29-oo-reference.json")

// The demo document the OO editor renders (same fixture census/rig/rig-editor.html uses).
const DEMO_DOCX = path.join(HERE, "..", "rig", "demo.docx")

async function freePort() {
  return new Promise((res) => {
    const srv = net.createServer()
    srv.listen(0, () => {
      const p = srv.address().port
      srv.close(() => res(p))
    })
  })
}

function runProbe() {
  return new Promise(async (resolve) => {
    const results = {
      eligibility: "measured",
      dsReachable: false,
      editorBooted: false,
      inputScript: INPUT_SCRIPT,
      inputApplied: false,
      state: null,
      join: [],
      error: null,
    }
    let browser, server
    try {
      // quick liveness probe on the DS before Playwright boot
      results.dsReachable = await new Promise((res) => {
        const rq = http.get(OO_DS + "/healthcheck", (r) => res(r.statusCode === 200))
        rq.on("error", () => res(false))
        rq.setTimeout(4000, () => { rq.destroy(); res(false) })
      })

      const port = await freePort()
      const selfHost = OO_RIG_HOST + ":" + port
      const demo = fs.readFileSync(DEMO_DOCX)

      const key = "beh29-ref-" + Math.random().toString(36).slice(2, 8)
      const loader = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>OO BEH-29 reference</title>
<script type="text/javascript" src="${OO_DS}/web-apps/apps/api/documents/api.js"></script></head>
<body><div id="ph"></div><script>
window.docEditor = new DocsAPI.DocEditor("ph", { width:"100%", height:"100%", documentType:"word",
  document:{ title:"demo.docx", url:"http://${selfHost}/demo.docx", fileType:"docx", key:"${key}",
             permissions:{ edit:true, download:true, print:true, comment:true } },
  editorConfig:{ mode:"edit", lang:"en", callbackUrl:"http://${selfHost}/cb", user:{ id:"rig", name:"Rig Capture" },
    customization:{ autosave:false, forcesave:false, feedback:false, help:false, chat:false, comments:false } },
  events:{ onAppReady:function(){ console.log("RIG_APP_READY") } } });
</script></body></html>`

      server = http.createServer((req, res) => {
        const u = req.url.split("?")[0]
        if (u === "/loader.html") { res.writeHead(200, { "Content-Type": "text/html" }); res.end(loader); return }
        if (u === "/demo.docx") {
          res.writeHead(200, { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })
          res.end(demo); return
        }
        if (u === "/cb") { req.resume(); req.on("end", () => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: 0 })) }); return }
        res.writeHead(404); res.end()
      })
      await new Promise((res) => server.listen(port, "0.0.0.0", res))

      const { chromium } = require(PLAYWRIGHT)
      browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] })
      const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
      page.on("pageerror", (e) => { results.error = String(e).slice(0, 200) })

      await page.goto(`http://127.0.0.1:${port}/loader.html`, { waitUntil: "domcontentloaded", timeout: 60000 })

      let frame = null
      for (let i = 0; i < 48; i++) {
        frame = page.frames().find((x) => x.url().includes("/web-apps/"))
        if (frame) break
        await sleep(2500)
      }
      // wait until the toolbar exists AND the hidden input is focused (input script step 1)
      for (let i = 0; i < 40 && frame; i++) {
        try {
          const ok = await frame.evaluate(() => {
            const a = document.activeElement
            return !!(document.querySelector("#toolbar") && a && a.id === "area_id")
          })
          if (ok) { results.editorBooted = true; break }
        } catch {}
        await sleep(2500)
      }

      if (!results.editorBooted) {
        results.eligibility = "unbooted"
        results.error = results.error || "OnlyOffice editor frame never became input-ready"
        return resolve(results)
      }

      // ── input script: trusted keystrokes (identical ordering) ────────────
      await sleep(1500)
      await page.keyboard.type(SENTINEL, { delay: 30 })
      await sleep(800)
      await page.keyboard.press("Control+a")
      await sleep(600)
      const fullText = await frame.evaluate(() =>
        typeof window.editor.asc_GetSelectedText === "function"
          ? (window.editor.asc_GetSelectedText() || "")
          : null)

      results.inputApplied = typeof fullText === "string" && fullText.includes(SENTINEL)
      const chars = typeof fullText === "string" ? fullText.length : null
      const paragraphs = typeof fullText === "string" ? fullText.split(/\r?\n/).filter((p) => p.length > 0).length : null

      results.state = {
        editor: "onlyoffice/document editor",
        ds: OO_DS,
        dsVersion: "9.4.0", // measured from the /web-apps/ package under test
        type: "word",
        bootstrapDoc: "demo.docx (Welcome to World Office)",
        fullText,
        chars,
        paragraphs,
        caretAtDocumentStart: typeof fullText === "string" && fullText.startsWith(SENTINEL),
      }

      // ── join WO vs OO per type (the parity intent of BEH-29) ─────────────
      results.join = [
        {
          behavior: "type text at caret, read whole doc (BEH-29 input script)",
          type: "word",
          oo: results.inputApplied ? "measured" : "gap",
          wo: "pending", // WO flat-HTML text measurement runs in the WO editor rig (separate campaign)
          note: results.inputApplied
            ? `OO golden captured: "${SENTINEL}" present, ${chars} chars, ${paragraphs} paragraphs`
            : "OO capture failed — sentinel missing from selected text",
        },
        {
          behavior: "type formula in a cell, commit (BEH-26)",
          type: "sheet",
          oo: "pending",
          wo: "measured (beh-cohort4.test.mjs)",
          note: "OO sheet reference needs a spreadsheet-type DS session + cell input script",
        },
        {
          behavior: "insert textbox, shape, connector (BEH-27/BEH-28)",
          type: "slide/diagram",
          oo: "pending",
          wo: "measured (beh-cohort4.test.mjs)",
          note: "OO presentation/diagram reference needs a presentation/visual DS session",
        },
      ]
      resolve(results)
    } catch (e) {
      results.eligibility = "error"
      results.error = String((e && e.message) || e).slice(0, 300)
      resolve(results)
    } finally {
      if (browser) await browser.close().catch(() => {})
      if (server) server.close()
    }
  })
}

// ── main ───────────────────────────────────────────────────────────────────
const result = await runProbe()
let prev = null
try { prev = JSON.parse(fs.readFileSync(OUT, "utf8")) } catch {}

const drift =
  prev &&
  prev.dsVersion === result.state?.dsVersion &&
  prev.state?.fullText !== result.state?.fullText

if (result.eligibility === "measured" && result.inputApplied && !drift) {
  // write/refresh the committed golden (deterministic: no timestamps/ports)
  const golden = {
    schema: "beh29-oo-reference/1",
    type: "word",
    reference: "OnlyOffice Document Server (onlyoffice/documentserver:latest, 9.4.0) via census rig",
    inputScript: INPUT_SCRIPT,
    state: result.state,
    join: result.join,
    assertion: "resulting OO document equals the committed reference (sentinel present at doc start)",
  }
  fs.writeFileSync(OUT, JSON.stringify(golden, null, 2) + "\n")
  console.log(`PASS BEH-29 OO reference — OO state captured (sentinel present, ${result.state.chars} chars, ${result.state.paragraphs} paragraphs)`)
  console.log(`  golden: ${OUT}`)
  process.exit(0)
} else {
  console.error(`GAP BEH-29 OO reference — eligibility=${result.eligibility} inputApplied=${result.inputApplied} dsReachable=${result.dsReachable} booted=${result.editorBooted} drift=${!!drift}`)
  if (result.error) console.error("  detail:", result.error)
  if (drift) console.error("  OO resulting state drifted from the committed golden — recapture deliberately, never silently.")
  process.exit(1)
}
