"""pi-ui - Python palette & typography bridge for k-presentation (python-pptx) and k-pdf."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

TOKENS_PATH = Path(__file__).with_name("tokens.json")


def load_tokens() -> dict[str, Any]:
    """Load the canonical pi-ui tokens.json."""
    return json.loads(TOKENS_PATH.read_text(encoding="utf-8"))


def hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    """Convert '#rrggbb' to (r, g, b) tuple for python-pptx RGBColor / PyMuPDF."""
    s = hex_color.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def get_theme_palette(mode: str = "light") -> dict[str, tuple[int, int, int]]:
    """Return RGB tuples for 'light' (L1 Brume, default for decks/docs) or 'dark' (D1 Obsidienne)."""
    data = load_tokens()["themes"][mode]
    return {
        "bg_root": hex_to_rgb(data["bgRoot"]),
        "bg_start": hex_to_rgb(data["bgStops"][0]),
        "bg_mid": hex_to_rgb(data["bgStops"][1]),
        "bg_end": hex_to_rgb(data["bgStops"][-1]),
        "text_primary": hex_to_rgb(data["textPrimary"]),
        "text_secondary": hex_to_rgb(data["textSecondary"]),
        "text_muted": hex_to_rgb(data["textMuted"]),
        "accent": hex_to_rgb(data["accent"]),
        "pi": tuple(data["piRgb"]),
    }
