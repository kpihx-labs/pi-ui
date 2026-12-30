# M1 Orthogonal Flux - Sovereign SVG Pi Mosaic Wallpaper

Agnostic, offline, 100% SVG-driven dynamic wallpaper generator for Ubuntu GNOME Wayland.

**Everything in pi-ui code.** All wallpaper preferences (logo folder, pi words, watermark, timing) live in `wallpaper/configs/` and point to `logos/` via `"logos_dir": "../../logos"`. Zero `~/.config/k-ui-wallpaper/` or `~/.config/pi-ui/` directory is used.

## V2 Design

- **Auto-discovery**: every `*.svg` in `logos/` (resolved from `wallpaper/configs/config.json` `logos_dir`, or `--logos-dir`) is scanned at runtime. No hardcoded motif list.
- **Stroke auto-thickening (6px)**: during rasterization, every SVG stroke is normalized to at least `6px` at a 100px reference width (`--min-stroke 6 --stroke-ref 100`), and fills/opacities are forced to full white so every logo and map is instantly recognizable in `π`.
- **Uniform opacity**: every visible `π` glyph has weight `w = 1.0` (zero shimmer, zero faint glyphs) at the exact subtle site levels: D1 Obsidienne `rgba(224, 224, 228, 0.25)`, L1 Brume `rgba(66, 138, 176, 0.42)`; watermark `0.20` / `0.32`.
- **15px orthogonal grid**: single centered emblem with generous negative space, no full-screen tapestry, no text inside SVGs.
- **Contemplative rhythm**: `5.0s` hold + `1.5s` M1 Orthogonal Flux morph per motif, deterministic over normalized time `t` so frame `t = 1` equals frame `t = 0` exactly.
- **Static pi signature**: `--watermark` / `config.json` renders a discreet `π`-glyph signature on a dedicated fine micro-grid (>= 8 net rows) fixed in the bottom-right corner with generous margins (48px right, 40px bottom), clear of the Ubuntu dock. Default is empty in repo code.
- **Locked themes**: exact D1 Obsidienne (`dark`) and L1 Brume (`light`) gradients from `../tokens/tokens.css`, cached offscreen.
- **Word motifs**: `words` in `config.json` are interleaved after every 2 SVGs as `π`-character mosaics on the 15px grid, with 2-line wrapping and >= 10 net rows of `π` per letter.
- **Heartbeat interleave**: `interleave_svg` + `interleave_every` in `config.json` re-insert a chosen SVG (e.g. the `π` symbol) every N motifs, never twice in a row.
- **Portrait mobile safe zone**: when `height > width` (or `portrait=1`), the emblem is placed in the lower-middle band via `motif_center_y_pct`, `motif_box_w_pct`, `motif_box_h_pct` and `safe_zone_y`, and the signature is centered via `watermark_pos: "bottom-center"` and `watermark_y_pct`. Landscape geometry stays unchanged. Layout can be set in config JSON (`"layout": {...}`), via `--layout` / individual CLI flags, or via URL parameters in `render.html`.
- **Custom sequences and duration caps**: `sequence` in config JSON selects an ordered subset of compiled motif names, and `max_duration_s` (or `--max-duration`) tightens hold/morph timing so a loop fits a strict duration budget.

## Files

| File | Role |
| --- | --- |
| `render.html` | Standalone HTML5 M1 V2 engine. Consumes injected `window.__PI_DATA__` and exposes `window.__PI_WALLPAPER__.renderAt(t)`. |
| `generate_wallpaper.py` | Auto-discovers SVGs, reads user config, renders MP4 loops, 4K PNG fallbacks and a control sheet. |
| `sync_scheme.py` | Watches `org.gnome.desktop.interface color-scheme` and switches D1/L1 live video + static PNG. |
| `activate_hanabi.sh` | User-level Hanabi install, enable, auto-pause and systemd user service setup. |

## Wallpaper configuration (inside pi-ui)

`logos/` is the drop-in folder: drop any `*.svg` there and re-run the generator.

`wallpaper/configs/config.json` (plus `config-mobile.json` and `config-mobile-lock15.json`):

```json
{
  "logos_dir": "../../logos",
  "watermark": "<signature rendered in pi glyphs>",
  "hold_s": 5.0,
  "morph_s": 1.5,
  "words": ["<word>", "<word>"],
  "interleave_svg": "pi.svg",
  "interleave_every": 3
}
```

The compiled motif data is written to `wallpaper/configs/motifs.data.js` (gitignored).

## Generate

```bash
cd /path/to/pi-ui
uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py
```

Options:

```bash
uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py \
  --logos-dir "$HOME/Labs/KpihX-Labs/pi-ui/logos" \
  --config "$HOME/Labs/KpihX-Labs/pi-ui/wallpaper/configs/config.json" \
  --fps 30 --crf 16 --min-stroke 6 --frame-format jpeg --jpeg-quality 0.98
```

Visual control of all 21 motifs:

```bash
uv run --no-project --with playwright --with pillow python3 wallpaper/generate_wallpaper.py --control-sheet
```

Outputs in `~/.local/share/backgrounds/pi-ui/`:

- `kui-logos-dark.mp4`, `kui-logos-light.mp4` - 1920x1200, 30fps, H.264/yuv420p, seamless loops.
- `kui-logos-dark-1920x1080.mp4`, `kui-logos-light-1920x1080.mp4` - 1920x1080 variants for 16:9 displays.
- `kui-logos-dark.png`, `kui-logos-light.png` - 3840x2400 supersampled 4K lockscreen / native fallback.
- `kui-logos-dark-3840x2160.png`, `kui-logos-light-3840x2160.png` - 4K 16:9 variants.
- `control-sheet.png` - visual control grid of every motif.

## Activate 60fps / 30fps video wallpaper on Ubuntu GNOME Wayland (no sudo)

Verified on GNOME Shell 50.1 / Wayland. **Hanabi** (`hanabi-extension@jeffshee.github.io`, `main` branch) targets GNOME 50+, Wayland only, and installs entirely in `~/.local/share/gnome-shell/extensions/hanabi-extension@jeffshee.github.io`. Build tools (`git`, `meson`, `ninja`, `node`, `npm`) and `gstreamer1.0-gtk4` provide `gtk4paintablesink`, so **no sudo is required**. Hanabi source lives in `~/.local/share/pi-ui/hanabi-src`.

```bash
bash wallpaper/activate_hanabi.sh
```

It configures:

```bash
gsettings set io.github.jeffshee.hanabi-extension video-path "$HOME/.local/share/backgrounds/pi-ui/kui-logos-dark.mp4"
gsettings set io.github.jeffshee.hanabi-extension content-fit 2
gsettings set io.github.jeffshee.hanabi-extension pause-on-maximize-or-fullscreen 0
gsettings set io.github.jeffshee.hanabi-extension mute true
gsettings set org.gnome.desktop.background picture-uri "file://$HOME/.local/share/backgrounds/pi-ui/kui-logos-light.png"
gsettings set org.gnome.desktop.background picture-uri-dark "file://$HOME/.local/share/backgrounds/pi-ui/kui-logos-dark.png"
```

Notes:

- On Wayland, a freshly installed GNOME Shell extension activates after **logout / login** (`gnome-extensions enable` cannot reload the running Shell).
- `content-fit=2` uses Cover scaling, and `pause-on-maximize-or-fullscreen=0` keeps the video visible when windows are maximized.
- `sync_scheme.py` monitors `org.gnome.desktop.interface color-scheme`: `prefer-dark` selects D1 Obsidienne video, `default` selects L1 Brume video, and both static PNG slots stay aligned.
- `activate_hanabi.sh` installs a **user** systemd unit (`~/.config/systemd/user/pi-ui-wallpaper-sync.service`). No system-level service and no sudo.

Alternative (user Flatpak, no sudo):

```bash
flatpak install -y flathub io.github.jeffshee.Hidamari
flatpak run io.github.jeffshee.Hidamari
```

Hidamari supports GNOME Wayland, but its maximize/fullscreen auto-pause is X11-only, so Hanabi is preferred here.

### System-level sudo command (only if needed)

On other distributions where the GTK4 GStreamer media backend is missing, video playback may fail. In that case only, a system package is required (do not force it):

```bash
sudo apt install libgtk-4-media-gstreamer
```

## Android live wallpaper (agnostic, no third-party dependencies)

The `android/` submodule builds the `com.piui.app` APK with `PiUiWallpaperService` and `MainActivity`. It plays a silent looping MP4 with `VIDEO_SCALING_MODE_SCALE_TO_FIT_WITH_CROPPING`, pauses when hidden, and reads `wallpaper-dark.mp4` / `wallpaper-light.mp4` from `getExternalFilesDir(null)` first (no storage permission needed), then `/sdcard/DCIM/Pi-UI-Wallpapers/`. Updating the video requires only replacing an MP4, no APK rebuild.

## Verify

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_frames,duration \
  -of default=noprint_wrappers=1 "$HOME/.local/share/backgrounds/pi-ui/kui-logos-dark.mp4"

python3 scripts/check_ui.py wallpaper
```
