import { copyText, toast } from "./studio.js";

const CLI = [
  ["Desktop", "uv run --no-project --with playwright python3 wallpaper/generate_wallpaper.py"],
  ["Hanabi", "bash wallpaper/activate_hanabi.sh"],
  ["Sync", "systemctl --user restart kui-wallpaper-sync.service"],
  ["Android", "(cd wallpaper/android && ./gradlew assembleDebug assembleRelease --offline)"]
];

export function mountIcones() {
  const root = document.getElementById("panel-icones");
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">05 / Systeme</div>
        <h1 class="studio-title">Icones &amp; Wallpapers</h1>
        <p class="studio-sub">24 icônes géométriques 1.5px et moteur π vivant sur bureau et mobile.</p>
      </div>
      <span class="studio-head-note">SVG 24 x 24 · Hanabi · com.kui.wallpaper</span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Collection</span>
        <span class="studio-head-note">Cliquer pour copier le SVG</span>
      </div>
      <div class="icon-grid" id="icon-grid"></div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head"><span class="studio-sec-title">Bureau · Ubuntu Hanabi</span></div>
      <div class="studio-panel-grid">
        <div class="studio-box">
          <div class="studio-box-label">M1 Orthogonal Flux</div>
          <p style="font-size:13.5px;color:var(--k-text-secondary);">Boucle vidéo D1 / L1 à 30fps, grille orthogonale 15px, emblème unique centré. Le service utilisateur synchronise le thème GNOME en direct.</p>
        </div>
        <div class="studio-box">
          <div class="studio-box-label">Commandes</div>
          <div class="cli-block" id="cli-desktop"></div>
        </div>
      </div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head"><span class="studio-sec-title">Mobile · Android com.kui.wallpaper</span></div>
      <div class="studio-panel-grid">
        <div class="studio-box">
          <div class="studio-box-label">Fond vivant autonome</div>
          <p style="font-size:13.5px;color:var(--k-text-secondary);">Service Android Live Wallpaper sans dépendance tierce. Lecture MP4 muette en boucle, pause automatique, remplacement du fichier sans reconstruire l'APK.</p>
        </div>
        <div class="studio-box">
          <div class="studio-box-label">Compilation</div>
          <div class="cli-block" id="cli-mobile"></div>
        </div>
      </div>
    </div>
  `;

  const grid = root.querySelector("#icon-grid");
  root.querySelector("#cli-desktop").innerHTML = CLI.slice(0, 3).map(([label, cmd]) => `
    <div class="cli-line"><code>${cmd}</code><button type="button" class="studio-btn" data-cmd="${cmd}" style="min-height:24px;padding:2px 7px;font-size:10px;">${label}</button></div>
  `).join("");
  root.querySelector("#cli-mobile").innerHTML = `
    <div class="cli-line"><code>${CLI[3][1]}</code><button type="button" class="studio-btn" data-cmd="${CLI[3][1]}" style="min-height:24px;padding:2px 7px;font-size:10px;">Copier</button></div>
    <div style="margin-top:8px;color:var(--k-text-muted);">Fichier : getExternalFilesDir(null)/wallpaper.mp4</div>
  `;

  root.addEventListener("click", (e) => {
    const cmdBtn = e.target.closest("button[data-cmd]");
    if (cmdBtn) {
      copyText(cmdBtn.dataset.cmd, "Commande copiee");
      return;
    }
    const tile = e.target.closest(".icon-tile");
    if (!tile) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${tile.dataset.path}</svg>`;
    copyText(svg, `${tile.dataset.name}.svg copie`);
  });

  fetch("icons/icons.json")
    .then((r) => r.json())
    .then((data) => {
      grid.innerHTML = Object.entries(data.icons).map(([name, path]) => `
        <button type="button" class="icon-tile" data-name="${name}" data-path="${path.replace(/"/g, "&quot;")}" title="Copier ${name}.svg">
          <svg width="20" height="20" viewBox="${data.viewBox}" fill="none" stroke="currentColor" stroke-width="${data.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>
          <span>${name}</span>
        </button>
      `).join("");
    })
    .catch(() => toast("icons.json indisponible"));
}
