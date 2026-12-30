#!/usr/bin/env python3
"""Auto-switch live video and static fallback wallpapers with GNOME color-scheme.

prefer-dark -> D1 Obsidienne (kui-logos-dark.mp4 / .png)
default     -> L1 Brume (kui-logos-light.mp4 / .png)

No sudo, no third-party Python packages. Watches:
  org.gnome.desktop.interface color-scheme
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

DEFAULT_OUT = Path.home() / ".local" / "share" / "backgrounds" / "pi-ui"
HANABI_SCHEMA = "io.github.jeffshee.hanabi-extension"


def gsettings(*args: str) -> str:
    return subprocess.check_output(["gsettings", *args], text=True).strip()


def has_schema(schema: str) -> bool:
    try:
        return (
            schema
            in subprocess.check_output(
                ["gsettings", "list-schemas"], text=True
            ).splitlines()
        )
    except (OSError, subprocess.CalledProcessError):
        return False


def apply(
    out_dir: Path, force_scheme: str | None = None, use_hanabi: bool = True
) -> str:
    scheme = force_scheme or gsettings(
        "get", "org.gnome.desktop.interface", "color-scheme"
    )
    mode = "dark" if "dark" in scheme.strip().strip("'\"") else "light"

    png = (out_dir / f"kui-logos-{mode}.png").as_uri()
    subprocess.run(
        ["gsettings", "set", "org.gnome.desktop.background", "picture-options", "zoom"],
        check=True,
    )
    subprocess.run(
        [
            "gsettings",
            "set",
            "org.gnome.desktop.background",
            "picture-uri",
            (out_dir / "kui-logos-light.png").as_uri(),
        ],
        check=True,
    )
    subprocess.run(
        [
            "gsettings",
            "set",
            "org.gnome.desktop.background",
            "picture-uri-dark",
            (out_dir / "kui-logos-dark.png").as_uri(),
        ],
        check=True,
    )

    video_note = "hanabi schema absent"
    if use_hanabi and has_schema(HANABI_SCHEMA):
        video = out_dir / f"kui-logos-{mode}.mp4"
        if video.is_file():
            subprocess.run(
                ["gsettings", "set", HANABI_SCHEMA, "video-path", str(video)],
                check=True,
            )
            subprocess.run(
                ["gsettings", "set", HANABI_SCHEMA, "content-fit", "2"], check=True
            )
            subprocess.run(
                [
                    "gsettings",
                    "set",
                    HANABI_SCHEMA,
                    "pause-on-maximize-or-fullscreen",
                    "0",
                ],
                check=True,
            )
            subprocess.run(
                ["gsettings", "set", HANABI_SCHEMA, "mute", "true"], check=True
            )
            video_note = f"video={video.name} fit=cover pause=off"
        else:
            video_note = f"missing {video.name}"

    pretty = scheme.strip().strip("'\"")
    print(
        f"[sync] color-scheme={pretty} mode={mode} png={Path(png).name} {video_note}",
        flush=True,
    )
    return mode


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out-dir", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--once", action="store_true", help="Apply once and exit")
    ap.add_argument(
        "--no-hanabi", action="store_true", help="Only sync static GNOME backgrounds"
    )
    ap.add_argument(
        "--scheme", choices=["prefer-dark", "default"], help="Override detected scheme"
    )
    args = ap.parse_args()

    if not shutil.which("gsettings"):
        raise SystemExit("gsettings not found (GNOME session required)")

    apply(args.out_dir, args.scheme, not args.no_hanabi)
    if args.once:
        return

    monitor = subprocess.Popen(
        ["gsettings", "monitor", "org.gnome.desktop.interface", "color-scheme"],
        stdout=subprocess.PIPE,
        text=True,
    )
    assert monitor.stdout is not None
    try:
        for _ in monitor.stdout:
            apply(args.out_dir, None, not args.no_hanabi)
    except KeyboardInterrupt:
        pass
    finally:
        monitor.terminate()
        monitor.wait(timeout=5)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
