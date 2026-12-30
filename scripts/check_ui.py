#!/usr/bin/env python3
"""pi-ui anti-drift & anti-meta-leakage audit CLI.

Scans a consumer site directory and reports:
  1. Forbidden AI-cliché color classes (indigo-, purple-, violet-, pink-)
  2. Arbitrary border-radius > 8px (except 50% / 9999px circles)
  3. Meta-leakage strings from design sessions (e.g. 'Sans rivage', 'M3 85%', 'pi-ui v', 'site épuré')
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

FORBIDDEN_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "AI purple/indigo class",
        re.compile(
            r"\b(?:bg|text|border|from|to|via)-(?:indigo|purple|violet|fuchsia|pink)-\d+"
        ),
    ),
    (
        "Meta-leakage string",
        re.compile(
            r"\b(?:M3\s*85%|Sans\s+rivage|Rivage\s+(?:Net|Fondu)|pi-ui\s*v\d|synchronisation\s+HITL|site\s+[ée]pur[ée])\b",
            re.IGNORECASE,
        ),
    ),
    (
        "Excessive border-radius (>8px)",
        re.compile(r"border-radius\s*:\s*(?:[1-9]\d|[9])px"),
    ),
    ("Forbidden em-dash (use '-' instead)", re.compile(r"\u2014")),
]

SCAN_EXTS = {".astro", ".html", ".css", ".ts", ".tsx", ".jsx", ".json"}
IGNORE_DIRS = {"node_modules", "dist", ".git", "mockups", ".astro", ".hf-deploy"}


def scan(root: Path) -> list[str]:
    issues: list[str] = []
    for path in root.rglob("*"):
        if any(part in IGNORE_DIRS for part in path.parts):
            continue
        if not path.is_file() or path.suffix not in SCAN_EXTS:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for idx, line in enumerate(text.splitlines(), 1):
            for label, pat in FORBIDDEN_PATTERNS:
                if pat.search(line):
                    issues.append(
                        f"{path.relative_to(root)}:{idx}: [{label}] {line.strip()[:100]}"
                    )
    return issues


def main() -> None:
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
    issues = scan(target)
    if issues:
        print(f"pi-ui check FAILED ({len(issues)} issue(s)):")
        for item in issues:
            print("  -", item)
        sys.exit(1)
    print(f"pi-ui check PASSED: {target}")


if __name__ == "__main__":
    main()
