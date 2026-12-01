import { normalizeColor } from "./color";

export type Direction = "up" | "down" | "left" | "right";
export type PressAnim = "none" | "shrink" | "sink" | "pop" | "bounce" | "squash";
export type BurstFx = "none" | "ring" | "burst" | "flash" | "spark";
export type FontFamily = "sans" | "mono" | "rounded" | "display";

/** Everything about how a key looks and moves. Geometry lives on KeyDef. */
export interface KeyStyle {
  // shape
  radius: number;
  borderWidth: number;
  gloss: boolean;
  shadow: number;
  // idle colours
  bg: string;
  border: string;
  text: string;
  // pressed colours
  bgOn: string;
  borderOn: string;
  textOn: string;
  // label
  font: FontFamily;
  fontSize: number;
  fontWeight: number;
  showCount: boolean;
  // press / release feel
  pressAnim: PressAnim;
  pressMs: number;
  releaseMs: number;
  glow: number;
  glowColor: string;
  pressFx: BurstFx;
  releaseFx: BurstFx;
  fxColor: string;
  // rain (hold notes)
  rain: boolean;
  rainDir: Direction;
  /** 0 = same as key */
  rainWidth: number;
  /** pixels per second */
  rainSpeed: number;
  /** how far notes travel before disappearing, px */
  rainLength: number;
  rainGap: number;
  rainColor: string;
  /** gradient end colour; empty = solid */
  rainColor2: string;
  rainOpacity: number;
  rainGlow: number;
  rainRadius: number;
  /** 0..1 — fraction of the lane that fades out at the far end (mask) */
  rainFade: number;
  /** 0..1 — fraction of the lane that fades in right next to the key */
  rainFadeIn: number;
  /** what drives the start→end colour change */
  rainColorBy: RainColorBy;
  /** for "hold": hold time (ms) at which a note reaches the end colour */
  rainHoldMs: number;
  rainBorderWidth: number;
  rainBorderColor: string;
}

/**
 * travel: colour shifts as the note travels away from the key (position)
 * hold:   colour depends on how long the key was held (short → start, long → end)
 * age:    the whole note shifts colour over its lifetime
 */
export type RainColorBy = "travel" | "hold" | "age";

export interface KeyDef {
  uid: string;
  /** id of the group this key belongs to (see Profile.groups) */
  group?: string;
  /** rdev code, e.g. KeyW, ShiftLeft, MouseLeft */
  code: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  style: KeyStyle;
}

export interface OverlaySettings {
  scale: number;
  panel: boolean;
  panelColor: string;
  panelBorder: string;
  panelPadding: number;
  panelRadius: number;
  counter: "off" | "kps" | "total" | "both";
  counterPos: "top" | "bottom";
  counterColor: string;
}

/** Figma-style auto layout: members sit in one row/column with a fixed gap. */
export interface AutoLayout {
  dir: "row" | "col";
  gap: number;
  /** cross-axis alignment */
  align: "start" | "center" | "end";
}

export interface GroupDef {
  id: string;
  name: string;
  layout?: AutoLayout;
}

export interface Profile {
  id: string;
  name: string;
  keys: KeyDef[];
  groups: GroupDef[];
  overlay: OverlaySettings;
}

export interface AppSettings {
  clickThrough: boolean;
  snap: boolean;
  grid: number;
  lang: "auto" | "ko" | "en";
  onboarded: boolean;
}

export interface AppData {
  version: 2;
  activeId: string;
  profiles: Profile[];
  settings: AppSettings;
}

/** Screen position (physical px) of the layout's origin while the overlay is shown. */
export interface OverlayAnchor {
  x: number;
  y: number;
  dpr: number;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const defaultStyle = (): KeyStyle => ({
  radius: 12,
  borderWidth: 2,
  gloss: true,
  shadow: 10,
  bg: "#0d1117d9",
  border: "#2ee6ff66",
  text: "#e6f9ff",
  bgOn: "#2ee6ff",
  borderOn: "#9ff6ff",
  textOn: "#04121a",
  font: "rounded",
  fontSize: 20,
  fontWeight: 800,
  showCount: false,
  pressAnim: "shrink",
  pressMs: 30,
  releaseMs: 160,
  glow: 18,
  glowColor: "#2ee6ffb3",
  pressFx: "ring",
  releaseFx: "none",
  fxColor: "#7cf3ff",
  rain: true,
  rainDir: "up",
  rainWidth: 0,
  rainSpeed: 600,
  rainLength: 320,
  rainGap: 6,
  rainColor: "#2ee6ff",
  rainColor2: "#7a5cff",
  rainOpacity: 0.9,
  rainGlow: 10,
  rainRadius: 6,
  rainFade: 0.45,
  rainFadeIn: 0,
  rainColorBy: "travel",
  rainHoldMs: 600,
  rainBorderWidth: 0,
  rainBorderColor: "#ffffffcc",
});

export const defaultOverlay = (): OverlaySettings => ({
  scale: 1,
  panel: false,
  panelColor: "#05070cb3",
  panelBorder: "#ffffff1a",
  panelPadding: 14,
  panelRadius: 18,
  counter: "off",
  counterPos: "bottom",
  counterColor: "#e6f9ff",
});

export const defaultSettings = (): AppSettings => ({
  clickThrough: true,
  snap: true,
  grid: 4,
  lang: "auto",
  onboarded: false,
});

export function makeKey(code: string, label: string, x: number, y: number, w = 64, h = 64, style?: KeyStyle): KeyDef {
  return { uid: uid(), code, label, x, y, w, h, style: { ...(style ?? defaultStyle()) } };
}

// ───────────────────────────── sanitising ─────────────────────────────

const num = (v: unknown, fallback: number, lo = -Infinity, hi = Infinity) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const str = (v: unknown, fallback: string) => (typeof v === "string" ? v : fallback);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], fallback: T): T =>
  opts.includes(v as T) ? (v as T) : fallback;
const col = (v: unknown, fallback: string) => normalizeColor(typeof v === "string" ? v : null, fallback);

const DIRS = ["up", "down", "left", "right"] as const;
const ANIMS = ["none", "shrink", "sink", "pop", "bounce", "squash"] as const;
const FX = ["none", "ring", "burst", "flash", "spark"] as const;
const FONTS = ["sans", "mono", "rounded", "display"] as const;
const COLOR_BY = ["travel", "hold", "age"] as const;

export function sanitizeStyle(raw: Partial<KeyStyle> | undefined): KeyStyle {
  const d = defaultStyle();
  const s = (raw ?? {}) as Record<string, unknown>;
  return {
    radius: num(s.radius, d.radius, 0, 200),
    borderWidth: num(s.borderWidth, d.borderWidth, 0, 24),
    gloss: bool(s.gloss, d.gloss),
    shadow: num(s.shadow, d.shadow, 0, 60),
    bg: col(s.bg, d.bg),
    border: col(s.border, d.border),
    text: col(s.text, d.text),
    bgOn: col(s.bgOn, d.bgOn),
    borderOn: col(s.borderOn, d.borderOn),
    textOn: col(s.textOn, d.textOn),
    font: oneOf(s.font, FONTS, d.font),
    fontSize: num(s.fontSize, d.fontSize, 6, 120),
    fontWeight: num(s.fontWeight, d.fontWeight, 100, 900),
    showCount: bool(s.showCount, d.showCount),
    pressAnim: oneOf(s.pressAnim, ANIMS, d.pressAnim),
    pressMs: num(s.pressMs, d.pressMs, 0, 1000),
    releaseMs: num(s.releaseMs, d.releaseMs, 0, 3000),
    glow: num(s.glow, d.glow, 0, 80),
    glowColor: col(s.glowColor, d.glowColor),
    pressFx: oneOf(s.pressFx, FX, d.pressFx),
    releaseFx: oneOf(s.releaseFx, FX, d.releaseFx),
    fxColor: col(s.fxColor, d.fxColor),
    rain: bool(s.rain, d.rain),
    rainDir: oneOf(s.rainDir, DIRS, d.rainDir),
    rainWidth: num(s.rainWidth, d.rainWidth, 0, 1000),
    rainSpeed: num(s.rainSpeed, d.rainSpeed, 10, 10000),
    rainLength: num(s.rainLength, d.rainLength, 10, 4000),
    rainGap: num(s.rainGap, d.rainGap, 0, 200),
    rainColor: col(s.rainColor, d.rainColor),
    rainColor2: s.rainColor2 === "" ? "" : col(s.rainColor2, d.rainColor2),
    rainOpacity: num(s.rainOpacity, d.rainOpacity, 0, 1),
    rainGlow: num(s.rainGlow, d.rainGlow, 0, 60),
    rainRadius: num(s.rainRadius, d.rainRadius, 0, 200),
    rainFade: num(s.rainFade, d.rainFade, 0, 1),
    rainFadeIn: num(s.rainFadeIn, d.rainFadeIn, 0, 1),
    rainColorBy: oneOf(s.rainColorBy, COLOR_BY, d.rainColorBy),
    rainHoldMs: num(s.rainHoldMs, d.rainHoldMs, 30, 10000),
    rainBorderWidth: num(s.rainBorderWidth, d.rainBorderWidth, 0, 20),
    rainBorderColor: col(s.rainBorderColor, d.rainBorderColor),
  };
}

export function sanitizeKey(raw: Partial<KeyDef>): KeyDef {
  return {
    uid: str(raw.uid, uid()),
    ...(typeof raw.group === "string" && raw.group ? { group: raw.group } : {}),
    code: str(raw.code, "KeyA"),
    label: str(raw.label, ""),
    x: num(raw.x, 0, -20000, 20000),
    y: num(raw.y, 0, -20000, 20000),
    w: num(raw.w, 64, 8, 2000),
    h: num(raw.h, 64, 8, 2000),
    style: sanitizeStyle(raw.style),
  };
}

export function sanitizeOverlay(raw: Partial<OverlaySettings> | undefined): OverlaySettings {
  const d = defaultOverlay();
  const s = (raw ?? {}) as Record<string, unknown>;
  return {
    scale: num(s.scale, d.scale, 0.25, 4),
    panel: bool(s.panel, d.panel),
    panelColor: col(s.panelColor, d.panelColor),
    panelBorder: col(s.panelBorder, d.panelBorder),
    panelPadding: num(s.panelPadding, d.panelPadding, 0, 200),
    panelRadius: num(s.panelRadius, d.panelRadius, 0, 200),
    counter: oneOf(s.counter, ["off", "kps", "total", "both"] as const, d.counter),
    counterPos: oneOf(s.counterPos, ["top", "bottom"] as const, d.counterPos),
    counterColor: col(s.counterColor, d.counterColor),
  };
}

export function sanitizeProfile(raw: Partial<Profile>): Profile {
  const keys = Array.isArray(raw.keys) ? raw.keys.map((k) => sanitizeKey(k)) : [];
  const groups = Array.isArray(raw.groups)
    ? raw.groups
        .filter((g): g is GroupDef => !!g && typeof g.id === "string")
        .map((g) => {
          const out: GroupDef = { id: g.id, name: str(g.name, "Group") };
          const l = sanitizeLayout(g.layout);
          if (l) out.layout = l;
          return out;
        })
    : [];
  return pruneGroups({
    id: str(raw.id, uid()),
    name: str(raw.name, "Profile"),
    keys,
    groups,
    overlay: sanitizeOverlay(raw.overlay),
  });
}

export function sanitizeLayout(raw: unknown): AutoLayout | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const l = raw as Partial<AutoLayout>;
  return {
    dir: oneOf(l.dir, ["row", "col"] as const, "row"),
    gap: num(l.gap, 8, -200, 1000),
    align: oneOf(l.align, ["start", "center", "end"] as const, "center"),
  };
}

/** Drops groups with fewer than two keys and key references to missing groups. Mutates in place. */
export function pruneGroups<P extends Pick<Profile, "keys" | "groups">>(p: P): P {
  const counts = new Map<string, number>();
  for (const k of p.keys) if (k.group) counts.set(k.group, (counts.get(k.group) ?? 0) + 1);
  const alive = new Set(p.groups.filter((g) => (counts.get(g.id) ?? 0) >= 2).map((g) => g.id));
  for (const k of p.keys) if (k.group && !alive.has(k.group)) delete k.group;
  if (alive.size !== p.groups.length) p.groups = p.groups.filter((g) => alive.has(g.id));
  return p;
}

export function sanitizeAppData(raw: Partial<AppData>): AppData | null {
  if (!raw || !Array.isArray(raw.profiles) || raw.profiles.length === 0) return null;
  const profiles = raw.profiles.map((p) => sanitizeProfile(p));
  const s = (raw.settings ?? {}) as Partial<AppSettings>;
  const ds = defaultSettings();
  return {
    version: 2,
    activeId: profiles.some((p) => p.id === raw.activeId) ? raw.activeId! : profiles[0].id,
    profiles,
    settings: {
      clickThrough: bool(s.clickThrough, ds.clickThrough),
      snap: bool(s.snap, ds.snap),
      grid: num(s.grid, ds.grid, 1, 64),
      lang: oneOf(s.lang, ["auto", "ko", "en"] as const, ds.lang),
      onboarded: bool(s.onboarded, ds.onboarded),
    },
  };
}

// ───────────────────────────── v1 migration ─────────────────────────────

/** Shape written by KeyViewer ≤ 1.0.2 under `keyviewer-config`. */
export interface V1Key {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  outlineWidth: number;
  outlineColor: string;
  bgColor: string;
  pressedOutlineColor: string;
  pressedBgColor: string;
  rounded: number;
  fontSize: number;
  fontColor: string;
  pressedFontColor: string;
  rainDirection: Direction;
  rainWidth: number;
  rainColor: string;
  /** px per *millisecond* */
  rainSpeed: number;
  rainMaxHeight: number;
}

export interface V1OverlayState {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  contentOffsetX?: number;
  contentOffsetY?: number;
}

export function migrateV1Key(k: Partial<V1Key>): KeyDef {
  const d = defaultStyle();
  // v1 always drew rain with flat colours and no effects; keep that look.
  const style = sanitizeStyle({
    ...d,
    radius: k.rounded ?? 10,
    borderWidth: k.outlineWidth ?? 2,
    gloss: false,
    shadow: 12,
    bg: k.bgColor ?? "rgba(15, 15, 15, 0.85)",
    border: k.outlineColor ?? "#00e5ff",
    text: k.fontColor ?? "#ffffff",
    bgOn: k.pressedBgColor ?? "rgba(0, 229, 255, 0.35)",
    borderOn: k.pressedOutlineColor ?? "#00e5ff",
    textOn: k.pressedFontColor ?? "#ffffff",
    font: "mono",
    fontSize: k.fontSize ?? 20,
    fontWeight: 700,
    pressAnim: "none",
    pressMs: 0,
    releaseMs: 80,
    glow: 0,
    pressFx: "none",
    releaseFx: "none",
    rain: true,
    rainDir: k.rainDirection ?? "up",
    rainWidth: k.rainWidth ?? 0,
    rainSpeed: (k.rainSpeed ?? 0.15) * 1000,
    rainLength: k.rainMaxHeight ?? 400,
    rainGap: 0,
    rainColor: k.rainColor ?? "#00e5ff",
    rainColor2: "",
    rainOpacity: 1,
    rainGlow: 0,
    rainRadius: k.rounded ?? 10,
    rainFade: 0,
    rainFadeIn: 0,
  });
  return {
    uid: uid(),
    // v1 duplicated keys sometimes carried a `_copy…` suffix on the id.
    code: (k.id ?? "KeyA").replace(/_copy.*$/, ""),
    label: k.label ?? k.id ?? "",
    x: k.x ?? 0,
    y: k.y ?? 0,
    w: k.width ?? 64,
    h: k.height ?? 64,
    style,
  };
}

/** Converts the v1 overlay window position into an anchor for the layout origin. */
export function migrateV1Anchor(state: V1OverlayState | null, dpr: number): OverlayAnchor | null {
  if (!state || state.x === undefined || state.y === undefined) return null;
  return {
    x: Math.round(state.x + (state.contentOffsetX ?? 0) * dpr),
    y: Math.round(state.y + (state.contentOffsetY ?? 0) * dpr),
    dpr,
  };
}
