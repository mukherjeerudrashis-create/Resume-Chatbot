const key = 'hiremeai.brightness';

export function readBrightness() {
  try {
    const raw = localStorage.getItem(key);
    const value = Number(raw);
    if (raw?.trim() && Number.isInteger(value) && value >= 0 && value <= 100) return value;
  } catch { /* Storage can be unavailable in a private window. */ }
  return 100;
}

export function applyBrightness(value) {
  document.documentElement.style.setProperty('--light-level', value);
}

export function saveBrightness(value) {
  try { localStorage.setItem(key, String(value)); } catch { /* Keep the in-page setting. */ }
}

// Also bundled alone in the head so navigation never flashes full white.
applyBrightness(readBrightness());
