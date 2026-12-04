#!/usr/bin/python3
"""WO knowledge base query — deps-free word-overlap search over knowledge/*.md.

Usage:
  python3 knowledge/kb.py "layout parity OO rows groups"   # top 3 docs + hits
  python3 knowledge/kb.py --top 1 "gate gaps"              # fewer hits
  python3 knowledge/kb.py --list                           # list KB documents

Zero dependencies on purpose: agents (pi + agentflow workers) run this inside
the repo with plain python3. For anything deeper, read the doc directly.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

TOP = 3
STOP = set(
    "the a an of to and or in on for with at from by is are was were be has have "
    "this that it its as not no vs per how what when which who whom does do we our "
    "you your ran run".split()
)

KB = Path(__file__).resolve().parent


def tokens(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9][a-z0-9-]{1,}", text.lower()) if w not in STOP}


def main() -> int:
    docs = sorted(KB.glob("*.md"))
    if "--list" in sys.argv:
        for d in docs:
            print(f"{d.name:18} {d.stat().st_size:6d} B")
        return 0
    if "--top" in sys.argv:
        global TOP
        TOP = int(sys.argv[sys.argv.index("--top") + 1])
    query = " ".join(a for a in sys.argv[1:] if not a.startswith("--"))
    if not query:
        print(__doc__)
        return 2
    q = tokens(query)
    if not q:
        print("no meaningful tokens in query")
        return 2

    scored: list[tuple[float, Path, list[tuple[str, int]]]] = []
    for d in docs:
        hits: list[tuple[str, int]] = []
        for i, line in enumerate(d.read_text().splitlines(), 1):
            if tokens(line) & q and len(tokens(line) & q) >= 1:
                hits.append((line.strip(), i))
        overlap = sum(1 for t in q if any(t in tokens(l) for l, _ in hits))
        if hits:
            scored.append((overlap / len(q), d, hits))

    if not scored:
        print(f"no KB hits for: {query}")
        return 1

    for score, d, hits in sorted(scored, key=lambda s: -s[0])[:TOP]:
        print(f"\n## {d.name}  (match {score:.0%})")
        seen = 0
        for line, i in hits:
            if seen >= 2:
                break
            print(f"   L{i:4}  {line[:100]}")
            seen += 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
