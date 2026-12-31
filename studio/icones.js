import { copyText, isDark, toast } from "./core.js?v=4";

const APK_URL = "exports/pi-ui.apk";
const REPO_ANDROID_URL = "https://github.com/kpihx-labs/pi-ui-android";
const DESKTOP_GUIDE_URL = "wallpaper/DESKTOP_SETUP.md";

const VIDEO_PATHS = {
  mobile: {
    dark: "exports/wallpapers/pi-ui-mobile-dark.mp4",
    light: "exports/wallpapers/pi-ui-mobile-light.mp4"
  },
  desktop: {
    dark: "exports/wallpapers/pi-ui-desktop-dark.mp4",
    light: "exports/wallpapers/pi-ui-desktop-light.mp4"
  }
};

export function mountIcones() {
  const root = document.getElementById("panel-icones");
  const hasNative = typeof window.PiUiNative !== "undefined";
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">05 / System</div>
        <h1 class="studio-title">Icons &amp; Wallpapers</h1>
        <p class="studio-sub">36 geometric 1.5px icons and live π wallpapers for mobile and desktop.</p>
      </div>
      <span class="studio-head-note">SVG 24 x 24 · Android · Desktop</span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Collection</span>
        <span class="studio-head-note">36 icons · Click to copy SVG</span>
      </div>
      <div class="icon-grid" id="icon-grid"></div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Live Wallpapers</span>
        <span class="studio-head-note" id="wp-theme-note"></span>
      </div>
      <div class="studio-panel-grid">
        <div class="studio-box">
          <div class="studio-box-label">Android · Mobile</div>
          <p style="font-size:13.5px;color:var(--k-text-secondary);line-height:1.5;">Autonomous Live Wallpaper app with automatic Obsidienne / Brume switching and battery-safe pause.</p>
          <div class="wallpaper-preview-wrap">
            <video id="wp-mobile-video" class="wallpaper-preview-video mobile" autoplay loop muted playsinline></video>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a class="studio-btn studio-btn-primary" href="${APK_URL}" download="pi-ui.apk">Download APK</a>
            <a class="studio-btn" id="wp-mobile-dl" href="${VIDEO_PATHS.mobile.dark}" download>Download Video</a>
            <a class="studio-btn" href="${REPO_ANDROID_URL}" target="_blank" rel="noopener noreferrer">Source</a>
            ${hasNative ? `<button type="button" class="studio-btn studio-btn-primary" id="native-apply">Apply Live Wallpaper</button>` : ""}
          </div>
        </div>

        <div class="studio-box">
          <div class="studio-box-label">Desktop · 1080p Loop</div>
          <p style="font-size:13.5px;color:var(--k-text-secondary);line-height:1.5;">Seamless Fluid Flow video wallpaper. Switches automatically with your OS light/dark preference.</p>
          <div class="wallpaper-preview-wrap">
            <video id="wp-desktop-video" class="wallpaper-preview-video" autoplay loop muted playsinline></video>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <a class="studio-btn studio-btn-primary" id="wp-desktop-dl" href="${VIDEO_PATHS.desktop.dark}" download>Download Video</a>
            <a class="studio-btn" href="${DESKTOP_GUIDE_URL}" target="_blank" rel="noopener noreferrer">Desktop Auto-Sync Guide</a>
          </div>
        </div>
      </div>
    </div>
  `;

  const grid = root.querySelector("#icon-grid");
  const mobileVideo = root.querySelector("#wp-mobile-video");
  const desktopVideo = root.querySelector("#wp-desktop-video");
  const mobileDl = root.querySelector("#wp-mobile-dl");
  const desktopDl = root.querySelector("#wp-desktop-dl");
  const themeNote = root.querySelector("#wp-theme-note");

  function syncWallpapers() {
    const mode = isDark() ? "dark" : "light";
    const label = mode === "dark" ? "Obsidienne" : "Brume";
    themeNote.textContent = `Preview & download: ${label}`;
    const mSrc = VIDEO_PATHS.mobile[mode];
    const dSrc = VIDEO_PATHS.desktop[mode];
    if (mobileVideo.getAttribute("src") !== mSrc) {
      mobileVideo.setAttribute("src", mSrc);
      mobileVideo.load();
      mobileVideo.play().catch(() => {});
    }
    if (desktopVideo.getAttribute("src") !== dSrc) {
      desktopVideo.setAttribute("src", dSrc);
      desktopVideo.load();
      desktopVideo.play().catch(() => {});
    }
    mobileDl.href = mSrc;
    mobileDl.download = `pi-ui-mobile-${mode}.mp4`;
    mobileDl.textContent = `Download Video (${label})`;
    desktopDl.href = dSrc;
    desktopDl.download = `pi-ui-desktop-${mode}.mp4`;
    desktopDl.textContent = `Download Video (${label})`;
  }

  window.addEventListener("pi-theme", syncWallpapers);
  syncWallpapers();

  root.addEventListener("click", (e) => {
    if (e.target.closest("#native-apply")) {
      try {
        window.PiUiNative.applyLiveWallpaper();
        toast("Live Wallpaper picker opened");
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
