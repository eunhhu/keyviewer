/**
 * Canvas renderer shared by the overlay and the editor preview.
 *  - back canvas: rain lanes (hold notes) with gradient + fade masks + glow
 *  - front canvas: press / release bursts (ring, particles, flash, spark)
 * The loop only runs while something is moving.
 */
import { lane, laneSegment, type Fit, type Rect } from "../lib/geometry";
import { mix, parseColor, rgba, type RGBA } from "../lib/color";
import type { InputEngine } from "../lib/input";
import type { BurstFx, KeyDef } from "../lib/schema";

interface Particle {
  kind: BurstFx;
  key: Rect;
  radius: number;
  color: RGBA;
  t0: number;
  dur: number;
  // burst / spark
  bits?: { a: number; v: number; s: number }[];
}

const WHITE: RGBA = { r: 255, g: 255, b: 255, a: 1 };
const colorCache = new Map<string, RGBA>();
const col = (s: string): RGBA => {
  let c = colorCache.get(s);
  if (!c) {
    c = parseColor(s) ?? WHITE;
    colorCache.set(s, c);
  }
  return c;
};

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  const rad = Math.max(0, Math.min(radius, r.w / 2, r.h / 2));
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(r.x, r.y, r.w, r.h, rad);
  else ctx.rect(r.x, r.y, r.w, r.h);
}

export interface RendererOptions {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  engine: InputEngine;
  keys: () => KeyDef[];
  fit: () => Fit;
  /** device pixels per layout pixel */
  resolution: () => number;
}

export function createRenderer(o: RendererOptions) {
  const bctx = o.back.getContext("2d")!;
  const fctx = o.front.getContext("2d")!;
  const particles: Particle[] = [];
  let raf = 0;
  let running = false;
  let lastSize = "";

  const resize = () => {
    const f = o.fit();
    const res = o.resolution();
    const sig = `${f.w}x${f.h}@${res}`;
    if (sig === lastSize) return;
    lastSize = sig;
    for (const c of [o.back, o.front]) {
      c.width = Math.max(1, Math.round(f.w * res));
      c.height = Math.max(1, Math.round(f.h * res));
      c.style.width = `${f.w}px`;
      c.style.height = `${f.h}px`;
    }
  };

  const spawn = (k: KeyDef, kind: BurstFx, t: number) => {
    if (kind === "none") return;
    const s = k.style;
    const p: Particle = {
      kind,
      key: { x: k.x, y: k.y, w: k.w, h: k.h },
      radius: s.radius,
      color: col(s.fxColor),
      t0: t,
      dur: kind === "ring" ? 460 : kind === "flash" ? 280 : kind === "spark" ? 380 : 620,
    };
    if (kind === "burst") {
      p.bits = Array.from({ length: 14 }, () => ({
        a: Math.random() * Math.PI * 2,
        v: 70 + Math.random() * 150,
        s: 1.5 + Math.random() * 2.5,
      }));
    } else if (kind === "spark") {
      p.bits = Array.from({ length: 10 }, (_, i) => ({
        a: (i / 10) * Math.PI * 2 + Math.random() * 0.3,
        v: 22 + Math.random() * 18,
        s: 1.5 + Math.random(),
      }));
    }
    particles.push(p);
    if (particles.length > 300) particles.splice(0, particles.length - 300);
  };

  const drawRain = (now: number) => {
    const keys = o.keys();
    // longest life per code so notes are dropped once no lane can show them
    const life = new Map<string, number>();
    for (const k of keys) {
      if (!k.style.rain) continue;
      const ms = (k.style.rainLength / Math.max(1, k.style.rainSpeed)) * 1000 + 60;
      life.set(k.code, Math.max(life.get(k.code) ?? 0, ms));
    }
    for (const [code, list] of o.engine.notes) {
      const maxLife = life.get(code) ?? 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const n = list[i];
        if (n.up !== null && now - n.up > maxLife) list.splice(i, 1);
      }
      if (list.length === 0) o.engine.notes.delete(code);
    }

    for (const k of keys) {
      const s = k.style;
      if (!s.rain) continue;
      const list = o.engine.notes.get(k.code);
      if (!list || list.length === 0) continue;
      const l = lane(k);
      const v = s.rainSpeed / 1000;
      const c1 = col(s.rainColor);
      const c2 = s.rainColor2 ? col(s.rainColor2) : c1;
      const solid = !s.rainColor2;
      const x1 = l.ox + l.dx * l.length;
      const y1 = l.oy + l.dy * l.length;

      // Alpha profile along the lane = the fade "mask" (in/out); shared by fill and border.
      const fadeOutStart = 1 - s.rainFade;
      const stops = [...new Set([0, 0.25, 0.5, 0.75, 1, s.rainFadeIn, fadeOutStart])]
        .filter((x) => x >= 0 && x <= 1)
        .sort((a, b) => a - b);
      const alphaAt = (tt: number) => {
        let a = 1;
        if (s.rainFadeIn > 0 && tt < s.rainFadeIn) a *= tt / s.rainFadeIn;
        if (s.rainFade > 0 && tt > fadeOutStart) a *= Math.max(0, (1 - tt) / s.rainFade);
        return a;
      };
      /** colour(t along lane) for this note */
      const laneGradient = (colorAt: (tt: number) => RGBA, alphaMul: number) => {
        const g = bctx.createLinearGradient(l.ox, l.oy, x1, y1);
        for (const tt of stops) g.addColorStop(tt, rgba(colorAt(tt), alphaAt(tt) * alphaMul));
        return g;
      };

      const travelGrad = solid || s.rainColorBy === "travel" ? laneGradient((tt) => (solid ? c1 : mix(c1, c2, tt)), s.rainOpacity) : null;
      const border = s.rainBorderWidth > 0 ? col(s.rainBorderColor) : null;
      const borderGrad = border ? laneGradient(() => border, 1) : null;

      for (const n of list) {
        const far = Math.min(l.length, (now - n.down) * v);
        const near = n.up === null ? 0 : Math.min(l.length, (now - n.up) * v);
        if (far - near < 0.5) continue;
        const r = laneSegment(l, near, far);

        let fill: CanvasGradient;
        if (travelGrad) fill = travelGrad;
        else {
          // hold: by how long the key was (or is being) held; age: by time since the press
          const p =
            s.rainColorBy === "hold"
              ? Math.min(1, ((n.up ?? now) - n.down) / s.rainHoldMs)
              : Math.min(1, (now - n.down) / Math.max(1, (l.length / Math.max(1, s.rainSpeed)) * 1000));
          const c = mix(c1, c2, p);
          fill = laneGradient(() => c, s.rainOpacity);
        }

        bctx.fillStyle = fill;
        if (s.rainGlow > 0) {
          bctx.shadowBlur = s.rainGlow;
          bctx.shadowColor = rgba(c1, 0.85);
        } else bctx.shadowBlur = 0;
        roundRect(bctx, r, s.rainRadius);
        bctx.fill();

        if (borderGrad && r.w > s.rainBorderWidth && r.h > s.rainBorderWidth) {
          const bw = s.rainBorderWidth;
          bctx.shadowBlur = 0;
          bctx.strokeStyle = borderGrad;
          bctx.lineWidth = bw;
          roundRect(bctx, { x: r.x + bw / 2, y: r.y + bw / 2, w: r.w - bw, h: r.h - bw }, Math.max(0, s.rainRadius - bw / 2));
          bctx.stroke();
        }
      }
    }
    bctx.shadowBlur = 0;
  };

  const drawFx = (now: number) => {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const prog = (now - p.t0) / p.dur;
      if (prog >= 1) {
        particles.splice(i, 1);
        continue;
      }
      const e = easeOut(Math.max(0, prog));
      const k = p.key;
      const cx = k.x + k.w / 2;
      const cy = k.y + k.h / 2;
      switch (p.kind) {
        case "ring": {
          const grow = e * 26;
          fctx.strokeStyle = rgba(p.color, Math.pow(1 - prog, 1.6));
          fctx.lineWidth = 3.2 * (1 - prog) + 0.6;
          fctx.shadowBlur = 12;
          fctx.shadowColor = rgba(p.color, 0.6 * (1 - prog));
          roundRect(fctx, { x: k.x - grow, y: k.y - grow, w: k.w + grow * 2, h: k.h + grow * 2 }, p.radius + grow);
          fctx.stroke();
          break;
        }
        case "flash": {
          const grow = e * 10;
          fctx.fillStyle = rgba(p.color, 0.55 * (1 - prog));
          fctx.shadowBlur = 24;
          fctx.shadowColor = rgba(p.color, 0.8 * (1 - prog));
          roundRect(fctx, { x: k.x - grow, y: k.y - grow, w: k.w + grow * 2, h: k.h + grow * 2 }, p.radius + grow);
          fctx.fill();
          break;
        }
        case "burst": {
          fctx.shadowBlur = 8;
          fctx.shadowColor = rgba(p.color, 0.8);
          fctx.fillStyle = rgba(p.color, 1 - prog);
          const sec = (now - p.t0) / 1000;
          for (const b of p.bits!) {
            const rx = k.w / 2;
            const ry = k.h / 2;
            const dist = b.v * sec * (1 - prog * 0.45);
            const x = cx + Math.cos(b.a) * (rx * 0.9 + dist);
            const y = cy + Math.sin(b.a) * (ry * 0.9 + dist);
            fctx.beginPath();
            fctx.arc(x, y, b.s * (1 - prog * 0.6), 0, Math.PI * 2);
            fctx.fill();
          }
          break;
        }
        case "spark": {
          fctx.strokeStyle = rgba(p.color, 1 - prog);
          fctx.shadowBlur = 10;
          fctx.shadowColor = rgba(p.color, 0.9);
          fctx.lineCap = "round";
          for (const b of p.bits!) {
            fctx.lineWidth = b.s * (1 - prog) + 0.4;
            const r0 = Math.max(k.w, k.h) / 2 + 2 + e * b.v;
            const len = 12 * (1 - prog) + 2;
            const dx = Math.cos(b.a);
            const dy = Math.sin(b.a);
            fctx.beginPath();
            fctx.moveTo(cx + dx * r0, cy + dy * r0);
            fctx.lineTo(cx + dx * (r0 + len), cy + dy * (r0 + len));
            fctx.stroke();
          }
          break;
        }
      }
    }
    fctx.shadowBlur = 0;
  };

  const hasActivity = () => {
    if (particles.length) return true;
    for (const list of o.engine.notes.values()) if (list.length) return true;
    return false;
  };

  const frame = () => {
    resize();
    const now = performance.now();
    const f = o.fit();
    const res = o.resolution();
    for (const ctx of [bctx, fctx]) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(res, 0, 0, res, f.ox * res, f.oy * res);
    }
    drawRain(now);
    drawFx(now);
    if (hasActivity()) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  };

  const wake = () => {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  };

  const off = o.engine.on((code, down, t) => {
    for (const k of o.keys()) {
      if (k.code !== code) continue;
      spawn(k, down ? k.style.pressFx : k.style.releaseFx, t);
    }
    wake();
  });

  return {
    /** call when layout/size changes so a static frame is redrawn */
    invalidate: () => {
      lastSize = "";
      wake();
    },
    dispose: () => {
      off();
      cancelAnimationFrame(raf);
    },
  };
}
