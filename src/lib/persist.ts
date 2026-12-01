import { DEFAULT_LAYOUT, DEFAULT_THEME, buildLayout, themeStyle } from "./presets";
import {
  defaultOverlay,
  defaultSettings,
  migrateV1Anchor,
  migrateV1Key,
  sanitizeAppData,
  uid,
  type AppData,
  type OverlayAnchor,
  type Profile,
  type V1Key,
  type V1OverlayState,
} from "./schema";

export const DATA_KEY = "kv:v2:data";
export const ANCHOR_KEY = "kv:v2:anchor";

// Written by KeyViewer ≤ 1.0.2. Never deleted, so downgrading keeps working.
const V1_CONFIG = "keyviewer-config";
const V1_OVERLAY = "keyviewer-overlay-state";
const V1_CLICKTHROUGH = "keyviewer-clickthrough";

const readJSON = <T>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export function starterProfile(name: string): Profile {
  return {
    id: uid(),
    name,
    keys: buildLayout(DEFAULT_LAYOUT, themeStyle(DEFAULT_THEME)),
    groups: [],
    overlay: defaultOverlay(),
  };
}

const defaultName = () => (navigator.language?.startsWith("ko") ? "내 키뷰어" : "My KeyViewer");

/** Pure v1 → v2 conversion; exported for tests. */
export function migrateFromV1(
  rawConfig: unknown,
  clickThroughRaw: string | null
): AppData | null {
  if (!rawConfig) return null;
  const list = Array.isArray(rawConfig)
    ? rawConfig
    : Array.isArray((rawConfig as { keys?: unknown }).keys)
      ? (rawConfig as { keys: unknown[] }).keys
      : null;
  if (!list) return null;
  const keys = (list as Partial<V1Key>[]).map(migrateV1Key);
  const profile: Profile = keys.length
    ? { id: uid(), name: defaultName(), keys, groups: [], overlay: defaultOverlay() }
    : starterProfile(defaultName());
  return {
    version: 2,
    activeId: profile.id,
    profiles: [profile],
    settings: {
      ...defaultSettings(),
      clickThrough: clickThroughRaw !== "false",
      onboarded: keys.length > 0,
    },
  };
}

export function loadAppData(): AppData {
  const v2 = sanitizeAppData(readJSON<AppData>(DATA_KEY) as AppData);
  if (v2) return v2;

  const v1 = migrateFromV1(readJSON(V1_CONFIG), localStorage.getItem(V1_CLICKTHROUGH));
  if (v1) {
    const anchor = migrateV1Anchor(readJSON<V1OverlayState>(V1_OVERLAY), window.devicePixelRatio || 1);
    if (anchor && !localStorage.getItem(ANCHOR_KEY)) saveAnchor(anchor);
    saveAppData(v1);
    return v1;
  }

  const p = starterProfile(defaultName());
  return { version: 2, activeId: p.id, profiles: [p], settings: defaultSettings() };
}

export function saveAppData(data: AppData) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch (err) {
    console.error("save failed", err);
  }
}

export function loadAnchor(): OverlayAnchor | null {
  const a = readJSON<OverlayAnchor>(ANCHOR_KEY);
  if (a && Number.isFinite(a.x) && Number.isFinite(a.y)) return { x: a.x, y: a.y, dpr: a.dpr || 1 };
  return null;
}

export function saveAnchor(a: OverlayAnchor) {
  localStorage.setItem(ANCHOR_KEY, JSON.stringify(a));
}

export function clearAnchor() {
  localStorage.removeItem(ANCHOR_KEY);
}
