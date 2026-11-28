#!/usr/bin/env bash
# Path-scoped queries on the cgc graph (Neo4j). cgc's own find/callers/dead-code ignore a path
# argument and the graph also holds the ONLYOFFICE upstream source (97% of it), so an unscoped
# query drowns in Euro-Office results. These queries are pinned to World-Office code.
#
#   codegraph.sh fns   [substr]     functions per file, in the files whose path contains <substr>
#   codegraph.sh call  <name>       callers of a function (file-local edges only — see LIMITS)
#   codegraph.sh dead  [substr]     functions with NO incoming CALLS edge (read before
#                                  deleting: tests, #[wasm_bindgen] exports and Leptos components are
#                                  entry points the graph cannot see)
#   codegraph.sh deps  <crate>      files that IMPORT a file of <crate> (rust `use` edges)
#   codegraph.sh engine-surface     engine fns the Leptos port calls (rg — the honest cross-crate tool)
#
# Scope with WO_ROOT=<path substring> (default World-Office/server-leptos-port).
# LIMITS (cgc 0.x, Rust): CALLS edges are file-local — a qualified call (`foo::bar()`) has no
# edge, and closures are indexed under their FILE's name. Cross-crate "who calls X" is
# `rg -n 'foo::bar'`. Function nodes carry no file_path: File -[:CONTAINS]-> Function.
set -euo pipefail
ROOT="${WO_ROOT:-World-Office/server-leptos-port}"
P="$(grep NEO4J_PASSWORD ~/.codegraphcontext/.env | cut -d= -f2)"
q() { docker exec cgc-neo4j cypher-shell -u neo4j -p "$P" --format plain "$1" 2>&1 | tail -n +2; }
file_fn() { awk -F'"' 'NF>1 { split($2, p, "/src/"); printf "%-46s %s\n", $4, p[2] }'; }
case "${1:-}" in
  fns)  q "MATCH (file)-[:CONTAINS]->(fn:Function) WHERE file.path CONTAINS '$ROOT' AND file.path CONTAINS '${2:-}' RETURN file.path AS file, fn.name AS fn LIMIT 600" | sort | file_fn ;;
  call) q "MATCH (file)-[:CONTAINS]->(a:Function)-[:CALLS]->(b:Function {name:'$2'}) WHERE file.path CONTAINS '$ROOT' RETURN file.path AS file, a.name AS caller LIMIT 50" | file_fn ;;
  dead) q "MATCH (file)-[:CONTAINS]->(fn:Function) WHERE file.path CONTAINS '$ROOT' AND file.path CONTAINS '${2:-}' AND file.path ENDS WITH '.rs' AND NOT ()-[:CALLS]->(fn) RETURN file.path AS file, fn.name AS fn LIMIT 400" | sort | file_fn ;;
  deps) q "MATCH (a:File)-[:IMPORTS]->(b:File) WHERE b.path CONTAINS '/${2}/src/' RETURN DISTINCT a.path AS importer ORDER BY importer LIMIT 100" ;;
  engine-surface)
    grep -rhoE "wo_renderer_wasm::[a-z_]+" "$(ls -d /home/weiss/git/$ROOT)"/apps/web/apps/ribbon-leptos/src | sort | uniq -c | sort -rn ;;
  *) sed -n '3,18p' "$0"; exit 2 ;;
esac
