/**
 * Auto layout for key groups (like Figma's): members of a group with a `layout`
 * sit in one row or column, in order, with a fixed gap. The resulting x/y are
 * written into the keys themselves, so the overlay renderer needs no changes.
 */
import type { KeyDef, Profile } from "./schema";

/** Keys being dragged inside an auto-layout group follow the pointer while the rest make room. */
export interface LayoutHold {
  uids: ReadonlySet<string>;
  /** top-left of each affected group when the drag started */
  anchors: ReadonlyMap<string, { x: number; y: number }>;
}

type Axis = "x" | "y";
const sizeOf = (a: Axis) => (a === "x" ? "w" : "h") as "w" | "h";

/** Order of a group's members: by slot for settled keys, held keys inserted where their centre is. */
function ordered(members: KeyDef[], main: Axis, hold?: LayoutHold | null) {
  const ms = sizeOf(main);
  const settled = members
    .map((k, i) => ({ k, i }))
    .filter(({ k }) => !hold?.uids.has(k.uid))
    .sort((a, b) => a.k[main] - b.k[main] || a.i - b.i)
    .map(({ k }) => k);
  const held = members.filter((k) => hold?.uids.has(k.uid)).sort((a, b) => a[main] - b[main]);
  const out = [...settled];
  for (const h of held) {
    const c = h[main] + h[ms] / 2;
    let at = out.findIndex((k) => c < k[main] + k[ms] / 2);
    if (at < 0) at = out.length;
    out.splice(at, 0, h);
  }
  return out;
}

/** Re-arrange every auto-layout group in `p`. Mutates keys in place. */
export function reflow(p: Pick<Profile, "keys" | "groups">, hold?: LayoutHold | null) {
  for (const g of p.groups) {
    const L = g.layout;
    if (!L) continue;
    const members = p.keys.filter((k) => k.group === g.id);
    if (members.length < 2) continue;
    const main: Axis = L.dir === "row" ? "x" : "y";
    const cross: Axis = main === "x" ? "y" : "x";
    const ms = sizeOf(main);
    const cs = sizeOf(cross);
    const anchor = hold?.anchors.get(g.id) ?? {
      x: Math.min(...members.map((k) => k.x)),
      y: Math.min(...members.map((k) => k.y)),
    };
    const crossMax = Math.max(...members.map((k) => k[cs]));
    const f = L.align === "start" ? 0 : L.align === "center" ? 0.5 : 1;
    let pos = anchor[main];
    for (const k of ordered(members, main, hold)) {
      if (!hold?.uids.has(k.uid)) {
        if (k[main] !== pos) k[main] = pos;
        const c = Math.round(anchor[cross] + (crossMax - k[cs]) * f);
        if (k[cross] !== c) k[cross] = c;
      }
      pos += k[ms] + L.gap;
    }
  }
}

/** A sensible starting layout for keys about to get auto layout: keeps their direction and spacing. */
export function guessLayout(keys: Pick<KeyDef, "x" | "y" | "w" | "h">[]) {
  const x0 = Math.min(...keys.map((k) => k.x));
  const x1 = Math.max(...keys.map((k) => k.x + k.w));
  const y0 = Math.min(...keys.map((k) => k.y));
  const y1 = Math.max(...keys.map((k) => k.y + k.h));
  const dir: "row" | "col" = x1 - x0 >= y1 - y0 ? "row" : "col";
  const main: Axis = dir === "row" ? "x" : "y";
  const ms = sizeOf(main);
  const sorted = [...keys].sort((a, b) => a[main] - b[main]);
  const gaps = sorted
    .slice(1)
    .map((k, i) => k[main] - (sorted[i][main] + sorted[i][ms]))
    .filter((g) => g >= 0)
    .sort((a, b) => a - b);
  const gap = gaps.length ? Math.round(gaps[Math.floor(gaps.length / 2)]) : 8;
  return { dir, gap, align: "center" as const };
}
