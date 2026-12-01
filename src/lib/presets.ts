import { keyLabel } from "./keys";
import { defaultStyle, makeKey, type KeyDef, type KeyStyle, type OverlaySettings } from "./schema";

// ───────────────────────────── layouts ─────────────────────────────

interface Slot {
  code: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  label?: string;
  rain?: boolean;
}

export interface LayoutPreset {
  id: string;
  name: { ko: string; en: string };
  hint: { ko: string; en: string };
  rain: boolean;
  slots: Slot[];
}

const U = 64; // key unit
const G = 8; // gap

const row = (codes: string[], y = 0, x0 = 0, w = U): Slot[] =>
  codes.map((code, i) => ({ code, x: x0 + i * (w + G), y, w }));

export const LAYOUTS: LayoutPreset[] = [
  {
    id: "4k",
    name: { ko: "4키", en: "4 Keys" },
    hint: { ko: "리듬게임 기본", en: "Rhythm game classic" },
    rain: true,
    slots: row(["KeyD", "KeyF", "KeyJ", "KeyK"]),
  },
  {
    id: "2k",
    name: { ko: "2키", en: "2 Keys" },
    hint: { ko: "osu! 스타일", en: "osu! style" },
    rain: true,
    slots: row(["KeyZ", "KeyX"], 0, 0, 72),
  },
  {
    id: "5k",
    name: { ko: "5키", en: "5 Keys" },
    hint: { ko: "스페이스 포함", en: "With space" },
    rain: true,
    slots: [...row(["KeyD", "KeyF"]), { code: "Space", x: 2 * (U + G), y: 0, w: U }, ...row(["KeyJ", "KeyK"], 0, 3 * (U + G))],
  },
  {
    id: "6k",
    name: { ko: "6키", en: "6 Keys" },
    hint: { ko: "SDF JKL", en: "SDF JKL" },
    rain: true,
    slots: row(["KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL"], 0, 0, 56),
  },
  {
    id: "7k",
    name: { ko: "7키", en: "7 Keys" },
    hint: { ko: "SDF␣JKL", en: "SDF␣JKL" },
    rain: true,
    slots: row(["KeyS", "KeyD", "KeyF", "Space", "KeyJ", "KeyK", "KeyL"], 0, 0, 52),
  },
  {
    id: "8k",
    name: { ko: "8키", en: "8 Keys" },
    hint: { ko: "ASDF JKL;", en: "ASDF JKL;" },
    rain: true,
    slots: row(["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "SemiColon"], 0, 0, 50),
  },
  {
    id: "arrows",
    name: { ko: "방향키", en: "Arrows" },
    hint: { ko: "역 T자 배열", en: "Inverted T" },
    rain: false,
    slots: [
      { code: "UpArrow", x: U + G, y: 0 },
      ...row(["LeftArrow", "DownArrow", "RightArrow"], U + G),
    ],
  },
  {
    id: "wasd",
    name: { ko: "WASD + 마우스", en: "WASD + Mouse" },
    hint: { ko: "FPS / 일반 게임", en: "FPS & action games" },
    rain: false,
    slots: [
      { code: "KeyW", x: U + G, y: 0 },
      ...row(["KeyA", "KeyS", "KeyD"], U + G),
      { code: "ShiftLeft", x: 0, y: 2 * (U + G), w: U + G + U / 2 },
      { code: "Space", x: U + G + U / 2 + G, y: 2 * (U + G), w: 2 * U + G - U / 2 - G + U / 2 },
      { code: "MouseLeft", x: 3 * (U + G) + 16, y: 0, w: 52, h: 88 },
      { code: "MouseRight", x: 3 * (U + G) + 16 + 52 + 6, y: 0, w: 52, h: 88 },
    ],
  },
  {
    id: "mouse",
    name: { ko: "마우스", en: "Mouse" },
    hint: { ko: "좌·우 클릭", en: "Left / right click" },
    rain: true,
    slots: [
      { code: "MouseLeft", x: 0, y: 0, w: 64, h: 96 },
      { code: "MouseRight", x: 72, y: 0, w: 64, h: 96 },
    ],
  },
];

/** Builds keys for a layout, re-using `style` (usually the current theme) for every key. */
export function buildLayout(preset: LayoutPreset, style: KeyStyle): KeyDef[] {
  return preset.slots.map((s) => {
    const k = makeKey(s.code, s.label ?? keyLabel(s.code), s.x, s.y, s.w ?? U, s.h ?? U, style);
    k.style.rain = s.rain ?? preset.rain;
    k.style.fontSize = Math.min(style.fontSize, Math.round(Math.min(k.w, k.h) * 0.34));
    if (k.label.length > 2) k.style.fontSize = Math.min(k.style.fontSize, 15);
    return k;
  });
}

// ───────────────────────────── themes ─────────────────────────────

/** Theme fields never touch layout-ish choices (rain on/off, direction, length). */
export type ThemeStyle = Omit<Partial<KeyStyle>, "rain" | "rainDir" | "rainLength" | "rainWidth" | "showCount">;

export interface ThemePreset {
  id: string;
  name: { ko: string; en: string };
  style: ThemeStyle;
  overlay?: Partial<OverlaySettings>;
}

export const THEMES: ThemePreset[] = [
  {
    id: "neon",
    name: { ko: "네온 시안", en: "Neon Cyan" },
    style: {},
  },
  {
    id: "cyberpink",
    name: { ko: "사이버 핑크", en: "Cyber Pink" },
    style: {
      bg: "#160a1fd9",
      border: "#ff4fd866",
      text: "#ffe6fb",
      bgOn: "#ff4fd8",
      borderOn: "#ffc2f3",
      textOn: "#1a0416",
      glowColor: "#ff4fd8b3",
      fxColor: "#ff9bea",
      rainColor: "#ff4fd8",
      rainColor2: "#6a3dff",
      pressFx: "burst",
    },
    overlay: { counterColor: "#ffe6fb", panelColor: "#12061ab3" },
  },
  {
    id: "glass",
    name: { ko: "글래스", en: "Glass" },
    style: {
      radius: 16,
      borderWidth: 1,
      bg: "#ffffff1f",
      border: "#ffffff59",
      text: "#ffffff",
      bgOn: "#ffffffd9",
      borderOn: "#ffffff",
      textOn: "#10131a",
      glow: 22,
      glowColor: "#ffffff80",
      fxColor: "#ffffff",
      rainColor: "#ffffff",
      rainColor2: "#9fd6ff",
      rainOpacity: 0.7,
      rainGlow: 14,
      pressAnim: "pop",
      font: "sans",
      fontWeight: 600,
    },
    overlay: { panelColor: "#ffffff14", panelBorder: "#ffffff33", counterColor: "#ffffff" },
  },
  {
    id: "minimal",
    name: { ko: "미니멀", en: "Minimal" },
    style: {
      radius: 8,
      borderWidth: 0,
      gloss: false,
      shadow: 6,
      bg: "#1c1c1ee6",
      border: "#00000000",
      text: "#f2f2f2",
      bgOn: "#f2f2f2",
      borderOn: "#00000000",
      textOn: "#111111",
      glow: 0,
      pressFx: "none",
      font: "sans",
      fontWeight: 600,
      rainColor: "#f2f2f2",
      rainColor2: "",
      rainGlow: 0,
      rainOpacity: 0.85,
      rainRadius: 3,
      pressAnim: "sink",
    },
    overlay: { counterColor: "#f2f2f2" },
  },
  {
    id: "sunset",
    name: { ko: "선셋", en: "Sunset" },
    style: {
      bg: "#1f0d0ad9",
      border: "#ff8a4c66",
      text: "#fff1e6",
      bgOn: "#ff7a45",
      borderOn: "#ffd2a8",
      textOn: "#2a0b02",
      glowColor: "#ff6a3db3",
      fxColor: "#ffc07a",
      rainColor: "#ffb547",
      rainColor2: "#ff3d77",
      pressFx: "ring",
      pressAnim: "pop",
    },
    overlay: { counterColor: "#fff1e6" },
  },
  {
    id: "matrix",
    name: { ko: "매트릭스", en: "Matrix" },
    style: {
      radius: 4,
      bg: "#020a04e6",
      border: "#21ff7a59",
      text: "#7dffb0",
      bgOn: "#21ff7a",
      borderOn: "#b8ffd4",
      textOn: "#001a08",
      glowColor: "#21ff7ab3",
      fxColor: "#21ff7a",
      font: "mono",
      rainColor: "#21ff7a",
      rainColor2: "#0b5c2a",
      rainRadius: 2,
      pressFx: "spark",
      pressAnim: "none",
    },
    overlay: { counterColor: "#7dffb0" },
  },
  {
    id: "arcade",
    name: { ko: "레트로 아케이드", en: "Retro Arcade" },
    style: {
      radius: 6,
      borderWidth: 3,
      gloss: false,
      bg: "#1a1033f2",
      border: "#ffd23f",
      text: "#ffd23f",
      bgOn: "#ff3f6e",
      borderOn: "#ffd23f",
      textOn: "#ffffff",
      glow: 12,
      glowColor: "#ff3f6e99",
      fxColor: "#ffd23f",
      font: "display",
      rainColor: "#ff3f6e",
      rainColor2: "#ffd23f",
      rainRadius: 0,
      rainFade: 0.2,
      pressAnim: "bounce",
      pressFx: "burst",
    },
    overlay: { counterColor: "#ffd23f", panelColor: "#0d0820e6", panelBorder: "#ffd23f66" },
  },
  {
    id: "candy",
    name: { ko: "캔디", en: "Candy" },
    style: {
      radius: 22,
      borderWidth: 0,
      shadow: 14,
      bg: "#ffffffe6",
      border: "#00000000",
      text: "#ff6fae",
      bgOn: "#ff9cc9",
      borderOn: "#00000000",
      textOn: "#ffffff",
      glow: 20,
      glowColor: "#ff9cc9b3",
      fxColor: "#ffd1e6",
      rainColor: "#ffb3d6",
      rainColor2: "#a7c7ff",
      rainRadius: 20,
      pressAnim: "squash",
      pressFx: "ring",
    },
    overlay: { counterColor: "#ff6fae", panelColor: "#ffffffb3", panelBorder: "#ffffff" },
  },
  {
    id: "aurora",
    name: { ko: "오로라", en: "Aurora" },
    style: {
      radius: 14,
      bg: "#06131ad9",
      border: "#4dffd266",
      text: "#dcfff7",
      bgOn: "#4dffd2",
      borderOn: "#d6fff5",
      textOn: "#032019",
      glowColor: "#4dffd2a6",
      fxColor: "#b18cff",
      rainColor: "#4dffd2",
      rainColor2: "#b18cff",
      rainGlow: 16,
      rainFade: 0.6,
      pressFx: "ring",
      releaseFx: "flash",
    },
    overlay: { counterColor: "#dcfff7" },
  },
  {
    id: "mono",
    name: { ko: "모노 아웃라인", en: "Mono Outline" },
    style: {
      radius: 0,
      borderWidth: 2,
      gloss: false,
      shadow: 0,
      bg: "#00000000",
      border: "#ffffffcc",
      text: "#ffffff",
      bgOn: "#ffffff",
      borderOn: "#ffffff",
      textOn: "#000000",
      glow: 0,
      pressFx: "none",
      font: "mono",
      fontWeight: 700,
      rainColor: "#ffffff",
      rainColor2: "",
      rainRadius: 0,
      rainGlow: 0,
      rainOpacity: 1,
      rainFade: 0.3,
      pressAnim: "none",
      pressMs: 0,
      releaseMs: 60,
    },
    overlay: { counterColor: "#ffffff" },
  },
];

export function themeStyle(theme: ThemePreset): KeyStyle {
  return { ...defaultStyle(), ...theme.style };
}

export const DEFAULT_LAYOUT = LAYOUTS[0];
export const DEFAULT_THEME = THEMES[0];
