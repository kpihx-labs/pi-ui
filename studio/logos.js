import { copyText, downloadDataUrl, isDark, toast } from "./core.js?v=4";

const LOGOS = [
  ["pi-ui", "π-ui"],
  ["labs", "KπX-Labs"],
  ["kpihx", "KπX"],
  ["fluid", "Fluid"],
  ["ai", "AI Gateway"],
  ["find", "Find"],
  ["homelab", "Homelab"],
  ["sciencurious", "ScienCurious"],
  ["techskills", "TechSkills"],
  ["hypehorizon", "HypeHorizon"],
  ["cloud", "Cloud"]
];

const INK = {
  dark: { ink: "#ffffff", accent: "#d4a15e" },
  light: { ink: "#050c12", accent: "#1d6f96" }
};

const rawCache = new Map();
const resolvedCache = new Map();

async function fetchSvg(name) {
  if (rawCache.has(name)) return rawCache.get(name);
  const res = await fetch(`logos/${name}.svg`);
  const text = res.ok ? await res.text() : "";
  rawCache.set(name, text);
  return text;
}

function resolveSvg(raw, mode) {
  const key = `${raw.length}:${mode}`;
  if (resolvedCache.has(key)) return resolvedCache.get(key);
  const { ink, accent } = INK[mode];
  let out = raw.replace(/<style>[\s\S]*?<\/style>/, `<style>:root{--logo-ink:${ink};--logo-accent:${accent}}</style>`);
  out = out.replace(/var\(--logo-ink,\s*currentColor\)/g, ink);
  out = out.replace(/var\(--logo-accent,\s*[^)]+\)/g, accent);
  out = out.replace(/var\(--logo-ink\)/g, ink);
  out = out.replace(/var\(--logo-accent\)/g, accent);
  resolvedCache.set(key, out);
  return out;
}

function svgDataUrl(svg) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

async function renderPng(name, mode, size = 512) {
  const raw = await fetchSvg(name);
  if (!raw) return;
  const url = svgDataUrl(resolveSvg(raw, mode));
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  downloadDataUrl(canvas.toDataURL("image/png"), `${name}-${mode}.png`);
  toast(`${name}-${mode}.png · ${size}px`);
}

export function mountLogos() {
  const root = document.getElementById("panel-logos");
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">02 / Identity</div>
        <h1 class="studio-title">Logos &amp; Favicons</h1>
        <p class="studio-sub">Eleven adaptive brands, 2 tokens, from 16px to 512px.</p>
      </div>
      <span class="studio-head-note">Vector SVG · 512px PNG</span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Interactive Preview</span>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <div class="studio-seg" id="logo-bg">
            <button type="button" data-bg="dark" class="active">Obsidienne</button>
            <button type="button" data-bg="light">Brume</button>
            <button type="button" data-bg="checker">Checker</button>
          </div>
          <div class="studio-field" style="min-width:190px;">
            <label for="logo-size">Size <span id="logo-size-val">96px</span></label>
            <div style="display:flex;align-items:center;gap:6px;">
              <input id="logo-size" type="range" min="16" max="512" step="1" value="96" style="flex:1;" />
              <button type="button" class="studio-reset-btn" id="logo-size-reset" title="Reset size to 96px" aria-label="Reset size to 96px">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div class="logo-grid" id="logo-grid"></div>
    </div>
  `;

  const grid = root.querySelector("#logo-grid");
  const sizeInput = root.querySelector("#logo-size");
  const sizeVal = root.querySelector("#logo-size-val");
  const bgSeg = root.querySelector("#logo-bg");
  let bg = "dark";
  let size = 96;

  grid.innerHTML = LOGOS.map(([name, label]) => `
    <div class="logo-card" data-logo="${name}" data-pi-logo="${name}" tabindex="0">
      <div class="logo-stage" data-bg="dark">
        <img alt="${label}" src="" />
      </div>
      <div class="logo-card-name"><span>${label}</span><span style="color:var(--k-text-muted);font-size:10px;">${name}.svg</span></div>
      <div class="logo-card-actions">
        <button type="button" class="studio-btn" data-act="svg">SVG</button>
        <button type="button" class="studio-btn" data-act="dark">PNG Dark</button>
        <button type="button" class="studio-btn" data-act="light">PNG Light</button>
      </div>
    </div>
  `).join("");

  function updatePreviews() {
    const mode = bg === "light" ? "light" : bg === "dark" ? "dark" : (isDark() ? "dark" : "light");
    const limit = 200;
    const scale = size > limit ? limit / size : 1;
    sizeVal.textContent = `${size}px${scale < 1 ? " · scaled" : ""}`;
    grid.querySelectorAll(".logo-card").forEach(async (card) => {
      const name = card.dataset.logo;
      const stage = card.querySelector(".logo-stage");
      const img = card.querySelector("img");
      stage.dataset.bg = bg;
      const raw = await fetchSvg(name);
      if (!raw) return;
      img.src = svgDataUrl(resolveSvg(raw, mode));
      img.style.width = `${size}px`;
      img.style.height = `${size}px`;
      img.style.transform = scale < 1 ? `scale(${scale})` : "none";
    });
  }

  sizeInput.addEventListener("input", () => { size = Number(sizeInput.value); updatePreviews(); });
  root.querySelector("#logo-size-reset").addEventListener("click", () => {
    size = 96;
    sizeInput.value = "96";
    updatePreviews();
    toast("Size reset to 96px");
  });
  bgSeg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    bg = b.dataset.bg;
    bgSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
    updatePreviews();
  });
  window.addEventListener("pi-theme", updatePreviews);

  grid.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const card = b.closest(".logo-card");
    const name = card.dataset.logo;
    const act = b.dataset.act;
    const raw = await fetchSvg(name);
    if (!raw) return;
    if (act === "svg") {
      await copyText(raw, `${name}.svg copied`);
    } else {
      await renderPng(name, act, 512);
    }
  });

  updatePreviews();
}
