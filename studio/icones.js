import { copyText, toast } from "./studio.js";

const APK_URL = "https://github.com/kpihx-labs/pi-ui-android/releases/latest/download/pi-ui-v1.0.0.apk";
const RELEASE_URL = "https://github.com/kpihx-labs/pi-ui-android/releases/tag/v1.0.0";

const CLI_DESKTOP = [
  ["Render", "uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py --out-dir ~/.local/share/backgrounds/pi-ui/"],
  ["Hanabi", "bash wallpaper/activate_hanabi.sh"],
  ["Sync", "systemctl --user restart pi-ui-wallpaper-sync.service"],
  ["Output", "ls ~/.local/share/backgrounds/pi-ui/"]
];

const CLI_MOBILE = "(cd android && ./gradlew assembleDebug assembleRelease --offline)";

export function mountIcones() {
  const root = document.getElementById("panel-icones");
  const hasNative = typeof window.PiUiNative !== "undefined";
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">05 / System</div>
        <h1 class="studio-title">Icons &amp; Wallpapers</h1>
        <p class="studio-sub">24 geometric 1.5px icons and a live π engine for desktop and mobile.</p>
      </div>
      <span class="studio-head-note">SVG 24 x 24 · Hanabi · com.piui.app</span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Collection</span>
        <span class="studio-head-note">Click to copy SVG</span>
      </div>
      <div class="icon-grid" id="icon-grid"></div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head"><span class="studio-sec-title">Mobile · π-ui v1.0.0 APK (Android)</span></div>
      <div class="studio-panel-grid">
        <div class="studio-box">
          <div class="studio-box-label">Autonomous Live Wallpaper</div>
          <p style="font-size:13.5px;color:var(--k-text-secondary);line-height:1.55;">Android Live Wallpaper service with no third-party dependency. Silent looping MP4, automatic pause, and video replacement without rebuilding the APK.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
            <a class="studio-btn studio-btn-primary" href="${APK_URL}" download>Download APK</a>
            <a class="studio-btn" href="${RELEASE_URL}" target="_blank" rel="noopener noreferrer">Release v1.0.0</a>
            <a class="studio-btn" href="https://github.com/kpihx-labs/pi-ui-android" target="_blank" rel="noopener noreferrer">Source (android/)</a>
          </div>
          ${hasNative ? `
          <div class="studio-box-label" style="margin-top:18px;">Native Bridge · π-ui Android WebView</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="studio-btn studio-btn-primary" id="native-apply">Apply Live Wallpaper</button>
            <button type="button" class="studio-btn" id="native-status">Check Wallpaper Status</button>
          </div>
          ` : `<div style="margin-top:14px;font-family:var(--k-font-mono);font-size:11px;color:var(--k-text-muted);">1-tap Apply Live Wallpaper unlocks inside the π-ui Android app.</div>`}
        </div>
        <div class="studio-box">
          <div class="studio-box-label">Build from android/ submodule</div>
          <div class="cli-block" id="cli-mobile"></div>
          <div style="margin-top:8px;font-family:var(--k-font-mono);font-size:11px;color:var(--k-text-muted);">Video: getExternalFilesDir(null)/wallpaper.mp4</div>
        </div>
      </div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head"><span class="studio-sec-title">Desktop · Ubuntu Hanabi</span></div>
      <div class="studio-panel-grid">
        <div class="studio-box">
          <div class="studio-box-label">M1 Fluid Flow</div>
          <p style="font-size:13.5px;color:var(--k-text-secondary);line-height:1.55;">D1 / L1 30fps video loop, 15px orthogonal grid, single centered emblem. The user service syncs the GNOME theme live into ~/.local/share/backgrounds/pi-ui/.</p>
        </div>
        <div class="studio-box">
          <div class="studio-box-label">Commands</div>
          <div class="cli-block" id="cli-desktop"></div>
        </div>
      </div>
    </div>
  `;

  const grid = root.querySelector("#icon-grid");
  root.querySelector("#cli-desktop").innerHTML = CLI_DESKTOP.map(([label, cmd]) => `
    <div class="cli-line"><code>${cmd}</code><button type="button" class="studio-btn" data-cmd="${cmd}" style="min-height:24px;padding:2px 7px;font-size:10px;">${label}</button></div>
  `).join("");
  root.querySelector("#cli-mobile").innerHTML = `
    <div class="cli-line"><code>${CLI_MOBILE}</code><button type="button" class="studio-btn" data-cmd="${CLI_MOBILE}" style="min-height:24px;padding:2px 7px;font-size:10px;">Copy</button></div>
  `;

  root.addEventListener("click", (e) => {
    const cmdBtn = e.target.closest("button[data-cmd]");
    if (cmdBtn) {
      copyText(cmdBtn.dataset.cmd, "Command copied");
      return;
    }
    if (e.target.closest("#native-apply")) {
      try {
        window.PiUiNative.applyLiveWallpaper();
        toast("Live Wallpaper picker opened");
      } catch {
        toast("Native bridge unavailable");
      }
      return;
    }
    if (e.target.closest("#native-status")) {
      try {
        const status = window.PiUiNative.getStatus();
        toast(String(status).slice(0, 90));
      } catch {
        toast("Native bridge unavailable");
      }
      return;
    }
    const tile = e.target.closest(".icon-tile");
    if (!tile) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${tile.dataset.path}</svg>`;
    copyText(svg, `${tile.dataset.name}.svg copied`);
  });

  fetch("icons/icons.json")
    .then((r) => r.json())
    .then((data) => {
      grid.innerHTML = Object.entries(data.icons).map(([name, path]) => `
        <button type="button" class="icon-tile" data-name="${name}" data-path="${path.replace(/"/g, "&quot;")}" title="Copy ${name}.svg">
          <svg width="20" height="20" viewBox="${data.viewBox}" fill="none" stroke="currentColor" stroke-width="${data.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>
          <span>${name}</span>
        </button>
      `).join("");
    })
    .catch(() => toast("icons.json unavailable"));
}
