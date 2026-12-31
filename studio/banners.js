import { downloadDataUrl, isDark, toast } from "./core.js?v=4";
import { resumePiField, setPiSpec } from "./pi-field.js?v=4";

const FORMATS = {
  "1584x396": "LinkedIn · 1584 x 396",
  "2560x1440": "YouTube · 2560 x 1440",
  "820x312": "Facebook · 820 x 312",
  "1200x630": "OpenGraph · 1200 x 630"
};

const MOTIFS = [
  ["none", "None"],
  ["logo:labs", "KπX-Labs Logo (π bulb)"],
  ["logo:kpihx", "KπX Logo (hood + KπX laptop)"],
  ["logo:fluid", "Fluid Logo (drop)"],
  ["shape:sciencurious-child", "ScienCurious Logo (curious child)"],
  ["logo:sciencurious", "ScienCurious Logo (fine line)"],
  ["logo:techskills", "TechSkills Logo (circuit)"],
  ["logo:hypehorizon", "HypeHorizon Logo (horizon)"],
  ["shape:kpihx-hood", "KπX Silhouette (solid)"],
  ["shape:pi", "π Shape"],
  ["shape:africa", "Africa Map"],
  ["shape:cameroon", "Cameroon Map"],
  ["shape:globe", "Globe"],
  ["shape:world", "World"],
  ["text:KπX", "KπX Text"]
];

const PRESETS = {
  "kpihx-labs": { format: "1584x396", motif: "logo:labs", eyebrow: "kpihx-labs.com", title: "KπX-Labs", sub: "Reducing friction between ideas and reality.", file: "banner-kpihx-labs.png" },
  "kpihx": { format: "1584x396", motif: "logo:kpihx", eyebrow: "kpihx", title: "KπX", sub: "Ideas & System Architect...", file: "banner-kpihx.png" },
  "fluid": { format: "1584x396", motif: "logo:fluid", eyebrow: "fluid.kpihx-labs.com", title: "Fluid", sub: "For a fluid and sovereign infrastructure.", file: "banner-fluid.png" },
  "sciencurious": { format: "2560x1440", motif: "shape:sciencurious-child", eyebrow: "ScienCurious", title: "ScienCurious", sub: "L'intuition d'abord, les équations ensuite.", file: "banner-sciencurious.png" },
  "techskills": { format: "2560x1440", motif: "logo:techskills", eyebrow: "TechSkills", title: "TechSkills", sub: "Repousser les limites du possible.", file: "banner-techskills.png" },
  "hypehorizon": { format: "2560x1440", motif: "logo:hypehorizon", eyebrow: "HypeHorizon", title: "HypeHorizon", sub: "Regarder l'horizon, garder les pieds sur terre.", file: "banner-hypehorizon.png" }
};

const PRESET_LABELS = {
  "kpihx-labs": "KπX-Labs",
  "kpihx": "KπX",
  "fluid": "Fluid",
  "sciencurious": "ScienCurious",
  "techskills": "TechSkills",
  "hypehorizon": "HypeHorizon"
};

const PRESET_LOGOS = {
  "kpihx-labs": "labs",
  "kpihx": "kpihx",
  "fluid": "fluid",
  "sciencurious": "sciencurious",
  "techskills": "techskills",
  "hypehorizon": "hypehorizon"
};

const svgImgCache = new Map();

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

async function loadSvgImage(kind, name) {
  const key = `${kind}:${name}`;
  if (svgImgCache.has(key)) return svgImgCache.get(key);
  const url = kind === "logo" ? `logos/${name}.svg` : `pi/shapes/${name}.svg`;
  const res = await fetch(url);
  if (!res.ok) return null;
  let xml = await res.text();
  // Normalize adaptive CSS variables and default colors to solid white for crisp alpha sampling
  xml = xml.replace(/<style[\s\S]*?<\/style>/gi, "");
  xml = xml.replace(/var\([^)]+\)/g, "#ffffff");
  xml = xml.replace(/currentColor/gi, "#ffffff");
  if (kind === "shape") {
    // Shapes use implicit black fill; force solid white fill on root svg
    xml = xml.replace(/<svg\b/, '<svg fill="#ffffff"');
  }
  const vbMatch = xml.match(/viewBox=["']([^"']+)["']/i);
  const vb = vbMatch ? vbMatch[1].trim().split(/[\s,]+/).map(Number) : [0, 0, 64, 64];
  const vbW = vb[2] || 64;
  const vbH = vb[3] || 64;
  // Slightly thicken thin 2px strokes on 64x64 adaptive logos so π-mosaic contours stay bold and crisp
  if (kind === "logo" && vbW <= 64) {
    xml = xml.replace(/stroke-width=["']([0-9.]+)["']/g, (_, w) => {
      const nw = Math.max(3.1, parseFloat(w) * 1.35);
      return `stroke-width="${nw.toFixed(2)}"`;
    });
  }
  const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  const img = await new Promise((resolve) => {
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(blobUrl); resolve(im); };
    im.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
    im.src = blobUrl;
  });
  if (!img) return null;
  const entry = { img, vbW, vbH };
  svgImgCache.set(key, entry);
  return entry;
}

// Hand-crafted 7-row pixel-perfect airy 1-cell π bitmap font for "KπX-Labs" (zero aliasing, razor-sharp at any size)
const WM_FONT_7 = {
  "K": [
    "#...#",
    "#..#.",
    "#.#..",
    "##...",
    "#.#..",
    "#..#.",
    "#...#"
  ],
  "π": [
    ".....",
    "#####",
    ".#.#.",
    ".#.#.",
    ".#.#.",
    ".#.#.",
    "#...#"
  ],
  "X": [
    "#...#",
    "#...#",
    ".#.#.",
    "..#..",
    ".#.#.",
    "#...#",
    "#...#"
  ],
  "-": [
    "...",
    "...",
    "...",
    "###",
    "...",
    "...",
    "..."
  ],
  "L": [
    "#...",
    "#...",
    "#...",
    "#...",
    "#...",
    "#...",
    "####"
  ],
  "a": [
    "....",
    "....",
    ".##.",
    "...#",
    ".###",
    "#..#",
    ".###"
  ],
  "b": [
    "#...",
    "#...",
    "###.",
    "#..#",
    "#..#",
    "#..#",
    "###."
  ],
  "s": [
    "....",
    "....",
    ".###",
    "#...",
    ".##.",
    "...#",
    "###."
  ]
};

// Airy 1-cell π watermark ("KπX-Labs") matching the Ubuntu desktop wallpaper
function buildWatermarkGlyphs(text, W, H, isYouTube) {
  const scale = W / 1280;
  const cell = isYouTube ? 7.5 : Math.max(4.5, Math.round(4.8 * scale * 2) / 2);
  const rows = 7;
  const glyphH = rows * cell;
  const gapCols = 2;

  const chars = [...text];
  const charBitmaps = [];
  let totalCols = 0;

  for (const ch of chars) {
    const grid = WM_FONT_7[ch];
    if (!grid) continue;
    const wCols = grid[0].length;
    const pts = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < wCols; c++) {
        if (grid[r][c] === "#") pts.push([c, r]);
      }
    }
    charBitmaps.push({ wCols, pts });
    totalCols += wCols + gapCols;
  }
  if (totalCols > 0) totalCols -= gapCols;

  const totalW = totalCols * cell;
  // Position cleanly in bottom-right corner with zero overlap against the right-side logo
  let rightX, bottomY;
  if (isYouTube) {
    rightX = (W + 1546) / 2 - 20;
    bottomY = (H + 423) / 2 - 12;
  } else {
    rightX = W - Math.round(W * 0.024);
    bottomY = H - Math.round(H * 0.045);
  }
  const startX = rightX - totalW;
  const startY = bottomY - glyphH;

  const out = [];
  let cursorCol = 0;
  for (const cb of charBitmaps) {
    for (const [dc, r] of cb.pts) {
      out.push({
        x: Math.round(startX + (cursorCol + dc + 0.5) * cell),
        y: Math.round(startY + (r + 0.5) * cell)
      });
    }
    cursorCol += cb.wCols + gapCols;
  }
  return { cell, pts: out };
}

export function mountBanners() {
  const root = document.getElementById("panel-banners");
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">03 / Publication</div>
        <h1 class="studio-title">Banners &amp; Covers</h1>
        <p class="studio-sub">Text on the left, π-mosaic logo on the right, KπX π signature at bottom right.</p>
      </div>
      <span class="studio-head-note">4 formats · 6 presets</span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Presets</span>
        <div class="studio-seg" id="banner-presets">
          ${Object.keys(PRESETS).map((k, i) => `<button type="button" data-preset="${k}" data-pi-logo="${PRESET_LOGOS[k]}" class="${i === 0 ? "active" : ""}">${PRESET_LABELS[k]}</button>`).join("")}
        </div>
      </div>
      <div class="banner-stage">
        <canvas id="banner-canvas" class="banner-canvas" width="1584" height="396"></canvas>
        <div class="banner-meta">
          <span id="banner-meta-left"></span>
          <span>Net · π orthogonal · Obsidienne / Brume</span>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px;">
        <button type="button" class="studio-btn" id="banner-watermark">KπX Signature: ON</button>
        <button type="button" class="studio-btn" id="banner-safe">YouTube Safe Zone: OFF</button>
        <button type="button" class="studio-btn studio-btn-primary" id="banner-export">Export HD PNG</button>
        <button type="button" class="studio-reset-btn" id="banner-reset" title="Reset preset defaults" aria-label="Reset preset defaults">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
        </button>
      </div>
      <div class="studio-controls">
        <div class="studio-field">
          <label for="b-format">Format</label>
          <select id="b-format">${Object.entries(FORMATS).map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
        </div>
        <div class="studio-field">
          <label for="b-motif">π Motif (right)</label>
          <select id="b-motif">${MOTIFS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
        </div>
        <div class="studio-field">
          <label for="b-eyebrow">Domain / Brand</label>
          <input id="b-eyebrow" type="text" value="kpihx-labs.com" />
        </div>
        <div class="studio-field">
          <label for="b-title">Title</label>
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
  const btnWatermark = root.querySelector("#banner-watermark");
  const btnReset = root.querySelector("#banner-reset");

  let showSafe = false;
  let showWatermark = true;
  let activePreset = "kpihx-labs";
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
      const r1 = ctx.createRadialGradient(W * 0.84, H * 0.28, 0, W * 0.84, H * 0.28, Math.max(W, H) * 0.62);
      r1.addColorStop(0, "rgba(220, 220, 224, 0.065)");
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
      const r1 = ctx.createRadialGradient(W * 0.14, H * 0.16, 0, W * 0.14, H * 0.16, Math.max(W, H) * 0.6);
      r1.addColorStop(0, "rgba(250, 253, 255, 0.92)");
      r1.addColorStop(1, "transparent");
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, W, H);
    }
  }

  async function drawPiLayer(W, H, dark, motif, watermarkOn = showWatermark) {
    const isYouTube = W === 2560 && H === 1440;
    const scale = W / 1280;
    if (motif && motif !== "none") {
      // Fine orthogonal π grid so KπX on laptop, Fluid drop, and ScienCurious child stay razor-sharp
      const cell = isYouTube ? 10 : Math.max(6, Math.round(6.8 * scale));
      const fontPx = Math.max(6, Math.round(cell * 0.94));
      const cols = Math.ceil(W / cell);
      const rows = Math.ceil(H / cell);
      off.width = cols;
      off.height = rows;
      octx.clearRect(0, 0, cols, rows);
      octx.fillStyle = "#fff";

      const sep = motif.indexOf(":");
      const kind = sep > 0 ? motif.slice(0, sep) : "shape";
      const val = sep > 0 ? motif.slice(sep + 1) : motif;

      // Dedicated RIGHT zone (never overlapping left text block OR bottom-right watermark!)
      let bx, by, boxW, boxH;
      if (isYouTube) {
        const safeRight = (W + 1546) / 2;
        const safeTop = (H - 423) / 2;
        const rightZoneX = W * 0.58;
        const rightZoneW = safeRight - rightZoneX - 36;
        const rightZoneH = 315;
        bx = Math.floor(rightZoneX / cell);
        boxW = Math.floor(rightZoneW / cell);
        boxH = Math.floor(rightZoneH / cell);
        by = Math.floor((safeTop + 26) / cell);
      } else {
        boxW = Math.floor(cols * 0.30);
        boxH = Math.floor(rows * 0.72);
        bx = Math.floor(cols * 0.62);
        by = Math.floor((rows - boxH) * 0.36);
      }

      if (kind === "logo" || kind === "shape") {
        const entry = await loadSvgImage(kind, val);
        if (entry) {
          const s = Math.min(boxW / entry.vbW, boxH / entry.vbH);
          const dw = entry.vbW * s;
          const dh = entry.vbH * s;
          octx.imageSmoothingEnabled = true;
          octx.drawImage(entry.img, bx + (boxW - dw) / 2, by + (boxH - dh) / 2, dw, dh);
        }
      } else {
        let fs = Math.max(8, Math.floor(boxH * 0.76));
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
      const rgb = dark ? "226, 226, 232" : "56, 128, 168";
      const baseAlpha = dark ? 0.34 : 0.44;
      ctx.font = `500 ${fontPx}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = (r * cols + c) * 4 + 3;
          if (data[idx] > 72) {
            const w = 0.88 + hash2d(c, r) * 0.12;
            ctx.fillStyle = `rgba(${rgb}, ${(baseAlpha * w).toFixed(3)})`;
            ctx.fillText("π", Math.round(c * cell + cell / 2), Math.round(r * cell + cell / 2));
          }
        }
      }
    }

    if (watermarkOn) {
      const wm = buildWatermarkGlyphs("KπX", W, H, isYouTube);
      const wmFont = Math.max(5, Math.round(wm.cell * 0.92));
      ctx.font = `500 ${wmFont}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = dark ? "rgba(220, 220, 226, 0.28)" : "rgba(42, 108, 146, 0.36)";
      for (const pt of wm.pts) {
        ctx.fillText("π", pt.x, pt.y);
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
    ctx.shadowColor = dark ? "rgba(0,0,0,0.82)" : "rgba(244,249,252,0.85)";
    ctx.shadowBlur = Math.round(22 * scale);

    // Unified LEFT-aligned text block for ALL 6 banners (including YouTube inside safe zone)
    let padX, cy, maxTextW, eyebrowSize, titleSize, subSize, dyEyebrow, dyTitle, dySub;
    if (isYouTube) {
      const safeLeft = (W - 1546) / 2;
      padX = Math.round(safeLeft + 56);
      cy = H * 0.5;
      maxTextW = 860;
      eyebrowSize = 26;
      titleSize = 104;
      subSize = 33;
      dyEyebrow = -92;
      dyTitle = -4;
      dySub = 82;
    } else {
      padX = Math.round(W * 0.068);
      cy = H * 0.5;
      maxTextW = Math.round(W * 0.50);
      eyebrowSize = Math.round(17 * scale);
      titleSize = H < 420 ? Math.round(52 * scale) : Math.round(66 * scale);
      subSize = Math.round(21 * scale);
      dyEyebrow = -H * 0.19;
      dyTitle = H * 0.01;
      dySub = H * 0.20;
    }

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    // Accent dot + eyebrow
    const dotR = isYouTube ? 6 : 4.5 * scale;
    ctx.beginPath();
    ctx.arc(padX + dotR, cy + dyEyebrow, dotR, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.font = `500 ${eyebrowSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = muted;
    ctx.fillText(eyebrow, padX + dotR * 3.4, cy + dyEyebrow, maxTextW);

    // Title
    ctx.font = `600 ${titleSize}px "Inter", sans-serif`;
    ctx.fillStyle = primary;
    ctx.fillText(title, padX, cy + dyTitle, maxTextW);

    // Slogan (auto-fit width cleanly, never colliding with right π logo)
    ctx.font = `400 ${subSize}px "Inter", sans-serif`;
    ctx.fillStyle = secondary;
    ctx.fillText(sub, padX, cy + dySub, maxTextW);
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
    meta.textContent = `${FORMATS[elFormat.value]} · ${dark ? "Obsidienne" : "Brume"} · ${motif === "none" ? "No motif" : motif}`;
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    activePreset = key;
    elFormat.value = p.format;
    elMotif.value = p.motif;
    elEyebrow.value = p.eyebrow;
    elTitle.value = p.title;
    elSub.value = p.sub;
    filename = p.file;
    root.querySelectorAll("#banner-presets button").forEach((b) => b.classList.toggle("active", b.dataset.preset === key));
    if (PRESET_LOGOS[key]) setPiSpec("logo:" + PRESET_LOGOS[key]);
    render();
  }

  const presetSeg = root.querySelector("#banner-presets");
  presetSeg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) applyPreset(b.dataset.preset);
  });
  presetSeg.addEventListener("mouseleave", resumePiField);
  presetSeg.addEventListener("focusout", (e) => {
    if (!presetSeg.contains(e.relatedTarget)) resumePiField();
  });
  [elFormat, elMotif, elEyebrow, elTitle, elSub].forEach((el) => {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  btnWatermark.addEventListener("click", () => {
    showWatermark = !showWatermark;
    btnWatermark.textContent = "KπX Signature: " + (showWatermark ? "ON" : "OFF");
    render();
  });
  btnSafe.addEventListener("click", () => {
    showSafe = !showSafe;
    btnSafe.textContent = "YouTube Safe Zone: " + (showSafe ? "ON" : "OFF");
    render();
  });
  btnReset.addEventListener("click", () => {
    showSafe = false;
    showWatermark = true;
    btnSafe.textContent = "YouTube Safe Zone: OFF";
    btnWatermark.textContent = "KπX Signature: ON";
    applyPreset(activePreset);
    toast("Preset reset");
  });
  root.querySelector("#banner-export").addEventListener("click", () => {
    downloadDataUrl(canvas.toDataURL("image/png"), filename);
    toast(`${filename} exported`);
  });
  window.addEventListener("pi-theme", render);
  window.addEventListener("pi-tab", resumePiField);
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
