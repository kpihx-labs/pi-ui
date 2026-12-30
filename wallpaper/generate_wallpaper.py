#!/usr/bin/env python3
"""Sovereign agnostic pi-mosaic video wallpaper generator (V2).

Auto-discovers every SVG in the logos_dir declared in wallpaper/configs/config.json
(or --logos-dir), reads preferences from wallpaper/configs/config.json (or
--config), and renders a seamless M1 Orthogonal Flux 60/30fps MP4 loop plus
high-resolution PNG fallbacks via Playwright/Chromium + ffmpeg.

All configs and logos live inside the pi-ui repo under wallpaper/configs/ and
logos/. No ~/.config/k-ui-wallpaper/ or ~/.config/pi-ui/ directory is used.

Usage:
  uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py
  uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py --control-sheet
  uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py --logos-dir /path/to/svgs --watermark ""
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

WALLPAPER_DIR = Path(__file__).resolve().parent
DEFAULT_CONFIG_DIR = WALLPAPER_DIR / "configs"
DEFAULT_OUT_DIR = Path.home() / ".local" / "share" / "backgrounds" / "pi-ui"
RENDER_HTML = WALLPAPER_DIR / "render.html"

COMMENT_RE = re.compile(r"<!--[\s\S]*?-->")
STYLE_RE = re.compile(r"<style\b[^>]*>[\s\S]*?</style>", re.IGNORECASE)
XML_DECL_RE = re.compile(r"<\?xml[\s\S]*?\?>", re.IGNORECASE)
CSS_VAR_RE = re.compile(r"var\(\s*--[a-z0-9-]+\s*(?:,\s*[^)]*)?\)", re.IGNORECASE)
TAG_RE = re.compile(r"<([a-zA-Z][\w:-]*)\b([^>]*?)\s*(/?)>", re.IGNORECASE)
FILL_RE = re.compile(r'\bfill\s*=\s*["\']([^"\']*)["\']', re.IGNORECASE)
STROKE_RE = re.compile(r'\bstroke\s*=\s*["\']([^"\']*)["\']', re.IGNORECASE)
STROKE_W_RE = re.compile(r'(\bstroke-width\s*=\s*["\'])([^"\']*)(["\'])', re.IGNORECASE)
OPACITY_RE = re.compile(
    r'\b(?:opacity|fill-opacity|stroke-opacity)\s*=\s*["\'][^"\']*["\']', re.IGNORECASE
)
SHAPE_TAGS = {"path", "circle", "rect", "polygon", "polyline", "ellipse", "line"}


def sanitize_svg(raw: str, min_stroke: float = 6.0, stroke_ref: float = 100.0) -> str:
    """Normalize ANY SVG to full-white ink with auto-thickened strokes (>= 6px at reference width)."""
    svg = COMMENT_RE.sub("", raw)
    svg = STYLE_RE.sub("", svg)
    svg = XML_DECL_RE.sub("", svg)
    svg = CSS_VAR_RE.sub("#ffffff", svg)
    svg = OPACITY_RE.sub('opacity="1"', svg)
    svg = FILL_RE.sub(
        lambda m: (
            'fill="#ffffff"' if m.group(1).strip().lower() != "none" else 'fill="none"'
        ),
        svg,
    )
    svg = STROKE_RE.sub(
        lambda m: (
            'stroke="#ffffff"'
            if m.group(1).strip().lower() != "none"
            else 'stroke="none"'
        ),
        svg,
    )

    vb = re.search(
        r'viewBox\s*=\s*["\'][^"\']*?[\s,]([\d.]+)[\s,]([\d.]+)["\']',
        svg,
        re.IGNORECASE,
    )
    vb_w = float(vb.group(2)) if vb else 64.0
    min_sw = min_stroke * (vb_w / stroke_ref) if stroke_ref > 0 else min_stroke

    def bump_sw(m: re.Match[str]) -> str:
        val = float(re.sub(r"[^0-9.]", "", m.group(2)) or 0)
        return f"{m.group(1)}{max(val, min_sw):g}{m.group(3)}"

    svg = STROKE_W_RE.sub(bump_sw, svg)

    root_open = re.search(r"<svg\b[^>]*>", svg, re.IGNORECASE)
    root_has_fill = bool(root_open and FILL_RE.search(root_open.group(0)))

    def fix_tag(m: re.Match[str]) -> str:
        tag, attrs, self_close = m.group(1).lower(), m.group(2), m.group(3)
        fm = FILL_RE.search(attrs)
        sm = STROKE_RE.search(attrs)
        has_stroke = bool(sm and sm.group(1).strip().lower() != "none")
        if has_stroke and not STROKE_W_RE.search(attrs):
            attrs += f' stroke-width="{min_sw:g}"'
        if tag in SHAPE_TAGS and not root_has_fill and not fm and not sm:
            attrs += ' fill="#ffffff"'
        if (
            tag in SHAPE_TAGS
            and fm
            and fm.group(1).strip().lower() not in ("none", "#ffffff", "#fff")
        ):
            attrs = FILL_RE.sub('fill="#ffffff"', attrs)
        return f"<{m.group(1)}{attrs}{self_close}>"

    svg = TAG_RE.sub(fix_tag, svg)
    svg = svg.replace("\u2014", "-").strip()
    if "xmlns=" not in svg[:260]:
        svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"', 1)
    return svg


def discover_svgs(logos_dir: Path) -> list[Path]:
    if not logos_dir.is_dir():
        raise SystemExit(f"SVG drop-in directory not found: {logos_dir}")
    files = sorted(
        (p for p in logos_dir.iterdir() if p.is_file() and p.suffix.lower() == ".svg"),
        key=lambda p: p.name.lower(),
    )
    if not files:
        raise SystemExit(f"No SVG files discovered in: {logos_dir}")
    return files


def load_config(config_path: Path) -> dict:
    if not config_path.is_file():
        print(f"No config file at {config_path} (using generic defaults)", flush=True)
        return {}
    return json.loads(config_path.read_text(encoding="utf-8"))


LAYOUT_KEYS = {
    "motif_center_y_pct",
    "motif_box_w_pct",
    "motif_box_h_pct",
    "watermark_pos",
    "watermark_y_pct",
    "safe_zone_y",
    "pi_alpha",
    "watermark_alpha",
    "pi_alpha_scale",
    "watermark_alpha_scale",
}


def build_motifs(
    svgs: list[Path],
    config: dict,
    min_stroke: float,
    stroke_ref: float,
    watermark_override: str | None,
    layout_override: dict | None = None,
    max_duration_override: float | None = None,
) -> tuple[list[dict], str, float, float, Path]:
    words = [str(w) for w in config.get("words", []) if str(w).strip()]
    watermark = (
        watermark_override
        if watermark_override is not None
        else str(config.get("watermark", ""))
    )
    hold_s = float(config.get("hold_s", 5.0))
    morph_s = float(config.get("morph_s", 1.5))
    config_dir = config.get("_config_dir")
    data_path = (
        Path(config_dir) / "motifs.data.js"
        if config_dir
        else WALLPAPER_DIR / "motifs.data.js"
    )

    interleave_name = str(config.get("interleave_svg", "")).strip().lower()
    interleave_every = max(0, int(config.get("interleave_every", 0)))
    interleave_id = "svg-interleave"
    interleave_svg = None
    base_svgs: list[Path] = []
    for path in svgs:
        if (
            interleave_every > 0
            and interleave_name
            and path.name.lower() == interleave_name
        ):
            interleave_svg = sanitize_svg(
                path.read_text(encoding="utf-8"), min_stroke, stroke_ref
            )
        else:
            base_svgs.append(path)

    motifs: list[dict] = []
    si = wi = 0
    while si < len(base_svgs) or wi < len(words):
        for _ in range(2):
            if si < len(base_svgs):
                motifs.append(
                    {
                        "type": "svg",
                        "id": f"svg-{si:02d}",
                        "name": base_svgs[si].name,
                        "svg": sanitize_svg(
                            base_svgs[si].read_text(encoding="utf-8"),
                            min_stroke,
                            stroke_ref,
                        ),
                    }
                )
                si += 1
        if wi < len(words):
            motifs.append(
                {
                    "type": "text",
                    "id": f"word-{wi:02d}",
                    "name": words[wi],
                    "text": words[wi],
                }
            )
            wi += 1

    # Start the cycle with the heartbeat motif (index 0), weave it every N base
    # motifs, and never end on it so the seamless loop never doubles up.
    if interleave_svg and interleave_every > 0:
        woven: list[dict] = [
            {
                "type": "svg",
                "id": interleave_id,
                "name": interleave_name,
                "svg": interleave_svg,
            }
        ]
        for idx, motif in enumerate(motifs, 1):
            woven.append(motif)
            if (
                idx % interleave_every == 0
                and idx < len(motifs)
                and woven[-1]["id"] != interleave_id
            ):
                woven.append(
                    {
                        "type": "svg",
                        "id": interleave_id,
                        "name": interleave_name,
                        "svg": interleave_svg,
                    }
                )
        motifs = woven

    sequence = config.get("sequence")
    if sequence:
        by_name = {m["name"]: m for m in motifs}
        selected: list[dict] = []
        for entry in sequence:
            key = str(entry)
            if key not in by_name:
                raise SystemExit(
                    f"Sequence motif '{key}' not found in compiled motifs: {sorted(by_name)}"
                )
            selected.append(by_name[key])
        motifs = selected

    max_duration_s = (
        max_duration_override
        if max_duration_override is not None
        else config.get("max_duration_s")
    )
    if max_duration_s is not None and motifs:
        budget = float(max_duration_s) / len(motifs)
        if hold_s + morph_s > budget:
            morph_s = max(0.2, min(morph_s, budget * 0.35))
            hold_s = max(0.2, budget - morph_s)

    layout = {
        k: v for k, v in dict(config.get("layout") or {}).items() if k in LAYOUT_KEYS
    }
    if layout_override:
        layout.update({k: v for k, v in layout_override.items() if k in LAYOUT_KEYS})

    data = {
        "motifs": motifs,
        "watermark": watermark,
        "hold_s": hold_s,
        "morph_s": morph_s,
        "count": len(motifs),
        "layout": layout,
    }
    data_path.parent.mkdir(parents=True, exist_ok=True)
    data_path.write_text(
        "window.__PI_DATA__ = "
        + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    return motifs, watermark, hold_s, morph_s, data_path


def frame_bytes(page, t: float, fmt: str, quality: float) -> bytes:
    b64 = page.evaluate(
        """([t, fmt, q]) => {
            window.__PI_WALLPAPER__.renderAt(t);
            const c = document.getElementById('stage');
            const url = fmt === 'png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', q);
            return url.split(',')[1];
        }""",
        [t, fmt, quality],
    )
    return base64.b64decode(b64)


def open_page(
    playwright,
    data_path: Path,
    theme: str,
    width: int,
    height: int,
    dpr: int,
    layout: dict | None = None,
):
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page(
        viewport={"width": width, "height": height}, device_scale_factor=1
    )
    page.add_init_script(path=str(data_path))
    url = (
        RENDER_HTML.as_uri()
        + f"?theme={theme}&capture=1&w={width}&h={height}&dpr={dpr}"
    )
    if layout:
        from urllib.parse import urlencode

        params = {}
        for key, value in layout.items():
            if key in LAYOUT_KEYS:
                params[key] = (
                    ",".join(str(v) for v in value)
                    if isinstance(value, (list, tuple))
                    else str(value)
                )
        if params:
            url += "&" + urlencode(params)
    page.goto(url, wait_until="load")
    info = page.evaluate("() => window.__PI_WALLPAPER__.ready")
    if not info or info["count"] == 0 or info["slots"] == 0:
        browser.close()
        raise RuntimeError(f"Engine failed to build pi mosaic: {info}")
    return browser, page, info


def render_video(
    playwright,
    data_path: Path,
    theme: str,
    width: int,
    height: int,
    out_path: Path,
    fps: int,
    seconds: float,
    crf: int,
    preset: str,
    fmt: str,
    quality: float,
    layout: dict | None = None,
) -> None:
    frames = max(2, round(fps * seconds))
    browser, page, info = open_page(
        playwright, data_path, theme, width, height, 1, layout
    )
    print(
        f"  engine: {info['count']} motifs, {info['slots']} pi slots, cycle {info['cycleSeconds']}s, watermark glyphs {info['watermark']}",
        flush=True,
    )

    tmp = out_path.with_name(f".{out_path.stem}.{os.getpid()}.tmp.mp4")
    cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-vcodec",
        "mjpeg" if fmt == "jpeg" else "png",
        "-framerate",
        str(fps),
        "-i",
        "-",
        "-frames:v",
        str(frames),
        "-vf",
        "scale=in_range=pc:out_range=tv,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        preset,
        "-crf",
        str(crf),
        "-pix_fmt",
        "yuv420p",
        "-color_range",
        "tv",
        "-profile:v",
        "high",
        "-level:v",
        "4.2",
        "-g",
        str(fps),
        "-keyint_min",
        str(fps),
        "-sc_threshold",
        "0",
        "-an",
        "-r",
        str(fps),
        str(tmp),
    ]
    start = time.monotonic()
    with tempfile.TemporaryFile() as errfile:
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=errfile)
        assert proc.stdin is not None
        try:
            for i in range(frames):
                try:
                    proc.stdin.write(frame_bytes(page, i / frames, fmt, quality))
                except BrokenPipeError as exc:
                    errfile.seek(0)
                    raise RuntimeError(
                        f"ffmpeg closed stdin: {errfile.read().decode(errors='replace')}"
                    ) from exc
                if (i + 1) % (fps * 10) == 0 or i == frames - 1:
                    elapsed = time.monotonic() - start
                    print(
                        f"    frame {i + 1}/{frames} ({elapsed:.1f}s, {(i + 1) / elapsed:.1f} fps)",
                        flush=True,
                    )
        finally:
            proc.stdin.close()
        rc = proc.wait()
        if rc != 0:
            errfile.seek(0)
            raise RuntimeError(
                f"ffmpeg failed ({rc}): {errfile.read().decode(errors='replace')}"
            )
    browser.close()
    # Faststart remux from a clean temp file avoids duplicate moov atoms on long encodes.
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(tmp),
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            str(out_path),
        ],
        check=True,
    )
    tmp.unlink(missing_ok=True)
    verify = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(out_path), "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=False,
    )
    if verify.returncode != 0 or verify.stderr.strip():
        raise RuntimeError(
            f"Encoded stream failed full decode check: {verify.stderr[:400]}"
        )
    print(
        f"  OK {out_path.name} ({out_path.stat().st_size // 1024} KB, {frames} frames, decode verified)",
        flush=True,
    )


def render_png(
    playwright,
    data_path: Path,
    theme: str,
    width: int,
    height: int,
    dpr: int,
    t: float,
    out_path: Path,
    layout: dict | None = None,
) -> None:
    browser, page, _ = open_page(
        playwright, data_path, theme, width, height, dpr, layout
    )
    data = frame_bytes(page, t, "png", 1.0)
    browser.close()
    out_path.write_bytes(data)
    print(
        f"  OK {out_path.name} ({width * dpr}x{height * dpr}, {out_path.stat().st_size // 1024} KB)",
        flush=True,
    )


def render_control_sheet(
    playwright,
    data_path: Path,
    motifs: list[dict],
    hold_s: float,
    morph_s: float,
    out_path: Path,
    width: int = 960,
    height: int = 600,
    layout: dict | None = None,
    tile_w: int | None = None,
    cols: int | None = None,
    selected: list[str] | None = None,
    theme: str = "dark",
) -> None:
    import io

    from PIL import Image, ImageDraw

    step_s = hold_s + morph_s
    hold_frac = hold_s / step_s
    N = len(motifs)
    step_index = 1
    picked = []
    if selected:
        by_name = {m["name"]: m for m in motifs}
        for key in selected:
            if key not in by_name:
                raise SystemExit(
                    f"Control sheet frame '{key}' not found in compiled motifs"
                )
            picked.append((key, by_name[key]))
    else:
        for i in range(0, N, step_index):
            picked.append((f"{i:02d} {motifs[i]['name']}", motifs[i]))
        if not picked and motifs:
            picked.append(("00", motifs[0]))

    aspect = height / width
    if tile_w is None:
        tile_w = 520 if width >= height else 540
    cw, label_h = tile_w, 34
    ch = round(tile_w * aspect) + label_h
    if cols is None:
        cols = 4 if width >= height else 3
    rows = (len(picked) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cw, rows * ch), (8, 8, 10))
    draw = ImageDraw.Draw(sheet)
    browser, page, info = open_page(
        playwright, data_path, theme, width, height, 1, layout
    )
    print(
        f"  control sheet: {info['count']} motifs at {width}x{height}, {len(picked)} frames",
        flush=True,
    )
    for i, (label, motif) in enumerate(picked):
        idx = next((j for j, m in enumerate(motifs) if m is motif), 0)
        t = (idx + hold_frac * 0.5) / N
        raw = frame_bytes(page, t, "png", 1.0)
        tile = (
            Image.open(io.BytesIO(raw))
            .convert("RGB")
            .resize((cw, ch - label_h), Image.Resampling.LANCZOS)
        )
        x, y = (i % cols) * cw, (i // cols) * ch
        sheet.paste(tile, (x, y))
        draw.text((x + 12, y + ch - label_h + 9), label[:60], fill=(210, 210, 215))
    browser.close()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, "PNG")
    print(
        f"  OK control sheet: {out_path} ({len(picked)} frames, {sheet.width}x{sheet.height})",
        flush=True,
    )


def probe(path: Path, expect_w: int, expect_h: int, fps: int) -> None:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_frames,duration",
            "-of",
            "json",
            str(path),
        ],
        text=True,
    )
    stream = json.loads(out)["streams"][0]
    assert stream["codec_name"] == "h264", stream
    assert stream["width"] == expect_w and stream["height"] == expect_h, stream
    assert stream["pix_fmt"] == "yuv420p", stream
    assert stream["r_frame_rate"] == f"{fps}/1", stream
    print(
        f"  probe: {stream['width']}x{stream['height']} {stream['codec_name']}/{stream['pix_fmt']} "
        f"{stream['r_frame_rate']} frames={stream.get('nb_frames')} duration={stream.get('duration')}",
        flush=True,
    )


def parse_resolution(value: str) -> tuple[int, int]:
    m = re.fullmatch(r"(\d{3,5})x(\d{3,5})", value.strip().lower())
    if not m:
        raise argparse.ArgumentTypeError(f"Expected WIDTHxHEIGHT, got: {value}")
    return int(m.group(1)), int(m.group(2))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--config-dir", type=Path, default=DEFAULT_CONFIG_DIR)
    ap.add_argument("--config", type=Path, help="Override config.json path")
    ap.add_argument("--logos-dir", type=Path, help="Override SVG drop-in directory")
    ap.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--crf", type=int, default=16)
    ap.add_argument(
        "--preset", default="medium", choices=["ultrafast", "fast", "medium", "slow"]
    )
    ap.add_argument(
        "--frame-format",
        default="jpeg",
        choices=["jpeg", "png"],
        help="Intermediate frame codec (jpeg q0.98 is ~3x faster)",
    )
    ap.add_argument("--jpeg-quality", type=float, default=0.98)
    ap.add_argument(
        "--min-stroke",
        type=float,
        default=6.0,
        help="Auto-thicken SVG strokes to at least this pixel width",
    )
    ap.add_argument(
        "--stroke-ref",
        type=float,
        default=100.0,
        help="Reference viewBox width for min-stroke (6px at 100px)",
    )
    ap.add_argument(
        "--png-dpr", type=int, default=2, help="Supersampling for 4K PNG fallbacks"
    )
    ap.add_argument(
        "--resolutions",
        nargs="+",
        type=parse_resolution,
        default=[(1920, 1200), (1920, 1080)],
    )
    ap.add_argument(
        "--themes", nargs="+", default=["dark", "light"], choices=["dark", "light"]
    )
    ap.add_argument("--watermark", help="Override watermark text")
    ap.add_argument(
        "--stem",
        default="kui-logos",
        help="Output filename stem (default keeps desktop kui-logos-*)",
    )
    ap.add_argument(
        "--max-duration",
        type=float,
        help="Cap total loop duration in seconds by tightening hold/morph",
    )
    ap.add_argument(
        "--layout",
        help="JSON object or path to JSON file with portrait layout overrides",
    )
    ap.add_argument("--motif-center-y-pct", type=float)
    ap.add_argument("--motif-box-w-pct", type=float)
    ap.add_argument("--motif-box-h-pct", type=float)
    ap.add_argument("--watermark-pos", choices=["bottom-right", "bottom-center"])
    ap.add_argument("--watermark-y-pct", type=float)
    ap.add_argument(
        "--safe-zone-y", help="Motif safe zone as START,END percentages, e.g. 52,80"
    )
    ap.add_argument("--pi-alpha", type=float, help="Pi glyph opacity override (0..1)")
    ap.add_argument(
        "--watermark-alpha", type=float, help="Watermark opacity override (0..1)"
    )
    ap.add_argument(
        "--pi-alpha-scale", type=float, help="Multiply theme pi opacity by this factor"
    )
    ap.add_argument(
        "--watermark-alpha-scale",
        type=float,
        help="Multiply theme watermark opacity by this factor",
    )
    ap.add_argument("--control-sheet-theme", default="dark", choices=["dark", "light"])
    ap.add_argument("--control-sheet-cols", type=int)
    ap.add_argument("--control-sheet-tile-w", type=int)
    ap.add_argument("--skip-video", action="store_true")
    ap.add_argument(
        "--skip-png",
        action="store_true",
        help="Skip PNG fallbacks (useful for secondary resolution renders)",
    )
    ap.add_argument(
        "--preview",
        choices=["dark", "light"],
        help="Render one still PNG into wallpaper/ for inspection",
    )
    ap.add_argument(
        "--control-sheet", action="store_true", help="Render a contact sheet of motifs"
    )
    ap.add_argument(
        "--control-sheet-out", type=Path, help="Override control sheet output path"
    )
    ap.add_argument(
        "--control-sheet-frames",
        nargs="+",
        help="Exact motif names to show in the control sheet, in order",
    )
    args = ap.parse_args()

    layout_override = {}
    if args.layout:
        raw = args.layout
        candidate = Path(raw)
        if candidate.is_file():
            raw = candidate.read_text(encoding="utf-8")
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise SystemExit("--layout must be a JSON object")
        layout_override.update({k: v for k, v in parsed.items() if k in LAYOUT_KEYS})
    for key in (
        "motif_center_y_pct",
        "motif_box_w_pct",
        "motif_box_h_pct",
        "watermark_pos",
        "watermark_y_pct",
        "pi_alpha",
        "watermark_alpha",
        "pi_alpha_scale",
        "watermark_alpha_scale",
    ):
        val = getattr(args, key)
        if val is not None:
            layout_override[key] = val
    if args.safe_zone_y:
        parts = [float(v) for v in args.safe_zone_y.split(",")]
        if len(parts) != 2:
            raise SystemExit("--safe-zone-y expects START,END")
        layout_override["safe_zone_y"] = parts

    config_path = args.config or (args.config_dir / "config.json")
    config = load_config(config_path)
    config["_config_dir"] = str(config_path.parent)
    if args.logos_dir:
        logos_dir = Path(args.logos_dir)
    elif config.get("logos_dir"):
        logos_dir = Path(str(config["logos_dir"]))
    else:
        logos_dir = args.config_dir / "logos"
    if not logos_dir.is_absolute():
        logos_dir = (config_path.parent / logos_dir).resolve()
    svgs = discover_svgs(logos_dir)
    print(f"Discovered {len(svgs)} SVG files in {logos_dir}", flush=True)
    motifs, watermark, hold_s, morph_s, data_path = build_motifs(
        svgs,
        config,
        args.min_stroke,
        args.stroke_ref,
        args.watermark,
        layout_override,
        args.max_duration,
    )
    cycle_s = len(motifs) * (hold_s + morph_s)
    print(
        f"Compiled {len(motifs)} motifs ({len(svgs)} SVG, "
        f"{sum(1 for m in motifs if m['type'] == 'text')} words, "
        f"{sum(1 for m in motifs if m['id'] == 'svg-interleave')} heartbeat interleave), "
        f"hold={hold_s}s morph={morph_s}s cycle={cycle_s}s, watermark={'set' if watermark else 'empty'}, "
        f"layout={json.dumps(layout_override)}",
        flush=True,
    )
    print(f"Compiled motif data: {data_path}", flush=True)

    from playwright.sync_api import sync_playwright

    with sync_playwright() as playwright:
        if args.control_sheet:
            primary_w, primary_h = args.resolutions[0]
            control = args.control_sheet_out or (args.out_dir / "control-sheet.png")
            render_control_sheet(
                playwright,
                data_path,
                motifs,
                hold_s,
                morph_s,
                control,
                primary_w,
                primary_h,
                layout_override,
                tile_w=args.control_sheet_tile_w,
                cols=args.control_sheet_cols,
                selected=args.control_sheet_frames,
                theme=args.control_sheet_theme,
            )
            return
        if args.preview:
            out = WALLPAPER_DIR / f"preview-{args.preview}.png"
            render_png(playwright, data_path, args.preview, 1920, 1200, 1, 0.0, out)
            return

        args.out_dir.mkdir(parents=True, exist_ok=True)
        primary_w, primary_h = args.resolutions[0]

        for theme in args.themes:
            for width, height in args.resolutions:
                suffix = (
                    ""
                    if (width, height) == (primary_w, primary_h)
                    else f"-{width}x{height}"
                )
                out = args.out_dir / f"{args.stem}-{theme}{suffix}.mp4"
                if not args.skip_video:
                    print(
                        f"Rendering {theme} video {width}x{height} @ {args.fps}fps ({cycle_s}s)...",
                        flush=True,
                    )
                    render_video(
                        playwright,
                        data_path,
                        theme,
                        width,
                        height,
                        out,
                        args.fps,
                        cycle_s,
                        args.crf,
                        args.preset,
                        args.frame_format,
                        args.jpeg_quality,
                        layout_override,
                    )
                    probe(out, width, height, args.fps)
            if not args.skip_png:
                png = args.out_dir / f"{args.stem}-{theme}.png"
                print(f"Rendering {theme} fallback PNG...", flush=True)
                render_png(
                    playwright,
                    data_path,
                    theme,
                    primary_w,
                    primary_h,
                    args.png_dpr,
                    0.0,
                    png,
                    layout_override,
                )

    print("Done.", flush=True)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
