// Saved data. Storage can be blocked, full or corrupt, so nothing here may throw.
function cookie(name: string): string | null {
  try {
    const m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  } catch { return null; }
}

export function load(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* play on without saving */ }
}
export function loadJSON(key: string): unknown {
  try { return JSON.parse(load(key) ?? "null"); } catch { return null; }
}

export const whole = (v: unknown): number => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// Best and bank are mirrored in a cookie because some phone browsers clear localStorage
export const loadNumber = (key: string) => Math.max(whole(load(key)), whole(cookie(key)));
export function saveNumber(key: string, value: number) {
  save(key, String(value));
  document.cookie = `${key}=${value}; max-age=31536000; path=/; SameSite=Lax`;
}
