#!/usr/bin/env python3
"""Optional resvg 1x/@2x banner renderer + contact sheet CLI.

Usage:
  python3 banners/render.py path/to/banner.svg --out exports/banners
  python3 banners/render.py path/to/svgs/ --out exports/banners --sheet 00_contact.png

Requires the optional `resvg-py` package. SVG dimensions are read from the
root `width`/`height` attributes unless overridden with --width / --height.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from techniques import contact_sheet, render_scales


def svg_size(svg: str) -> tuple[int, int]:
    w = re.search(r'<svg[^>]*\bwidth="([\d.]+)"', svg)
    h = re.search(r'<svg[^>]*\bheight="([\d.]+)"', svg)
    vb = re.search(r'<svg[^>]*\bviewBox="[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"', svg)
    if w and h:
        return round(float(w.group(1))), round(float(h.group(1)))
    if vb:
        return round(float(vb.group(1))), round(float(vb.group(2)))
    raise ValueError("Cannot infer SVG dimensions; pass --width and --height")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "source", type=Path, help="An .svg file or a directory of .svg files"
    )
    parser.add_argument(
        "--out", type=Path, default=None, help="Output directory (default: source dir)"
    )
    parser.add_argument("--width", type=int, default=None, help="Override 1x width")
    parser.add_argument("--height", type=int, default=None, help="Override 1x height")
    parser.add_argument(
        "--scales", default="1,2", help="Comma-separated scales (default: 1,2)"
    )
    parser.add_argument(
        "--sheet", default=None, help="Write a contact sheet with this filename"
    )
    parser.add_argument(
        "--columns", type=int, default=2, help="Contact sheet columns (default: 2)"
    )
    args = parser.parse_args()

    svgs = sorted(args.source.glob("*.svg")) if args.source.is_dir() else [args.source]
    svgs = [p for p in svgs if p.is_file() and p.suffix.lower() == ".svg"]
    if not svgs:
        print(f"No SVG files found in {args.source}", file=sys.stderr)
        return 1
    out_dir = args.out or (args.source if args.source.is_dir() else args.source.parent)
    scales = tuple(int(s) for s in args.scales.split(",") if s.strip())
    produced_1x: list[Path] = []
    for svg_path in svgs:
        svg = svg_path.read_text(encoding="utf-8")
        width = args.width or svg_size(svg)[0]
        height = args.height or svg_size(svg)[1]
        try:
            written = render_scales(
                svg, out_dir, svg_path.stem, width=width, height=height, scales=scales
            )
        except RuntimeError as exc:
            print(str(exc), file=sys.stderr)
            return 2
        base = [p for p in written if "@" not in p.name]
        produced_1x.extend(base)
        print(f"OK {svg_path.name} -> {', '.join(p.name for p in written)}")
    if args.sheet and len(produced_1x) > 0:
        sheet = contact_sheet(produced_1x, out_dir / args.sheet, columns=args.columns)
        print(f"OK sheet -> {sheet.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
