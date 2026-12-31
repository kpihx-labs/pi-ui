import { isDark, registerPreviewTransition } from "./core.js?v=4";
import { initPiField, setPiSpec, setPiCycle, resumePiField } from "./pi-field.js?v=4";
import { initPiTransitions } from "./pi-transition.js?v=4";
import { mountTokens } from "./tokens.js?v=4";
import { mountLogos } from "./logos.js?v=4";
import { mountBanners } from "./banners.js?v=4";
import { mountLabo } from "./labo.js?v=4";
import { mountIcones } from "./icones.js?v=4";

const html = document.documentElement;

const SUN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>';
const MOON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>';

const themeToggle = document.getElementById("theme-toggle");
const colorSchemeMq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function applyTheme(theme, persist = false) {
  html.dataset.theme = theme;
  themeToggle.innerHTML = theme === "dark" ? SUN_SVG : MOON_SVG;
  if (persist) {
    try { localStorage.setItem("pi-ui-theme", theme); } catch {}
  }
  window.dispatchEvent(new CustomEvent("pi-theme", { detail: theme }));
}
function readSavedTheme() {
  try {
    const saved = localStorage.getItem("pi-ui-theme");
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}
const osTheme = () => (colorSchemeMq && !colorSchemeMq.matches ? "light" : "dark");
applyTheme(readSavedTheme() || osTheme(), false);
if (colorSchemeMq) {
  const onOsChange = () => { if (!readSavedTheme()) applyTheme(osTheme(), false); };
  if (colorSchemeMq.addEventListener) colorSchemeMq.addEventListener("change", onOsChange);
  else if (colorSchemeMq.addListener) colorSchemeMq.addListener(onOsChange);
}
themeToggle.addEventListener("click", () => applyTheme(isDark() ? "light" : "dark", true));

const tabs = Array.from(document.querySelectorAll(".studio-tab"));
const drawerTabs = Array.from(document.querySelectorAll("#drawer-nav button"));
const panels = Array.from(document.querySelectorAll(".studio-panel"));
const drawer = document.getElementById("k-drawer");
const backdrop = document.getElementById("k-drawer-backdrop");

function setDrawer(open) {
  drawer.dataset.open = String(open);
  backdrop.dataset.open = String(open);
}

// Per-tab isolated π cycles (Lavoisier Conservation: shared shape:pi across all tabs)
const TAB_PI_CYCLES = {
  tokens: {
    first: "logo:pi-ui",
    cycle: "logo:pi-ui,text:TOKENS,shape:pi,text:PRIMITIVES",
  },
  logos: {
    first: "text:LOGOS",
    cycle: "text:LOGOS,logo:kpihx,logo:labs,logo:fluid,logo:sciencurious,logo:techskills,logo:hypehorizon,logo:ai,logo:find,logo:homelab,logo:cloud,shape:pi",
  },
  banners: {
    first: "text:BANNERS",
    cycle: "text:BANNERS,shape:world,shape:pi,text:COVERS",
  },
  labo: {
    first: "crown:kpihx",
    cycle: "crown:kpihx,text:π LAB,shape:pi,shape:bulb,crown:pi",
  },
  icones: {
    first: "text:ICONS",
    cycle: "text:ICONS,shape:globe,shape:pi,text:WALLPAPERS",
  },
};

let currentTab = "";

function applyTabDom(name) {
  currentTab = name;
  tabs.forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
  });
  drawerTabs.forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  panels.forEach((p) => p.classList.toggle("active", p.dataset.panel === name));
  setDrawer(false);
  window.dispatchEvent(new CustomEvent("pi-tab", { detail: name }));
  try { history.replaceState(null, "", "#" + name); } catch {}
}

let piTrans = null;

function activate(name, animate = true) {
  if (!panels.some((p) => p.dataset.panel === name)) name = "tokens";
  const cfg = TAB_PI_CYCLES[name] || TAB_PI_CYCLES.tokens;
  if (!animate || !piTrans || name === currentTab) {
    applyTabDom(name);
    if (currentTab === name && !animate) {
      setPiCycle(cfg.cycle, cfg.first);
    }
    return;
  }
  setDrawer(false);
  void piTrans.switchView({
    spec: cfg.first,
    nextCycle: cfg.cycle,
    nextDefault: cfg.first,
    onSwap: () => {
      applyTabDom(name);
      window.scrollTo({ top: 0, behavior: "instant" });
    },
  });
}

tabs.forEach((b) => b.addEventListener("click", () => activate(b.dataset.tab, true)));
drawerTabs.forEach((b) => b.addEventListener("click", () => activate(b.dataset.tab, true)));
// Header brand always returns to the home tab with Lavoisier transition.
document.querySelectorAll(".studio-brand").forEach((brand) => {
  brand.addEventListener("click", (e) => {
    e.preventDefault();
    if (currentTab === "tokens") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      activate("tokens", true);
    }
  });
});
document.getElementById("menu-toggle").addEventListener("click", () => setDrawer(true));
document.getElementById("drawer-close").addEventListener("click", () => setDrawer(false));
backdrop.addEventListener("click", () => setDrawer(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setDrawer(false); });

const initialRaw = (location.hash || "#tokens").replace("#", "");
const initialTab = panels.some((p) => p.dataset.panel === initialRaw) ? initialRaw : "tokens";
const initialCfg = TAB_PI_CYCLES[initialTab] || TAB_PI_CYCLES.tokens;

const backdropCanvas = document.getElementById("pi-backdrop");
backdropCanvas.dataset.piDefault = initialCfg.first;
backdropCanvas.dataset.piCycle = initialCfg.cycle;

initPiField({
  canvas: backdropCanvas,
  shapesBaseUrl: "pi/shapes",
  logosBaseUrl: "logos",
  cellPx: 15,
  fontPx: 13.5,
  cycleMs: 6500,
});

piTrans = initPiTransitions({
  setSpec: setPiSpec,
  resumeSpec: resumePiField,
  setCycle: setPiCycle,
  morphMs: 1150,
  fadeTargets: "main, .k-header, .k-footer",
  canvasSelector: "#pi-backdrop",
});
registerPreviewTransition((spec) => piTrans?.trigger(spec, () => {}));

document.addEventListener("click", (e) => {
  const card = e.target.closest("a[data-demo-card]");
  if (!card) return;
  const targetTab = (card.getAttribute("href") || "").replace("#", "");
  if (panels.some((p) => p.dataset.panel === targetTab)) {
    e.preventDefault();
    activate(targetTab, true);
  }
});

applyTabDom(initialTab);

mountTokens();
mountLogos();
mountBanners();
mountLabo();
mountIcones();
