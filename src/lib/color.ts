export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

/** Parses #rgb, #rgba, #rrggbb, #rrggbbaa, rgb() and rgba(). Returns null when unknown. */
export function parseColor(input: string | undefined | null): RGBA | null {
  if (!input) return null;
  const s = input.trim().toLowerCase();
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (s.startsWith("#")) {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(h)) return null;
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  const m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const parts = m[1].split(/[\s,/]+/).filter(Boolean).map((p) => p.trim());
    if (parts.length < 3) return null;
    const num = (p: string, max: number) => (p.endsWith("%") ? (parseFloat(p) / 100) * max : parseFloat(p));
    const [r, g, b] = parts.slice(0, 3).map((p) => num(p, 255));
    const a = parts[3] !== undefined ? num(parts[3], 1) : 1;
    if ([r, g, b, a].some((v) => Number.isNaN(v))) return null;
    return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: clamp(a, 0, 1) };
  }
  return null;
}

export function toHex(c: RGBA): string {
  const base = `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
  return c.a >= 0.999 ? base : base + hex2(c.a * 255);
}

/** Normalises any supported colour string to #rrggbb / #rrggbbaa. */
export function normalizeColor(input: string | undefined | null, fallback: string): string {
  const c = parseColor(input);
  return c ? toHex(c) : fallback;
}

export function rgba(c: RGBA, alphaMul = 1): string {
  return `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${+(c.a * alphaMul).toFixed(4)})`;
}

export function mix(a: RGBA, b: RGBA, t: number): RGBA {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
    a: a.a + (b.a - a.a) * t,
  };
}

export function withAlpha(hex: string, alpha: number): string {
  const c = parseColor(hex) ?? { r: 255, g: 255, b: 255, a: 1 };
  return toHex({ ...c, a: clamp(alpha, 0, 1) });
}

/** #rrggbb part only (what <input type=color> accepts). */
export function opaqueHex(input: string): string {
  const c = parseColor(input) ?? { r: 255, g: 255, b: 255, a: 1 };
  return toHex({ ...c, a: 1 });
}

export function alphaOf(input: string): number {
  return parseColor(input)?.a ?? 1;
}
