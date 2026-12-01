import { batch, createEffect, createMemo, createSignal, on } from "solid-js";
import { createStore, produce, reconcile, unwrap } from "solid-js/store";
import { broadcast, EVT_PROFILE } from "./ipc";
import { loadAppData, saveAppData, starterProfile } from "./persist";
import { reflow, type LayoutHold } from "./autolayout";
import { sanitizeProfile, uid, type AppSettings, type Profile } from "./schema";

export interface ProfileSync {
  profile: Profile;
  settings: AppSettings;
}

const HISTORY_LIMIT = 120;
const COALESCE_MS = 700;

/** The editor's single source of truth, with undo/redo per profile. */
export function createAppStore() {
  const [data, setData] = createStore(loadAppData());

  const activeIndex = createMemo(() => Math.max(0, data.profiles.findIndex((p) => p.id === data.activeId)));
  const profile = () => data.profiles[activeIndex()];

  // ── history ──
  let past: string[] = [];
  let future: string[] = [];
  let lastTag = "";
  let lastAt = 0;
  const [historyRev, setHistoryRev] = createSignal(0);
  const snapshot = () => JSON.stringify(unwrap(profile()));

  /** Keys currently dragged inside an auto-layout group (they follow the pointer, not their slot). */
  let layoutHold: LayoutHold | "off" | null = null;
  /** "off" pauses auto layout entirely (e.g. while Alt-drag creates copies). */
  const setLayoutHold = (h: LayoutHold | "off" | null) => (layoutHold = h);

  /**
   * Mutate the active profile. Calls sharing a `tag` within 700ms become one undo step.
   * Auto-layout groups are re-arranged after every edit.
   */
  function edit(fn: (p: Profile) => void, tag?: string) {
    const now = Date.now();
    if (!tag || tag !== lastTag || now - lastAt > COALESCE_MS) {
      past.push(snapshot());
      if (past.length > HISTORY_LIMIT) past.shift();
      future = [];
    }
    lastTag = tag ?? "";
    lastAt = now;
    setData(
      "profiles",
      activeIndex(),
      produce((p) => {
        fn(p);
        if (layoutHold !== "off") reflow(p, layoutHold);
      })
    );
    setHistoryRev((n) => n + 1);
  }

  const restore = (json: string) =>
    setData("profiles", activeIndex(), reconcile(JSON.parse(json) as Profile, { key: "uid" }));

  function undo() {
    const prev = past.pop();
    if (!prev) return;
    future.push(snapshot());
    restore(prev);
    lastTag = "";
    setHistoryRev((n) => n + 1);
  }

  function redo() {
    const next = future.pop();
    if (!next) return;
    past.push(snapshot());
    restore(next);
    lastTag = "";
    setHistoryRev((n) => n + 1);
  }

  const canUndo = () => (historyRev(), past.length > 0);
  const canRedo = () => (historyRev(), future.length > 0);

  const resetHistory = () => {
    past = [];
    future = [];
    lastTag = "";
    setHistoryRev((n) => n + 1);
  };

  // ── profiles ──
  function switchProfile(id: string) {
    if (id === data.activeId) return;
    setData("activeId", id);
    resetHistory();
  }

  function addProfile(p?: Profile, name?: string) {
    const next = p ? sanitizeProfile({ ...p, id: uid(), name: name ?? p.name }) : starterProfile(name ?? "New");
    batch(() => {
      setData("profiles", (list) => [...list, next]);
      setData("activeId", next.id);
    });
    resetHistory();
    return next;
  }

  function renameProfile(name: string) {
    setData("profiles", activeIndex(), "name", name);
  }

  function deleteProfile() {
    if (data.profiles.length <= 1) return;
    const idx = activeIndex();
    const remaining = data.profiles.filter((_, i) => i !== idx);
    batch(() => {
      setData("activeId", remaining[Math.max(0, idx - 1)].id);
      setData("profiles", remaining);
    });
    resetHistory();
  }

  function setSettings<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setData("settings", key, value);
  }

  // ── persistence + live sync to the overlay window ──
  let saveTimer: number | undefined;
  const flush = () => {
    if (saveTimer !== undefined) clearTimeout(saveTimer);
    saveTimer = undefined;
    saveAppData(unwrap(data));
  };
  createEffect(
    on(
      () => JSON.stringify(data),
      () => {
        if (saveTimer !== undefined) clearTimeout(saveTimer);
        saveTimer = window.setTimeout(flush, 250);
        broadcast<ProfileSync>(EVT_PROFILE, {
          profile: unwrap(profile()),
          settings: unwrap(data.settings),
        }).catch(() => {});
      },
      { defer: true }
    )
  );
  window.addEventListener("beforeunload", flush);

  return {
    data,
    profile,
    edit,
    setLayoutHold,
    undo,
    redo,
    canUndo,
    canRedo,
    switchProfile,
    addProfile,
    renameProfile,
    deleteProfile,
    setSettings,
    flush,
  };
}

export type AppStore = ReturnType<typeof createAppStore>;
