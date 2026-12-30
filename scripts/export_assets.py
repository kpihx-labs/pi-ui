#!/usr/bin/env python3
"""Export pi-ui 2-token adaptive SVG logos (512x512 D1 + L1 PNGs) and high-res banners.

Usage:
  uv run --no-project --with cairosvg --with playwright python3 scripts/export_assets.py \
    --brand-dir /path/to/brand --studio-url http://127.0.0.1:8089/banners/studio.html

The brand directory is consumer-owned and holds `logos/*.svg`, `exports/logos/`,
and `exports/banners/`. The engine itself ships no personal brand assets.
"""

from __future__ import annotations

import argparse
import base64
from pathlib import Path

import cairosvg  # type: ignore

PRESETS = [
    ("og-project", "og-project.png"),
    ("og-lab", "og-lab.png"),
    ("yt-lab", "banner-lab.png"),
    ("yt-brand", "banner-brand.png"),
    ("yt-studio", "banner-studio.png"),
    ("li-brand", "banner-linkedin-brand.png"),
]


def export_logos(brand_dir: Path) -> None:
    logos_dir = brand_dir / "logos"
    out_logos = brand_dir / "exports" / "logos"
    out_logos.mkdir(parents=True, exist_ok=True)
    svg_paths = sorted(logos_dir.glob("*.svg"))
    if not svg_paths:
        raise SystemExit(f"No SVG logos found in {logos_dir}")
    for svg_path in svg_paths:
        raw = svg_path.read_text(encoding="utf-8")
        for mode, ink, accent in [
            ("dark", "#ffffff", "#d4a15e"),
            ("light", "#050c12", "#1d6f96"),
        ]:
            resolved = (
                raw.replace("var(--logo-ink, currentColor)", ink)
                .replace("var(--logo-accent, #d4a15e)", accent)
                .replace("var(--logo-accent, #38bdf8)", accent)
                .replace("var(--logo-accent, #1d6f96)", accent)
            )
            out_png = out_logos / f"{svg_path.stem}-{mode}.png"
            cairosvg.svg2png(
                bytestring=resolved.encode("utf-8"),
                write_to=str(out_png),
                output_width=512,
                output_height=512,
            )
            print(f"OK logo: {out_png.name}")


def export_banners(brand_dir: Path, studio_url: str) -> None:
    out_banners = brand_dir / "exports" / "banners"
    out_banners.mkdir(parents=True, exist_ok=True)
    from playwright.sync_api import sync_playwright  # type: ignore

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/microsoft-edge", headless=True
        )
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.goto(studio_url, wait_until="networkidle")
        page.wait_for_timeout(800)

        for key, filename in PRESETS:
            page.click(f'button[data-preset="{key}"]')
            page.wait_for_timeout(500)
            data_url = page.evaluate(
                '() => document.getElementById("banner-canvas").toDataURL("image/png")'
            )
            b64 = data_url.split(",", 1)[1]
            out_file = out_banners / filename
            out_file.write_bytes(base64.b64decode(b64))
            print(f"OK banner: {out_file.name} ({out_file.stat().st_size // 1024} KB)")

        browser.close()


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export pi-ui logos and banners from a brand directory"
    )
    parser.add_argument(
        "--brand-dir",
        type=Path,
        required=True,
        help="Directory holding logos/ and exports/",
    )
    parser.add_argument(
        "--studio-url",
        default="http://127.0.0.1:8089/banners/studio.html",
        help="URL of the agnostic pi-ui banner studio",
    )
    args = parser.parse_args()
    export_logos(args.brand_dir)
    export_banners(args.brand_dir, args.studio_url)


if __name__ == "__main__":
    main()
