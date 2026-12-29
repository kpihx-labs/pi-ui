import { copyText, isDark } from "./studio.js";

const PALETTES = {
  dark: [
    ["--k-bg-root", "#040405", "Root"],
    ["--k-bg-surface", "rgba(14, 14, 16, 0.74)", "Surface"],
    ["--k-bg-raised", "rgba(22, 22, 26, 0.90)", "Raised"],
    ["--k-border-subtle", "rgba(255, 255, 255, 0.12)", "Border subtle"],
    ["--k-border-strong", "rgba(255, 255, 255, 0.28)", "Border strong"],
    ["--k-text-primary", "#ffffff", "Ink primary"],
    ["--k-text-secondary", "#dcdce4", "Ink secondary"],
    ["--k-text-muted", "#a6a6b0", "Ink muted"],
    ["--k-accent", "#d4a15e", "Accent amber"],
    ["--k-btn-bg", "#ffffff", "Action fill"]
  ],
  light: [
    ["--k-bg-root", "#d7e7f2", "Root"],
    ["--k-bg-surface", "rgba(248, 252, 255, 0.66)", "Surface"],
    ["--k-bg-raised", "rgba(255, 255, 255, 0.84)", "Raised"],
    ["--k-border-subtle", "rgba(15, 38, 56, 0.16)", "Border subtle"],
    ["--k-border-strong", "rgba(15, 38, 56, 0.34)", "Border strong"],
    ["--k-text-primary", "#050c12", "Ink primary"],
    ["--k-text-secondary", "#152a3a", "Ink secondary"],
    ["--k-text-muted", "#355064", "Ink muted"],
    ["--k-accent", "#1d6f96", "Accent glacier"],
    ["--k-btn-bg", "#050c12", "Action fill"]
  ]
};

export function mountTokens() {
  const root = document.getElementById("panel-tokens");
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">01 / Foundation</div>
        <h1 class="studio-title">Tokens &amp; Primitives</h1>
        <p class="studio-sub">D1 Obsidienne, L1 Brume, T3 Net. Two tokens, two radii, zero noise.</p>
      </div>
      <span class="studio-head-note" id="tokens-active-theme"></span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Palette live</span>
        <div class="studio-seg" id="palette-theme">
          <button type="button" data-pal="dark">D1 Obsidienne</button>
          <button type="button" data-pal="light">L1 Brume</button>
        </div>
      </div>
      <div class="swatch-grid" id="swatch-grid"></div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head"><span class="studio-sec-title">T3 Net typography</span></div>
      <div class="type-specimen">
        <div class="studio-box">
          <div class="studio-box-label">Display / Inter 600</div>
          <div style="font-size:32px;font-weight:600;letter-spacing:-0.03em;line-height:1.15;">Des systèmes souverains à l'intelligence ambiante.</div>
          <p style="font-size:13.5px;color:var(--k-text-secondary);margin-top:10px;">Une ligne claire, un seul propos.</p>
        </div>
        <div class="studio-box">
          <div class="studio-box-label">Mono / JetBrains Mono 500</div>
          <div style="font-family:var(--k-font-mono);font-size:14px;color:var(--k-text-primary);">--k-font-sans: "Inter"</div>
          <div style="font-family:var(--k-font-mono);font-size:12px;color:var(--k-text-secondary);margin-top:8px;">--k-font-mono: "JetBrains Mono"</div>
          <div style="font-family:var(--k-font-mono);font-size:11px;color:var(--k-accent);margin-top:14px;">T3 Net · contraste maximum, zéro ambiguïté</div>
        </div>
      </div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head"><span class="studio-sec-title">Primitive .k-card</span><span class="studio-head-note">Survoler pour révéler l'accent</span></div>
      <div class="studio-panel-grid">
        <a class="k-card" href="#labo" data-demo-card>
          <div class="k-card-top">
            <h3>Litote</h3>
            <span class="k-card-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></span>
          </div>
          <p>Un titre, une ligne, le reste au survol.</p>
          <div class="k-reveal">--k-accent · 4px / 8px · zero bruit</div>
        </a>
        <a class="k-card" href="#logos" data-demo-card>
          <div class="k-card-top">
            <h3>Adaptive</h3>
            <span class="k-card-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></span>
          </div>
          <p>Deux themes, une seule geometrie.</p>
          <div class="k-reveal">D1 Obsidienne · L1 Brume · T3 Net</div>
        </a>
      </div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head"><span class="studio-sec-title">Espacements &amp; rayons</span></div>
      <div class="studio-panel-grid">
        <div class="studio-box" id="spacing-list"></div>
        <div class="studio-box" id="radius-list"></div>
      </div>
    </div>
  `;

  const grid = root.querySelector("#swatch-grid");
  const seg = root.querySelector("#palette-theme");
  const activeNote = root.querySelector("#tokens-active-theme");

  function renderSwatches(key) {
    activeNote.textContent = key === "dark" ? "D1 Obsidienne actif" : "L1 Brume actif";
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.pal === key));
    grid.innerHTML = PALETTES[key].map(([variable, value, label]) => `
      <div class="swatch" data-hex="${value}" data-var="${variable}">
        <div class="swatch-chip" style="background:${value}"></div>
        <div class="swatch-body">
          <div class="swatch-name">${label}</div>
          <div class="swatch-val">${value}</div>
          <div style="display:flex;gap:5px;margin-top:8px;">
            <button type="button" class="studio-btn" data-copy="hex" style="min-height:26px;padding:4px 7px;font-size:10px;">Hex</button>
            <button type="button" class="studio-btn" data-copy="var" style="min-height:26px;padding:4px 7px;font-size:10px;">Var</button>
          </div>
        </div>
      </div>
    `).join("");
  }

  grid.addEventListener("click", (e) => {
    const swatch = e.target.closest(".swatch");
    if (!swatch) return;
    const btn = e.target.closest("button");
    const mode = btn ? btn.dataset.copy : "hex";
    const value = mode === "var" ? `var(${swatch.dataset.var})` : swatch.dataset.hex;
    copyText(value, value + " copie");
  });
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    renderSwatches(b.dataset.pal);
  });
  window.addEventListener("pi-theme", () => renderSwatches(isDark() ? "dark" : "light"));
  renderSwatches(isDark() ? "dark" : "light");

  const spacing = [
    ["--k-radius-sm", "4px"],
    ["--k-radius-md", "8px"],
    ["grid micro", "15px"],
    ["card gap", "14px"],
    ["section pad", "20px / 28px"],
    ["shell max", "1240px"]
  ];
  root.querySelector("#spacing-list").innerHTML = `
    <div class="studio-box-label">Radii &amp; geometry</div>
    ${spacing.map(([k, v]) => `<div class="token-row"><code>${k}</code><span>${v}</span></div>`).join("")}
  `;
  root.querySelector("#radius-list").innerHTML = `
    <div class="studio-box-label">Locked rules</div>
    <div class="token-row"><code>border-radius</code><span>4px / 8px / 50%</span></div>
    <div class="token-row"><code>icon button</code><span>36 x 36px</span></div>
    <div class="token-row"><code>theme attr</code><span>data-theme</span></div>
    <div class="token-row"><code>guardrail</code><span>scripts/check_ui.py</span></div>
    <div class="token-row"><code>em-dash</code><span>interdit</span></div>
  `;
}
