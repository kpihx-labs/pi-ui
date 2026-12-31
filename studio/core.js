const html = document.documentElement;
const toastEl = document.createElement("div");
toastEl.className = "toast";
document.body.appendChild(toastEl);
let toastTimer = 0;

export function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 1800);
}

export async function copyText(text, message = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(message);
}

export function downloadDataUrl(dataUrl, filename) {
  if (typeof window.PiUiNative !== "undefined" && typeof window.PiUiNative.saveBase64File === "function") {
    try {
      window.PiUiNative.saveBase64File(dataUrl, filename);
      return;
    } catch {}
  }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function isDark() {
  return html.dataset.theme !== "light";
}

let previewHandler = null;
export function registerPreviewTransition(fn) {
  previewHandler = fn;
}
export function previewPiTransition(spec) {
  previewHandler?.(spec || "shape:pi");
}
