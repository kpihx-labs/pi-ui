# Desktop Live Wallpaper Auto-Sync (GNOME / Hanabi)

This guide explains how to run the π-ui Fluid Flow video wallpaper on Ubuntu / GNOME with automatic Obsidienne (dark) and Brume (light) switching.

## 1. Local Wallpaper Directory

Place the rendered dark and light MP4 loops in:

```bash
~/.local/share/backgrounds/pi-ui/
```

To re-render from source (4K / 1080p):

```bash
uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py \
  --out-dir ~/.local/share/backgrounds/pi-ui/
```

## 2. Activate Hanabi (GNOME Video Wallpaper Extension)

```bash
bash wallpaper/activate_hanabi.sh
```

## 3. Automatic Dark / Light Sync Service

The user systemd service `pi-ui-wallpaper-sync.service` watches GNOME's `color-scheme` setting and switches the active video live:

```bash
systemctl --user enable --now pi-ui-wallpaper-sync.service
systemctl --user status pi-ui-wallpaper-sync.service
```
