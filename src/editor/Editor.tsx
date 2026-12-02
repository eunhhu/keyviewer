import { For, Show, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import { computeFit } from "../lib/geometry";
import { createInputEngine } from "../lib/input";
import {
  EVT_OVERLAY_ACTION,
  monitorWorkArea,
  overlayClose,
  overlayIsOpen,
  overlayOpen,
  overlaySetClickThrough,
  subscribe,
} from "../lib/ipc";
import { isMouseCode, keyLabel } from "../lib/keys";
import { loadAnchor } from "../lib/persist";
import { makeKey, pruneGroups, uid, type KeyDef, type KeyStyle } from "../lib/schema";
import { guessLayout } from "../lib/autolayout";
import { pasteClip, takeClip, type Clip } from "../lib/clip";
import { appVersion, findUpdate, type Update } from "../lib/updater";
import { createAppStore } from "../lib/store";
import { setLang, t } from "../lib/i18n";
import type { OverlayAction } from "../overlay/Overlay";
import { Canvas } from "./Canvas";
import { EditorContext, type Capture, type EditorCtx } from "./context";
import { LeftPanel } from "./LeftPanel";
import { RightPanel } from "./RightPanel";

interface Toast {
  id: number;
  msg: string;
  undo?: boolean;
}

export default function Editor() {
  const store = createAppStore();
  const engine = createInputEngine();
  const [selected, setSelected] = createSignal<ReadonlySet<string>>(new Set());
  const [capture, setCapture] = createSignal<Capture>(null);
  const [overlayOn, setOverlayOn] = createSignal(false);
  const [toasts, setToasts] = createSignal<Toast[]>([]);
  const [fitSignal, setFitSignal] = createSignal(0);
  const [enteredGroup, setEnteredGroup] = createSignal<string | null>(null);

  createEffect(() => setLang(store.data.settings.lang));

  // Selection must only reference keys that still exist (undo, profile switch…).
  createEffect(
    on(
      () => store.profile().keys.map((k) => k.uid).join(","),
      (ids) => {
        const alive = new Set(ids.split(","));
        const cur = selected();
        if ([...cur].some((u) => !alive.has(u))) setSelected(new Set([...cur].filter((u) => alive.has(u))));
      }
    )
  );
  createEffect(on(() => store.data.activeId, () => setSelected(new Set<string>()), { defer: true }));

  const targets = () => {
    const keys = store.profile().keys;
    const sel = selected();
    return sel.size ? keys.filter((k) => sel.has(k.uid)) : keys;
  };

  const editTargets = (fn: (k: KeyDef) => void, tag?: string) => {
    const sel = selected();
    store.edit((p) => {
      for (const k of p.keys) if (sel.size === 0 || sel.has(k.uid)) fn(k);
    }, tag);
  };

  const editStyle = (patch: Partial<KeyStyle>, tag?: string) =>
    editTargets((k) => Object.assign(k.style, patch), tag ?? `style:${Object.keys(patch).join(",")}`);

  let toastId = 0;
  const toast = (msg: string, opts?: { undo?: boolean }) => {
    const id = ++toastId;
    setToasts((l) => [...l.slice(-2), { id, msg, undo: opts?.undo }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), opts?.undo ? 4200 : 2400);
  };

  const removeSelected = () => {
    const sel = selected();
    if (!sel.size) return;
    store.edit((p) => {
      p.keys = p.keys.filter((k) => !sel.has(k.uid));
      pruneGroups(p);
    });
    setSelected(new Set<string>());
  };

  const groupSelected = () => {
    const sel = selected();
    if (sel.size < 2) return;
    const id = uid();
    store.edit((p) => {
      for (const k of p.keys) if (sel.has(k.uid)) k.group = id;
      p.groups.push({ id, name: `${t("group")} ${p.groups.length + 1}` });
      pruneGroups(p);
    });
    setEnteredGroup(null);
  };

  const ungroupSelected = () => {
    const sel = selected();
    store.edit((p) => {
      for (const k of p.keys) if (sel.has(k.uid)) delete k.group;
      pruneGroups(p);
    });
    setEnteredGroup(null);
  };

  const duplicateSelected = () => {
    const sel = selected();
    if (!sel.size) return;
    const clip = takeClip(store.profile(), sel);
    let fresh: string[] = [];
    store.edit((p) => {
      fresh = pasteClip(p, clip, 16, 16);
    });
    setSelected(new Set(fresh));
  };

  // ── clipboard (in-app; survives profile switches) ──
  let clip: Clip | null = null;
  let pasteOffset = 16;

  const copySelected = () => {
    const sel = selected();
    if (!sel.size) return;
    clip = takeClip(store.profile(), sel);
    pasteOffset = 16;
    toast(t("copiedKeys").replace("{n}", String(sel.size)));
  };

  const cutSelected = () => {
    const sel = selected();
    if (!sel.size) return;
    clip = takeClip(store.profile(), sel);
    pasteOffset = 0; // the first paste lands where the keys were
    removeSelected();
  };

  const paste = () => {
    if (!clip?.keys.length) return;
    const c = clip;
    const off = pasteOffset;
    pasteOffset += 16;
    let fresh: string[] = [];
    store.edit((p) => {
      fresh = pasteClip(p, c, off, off);
    });
    setEnteredGroup(null);
    setSelected(new Set(fresh));
  };

  /** Shift+A: put the selection in a row/column that keeps itself tidy. */
  const autoLayoutSelected = () => {
    const sel = selected();
    if (sel.size < 2) return;
    const p0 = store.profile();
    const keys = p0.keys.filter((k) => sel.has(k.uid));
    const g0 = keys[0].group;
    const wholeGroup = !!g0 && keys.every((k) => k.group === g0) && p0.keys.filter((k) => k.group === g0).length === keys.length;
    if (wholeGroup && p0.groups.find((g) => g.id === g0)?.layout) return;
    const layout = guessLayout(keys);
    store.edit((p) => {
      let gid = wholeGroup ? g0! : "";
      if (!gid) {
        gid = uid();
        for (const k of p.keys) if (sel.has(k.uid)) k.group = gid;
        p.groups.push({ id: gid, name: `${t("group")} ${p.groups.length + 1}` });
        pruneGroups(p);
      }
      const g = p.groups.find((x) => x.id === gid);
      if (g) g.layout = layout;
    });
    setEnteredGroup(null);
    toast(t("autoLayoutAdded"), { undo: true });
  };

  // ── capture (add keys / rebind) ──
  const addKeyFromCode = (code: string) => {
    const p = store.profile();
    if (p.keys.some((k) => k.code === code)) {
      toast(`${t("alreadyExists")} (${keyLabel(code)})`);
      return;
    }
    const last = p.keys[p.keys.length - 1];
    const style: KeyStyle = last ? structuredClone({ ...last.style }) : makeKey("x", "", 0, 0).style;
    const w = last?.w ?? 64;
    const h = last?.h ?? 64;
    const k = makeKey(code, keyLabel(code), last ? last.x + last.w + 8 : 0, last ? last.y : 0, w, h, style);
    if (k.label.length > 2) k.style.fontSize = Math.min(k.style.fontSize, 15);
    store.edit((pp) => {
      pp.keys.push(k);
    });
    setSelected(new Set([k.uid]));
    setFitSignal((n) => n + 1);
  };

  const offCapture = engine.on((code, down) => {
    const c = capture();
    if (!c || !down) return;
    if (code === "Escape") {
      setCapture(null);
      return;
    }
    if (isMouseCode(code)) return; // mouse buttons are added via explicit buttons
    if (c.mode === "add") addKeyFromCode(code);
    else {
      store.edit((p) => {
        const k = p.keys.find((x) => x.uid === c.uid);
        if (k) {
          k.code = code;
          k.label = keyLabel(code);
        }
      });
      setCapture(null);
    }
  });
  onCleanup(offCapture);

  // ── overlay window ──
  const openOverlay = async () => {
    store.flush();
    const p = store.profile();
    const f = computeFit(p);
    const s = p.overlay.scale;
    let anchor = loadAnchor();
    if (!anchor) {
      const m = await monitorWorkArea();
      const dpr = m?.scale ?? window.devicePixelRatio ?? 1;
      const w = f.w * s * dpr;
      const h = f.h * s * dpr;
      const mx = m?.x ?? 0;
      const my = m?.y ?? 0;
      const mw = m?.w ?? 1920 * dpr;
      const mh = m?.h ?? 1080 * dpr;
      anchor = {
        x: mx + (mw - w) / 2 + f.ox * s * dpr,
        y: my + mh - h - 140 * dpr + f.oy * s * dpr,
        dpr,
      };
      // First time: start in move mode so it can be placed.
      store.setSettings("clickThrough", false);
      toast(t("firstOpenHint"));
    }
    await overlayOpen(
      {
        x: Math.round(anchor.x - f.ox * s * anchor.dpr),
        y: Math.round(anchor.y - f.oy * s * anchor.dpr),
        width: Math.ceil(f.w * s),
        height: Math.ceil(f.h * s),
      },
      store.data.settings.clickThrough
    );
  };

  // ── updates ──
  const [update, setUpdate] = createSignal<Update | null>(null);
  const [updating, setUpdating] = createSignal<number | null | false>(false);
  const [version, setVersion] = createSignal("");
  const checkUpdates = async (manual: boolean) => {
    try {
      const u = await findUpdate();
      setUpdate(u);
      if (manual && !u) toast(t("upToDate"));
    } catch (err) {
      console.warn("update check failed", err);
      if (manual) toast(t("updateCheckFailed"));
    }
  };
  const installUpdate = async () => {
    const u = update();
    if (!u || updating() !== false) return;
    store.flush();
    setUpdating(0);
    try {
      await u.install((p) => setUpdating(p));
    } catch (err) {
      console.warn("update failed", err);
      setUpdating(false);
      toast(t("updateFailed"));
    }
  };
  onMount(() => {
    appVersion().then(setVersion, () => {});
    // quietly, a moment after start-up; offline or rate-limited simply means "no update"
    const timer = setTimeout(() => checkUpdates(false), 2500);
    onCleanup(() => clearTimeout(timer));
  });

  const toggleOverlay = async () => {
    try {
      if (overlayOn()) {
        await overlayClose();
        setOverlayOn(false);
      } else {
        await openOverlay();
        setOverlayOn(true);
      }
    } catch (err) {
      console.error(err);
      toast(t("overlayFailed"));
    }
  };

  createEffect(
    on(
      () => store.data.settings.clickThrough,
      (v) => void overlaySetClickThrough(v).catch(console.error),
      { defer: true }
    )
  );

  onMount(async () => {
    setOverlayOn(await overlayIsOpen());
    const off = await subscribe<OverlayAction>(EVT_OVERLAY_ACTION, (a) => {
      if (a.type === "lock") store.setSettings("clickThrough", true);
    });
    onCleanup(off);
  });

  // ── keyboard shortcuts (only when not typing in a field) ──
  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (el instanceof Element && el.closest("input, textarea, select, [contenteditable]")) return;
      if (capture()) {
        if (e.key === "Escape") setCapture(null);
        e.preventDefault();
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const sel = selected();
      // physical key too, so shortcuts work while a Korean IME is in Hangul mode
      const is = (ch: string) => e.key.toLowerCase() === ch || e.code === `Key${ch.toUpperCase()}`;
      if (mod && is("z")) {
        e.preventDefault();
        e.shiftKey ? store.redo() : store.undo();
      } else if (mod && is("y")) {
        e.preventDefault();
        store.redo();
      } else if (mod && is("g")) {
        e.preventDefault();
        e.shiftKey ? ungroupSelected() : groupSelected();
      } else if (mod && is("d")) {
        e.preventDefault();
        duplicateSelected();
      } else if (mod && is("c")) {
        e.preventDefault();
        copySelected();
      } else if (mod && is("x")) {
        e.preventDefault();
        cutSelected();
      } else if (mod && is("v")) {
        e.preventDefault();
        paste();
      } else if (!mod && e.shiftKey && !e.altKey && e.code === "KeyA") {
        e.preventDefault();
        autoLayoutSelected();
      } else if (mod && is("a")) {
        e.preventDefault();
        setSelected(new Set(store.profile().keys.map((k) => k.uid)));
      } else if ((e.key === "Delete" || e.key === "Backspace") && sel.size) {
        e.preventDefault();
        removeSelected();
      } else if (e.key === "Escape") {
        setSelected(new Set<string>());
        setEnteredGroup(null);
      } else if (e.key.startsWith("Arrow") && sel.size) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        store.edit((p) => {
          for (const k of p.keys)
            if (sel.has(k.uid)) {
              k.x += dx;
              k.y += dy;
            }
        }, "nudge");
      }
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => window.removeEventListener("keydown", onKey));
  });

  const ctx: EditorCtx = {
    store,
    engine,
    selected,
    setSelected,
    targets,
    editStyle,
    editTargets,
    capture,
    setCapture,
    overlayOn,
    toggleOverlay,
    toast,
    requestFit: () => setFitSignal((n) => n + 1),
    fitSignal,
    removeSelected,
    duplicateSelected,
    enteredGroup,
    setEnteredGroup,
    groupSelected,
    ungroupSelected,
    autoLayoutSelected,
    copySelected,
    cutSelected,
    paste,
    version,
    checkUpdates: () => checkUpdates(true),
  };

  return (
    <EditorContext.Provider value={ctx}>
      <div class="app" classList={{ capturing: capture()?.mode === "add" }}>
        <LeftPanel />
        <Canvas onAddMouse={(code) => addKeyFromCode(code)} />
        <RightPanel />
        <Show when={update()}>
          {(u) => (
            <div class="update-pill" role="status">
              <span class="update-dot" />
              <span>{t("updateAvailable").replace("{v}", u().version)}</span>
              <Show
                when={updating() === false}
                fallback={
                  <span class="update-progress">
                    {t("updating")} {updating() === null ? "" : `${Math.round((updating() as number) * 100)}%`}
                  </span>
                }
              >
                <button class="btn primary" onClick={installUpdate}>
                  {t("updateNow")}
                </button>
                <button class="icon-btn" title={t("later")} onClick={() => setUpdate(null)}>
                  ✕
                </button>
              </Show>
            </div>
          )}
        </Show>
        <div class="toasts">
          <For each={toasts()}>
            {(tt) => (
              <div class="toast">
                <span>{tt.msg}</span>
                <Show when={tt.undo}>
                  <button
                    class="toast-action"
                    onClick={() => {
                      store.undo();
                      setToasts((l) => l.filter((x) => x.id !== tt.id));
                    }}
                  >
                    {t("undoAction")}
                  </button>
                </Show>
              </div>
            )}
          </For>
        </div>
      </div>
    </EditorContext.Provider>
  );
}
