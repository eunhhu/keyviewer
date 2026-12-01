import { Show, createEffect, createMemo, createSignal, on, onCleanup, onMount } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import { computeFit } from "../lib/geometry";
import { createInputEngine } from "../lib/input";
import {
  EVT_OVERLAY_ACTION,
  EVT_PROFILE,
  broadcast,
  getCurrentWindow,
  isTauri,
  overlaySetBounds,
  startWindowDrag,
  subscribe,
} from "../lib/ipc";
import { loadAnchor, loadAppData, saveAnchor } from "../lib/persist";
import type { ProfileSync } from "../lib/store";
import type { AppSettings, Profile } from "../lib/schema";
import { setLang, t } from "../lib/i18n";
import { Stage } from "../stage/Stage";

export type OverlayAction = { type: "lock" };

export default function Overlay() {
  const initial = loadAppData();
  const [profile, setProfile] = createStore<Profile>(
    structuredClone(initial.profiles.find((p) => p.id === initial.activeId) ?? initial.profiles[0])
  );
  const [settings, setSettings] = createStore<AppSettings>({ ...initial.settings });
  setLang(initial.settings.lang);
  const engine = createInputEngine();
  const [dpr, setDpr] = createSignal(window.devicePixelRatio || 1);

  const fit = createMemo(() => computeFit(profile), undefined, {
    equals: (a, b) => a.w === b.w && a.h === b.h && a.ox === b.ox && a.oy === b.oy,
  });
  const scale = () => profile.overlay.scale;

  // Screen position (physical px) of layout origin. Window pos = anchor − offset·scale·dpr.
  let anchor = loadAnchor();
  let applied = { ox: fit().ox, oy: fit().oy, k: scale() * dpr() };

  const place = async () => {
    const f = fit();
    const k = scale() * dpr();
    applied = { ox: f.ox, oy: f.oy, k };
    const bounds: Parameters<typeof overlaySetBounds>[0] = {
      width: Math.ceil(f.w * scale()),
      height: Math.ceil(f.h * scale()),
    };
    if (anchor) {
      bounds.x = Math.round(anchor.x - f.ox * k);
      bounds.y = Math.round(anchor.y - f.oy * k);
    }
    await overlaySetBounds(bounds).catch(console.error);
  };

  onMount(async () => {
    document.body.classList.add("is-overlay");
    const offs: (() => void)[] = [];
    offs.push(
      await subscribe<ProfileSync>(EVT_PROFILE, (p) => {
        setProfile(reconcile(p.profile, { key: "uid" }));
        setSettings(reconcile(p.settings));
        setLang(p.settings.lang);
      })
    );

    if (isTauri) {
      const win = getCurrentWindow();
      const pos = await win.outerPosition();
      const realDpr = await win.scaleFactor();
      setDpr(realDpr);
      // Trust where the main window put us; derive the anchor from it.
      anchor = {
        x: pos.x + applied.ox * scale() * realDpr,
        y: pos.y + applied.oy * scale() * realDpr,
        dpr: realDpr,
      };
      saveAnchor(anchor);
      offs.push(
        await win.onMoved(({ payload }) => {
          anchor = { x: payload.x + applied.ox * applied.k, y: payload.y + applied.oy * applied.k, dpr: dpr() };
          saveAnchor(anchor);
        })
      );
      offs.push(
        await win.onScaleChanged(({ payload }) => {
          setDpr(payload.scaleFactor);
        })
      );
    }
    await place();
    onCleanup(() => offs.forEach((f) => f()));
  });

  // Re-fit the window whenever the layout bounds, scale or monitor DPI change.
  createEffect(on([fit, scale, dpr], () => void place(), { defer: true }));

  const unlocked = () => !settings.clickThrough;

  const onPointerDown = (e: PointerEvent) => {
    if (!unlocked() || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    startWindowDrag();
  };

  return (
    <div class="overlay-root" classList={{ unlocked: unlocked() }} onPointerDown={onPointerDown}>
      <Stage
        keys={profile.keys}
        overlay={profile.overlay}
        engine={engine}
        fit={fit()}
        resolution={dpr() * scale()}
        style={{ transform: `scale(${scale()})`, "transform-origin": "0 0" }}
      />
      <Show when={unlocked()}>
        <div class="overlay-chrome">
          <span class="overlay-grip">⠿ {t("overlayDrag")}</span>
          <button
            class="overlay-lock"
            onClick={() => broadcast<OverlayAction>(EVT_OVERLAY_ACTION, { type: "lock" })}
          >
            🔒 {t("overlayLock")}
          </button>
        </div>
      </Show>
    </div>
  );
}
