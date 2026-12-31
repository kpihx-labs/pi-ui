import { isDark } from "./studio.js";
import { setPiSpec, resumePiField } from "./pi-field.js";
import { initPiTransitions } from "./pi-transition.js";

const SANDBOX_MOTIFS = [
  ["shape:pi", "π"],
  ["text:KπX", "KπX"],
  ["shape:africa", "africa"],
  ["shape:cameroon", "cameroon"],
  ["shape:world", "world"],
  ["shape:globe", "globe"],
  ["shape:bulb", "bulb"],
  ["shape:kpihx-hood", "kpihx-hood"],
  ["text:LABS", "LABS"],
  ["text:FLUID", "FLUID"],
  ["text:HORIZON", "HORIZON"]
];

const svgCache = new Map();

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function parseSpec(raw) {
  if (raw.startsWith("shape:")) return { type: "shape", value: raw.slice(6) };
  if (raw.startsWith("text:")) return { type: "text", value: raw.slice(5) };
  return { type: "text", value: raw };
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

function bandSort(pts, cell) {
  const bandH = cell * 3;
  return pts.slice().sort((a, b) => {
    const ba = Math.floor(a.y / bandH), bb = Math.floor(b.y / bandH);
    return ba !== bb ? ba - bb : a.x - b.x;
  });
}

class MorphField {
  constructor(canvas, cellPx = 14, fontPx = 12.5, fixed = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cell = cellPx;
    this.fontPx = fontPx;
    this.fixed = fixed;
    this.particles = [];
    this.spec = parseSpec("shape:pi");
    this.start = 0;
    this.duration = 1350;
    this.seq = 0;
    this.onSettled = null;
    this.settledFired = true;
    this.off = document.createElement("canvas");
    this.octx = this.off.getContext("2d", { willReadFrequently: true });
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.W = this.fixed ? this.fixed.w : Math.max(280, Math.round(rect.width || 560));
    this.H = this.fixed ? this.fixed.h : Math.max(220, Math.round(rect.height || 340));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.W * dpr;
    this.canvas.height = this.H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cols = Math.ceil(this.W / this.cell);
    this.rows = Math.ceil(this.H / this.cell);
  }

  async sample(spec) {
    const octx = this.octx;
    this.off.width = this.cols;
    this.off.height = this.rows;
    octx.clearRect(0, 0, this.cols, this.rows);
    octx.fillStyle = "#fff";

    const boxW = Math.floor(this.cols * (spec.type === "shape" ? 0.50 : 0.82));
    const boxH = Math.floor(this.rows * 0.78);
    const bx = Math.floor((this.cols - boxW) * 0.5);
    const by = Math.floor((this.rows - boxH) * 0.47);

    if (spec.type === "shape") {
      const svg = await loadSvg(spec.value);
      if (svg) {
        const s = Math.min(boxW / svg.vbW, boxH / svg.vbH);
        const dw = svg.vbW * s, dh = svg.vbH * s;
        octx.save();
        octx.translate(bx + (boxW - dw) / 2, by + (boxH - dh) / 2);
        octx.scale(s, s);
        svg.paths.forEach((p) => octx.fill(p, "evenodd"));
        octx.restore();
      } else if (spec.value === "pi") {
        const fs = Math.floor(Math.min(boxW, boxH) * 0.96);
        octx.font = `600 ${fs}px "Georgia", serif`;
        octx.textAlign = "center";
        octx.textBaseline = "middle";
        octx.fillText("π", bx + boxW / 2, by + boxH / 2);
      }
    } else {
      let fs = Math.max(6, Math.floor(boxH * 0.78));
      octx.font = `700 ${fs}px "Inter", "JetBrains Mono", sans-serif`;
      const mw = octx.measureText(spec.value).width || 1;
      if (mw > boxW * 0.94) {
        fs = Math.max(5, Math.floor(fs * ((boxW * 0.94) / mw)));
        octx.font = `700 ${fs}px "Inter", "JetBrains Mono", sans-serif`;
      }
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.fillText(spec.value, bx + boxW / 2, by + boxH / 2);
    }

    const data = octx.getImageData(0, 0, this.cols, this.rows).data;
    const pts = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (data[(r * this.cols + c) * 4 + 3] > 90 && hash2d(c + 13, r + 7) <= 0.93) {
          pts.push({ x: Math.round(c * this.cell + this.cell / 2), y: Math.round(r * this.cell + this.cell / 2) });
        }
      }
    }
    return bandSort(pts, this.cell);
  }

  pairTo(targets, duration = 1350) {
    const now = performance.now();
    const alive = this.particles.filter((p) => p.role !== "retire");
    this.settledFired = false;

    if (alive.length === 0) {
      this.particles = targets.map((t) => ({ sx: t.x, sy: t.y, tx: t.x, ty: t.y, x: t.x, y: t.y, sa: 1, ta: 1, alpha: 1, curl: 0, delay: 0, role: "keep" }));
      this.start = now;
      this.duration = duration;
      this.onSettled?.();
      this.settledFired = true;
      return;
    }

    const sources = bandSort(alive.map((p) => ({ x: p.x, y: p.y, alpha: p.alpha })), this.cell);
    const N = sources.length, M = targets.length;
    if (M === 0) return;
    const next = [];
    for (let i = 0; i < M; i++) {
      const t = targets[i];
      const s = sources[Math.min(N - 1, Math.floor((i * N) / M))];
      const dist = Math.hypot(t.x - s.x, t.y - s.y);
      const curl = (i % 2 === 0 ? 1 : -1) * Math.min(60, dist * 0.2);
      const delay = Math.min(220, (dist / Math.max(this.W, 1)) * 210 + (i % 7) * 12);
      next.push({ sx: s.x, sy: s.y, tx: t.x, ty: t.y, x: s.x, y: s.y, sa: s.alpha, ta: 1, alpha: s.alpha, curl, delay, role: "keep" });
    }
    if (N > M) {
      const step = N / (N - M);
      for (let k = 0; k < N - M; k++) {
        const sIdx = Math.min(N - 1, Math.floor(k * step));
        const s = sources[sIdx];
        const t = targets[Math.min(M - 1, Math.floor((sIdx * M) / N))];
        next.push({ sx: s.x, sy: s.y, tx: t.x, ty: t.y, x: s.x, y: s.y, sa: s.alpha, ta: 0, alpha: s.alpha, curl: (k % 2 ? -1 : 1) * 28, delay: (k % 9) * 16, role: "retire" });
      }
    }
    this.particles = next;
    this.start = now;
    this.duration = duration;
  }

  async morph(raw) {
    const spec = parseSpec(raw);
    const ticket = ++this.seq;
    const targets = await this.sample(spec);
    if (ticket !== this.seq) return;
    this.spec = spec;
    this.pairTo(targets, 1350);
  }

  draw(now, rgbOverride = null, alphaOverride = null) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    const dark = isDark();
    const rgb = rgbOverride || (dark ? "224, 224, 228" : "66, 138, 176");
    const baseAlpha = alphaOverride ?? (dark ? 0.42 : 0.52);
    ctx.font = `500 ${this.fontPx}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let done = true;
    for (const p of this.particles) {
      const rawT = Math.max(0, Math.min(1, (now - this.start - p.delay) / this.duration));
      const t = ease(rawT);
      if (rawT < 1) done = false;
      const mx = (p.sx + p.tx) / 2, my = (p.sy + p.ty) / 2;
      const dx = p.tx - p.sx, dy = p.ty - p.sy;
      const len = Math.hypot(dx, dy) || 1;
      const cpx = mx + (-dy / len) * p.curl, cpy = my + (dx / len) * p.curl;
      const inv = 1 - t;
      p.x = inv * inv * p.sx + 2 * inv * t * cpx + t * t * p.tx;
      p.y = inv * inv * p.sy + 2 * inv * t * cpy + t * t * p.ty;
      p.alpha = p.sa + (p.ta - p.sa) * t;
      if (p.alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(${rgb}, ${(baseAlpha * p.alpha).toFixed(3)})`;
      ctx.fillText("π", Math.round(p.x), Math.round(p.y));
    }
    if (done && !this.settledFired) {
      this.settledFired = true;
      this.onSettled?.();
    }
  }
}

const CROWN_TEXT = "KπX-Labs";
const CROWN_GRID = { x: 38, y: 24, cell: 8.2, font: 7.4 };

function crownPoints(variant) {
  // 64 x 34 architectural grid: K and X taller than pi, alcove above pi top bar.
  const off = document.createElement("canvas");
  off.width = 64;
  off.height = 34;
  const o = off.getContext("2d");
  o.fillStyle = "#fff";
  o.lineCap = "round";
  o.lineJoin = "round";

  if (variant === "kpihx") {
    o.lineWidth = 3.6;
    o.beginPath();
    o.moveTo(7, 3); o.lineTo(7, 31);
    o.moveTo(19, 3); o.lineTo(8, 17); o.lineTo(20, 31);
    o.stroke();
    o.lineWidth = 3.2;
    o.beginPath();
    o.moveTo(22, 17); o.lineTo(42, 17);
    o.moveTo(26, 17); o.lineTo(26, 31);
    o.moveTo(38, 17); o.lineTo(38, 31);
    o.stroke();
    o.lineWidth = 3.6;
    o.beginPath();
    o.moveTo(45, 3); o.lineTo(59, 31);
    o.moveTo(59, 3); o.lineTo(45, 31);
    o.stroke();
  } else {
    o.lineWidth = 4.2;
    o.beginPath();
    o.moveTo(14, 16); o.lineTo(50, 16);
    o.moveTo(20, 16); o.lineTo(20, 31);
    o.moveTo(44, 16); o.lineTo(44, 31);
    o.stroke();
  }

  const data = o.getImageData(0, 0, 64, 34).data;
  const pts = [];
  for (let r = 0; r < 34; r++) {
    for (let c = 0; c < 64; c++) {
      if (data[(r * 64 + c) * 4 + 3] > 90 && hash2d(c + 3, r + 11) <= 0.94) {
        pts.push({ x: CROWN_GRID.x + c * CROWN_GRID.cell, y: CROWN_GRID.y + r * CROWN_GRID.cell });
      }
    }
  }
  return bandSort(pts, CROWN_GRID.cell);
}

function drawMicroText(ctx, text, x, y, maxW, maxH, cell, fontPx, rgb, alpha) {
  const off = document.createElement("canvas");
  off.width = Math.ceil(maxW / cell);
  off.height = Math.ceil(maxH / cell);
  const o = off.getContext("2d", { willReadFrequently: true });
  const cw = off.width, ch = off.height;
  let fs = Math.max(6, Math.min(ch * 0.88, cell * 6.2));
  o.font = `700 ${fs}px "Inter", sans-serif`;
  const mw = o.measureText(text).width || 1;
  if (mw > cw * 0.98) {
    fs = Math.max(5, fs * ((cw * 0.98) / mw));
    o.font = `700 ${fs}px "Inter", sans-serif`;
  }
  o.fillStyle = "#fff";
  o.textAlign = "center";
  o.textBaseline = "middle";
  o.fillText(text, cw / 2, ch / 2);
  const data = o.getImageData(0, 0, cw, ch).data;
  ctx.font = `500 ${fontPx}px "JetBrains Mono", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
  for (let r = 0; r < ch; r++) {
    for (let c = 0; c < cw; c++) {
      if (data[(r * cw + c) * 4 + 3] > 100 && hash2d(c + 5, r + 19) <= 0.92) {
        ctx.fillText("π", Math.round(x + c * cell + cell / 2), Math.round(y + r * cell + cell / 2));
      }
    }
  }
}

class CrownRender {
  constructor(canvas, style, variant) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.style = style;
    this.variant = variant;
    this.crownAlpha = 0;
    this.crownFrom = 0;
    this.crownDur = 620;
    this.field = new MorphField(canvas, CROWN_GRID.cell, CROWN_GRID.font, { w: 600, h: 330 });
    this.field.onSettled = () => this.revealCrown();
  }

  revealCrown() {
    this.crownAlpha = 0;
    this.crownFrom = performance.now();
  }

  async play(variant = this.variant) {
    this.variant = variant;
    this.crownAlpha = 0;
    this.crownFrom = 0;
    if (this.field.particles.length === 0) {
      await this.field.morph("shape:pi");
    }
    this.field.pairTo(crownPoints(variant), 1150);
  }

  draw(now) {
    const dark = isDark();
    const rgb = dark ? "224, 224, 228" : "66, 138, 176";
    const accentRgb = dark ? "212, 161, 94" : "29, 111, 150";
    this.field.draw(now, rgb, dark ? 0.46 : 0.56);

    if (this.crownFrom) {
      const t = Math.max(0, Math.min(1, (now - this.crownFrom) / this.crownDur));
      this.crownAlpha = ease(t);
    }
    if (this.crownAlpha <= 0.005) return;

    const alcove = this.variant === "kpihx"
      ? { x: 204, y: 52, w: 192, h: 86 }
      : { x: 155, y: 46, w: 290, h: 90 };

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = this.crownAlpha;
    if (this.style === "A") {
      ctx.font = `600 ${this.variant === "kpihx" ? 23 : 27}px "Inter", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = dark ? "#ffffff" : "#050c12";
      ctx.shadowColor = dark ? "rgba(0,0,0,0.65)" : "rgba(244,249,252,0.85)";
      ctx.shadowBlur = 8;
      ctx.fillText(CROWN_TEXT, alcove.x + alcove.w / 2, alcove.y + alcove.h / 2);
    } else {
      drawMicroText(ctx, CROWN_TEXT, alcove.x, alcove.y + 2, alcove.w, alcove.h - 4, 5.2, 4.8, accentRgb, 0.94);
    }
    ctx.restore();
  }
}

export function mountLabo() {
  const root = document.getElementById("panel-labo");
  root.innerHTML = `
    <div class="studio-head">
      <div>
        <div class="studio-kicker">04 / Laboratory</div>
        <h1 class="studio-title">π Lab &amp; Crown</h1>
        <p class="studio-sub">Fluid Flow, orthogonal morphing, and the KπX-Labs Crown above π.</p>
      </div>
      <span class="studio-head-note">1-cell π · Net · Obsidienne / Brume</span>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Fluid Flow Sandbox</span>
        <div class="studio-field" style="min-width:180px;">
          <label for="labo-word">Free Word</label>
          <input id="labo-word" type="text" value="KπX" placeholder="A word" />
        </div>
      </div>
      <div class="studio-seg" id="labo-motifs" style="margin-bottom:12px;">
        ${SANDBOX_MOTIFS.map(([v, l], i) => `<button type="button" data-motif="${v}" class="${i === 1 ? "active" : ""}">${l}</button>`).join("")}
      </div>
      <div class="labo-stage">
        <canvas id="labo-canvas"></canvas>
        <span class="labo-stage-meta" id="labo-meta">Fluid Flow · KπX · 1-cell π</span>
      </div>
    </div>

    <div class="studio-sec">
      <div class="studio-sec-head">
        <span class="studio-sec-title">Crown Primitive · Style A / B Comparison</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <div class="studio-seg" id="crown-style">
            <button type="button" data-style="A" class="active">Style A · Canon</button>
            <button type="button" data-style="B">Style B · Option</button>
          </div>
          <div class="studio-seg" id="crown-variant">
            <button type="button" data-variant="kpihx" class="active">KπX + KπX-Labs</button>
            <button type="button" data-variant="pi">π + KπX-Labs</button>
          </div>
          <div class="studio-seg" id="crown-theme">
            <button type="button" data-crown-theme="dark" class="${isDark() ? "active" : ""}">Obsidienne</button>
            <button type="button" data-crown-theme="light" class="${!isDark() ? "active" : ""}">Brume</button>
          </div>
          <button type="button" class="studio-btn" id="crown-replay">Replay</button>
          <button type="button" class="studio-btn" id="labo-transition-demo" title="Preview 680ms π Morph-Reveal page transition">Preview π Transition</button>
        </div>
      </div>
      <div class="crown-compare">
        <div class="crown-card canonical" data-crown-card="A">
          <div class="crown-card-head">
            <span class="crown-card-title">Style A</span>
            <span class="crown-card-tag" data-crown-badge="A">Canon · Net</span>
          </div>
          <canvas id="crown-a" class="crown-canvas" width="600" height="330"></canvas>
          <p class="crown-caption">KπX-Labs in crisp typography inside the alcove above the π bar.</p>
        </div>
        <div class="crown-card" data-crown-card="B">
          <div class="crown-card-head">
            <span class="crown-card-title">Style B</span>
            <span class="crown-card-tag" data-crown-badge="B">Option · micro-π</span>
          </div>
          <canvas id="crown-b" class="crown-canvas" width="600" height="330"></canvas>
          <p class="crown-caption">KπX-Labs in an airy π mosaic, 100% pure homogeneity.</p>
        </div>
      </div>
    </div>
  `;

  const sandboxCanvas = root.querySelector("#labo-canvas");
  const sandbox = new MorphField(sandboxCanvas, 14, 12.5);
  const meta = root.querySelector("#labo-meta");
  const motifSeg = root.querySelector("#labo-motifs");
  const wordInput = root.querySelector("#labo-word");

  function selectMotif(raw, label) {
    motifSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.motif === raw));
    meta.textContent = `Fluid Flow · ${label} · 1-cell π`;
    sandbox.morph(raw);
  }

  motifSeg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    wordInput.value = b.dataset.motif.startsWith("text:") ? b.dataset.motif.slice(5) : "";
    selectMotif(b.dataset.motif, b.textContent);
  });
  wordInput.addEventListener("input", () => {
    const val = wordInput.value.trim();
    if (val.length >= 2) selectMotif("text:" + val, val);
  });

  let crowns = [];
  let variant = "kpihx";
  let canonicalStyle = "A";
  let crownThemeOverride = null;
  const canvasA = root.querySelector("#crown-a");
  const canvasB = root.querySelector("#crown-b");

  function applyCanonicalStyle() {
    root.querySelectorAll("#crown-style button").forEach((b) => b.classList.toggle("active", b.dataset.style === canonicalStyle));
    root.querySelectorAll("[data-crown-card]").forEach((card) => {
      card.classList.toggle("canonical", card.dataset.crownCard === canonicalStyle);
    });
    root.querySelector('[data-crown-badge="A"]').textContent = canonicalStyle === "A" ? "Canon · Net" : "Option · Net";
    root.querySelector('[data-crown-badge="B"]').textContent = canonicalStyle === "B" ? "Canon · micro-π" : "Option · micro-π";
    document.documentElement.dataset.crownStyle = canonicalStyle;
  }

  root.querySelector("#crown-style").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    canonicalStyle = b.dataset.style;
    applyCanonicalStyle();
    crowns.forEach((c) => c.revealCrown());
  });

  async function setupCrowns() {
    crowns = [new CrownRender(canvasA, "A", variant), new CrownRender(canvasB, "B", variant)];
    applyCanonicalStyle();
    await Promise.all(crowns.map((c) => c.play(variant)));
  }

  root.querySelector("#crown-variant").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    variant = b.dataset.variant;
    root.querySelectorAll("#crown-variant button").forEach((x) => x.classList.toggle("active", x === b));
    crowns.forEach((c) => c.play(variant));
  });

  const themeSeg = root.querySelector("#crown-theme");
  themeSeg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    crownThemeOverride = b.dataset.crownTheme;
    themeSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
    if (document.documentElement.dataset.theme !== crownThemeOverride) {
      document.documentElement.dataset.theme = crownThemeOverride;
      window.dispatchEvent(new CustomEvent("pi-theme", { detail: crownThemeOverride }));
    }
    crowns.forEach((c) => c.revealCrown());
  });

  const piTrans = initPiTransitions({ setSpec: setPiSpec, resumeSpec: resumePiField, durationMs: 680 });
  root.querySelector("#labo-transition-demo").addEventListener("click", () => {
    const activeBtn = motifSeg.querySelector("button.active");
    const spec = activeBtn ? activeBtn.dataset.motif : "text:KπX";
    piTrans?.trigger(spec, () => {});
  });

  root.querySelector("#crown-replay").addEventListener("click", () => {
    crowns.forEach((c) => c.play(variant));
    sandbox.morph("shape:pi");
  });

  window.addEventListener("pi-theme", () => {
    if (!crownThemeOverride) {
      const dark = isDark();
      themeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("active", (b.dataset.crownTheme === "dark") === dark));
    }
  });

  window.addEventListener("pi-tab", (e) => {
    if (e.detail !== "labo") return;
    sandbox.resize();
    crowns.forEach((c) => c.field.resize());
  });
  window.addEventListener("resize", () => {
    sandbox.resize();
    crowns.forEach((c) => c.field.resize());
  });

  sandbox.morph("text:KπX");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function loop(now) {
    sandbox.draw(now);
    crowns.forEach((c) => c.draw(now));
    if (!reduced) requestAnimationFrame(loop);
  }
  setupCrowns().then(() => loop(performance.now()));
}
