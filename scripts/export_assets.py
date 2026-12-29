#!/usr/bin/env python3
"""Export all k-ui 2-token adaptive SVG logos (512x512 D1 + L1 PNGs) and high-res banners.

Run with:
  uv run --no-project --with cairosvg --with playwright python3 scripts/export_assets.py
"""
from __future__ import annotations

import base64
import json
from pathlib import Path

import cairosvg  # type: ignore

KUI_ROOT = Path(__file__).resolve().parent.parent
LOGOS_DIR = KUI_ROOT / "logos"
OUT_LOGOS = KUI_ROOT / "exports" / "logos"
OUT_BANNERS = KUI_ROOT / "exports" / "banners"

LOGO_IDS = [
    "labs", "kpihx", "fluid", "ai", "find",
    "cloud", "homelab", "techskills", "hypehorizon", "sci",
]

PRESETS = [
    ("og-labs", "og-kpihx-labs.png"),
    ("og-kpihx", "og-kpihx.png"),
    ("yt-techskills", "banner-techskills.png"),
    ("yt-sciencurious", "banner-sciencurious.png"),
    ("yt-hypehorizon", "banner-hypehorizon.png"),
    ("li-kpihx", "banner-linkedin-kpihx.png"),
]


def export_logos() -> None:
    OUT_LOGOS.mkdir(parents=True, exist_ok=True)
    for lid in LOGO_IDS:
        svg_path = LOGOS_DIR / f"{lid}.svg"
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
            out_png = OUT_LOGOS / f"{lid}-{mode}.png"
            cairosvg.svg2png(
                bytestring=resolved.encode("utf-8"),
                write_to=str(out_png),
                output_width=512,
                output_height=512,
            )
            print(f"OK logo: {out_png.name}")


def export_banners() -> None:
    OUT_BANNERS.mkdir(parents=True, exist_ok=True)
    from playwright.sync_api import sync_playwright  # type: ignore

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/microsoft-edge", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.goto("http://127.0.0.1:8089/banners/studio.html", wait_until="networkidle")
        page.wait_for_timeout(800)

        for key, filename in PRESETS:
            page.click(f'button[data-preset="{key}"]')
            page.wait_for_timeout(500)
            data_url = page.evaluate('() => document.getElementById("banner-canvas").toDataURL("image/png")')
            b64 = data_url.split(",", 1)[1]
            out_file = OUT_BANNERS / filename
            out_file.write_bytes(base64.b64decode(b64))
            print(f"OK banner: {out_file.name} ({out_file.stat().st_size // 1024} KB)")

        browser.close()


def main() -> None:
    export_logos()
    export_banners()


if __name__ == "__main__":
    main()
