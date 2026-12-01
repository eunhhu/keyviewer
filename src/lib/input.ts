import { createSignal, onCleanup } from "solid-js";
import { createStore } from "solid-js/store";
import { onInput, pressedNow } from "./ipc";

/** One press of a key; `up` is null while it is still held. Times are performance.now(). */
export interface Note {
  down: number;
  up: number | null;
}

export type InputListener = (code: string, down: boolean, t: number) => void;

export interface InputEngine {
  isDown: (code: string) => boolean;
  count: (code: string) => number;
  total: () => number;
  kps: () => number;
  /** Live notes per code, mutated in place for the canvas renderer. */
  notes: Map<string, Note[]>;
  /** Bumped on every transition; renderers wake up on it. */
  tick: () => number;
  on: (fn: InputListener) => () => void;
  /** Synthetic input (editor "try it" clicks). */
  inject: (code: string, down: boolean) => void;
  resetCounts: () => void;
}

const MAX_NOTES_PER_CODE = 48;
const KPS_WINDOW = 1000;

export function createInputEngine(): InputEngine {
  const [down, setDown] = createStore<Record<string, boolean>>({});
  const [counts, setCounts] = createStore<Record<string, number>>({});
  const [total, setTotal] = createSignal(0);
  const [kps, setKps] = createSignal(0);
  const [tick, setTick] = createSignal(0);
  const notes = new Map<string, Note[]>();
  const listeners = new Set<InputListener>();
  const recent: number[] = [];
  let kpsTimer: number | undefined;

  const refreshKps = () => {
    const now = performance.now();
    while (recent.length && now - recent[0] > KPS_WINDOW) recent.shift();
    setKps(recent.length);
    if (recent.length === 0 && kpsTimer !== undefined) {
      clearInterval(kpsTimer);
      kpsTimer = undefined;
    }
  };

  const handle = (code: string, isDown: boolean) => {
    const t = performance.now();
    if (isDown) {
      if (down[code]) return;
      setDown(code, true);
      setCounts(code, (c) => (c ?? 0) + 1);
      setTotal((n) => n + 1);
      recent.push(t);
      refreshKps();
      if (kpsTimer === undefined) kpsTimer = window.setInterval(refreshKps, 100);
      let list = notes.get(code);
      if (!list) notes.set(code, (list = []));
      list.push({ down: t, up: null });
      if (list.length > MAX_NOTES_PER_CODE) list.splice(0, list.length - MAX_NOTES_PER_CODE);
    } else {
      if (!down[code]) return;
      setDown(code, false);
      const list = notes.get(code) ?? [];
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].up === null) {
          list[i].up = t;
          break;
        }
      }
    }
    setTick((n) => n + 1);
    for (const fn of listeners) fn(code, isDown, t);
  };

  let unlisten: (() => void) | undefined;
  let disposed = false;
  onInput((e) => handle(e.code, e.down)).then((u) => (disposed ? u() : (unlisten = u)));
  pressedNow().then((codes) => codes.forEach((c) => handle(c, true)));

  onCleanup(() => {
    disposed = true;
    unlisten?.();
    if (kpsTimer !== undefined) clearInterval(kpsTimer);
  });

  return {
    isDown: (code) => !!down[code],
    count: (code) => counts[code] ?? 0,
    total,
    kps,
    notes,
    tick,
    on: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    inject: handle,
    resetCounts: () => {
      setCounts({});
      for (const k of Object.keys(counts)) setCounts(k, 0);
      setTotal(0);
    },
  };
}
