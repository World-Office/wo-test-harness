# OO-SOURCE — OnlyOffice reference knowledge (how we compare)

The OnlyOffice **reference** for all parity claims. This file captures how to
get the reference and the semantics of comparing against it.

## Where the OO source lives (authoritative, no GitHub clone)

The ONLYOFFICE source ships inside the documentserver container:

```
/var/www/onlyoffice/documentserver/web-apps/apps        # ~822 MB
  documenteditor/main/app                               # the editor JS: app.js + app.js.gz twins
```

Plain `.js` files + `.gz` twins sit side by side — use the plain ones for
digging, never decompressed-snippets-from-nowhere. Prefer the running rig for
behavioral questions, the source tree for structural/label questions:
- **Behavioral (what does OO do?)** → drive the live rig (below).
- **Structural (what labels/rows/groups/order?)** → dig `web-apps/apps` in the
  container; that is the ground truth for `layout-diff.py` rows/groups.

## The OO rig (live reference editor)

```
sudo docker run -d --name oo-rig -p 8199:80 \
  --add-host=host.docker.internal:host-gateway \
  -e JWT_ENABLED=false onlyoffice/documentserver:latest
RIG_BIND=0.0.0.0 DS_URL=http://127.0.0.1:8199 /usr/bin/python3 census/rig/rig-server.py 8735
```

- JWT **must** be disabled (`JWT_ENABLED=false`) or the DS injects `checkJwt`
  failures that poison every probe.
- Windows/compat gotcha: the DS refuses some **bind mounts** on Linux with
  `EBUSY` and silently desyncs the instance — keep the container stateless.
- rig-server binds loopback by default; set `RIG_BIND=0.0.0.0` + firewall rules
  if remote probes need it.

## Goldens

- OO golden DOM/canvas captures: `census/capture-oo-goldens.py` +
  `census/chrome-oo.cjs` family. WO side: `census/census-wo*.cjs`.
- OO canvas surface is 1327×694 vs WO 1440×794 — geometry comparisons must
  normalize or compare same-origin subsets (this bit us; don't re-derive it).
- Root structure divergence: OO `body[application]` main shell vs WO
  `aside[Comments]` — DOM-shape equivalence is not assumed, only surface
  semantics.

## Layout vs label census (the blind spot)

`layout-diff.py` exists because label-SET census reported 78–100% while the
ribbon *looked* nothing like OnlyOffice. Contract:
- **label-SET census** (`census-react-deep.cjs`/`react-deficit.py`) compares
  normalized *sets* of button labels → says what's present, blind to order.
- **layout census** (`layout-diff.py --tab Home --wo <capture> --oo <capture>`)
  scores rows / groups / left-to-right placement → says whether it *looks*
  like OO. A parity gate is only honest when both legs are green.

History: 2026-11-25, 6 of 9 tabs were layout regressions vs OnlyOffice,
invisible to the contract gate. The wo-oosurface campaign's geometry gates
closed this — a new surface change that moves rows/groups must re-run
`layout-diff.py` per affected tab.
