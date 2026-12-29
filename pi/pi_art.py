#!/usr/bin/env python3
"""k-ui - Agnostic Cross-Language π-Art Engine & Image→π Compiler.

Generates and queries `pi-catalog.json` (usable from Python, TypeScript, Shell,
HTML, LaTeX, and slides) and compiles arbitrary PNG/JPG images into π masks.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

CATALOG_PATH = Path(__file__).with_name("pi-catalog.json")

# Crisp 5x7 geometric pixel font for building clean π banners of any word/size
FONT_5X7: dict[str, list[str]] = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
    " ": ["000", "000", "000", "000", "000", "000", "000"],
    "π": ["1111111", "1111111", "0100010", "0100010", "0100010", "0100010", "1100011"],
    "Π": ["1111111", "1111111", "0100010", "0100010", "0100010", "0100010", "1100011"],
}

# Hand-crafted flagship marks (exact typographic craft for KπX & KπX-Labs)
FLAGSHIP_MARKS: dict[str, dict[str, str]] = {
    "KPIHX": {
        "S8": "\n".join([
            "πππ    πππ               πππ    πππ",
            "πππ  ππππ                πππ  ππππ",
            "πππ πππ    ππππππππππππ   πππππππ",
            "ππππππ       πππ  πππ      πππππ",
            "πππππππ      πππ  πππ     ππππππ",
            "πππ  πππ     πππ  πππ    ππππππππ",
            "πππ   ππππ   πππ  πππ    πππ  ππππ",
            "πππ    ππππ πππ    ππππ  πππ   πππ",
        ]),
        "S6": "\n".join([
            "ππ   πππ           ππ   πππ",
            "ππ  πππ  πππππππππ  ππ πππ",
            "ππππππ     ππ  ππ    ππππ",
            "πππ πππ    ππ  ππ   ππππππ",
            "ππ   πππ   ππ  ππ  πππ  πππ",
            "ππ    πππ ππ    ππ ππ    πππ",
        ]),
    },
    "KPIHX-LABS": {
        "S8": "\n".join([
            "πππ    πππ               πππ    πππ         πππ               ππ",
            "πππ  ππππ                πππ  ππππ          πππ               ππ",
            "πππ πππ    ππππππππππππ   πππππππ           πππ       πππππ   ππππππ    ππππππ",
            "ππππππ       πππ  πππ      πππππ    πππππ   πππ      ππ   ππ  ππ   ππ  ππ",
            "πππππππ      πππ  πππ     ππππππ    πππππ   πππ       ππππππ  ππ   ππ   πππππ",
            "πππ  πππ     πππ  πππ    ππππππππ           πππ      ππ   ππ  ππ   ππ       ππ",
            "πππ   ππππ   πππ  πππ    πππ  ππππ          ππππππππ ππ   ππ  ππ   ππ  ππ   ππ",
            "πππ    ππππ πππ    ππππ  πππ   πππ          ππππππππ  ππππππ  ππππππ    πππππ",
        ]),
        "S6": "\n".join([
            "ππ   πππ           ππ   πππ       ππ            ππ",
            "ππ  πππ  πππππππππ  ππ πππ        ππ      ππππ  πππππ   πππππ",
            "ππππππ     ππ  ππ    ππππ   ππππ  ππ         ππ ππ  ππ ππ",
            "πππ πππ    ππ  ππ   ππππππ        ππ     ππππππ ππ  ππ  ππππ",
            "ππ   πππ   ππ  ππ  πππ  πππ       ππππππ ππ  ππ ππ  ππ     ππ",
            "ππ    πππ ππ    ππ ππ    πππ      ππππππ  πππππ πππππ  πππππ",
        ]),
    },
    "PI": {
        "S7": "\n".join([
            "ππππππππππππππ",
            "ππππππππππππππ",
            "   πππ    πππ",
            "   πππ    πππ",
            "   πππ    πππ",
            "  πππ     ππππ",
            " πππ       ππππ",
        ]),
    },
}


def render_word(word: str, glyph: str = "π", scale_x: int = 2) -> str:
    """Render any ASCII/π word cleanly in π characters using the 5x7 matrix."""
    rows = ["" for _ in range(7)]
    for idx, ch in enumerate(word):
        key = ch if ch in FONT_5X7 else ch.upper()
        bitmap = FONT_5X7.get(key, FONT_5X7[" "])
        sep = "  " if idx > 0 else ""
        for r in range(7):
            line = "".join((glyph * scale_x) if bit == "1" else (" " * scale_x) for bit in bitmap[r])
            rows[r] += sep + line
    return "\n".join(r.rstrip() for r in rows)


def build_catalog() -> dict[str, Any]:
    """Build the canonical cross-language pi-catalog.json."""
    words = [
        "LABS", "EXPLORE", "HORIZON", "VISION", "AMBIENT", "FLUID",
        "SCIENCURIOUS", "TECHSKILLS", "HYPEHORIZON",
    ]
    catalog: dict[str, Any] = {
        "version": "1.0.0",
        "glyph": "π",
        "marks": dict(FLAGSHIP_MARKS),
    }
    for w in words:
        catalog["marks"][w] = {
            "S7": render_word(w, scale_x=2),
            "S7_COMPACT": render_word(w, scale_x=1),
        }
    return catalog


def compile_image(image_path: Path, width: int = 64, mode: str = "silhouette", threshold: int = 128) -> dict[str, Any]:
    """Compile any PNG/JPG image into a portable π grid JSON (requires Pillow via uv run --with pillow)."""
    from PIL import Image, ImageFilter  # type: ignore

    img = Image.open(image_path).convert("L")
    aspect = img.height / max(1, img.width)
    height = max(8, int(round(width * aspect * 0.55)))
    img = img.resize((width, height))
    if mode == "contour":
        img = img.filter(ImageFilter.FIND_EDGES)

    grid: list[str] = []
    for y in range(height):
        row = []
        for x in range(width):
            px = img.getpixel((x, y))
            if mode == "halftone":
                level = 3 - min(3, px // 64)
                row.append(str(level))
            else:
                is_fg = px > threshold if mode == "contour" else px < threshold
                row.append("1" if is_fg else "0")
        grid.append("".join(row))

    return {
        "source": image_path.name,
        "mode": mode,
        "width": width,
        "height": height,
        "grid": grid,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="k-ui cross-language π-art engine")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("build", help="Generate/refresh pi-catalog.json")

    p_show = sub.add_parser("show", help="Print a catalog mark or render any word in π")
    p_show.add_argument("name", help="Mark name (KPIHX-LABS, KPIHX, EXPLORE...) or custom word")
    p_show.add_argument("--size", default="S8", help="Size key (S6, S7, S8)")

    p_comp = sub.add_parser("compile", help="Compile a PNG/JPG image into a π grid JSON")
    p_comp.add_argument("input", type=Path)
    p_comp.add_argument("--width", type=int, default=64)
    p_comp.add_argument("--mode", choices=["silhouette", "contour", "halftone"], default="silhouette")
    p_comp.add_argument("--threshold", type=int, default=128)
    p_comp.add_argument("--out", type=Path, required=True)

    args = parser.parse_args()
    if args.cmd == "build":
        cat = build_catalog()
        CATALOG_PATH.write_text(json.dumps(cat, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote {CATALOG_PATH} ({len(cat['marks'])} marks)")
    elif args.cmd == "show":
        cat = json.loads(CATALOG_PATH.read_text(encoding="utf-8")) if CATALOG_PATH.exists() else build_catalog()
        key = args.name.upper()
        if key in cat["marks"]:
            variants = cat["marks"][key]
            print(variants.get(args.size) or next(iter(variants.values())))
        else:
            print(render_word(args.name))
    elif args.cmd == "compile":
        result = compile_image(args.input, width=args.width, mode=args.mode, threshold=args.threshold)
        args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Compiled {args.input} -> {args.out} ({result['width']}x{result['height']})")


if __name__ == "__main__":
    main()
