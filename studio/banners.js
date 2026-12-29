import { downloadDataUrl, isDark, toast } from "./studio.js";

const FORMATS = {
  "1584x396": "LinkedIn · 1584 x 396",
  "2560x1440": "YouTube · 2560 x 1440",
  "820x312": "Facebook · 820 x 312",
  "1200x630": "OpenGraph · 1200 x 630"
};

const MOTIFS = [
  ["shape:pi", "pi.svg"],
  ["shape:bulb", "bulb.svg"],
  ["shape:africa", "africa.svg"],
  ["shape:cameroon", "cameroon.svg"],
  ["shape:kpihx-hood", "kpihx-hood.svg"],
  ["shape:globe", "globe.svg"],
  ["shape:world", "world.svg"],
  ["text:KπX", "Texte KπX"],
  ["text:LABS", "Texte LABS"],
  ["text:FLUID", "Texte FLUID"]
];

const PRESETS = {
  "kpihx-labs": { format: "1584x396", motif: "shape:bulb", eyebrow: "kpihx-labs.com", title: "KπX-Labs", sub: "Reducing friction between ideas and reality.", file: "banner-kpihx-labs.png" },
  "kpihx": { format: "2560x1440", motif: "shape:kpihx-hood", eyebrow: "kpihx", title: "KπX", sub: "Ideas & System Architect...", file: "banner-kpihx.png" },
  "fluid": { format: "2560x1440", motif: "shape:globe", eyebrow: "Fluid", title: "Fluid", sub: "For a fluid and sovereign infrastructure.", file: "banner-fluid.png" },
  "sciencurious": { format: "2560x1440", motif: "shape:globe", eyebrow: "ScienCurious", title: "ScienCurious", sub: "L'intuition d'abord, les équations ensuite.", file: "banner-sciencurious.png" },
  "techskills": { format: "1200x630", motif: "shape:bulb", eyebrow: "TechSkills", title: "TechSkills", sub: "Repousser les limites du possible.", file: "og-techskills.png" },
  "hypehorizon": { format: "820x312", motif: "shape:world", eyebrow: "HypeHorizon", title: "HypeHorizon", sub: "Regarder l'horizon, garder les pieds sur terre.", file: "banner-hypehorizon.png" }
};

const PRESET_LABELS = {
  "kpihx-labs": "KπX-Labs",
  "kpihx": "KπX",
  "fluid": "Fluid",
  "sciencurious": "ScienCurious",
  "techskills": "TechSkills",
  "hypehorizon": "HypeHorizon"
};

const svgCache = new Map();

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

async function loadSvg(name) {
  if (svgCache.has(name)) return svgCache.get(name);
  const res = await fetch(`pi/shapes/${name}.svg`);
  if (!res.ok) return null;
  const xml = await res.text();
  const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
  const svg = doc.querySelector("svg");
  if (!svg) return null;
  const vb = (svg.getAttribute("viewBox") || "0 0 100 100").trim().split(/[\s,]+/).map(Number);
  const paths = [...svg.querySelectorAll("path")].map((p) => new Path2D(p.getAttribute("d") || ""));
  const data = { vbW: vb[2] || 100, vbH: vb[3] || 100, paths };
  svgCache.set(name, data);
  return data;
}

export function mountBanners() {
  const root = document.getElementById("panel-banners");
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">03 / Publication</div>
        <h1 class="studio-title">Bannieres &amp; Covers</h1>
        <p class="studio-sub">Rendu vectoriel natif, fond orthogonal π, export PNG pleine resolution.</p>
      </div>
      <span class="studio-head-note">4 formats · 6 presets</span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Presets</span>
        <div class="studio-seg" id="banner-presets">
          ${Object.keys(PRESETS).map((k, i) => `<button type="button" data-preset="${k}" class="${i === 0 ? "active" : ""}">${PRESET_LABELS[k]}</button>`).join("")}
        </div>
      </div>
      <div class="banner-stage">
        <canvas id="banner-canvas" class="banner-canvas" width="1584" height="396"></canvas>
        <div class="banner-meta">
          <span id="banner-meta-left"></span>
          <span>T3 Net · π orthogonal · D1 / L1</span>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <button type="button" class="studio-btn" id="banner-safe">Zone safe YouTube : OFF</button>
        <button type="button" class="studio-btn studio-btn-primary" id="banner-export">Exporter PNG HD</button>
      </div>
      <div class="studio-controls">
        <div class="studio-field">
          <label for="b-format">Format</label>
          <select id="b-format">${Object.entries(FORMATS).map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
        </div>
        <div class="studio-field">
          <label for="b-motif">Motif π</label>
          <select id="b-motif">${MOTIFS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
        </div>
        <div class="studio-field">
          <label for="b-eyebrow">Domaine / marque</label>
          <input id="b-eyebrow" type="text" value="kpihx-labs.com" />
        </div>
        <div class="studio-field">
          <label for="b-title">Titre</label>
          <input id="b-title" type="text" value="KπX-Labs" />
        </div>
        <div class="studio-field">
          <label for="b-sub">Slogan (Litote)</label>
          <input id="b-sub" type="text" value="Reducing friction between ideas and reality." />
        </div>
      </div>
    </div>
  `;

  const canvas = root.querySelector("#banner-canvas");
  const ctx = canvas.getContext("2d");
  const off = document.createElement("canvas");
  const octx = off.getContext("2d", { willReadFrequently: true });
  const elFormat = root.querySelector("#b-format");
  const elMotif = root.querySelector("#b-motif");
  const elEyebrow = root.querySelector("#b-eyebrow");
  const elTitle = root.querySelector("#b-title");
  const elSub = root.querySelector("#b-sub");
  const meta = root.querySelector("#banner-meta-left");
  const btnSafe = root.querySelector("#banner-safe");

  let showSafe = false;
  let filename = "banner-kpihx-labs.png";
  let seq = 0;

  function drawBackground(W, H, dark) {
    if (dark) {
      const lin = ctx.createLinearGradient(0, 0, W, H);
      lin.addColorStop(0, "#030304");
      lin.addColorStop(0.42, "#060607");
      lin.addColorStop(0.75, "#0a0a0c");
      lin.addColorStop(1, "#0e0e11");
      ctx.fillStyle = lin;
      ctx.fillRect(0, 0, W, H);
      const r1 = ctx.createRadialGradient(W * 0.88, H * 0.22, 0, W * 0.88, H * 0.22, Math.max(W, H) * 0.65);
      r1.addColorStop(0, "rgba(220, 220, 224, 0.06)");
      r1.addColorStop(1, "transparent");
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, W, H);
    } else {
      const lin = ctx.createLinearGradient(0, 0, W, H * 0.75);
      lin.addColorStop(0, "#f4f9fc");
      lin.addColorStop(0.40, "#e2eff7");
      lin.addColorStop(0.74, "#cde1ee");
      lin.addColorStop(1, "#bcd6e7");
      ctx.fillStyle = lin;
      ctx.fillRect(0, 0, W, H);
      const r1 = ctx.createRadialGradient(W * 0.12, H * 0.14, 0, W * 0.12, H * 0.14, Math.max(W, H) * 0.6);
      r1.addColorStop(0, "rgba(250, 253, 255, 0.92)");
      r1.addColorStop(1, "transparent");
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, W, H);
    }
  }

  async function drawPiLayer(W, H, dark, motif) {
    const scale = W / 1280;
    const cell = Math.max(10, Math.round(14 * scale));
    const fontPx = Math.max(10, Math.round(13 * scale));
    const cols = Math.ceil(W / cell);
    const rows = Math.ceil(H / cell);
    off.width = cols;
    off.height = rows;
    octx.clearRect(0, 0, cols, rows);
    octx.fillStyle = "#fff";

    const isShape = motif.startsWith("shape:");
    const val = motif.slice(motif.indexOf(":") + 1);
    const boxW = Math.floor(cols * (isShape ? 0.40 : 0.82));
    const boxH = Math.floor(rows * (isShape ? 0.84 : 0.72));
    const bx = isShape ? Math.floor(cols * 0.56) : Math.floor((cols - boxW) * 0.5);
    const by = Math.floor((rows - boxH) * 0.5);

    if (isShape) {
      const svg = await loadSvg(val);
      if (svg) {
        const s = Math.min(boxW / svg.vbW, boxH / svg.vbH);
        const dw = svg.vbW * s, dh = svg.vbH * s;
        octx.save();
        octx.translate(bx + (boxW - dw) / 2, by + (boxH - dh) / 2);
        octx.scale(s, s);
        svg.paths.forEach((p) => octx.fill(p, "evenodd"));
        octx.restore();
      }
    } else {
      let fs = Math.max(8, Math.floor(boxH * 0.84));
      octx.font = `700 ${fs}px "Inter", sans-serif`;
      const mw = octx.measureText(val).width || 1;
      if (mw > boxW * 0.94) {
        fs = Math.max(7, Math.floor(fs * ((boxW * 0.94) / mw)));
        octx.font = `700 ${fs}px "Inter", sans-serif`;
      }
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.fillText(val, bx + boxW / 2, by + boxH / 2);
    }

    const data = octx.getImageData(0, 0, cols, rows).data;
    const rgb = dark ? "224, 224, 228" : "66, 138, 176";
    const baseAlpha = dark ? 0.27 : 0.40;
    ctx.font = `500 ${fontPx}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 4 + 3;
        if (data[idx] > 90 && hash2d(c + 13, r + 7) <= 0.93) {
          const w = 0.75 + hash2d(c, r) * 0.25;
          ctx.fillStyle = `rgba(${rgb}, ${(baseAlpha * w).toFixed(3)})`;
          ctx.fillText("π", Math.round(c * cell + cell / 2), Math.round(r * cell + cell / 2));
        }
      }
    }
  }

  function drawForeground(W, H, dark, eyebrow, title, sub) {
    const scale = W / 1280;
    const isYouTube = W === 2560 && H === 1440;
    const primary = dark ? "#ffffff" : "#050c12";
    const secondary = dark ? "#dcdce4" : "#152a3a";
    const muted = dark ? "#a6a6b0" : "#355064";
    const accent = dark ? "#d4a15e" : "#1d6f96";

    ctx.save();
    ctx.shadowColor = dark ? "rgba(0,0,0,0.85)" : "rgba(244,249,252,0.85)";
    ctx.shadowBlur = Math.round(24 * scale);

    if (isYouTube) {
      const cx = W / 2, cy = H / 2;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `500 ${Math.round(24 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = muted;
      ctx.fillText(eyebrow, cx, cy - 92 * scale);
      ctx.font = `600 ${Math.round(92 * scale)}px "Inter", sans-serif`;
      ctx.fillStyle = primary;
      ctx.fillText(title, cx, cy - 8 * scale);
      ctx.font = `400 ${Math.round(28 * scale)}px "Inter", sans-serif`;
      ctx.fillStyle = secondary;
      ctx.fillText(sub, cx, cy + 72 * scale);
    } else {
      const padX = Math.round(W * 0.075);
      const cy = H * 0.5;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.beginPath();
      ctx.arc(padX + 5 * scale, cy - H * 0.17, 4.5 * scale, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.font = `500 ${Math.round(17 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = muted;
      ctx.fillText(eyebrow, padX + 18 * scale, cy - H * 0.17);
      const titleSize = H < 420 ? Math.round(52 * scale) : Math.round(68 * scale);
      ctx.font = `600 ${titleSize}px "Inter", sans-serif`;
      ctx.fillStyle = primary;
      ctx.fillText(title, padX, cy + H * 0.01);
      ctx.font = `400 ${Math.round(21 * scale)}px "Inter", sans-serif`;
      ctx.fillStyle = secondary;
      ctx.fillText(sub, padX, cy + H * 0.18);
    }
    ctx.restore();

    if (showSafe && isYouTube) {
      const sw = 1546, sh = 423;
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect((W - sw) / 2, (H - sh) / 2, sw, sh);
      ctx.restore();
    }
  }

  async function render() {
    const ticket = ++seq;
    const [W, H] = elFormat.value.split("x").map(Number);
    const dark = isDark();
    const motif = elMotif.value;
    canvas.width = W;
    canvas.height = H;
    drawBackground(W, H, dark);
    await drawPiLayer(W, H, dark, motif);
    if (ticket !== seq) return;
    drawForeground(W, H, dark, elEyebrow.value, elTitle.value, elSub.value);
    meta.textContent = `${FORMATS[elFormat.value]} · ${dark ? "D1 Obsidienne" : "L1 Brume"} · ${motif}`;
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    elFormat.value = p.format;
    elMotif.value = p.motif;
    elEyebrow.value = p.eyebrow;
    elTitle.value = p.title;
    elSub.value = p.sub;
    filename = p.file;
    root.querySelectorAll("#banner-presets button").forEach((b) => b.classList.toggle("active", b.dataset.preset === key));
    render();
  }

  root.querySelector("#banner-presets").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) applyPreset(b.dataset.preset);
  });
  [elFormat, elMotif, elEyebrow, elTitle, elSub].forEach((el) => {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  btnSafe.addEventListener("click", () => {
    showSafe = !showSafe;
    btnSafe.textContent = "Zone safe YouTube : " + (showSafe ? "ON" : "OFF");
    render();
  });
  root.querySelector("#banner-export").addEventListener("click", () => {
    downloadDataUrl(canvas.toDataURL("image/png"), filename);
    toast(`${filename} exporte`);
  });
  window.addEventListener("pi-theme", render);
  document.fonts.ready.then(() => applyPreset("kpihx-labs"));

  window.piBannerRender = async (cfg) => {
    const { W, H, dark, motif, eyebrow, title, sub } = cfg;
    canvas.width = W;
    canvas.height = H;
    drawBackground(W, H, dark);
    await drawPiLayer(W, H, dark, motif);
    drawForeground(W, H, dark, eyebrow, title, sub);
    return canvas.toDataURL("image/png");
  };
}
