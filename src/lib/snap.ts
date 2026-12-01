/**
 * Figma-style smart snapping: align edges/centres with other keys, keep equal
 * spacing between neighbours, and match other keys' sizes.
 */
import type { Rect } from "./geometry";

export interface Guide {
  /** "x" = vertical line at x=pos, "y" = horizontal line at y=pos */
  axis: "x" | "y";
  pos: number;
  from: number;
  to: number;
  /** spacing guides draw as a measured gap instead of a line */
  gap?: number;
}

type Axis = "x" | "y";
const lo = (r: Rect, a: Axis) => (a === "x" ? r.x : r.y);
const size = (r: Rect, a: Axis) => (a === "x" ? r.w : r.h);
const hi = (r: Rect, a: Axis) => lo(r, a) + size(r, a);
const other = (a: Axis): Axis => (a === "x" ? "y" : "x");
const overlaps = (a: Rect, b: Rect, axis: Axis) => lo(a, axis) < hi(b, axis) && lo(b, axis) < hi(a, axis);

/** Edge/centre alignment candidates along one axis. */
function alignOffset(m: Rect, others: Rect[], axis: Axis, threshold: number) {
  const edges = [lo(m, axis), lo(m, axis) + size(m, axis) / 2, hi(m, axis)];
  let best: number | null = null;
  for (const o of others) {
    const lines = [lo(o, axis), lo(o, axis) + size(o, axis) / 2, hi(o, axis)];
    for (const e of edges)
      for (const l of lines) {
        const d = l - e;
        if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d;
      }
  }
  return best;
}

/** Gaps between neighbours that share a row (for x) or a column (for y). */
function existingGaps(others: Rect[], axis: Axis) {
  const gaps: number[] = [];
  const cross = other(axis);
  for (const a of others)
    for (const b of others) {
      if (a === b || !overlaps(a, b, cross)) continue;
      const g = lo(b, axis) - hi(a, axis);
      if (g > 0) gaps.push(g);
    }
  return gaps;
}

/** Snap so the gap to the nearest neighbour in the same row/column equals a gap used elsewhere. */
function gapOffset(m: Rect, others: Rect[], axis: Axis, threshold: number) {
  const cross = other(axis);
  const row = others.filter((o) => overlaps(o, m, cross));
  const gaps = existingGaps(others, axis);
  if (!row.length || !gaps.length) return null;
  let best: number | null = null;
  // neighbour before
  const before = row.filter((o) => hi(o, axis) <= lo(m, axis) + threshold).sort((a, b) => hi(b, axis) - hi(a, axis))[0];
  const after = row.filter((o) => lo(o, axis) >= hi(m, axis) - threshold).sort((a, b) => lo(a, axis) - lo(b, axis))[0];
  for (const g of gaps) {
    if (before) {
      const d = hi(before, axis) + g - lo(m, axis);
      if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
    if (after) {
      const d = lo(after, axis) - g - hi(m, axis);
      if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
  }
  return best;
}

/** Guides to draw for a rect that is already in its snapped position. */
export function guidesFor(m: Rect, others: Rect[]): Guide[] {
  const out: Guide[] = [];
  for (const axis of ["x", "y"] as const) {
    const cross = other(axis);
    const edges = [lo(m, axis), lo(m, axis) + size(m, axis) / 2, hi(m, axis)];
    for (const e of edges) {
      let from = Infinity;
      let to = -Infinity;
      for (const o of others) {
        const lines = [lo(o, axis), lo(o, axis) + size(o, axis) / 2, hi(o, axis)];
        if (lines.some((l) => Math.abs(l - e) < 0.5)) {
          from = Math.min(from, lo(o, cross), lo(m, cross));
          to = Math.max(to, hi(o, cross), hi(m, cross));
        }
      }
      if (from < to) out.push({ axis, pos: e, from, to });
    }
    // equal-spacing markers
    const row = others.filter((o) => overlaps(o, m, cross));
    const gaps = existingGaps(others, axis);
    const before = row.filter((o) => hi(o, axis) <= lo(m, axis) + 0.5).sort((a, b) => hi(b, axis) - hi(a, axis))[0];
    const after = row.filter((o) => lo(o, axis) >= hi(m, axis) - 0.5).sort((a, b) => lo(a, axis) - lo(b, axis))[0];
    const mid = (a: Rect, b: Rect) => (Math.max(lo(a, cross), lo(b, cross)) + Math.min(hi(a, cross), hi(b, cross))) / 2;
    if (before) {
      const g = lo(m, axis) - hi(before, axis);
      if (g > 0 && gaps.some((x) => Math.abs(x - g) < 0.5))
        out.push({ axis, pos: mid(before, m), from: hi(before, axis), to: lo(m, axis), gap: g });
    }
    if (after) {
      const g = lo(after, axis) - hi(m, axis);
      if (g > 0 && gaps.some((x) => Math.abs(x - g) < 0.5))
        out.push({ axis, pos: mid(after, m), from: hi(m, axis), to: lo(after, axis), gap: g });
    }
  }
  return out;
}

/** Offset (dx, dy) that snaps a moving rect; null per axis when nothing is close. */
export function snapMove(m: Rect, others: Rect[], threshold: number) {
  const pick = (axis: Axis) => {
    const a = alignOffset(m, others, axis, threshold);
    const g = gapOffset(m, others, axis, threshold);
    if (a === null) return g;
    if (g === null) return a;
    return Math.abs(g) < Math.abs(a) ? g : a;
  };
  return { dx: pick("x"), dy: pick("y") };
}

/** Snap a single moving edge value to other keys' edges/centres, or a size to other sizes. */
export function snapValue(v: number, candidates: number[], threshold: number): number | null {
  let best: number | null = null;
  for (const c of candidates) {
    const d = c - v;
    if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d;
  }
  return best === null ? null : v + best;
}

export function edgeLines(others: Rect[], axis: Axis) {
  return others.flatMap((o) => [lo(o, axis), lo(o, axis) + size(o, axis) / 2, hi(o, axis)]);
}

export function union(rects: Rect[]): Rect {
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
