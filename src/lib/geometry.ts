import type { KeyDef, OverlaySettings, Profile } from "./schema";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A rain lane: notes travel from (ox, oy) along (dx, dy), `width` across. */
export interface Lane {
  ox: number;
  oy: number;
  dx: number;
  dy: number;
  width: number;
  length: number;
}

export function lane(k: KeyDef): Lane {
  const s = k.style;
  const vertical = s.rainDir === "up" || s.rainDir === "down";
  const auto = Math.max(2, (vertical ? k.w : k.h) - s.borderWidth * 2);
  const width = s.rainWidth > 0 ? s.rainWidth : auto;
  const length = s.rainLength;
  switch (s.rainDir) {
    case "up":
      return { ox: k.x + k.w / 2, oy: k.y - s.rainGap, dx: 0, dy: -1, width, length };
    case "down":
      return { ox: k.x + k.w / 2, oy: k.y + k.h + s.rainGap, dx: 0, dy: 1, width, length };
    case "left":
      return { ox: k.x - s.rainGap, oy: k.y + k.h / 2, dx: -1, dy: 0, width, length };
    case "right":
      return { ox: k.x + k.w + s.rainGap, oy: k.y + k.h / 2, dx: 1, dy: 0, width, length };
  }
}

/** Rectangle covering distances [a, b] along a lane. */
export function laneSegment(l: Lane, a: number, b: number): Rect {
  if (l.dx === 0) {
    const y = l.dy < 0 ? l.oy - b : l.oy + a;
    return { x: l.ox - l.width / 2, y, w: l.width, h: b - a };
  }
  const x = l.dx < 0 ? l.ox - b : l.ox + a;
  return { x, y: l.oy - l.width / 2, w: b - a, h: l.width };
}

/** How far press effects can paint outside a key. */
export function fxMargin(k: KeyDef): number {
  const s = k.style;
  let m = Math.max(s.glow * 1.3, s.shadow * 1.6, 4);
  const big = (fx: string) => (fx === "burst" || fx === "spark" ? 46 : fx === "ring" ? 30 : fx === "flash" ? 14 : 0);
  m = Math.max(m, big(s.pressFx), big(s.releaseFx));
  if (s.pressAnim === "pop" || s.pressAnim === "bounce") m = Math.max(m, Math.max(k.w, k.h) * 0.06);
  return m;
}

export function keysBox(keys: KeyDef[]): Rect {
  if (keys.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of keys) {
    x0 = Math.min(x0, k.x);
    y0 = Math.min(y0, k.y);
    x1 = Math.max(x1, k.x + k.w);
    y1 = Math.max(y1, k.y + k.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export const COUNTER_H = 30;
const COUNTER_GAP = 10;

export function panelRect(keys: KeyDef[], o: OverlaySettings): Rect {
  const b = keysBox(keys);
  const p = o.panelPadding;
  return { x: b.x - p, y: b.y - p, w: b.w + p * 2, h: b.h + p * 2 };
}

export function counterRect(keys: KeyDef[], o: OverlaySettings): Rect {
  const base = o.panel ? panelRect(keys, o) : keysBox(keys);
  const w = Math.max(150, base.w);
  const x = base.x + base.w / 2 - w / 2;
  const y = o.counterPos === "top" ? base.y - COUNTER_GAP - COUNTER_H : base.y + base.h + COUNTER_GAP;
  return { x, y, w, h: COUNTER_H };
}

export interface Fit {
  /** stage size in layout px (before overlay scale) */
  w: number;
  h: number;
  /** where layout (0,0) sits inside the stage */
  ox: number;
  oy: number;
}

const PAD = 4;

export function computeFit(p: Pick<Profile, "keys" | "overlay">): Fit {
  const { keys, overlay } = p;
  if (keys.length === 0) return { w: 240, h: 120, ox: PAD, oy: PAD };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (r: Rect) => {
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  };
  for (const k of keys) {
    const m = fxMargin(k);
    add({ x: k.x - m, y: k.y - m, w: k.w + m * 2, h: k.h + m * 2 });
    if (k.style.rain) {
      const l = lane(k);
      const r = laneSegment(l, 0, l.length);
      const g = k.style.rainGlow;
      add({ x: r.x - g, y: r.y - g, w: r.w + g * 2, h: r.h + g * 2 });
    }
  }
  if (overlay.panel) add(panelRect(keys, overlay));
  if (overlay.counter !== "off") add(counterRect(keys, overlay));
  x0 = Math.floor(x0);
  y0 = Math.floor(y0);
  return {
    w: Math.ceil(x1 - x0 + PAD * 2),
    h: Math.ceil(y1 - y0 + PAD * 2),
    ox: -x0 + PAD,
    oy: -y0 + PAD,
  };
}
