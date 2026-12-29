#!/usr/bin/env bash
# User-level activation of 60fps video wallpaper on Ubuntu GNOME Wayland.
# No sudo required when build tools (meson, ninja, node, npm) are present.
set -euo pipefail

WALLPAPER_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT_DIR="${1:-$HOME/.local/share/backgrounds/k-ui-pi}"
SRC_DIR="$HOME/.local/share/k-ui-wallpaper/hanabi-src"
UUID="hanabi-extension@jeffshee.github.io"
UNIT_NAME="kui-wallpaper-sync.service"

echo "[1/4] Checking user-level build dependencies..."
for tool in git meson ninja node npm gnome-extensions gsettings; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "MISSING: $tool" >&2
    echo "System install would require sudo:" >&2
    echo "  sudo apt install git meson ninja-build nodejs npm" >&2
    exit 1
  fi
done

if [ ! -d "$HOME/.local/share/gnome-shell/extensions/$UUID" ]; then
  echo "[2/4] Installing Hanabi (GNOME 50+ Wayland) into user extensions..."
  mkdir -p "$(dirname "$SRC_DIR")"
  if [ ! -d "$SRC_DIR/.git" ]; then
    git clone --depth 1 https://github.com/jeffshee/gnome-ext-hanabi.git "$SRC_DIR"
  fi
  (cd "$SRC_DIR" && make install)
else
  echo "[2/4] Hanabi already installed in user extensions."
fi

echo "[3/4] Enabling extension and syncing D1/L1 wallpapers..."
if ! gnome-extensions enable "$UUID" 2>/dev/null; then
  # On Wayland a newly installed extension is unknown to the running Shell;
  # pre-register it so it activates automatically after logout/login.
  CURRENT=$(gsettings get org.gnome.shell enabled-extensions)
  if [[ "$CURRENT" != *"$UUID"* ]]; then
    NEW="${CURRENT%]},\"$UUID\"]"
    gsettings set org.gnome.shell enabled-extensions "$NEW"
  fi
fi
python3 "$WALLPAPER_DIR/sync_scheme.py" --out-dir "$OUT_DIR" --once

echo "[4/4] Installing user systemd auto-switch service..."
UNIT_DIR="$HOME/.config/systemd/user"
mkdir -p "$UNIT_DIR"
cat > "$UNIT_DIR/$UNIT_NAME" <<EOF
[Unit]
Description=Sync live video and static wallpapers to GNOME color-scheme
After=graphical-session.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 $WALLPAPER_DIR/sync_scheme.py --out-dir $OUT_DIR
Restart=on-failure

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now "$UNIT_NAME"

echo
echo "Done. On Wayland, a freshly installed GNOME Shell extension activates after logout/login."
echo "To preview without logout: gnome-extensions prefs '$UUID' and pick a video manually."
echo "Auto-pause on maximize is set via pause-on-maximize-or-fullscreen=1."
