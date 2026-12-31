#!/usr/bin/env python3
"""Four generic, reusable banner SVG/raster techniques.

No brand assets, milestones, routes, or personal content live here. Callers
supply their own canvas dimensions, colours, SVG, and logo files.

1. Cached seeded film grain (`grain_pattern`) - deterministic, banding-free.
2. Alpha-dissolved logo plate (`plate_gradient`, `logo_slot`) - soft radial
   alpha fade instead of a hard sticker rim.
3. Optional resvg 1x/@2x rasterisation (`render_scales`).
4. Contact sheet generator (`contact_sheet`).
"""

from __future__ import annotations

import base64
import io
import math
import re
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

MIME = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
}


def f(v: float) -> str:
    """Compact, locale-independent SVG number."""
    return f"{v:.2f}".rstrip("0").rstrip(".")


def png_uri(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def rgb(color: str) -> tuple[int, int, int]:
    h = color.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


@lru_cache(maxsize=32)
def _grain_tile_uri(seed: int, strength: float, tile: int) -> str:
    """Deterministic Gaussian grain tile, cached across every render."""
    rng = np.random.default_rng(seed)
    n = rng.normal(0, 1, (tile, tile))
    a = np.clip(np.abs(n) * strength, 0, 255)
    c = np.where(n > 0, 255, 0)
    tile_img = Image.fromarray(np.dstack([c, c, c, a]).astype(np.uint8), "RGBA")
    return png_uri(tile_img)


def grain_pattern(
    width: float,
    height: float,
    *,
    seed: int = 1,
    strength: float = 14,
    opacity: float = 1.0,
    tile: int = 128,
    pattern_id: str = "grain",
) -> tuple[str, str]:
    """Return (SVG defs, SVG overlay) for a seeded, cached grain pattern."""
    uri = _grain_tile_uri(seed, strength, tile)
    defs = (
        f'<pattern id="{pattern_id}" width="{f(tile)}" height="{f(tile)}" patternUnits="userSpaceOnUse">'
        f'<image href="{uri}" width="{f(tile)}" height="{f(tile)}"/></pattern>'
    )
    overlay = f'<rect width="{f(width)}" height="{f(height)}" fill="url(#{pattern_id})" opacity="{f(opacity)}"/>'
    return defs, overlay


def radial_gradient(
    gid: str,
    cx: float,
    cy: float,
    r: float,
    stops: list[tuple[float, str, float]],
    *,
    user_space: bool = True,
) -> str:
    units = ' gradientUnits="userSpaceOnUse"' if user_space else ""
    body = "".join(
        f'<stop offset="{f(o)}" stop-color="{c}" stop-opacity="{f(a)}"/>'
        for o, c, a in stops
    )
    return f'<radialGradient id="{gid}" cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}"{units}>{body}</radialGradient>'


def plate_gradient(
    gid: str,
    x: float,
    y: float,
    r: float,
    color: str,
    *,
    strength: float = 0.94,
) -> str:
    """Alpha-dissolved plate: full strength at the centre, zero alpha at r."""
    return radial_gradient(
        gid,
        x,
        y,
        r,
        [
            (0, color, strength),
            (0.62, color, strength * 0.88),
            (1, color, 0),
        ],
        user_space=True,
    )


@lru_cache(maxsize=128)
def _raster_logo_uri(path_str: str, mtime: float) -> tuple[str, float]:
    """Return (data URI, width/height) with transparent margins trimmed."""
    path = Path(path_str)
    if path.suffix.lower() == ".svg":
        txt = path.read_text(encoding="utf-8", errors="ignore")
        m = re.search(
            r'viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)', txt
        )
        aspect = float(m.group(1)) / float(m.group(2)) if m else 1.0
        data = base64.b64encode(path.read_bytes()).decode()
        return "data:image/svg+xml;base64," + data, aspect
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im).astype(int)
    if (arr[..., 3] < 250).any():
        ink = arr[..., 3] > 10
    else:
        ink = np.abs(arr[..., :3] - arr[0, 0, :3]).sum(-1) > 24
    ys, xs = np.nonzero(ink)
    if xs.size:
        margin = max(2, int(0.04 * max(np.ptp(xs), np.ptp(ys))))
        im = im.crop(
            (
                max(0, xs.min() - margin),
                max(0, ys.min() - margin),
                min(im.width, xs.max() + margin + 1),
                min(im.height, ys.max() + margin + 1),
            )
        )
    return png_uri(im), im.width / im.height


def logo_uri(path: Path) -> tuple[str, float]:
    """Cached (data URI, aspect ratio) for any SVG/PNG/JPG/WEBP mark."""
    return _raster_logo_uri(str(path.resolve()), path.stat().st_mtime)


def logo_slot(
    logo_path: Path,
    x: float,
    y: float,
    radius: float,
    *,
    plate: str | None = "#FFFFFF",
    plate_strength: float = 0.94,
    plate_id: str = "logo-plate",
    clip_id: str = "logo-clip",
    background: str = "#FFFFFF",
) -> str:
    """Place a mark inside a circular slot with an alpha-dissolved plate.

    `plate="none"` removes the plate entirely; `plate=None` draws a flat disc.
    A missing file degrades to an empty slot rather than raising.
    """
    if not logo_path.is_file():
        return ""
    uri, aspect = logo_uri(logo_path)
    inner = (radius - 2) * 0.80
    lw = 2 * inner * aspect / math.hypot(aspect, 1)
    lh = 2 * inner / math.hypot(aspect, 1)
    if plate == "none":
        under, extra = "", ""
    elif plate is None:
        under = f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(radius - 1.5)}" fill="{background}"/>'
        extra = ""
    else:
        outer = radius + 9
        under = (
            f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(outer)}" fill="url(#{plate_id})"/>'
        )
        extra = f"<defs>{plate_gradient(plate_id, x, y, outer, plate, strength=plate_strength)}</defs>"
    return (
        f'{extra}<defs><clipPath id="{clip_id}">'
        f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(radius - 2)}"/></clipPath></defs>'
        f"{under}"
        f'<image href="{uri}" x="{f(x - lw / 2)}" y="{f(y - lh / 2)}" '
        f'width="{f(lw)}" height="{f(lh)}" preserveAspectRatio="xMidYMid meet" '
        f'clip-path="url(#{clip_id})"/>'
    )


def render_scales(
    svg: str,
    out_dir: Path,
    stem: str,
    *,
    width: int,
    height: int,
    scales: tuple[int, ...] = (1, 2),
) -> list[Path]:
    """Rasterise SVG with optional resvg_py at 1x and @2x (and beyond).

    Returns written PNG paths. Degrades with a clear RuntimeError when the
    optional `resvg-py` extra is not installed.
    """
    try:
        import resvg_py
    except ImportError as exc:
        raise RuntimeError(
            "resvg_py is required for PNG rasterisation (optional extra: pip install resvg-py)"
        ) from exc
    out_dir.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for scale in scales:
        suffix = "" if scale == 1 else f"@{scale}x"
        dest = out_dir / f"{stem}{suffix}.png"
        dest.write_bytes(
            bytes(
                resvg_py.svg_to_bytes(
                    svg_string=svg, width=width * scale, height=height * scale
                )
            )
        )
        written.append(dest)
    return written


def contact_sheet(
    images: list[Path],
    out: Path,
    *,
    columns: int = 2,
    tile: tuple[int, int] = (1188, 297),
    label_height: int = 44,
    gap: int = 18,
    bg: str = "#F3F5F8",
    ink: str = "#13263A",
) -> Path:
    """Build a labelled grid contact sheet from rendered PNGs."""
    if not images:
        raise ValueError("contact_sheet requires at least one image")
    tw, th = tile
    rows = (len(images) + columns - 1) // columns
    sheet = Image.new(
        "RGB",
        (
            columns * tw + (columns + 1) * gap,
            rows * (th + label_height) + (rows + 1) * gap,
        ),
        bg,
    )
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("DejaVuSans-Bold.ttf", 26)
    except OSError:
        font = ImageFont.load_default()
    for i, path in enumerate(images):
        x = gap + (i % columns) * (tw + gap)
        y = gap + (i // columns) * (th + label_height + gap)
        draw.text((x + 4, y + 6), path.stem.replace("_", " "), font=font, fill=ink)
        with Image.open(path) as img:
            sheet.paste(
                img.convert("RGB").resize((tw, th), Image.Resampling.LANCZOS),
                (x, y + label_height),
            )
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)
    return out
