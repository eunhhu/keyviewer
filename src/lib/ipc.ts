/**
 * Thin wrapper around Tauri so the UI also runs in a plain browser (vite dev)
 * for fast iteration: there, input comes from DOM events and overlay calls are no-ops.
 */
import { invoke } from "@tauri-apps/api/core";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { domCodeToRdev, mouseButtonToCode } from "./keys";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export interface InputEvent {
  code: string;
  down: boolean;
  t: number;
}

export const EVT_INPUT = "kv://input";
export const EVT_PROFILE = "kv://profile";
export const EVT_OVERLAY_ACTION = "kv://overlay-action";

export async function onInput(cb: (e: InputEvent) => void): Promise<UnlistenFn> {
  if (isTauri) return listen<InputEvent>(EVT_INPUT, (e) => cb(e.payload));

  // Browser fallback: only while the page has focus.
  const down = new Set<string>();
  const kd = (e: KeyboardEvent) => {
    const code = domCodeToRdev(e.code);
    if (down.has(code)) return;
    down.add(code);
    cb({ code, down: true, t: Date.now() });
  };
  const ku = (e: KeyboardEvent) => {
    const code = domCodeToRdev(e.code);
    down.delete(code);
    cb({ code, down: false, t: Date.now() });
  };
  const md = (e: MouseEvent) => cb({ code: mouseButtonToCode(e.button), down: true, t: Date.now() });
  const mu = (e: MouseEvent) => cb({ code: mouseButtonToCode(e.button), down: false, t: Date.now() });
  window.addEventListener("keydown", kd, true);
  window.addEventListener("keyup", ku, true);
  window.addEventListener("mousedown", md, true);
  window.addEventListener("mouseup", mu, true);
  return () => {
    window.removeEventListener("keydown", kd, true);
    window.removeEventListener("keyup", ku, true);
    window.removeEventListener("mousedown", md, true);
    window.removeEventListener("mouseup", mu, true);
  };
}

export async function pressedNow(): Promise<string[]> {
  if (!isTauri) return [];
  return invoke<string[]>("input_pressed").catch(() => []);
}

export interface Bounds {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export async function overlayOpen(bounds: Bounds, clickThrough: boolean) {
  if (!isTauri) return;
  await invoke("overlay_open", { bounds, clickThrough });
}

export async function overlayClose() {
  if (!isTauri) return;
  await invoke("overlay_close");
}

export async function overlayIsOpen(): Promise<boolean> {
  if (!isTauri) return false;
  return invoke<boolean>("overlay_is_open").catch(() => false);
}

export async function overlaySetBounds(bounds: Bounds) {
  if (!isTauri) return;
  await invoke("overlay_set_bounds", { bounds });
}

export async function overlaySetClickThrough(ignore: boolean) {
  if (!isTauri) return;
  await invoke("overlay_set_click_through", { ignore });
}

export async function broadcast<T>(event: string, payload: T) {
  if (!isTauri) return;
  await emit(event, payload);
}

export async function subscribe<T>(event: string, cb: (payload: T) => void): Promise<UnlistenFn> {
  if (!isTauri) return () => {};
  return listen<T>(event, (e) => cb(e.payload));
}

export async function monitorWorkArea(): Promise<{ x: number; y: number; w: number; h: number; scale: number } | null> {
  if (!isTauri) return null;
  try {
    const m = await currentMonitor();
    if (!m) return null;
    return { x: m.position.x, y: m.position.y, w: m.size.width, h: m.size.height, scale: m.scaleFactor };
  } catch {
    return null;
  }
}

export function startWindowDrag() {
  if (!isTauri) return;
  getCurrentWindow().startDragging().catch(console.error);
}

export { getCurrentWindow };
