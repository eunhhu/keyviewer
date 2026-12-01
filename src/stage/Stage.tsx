import { For, Show, createEffect, onCleanup, onMount, type JSX } from "solid-js";
import { counterRect, panelRect, type Fit } from "../lib/geometry";
import type { InputEngine } from "../lib/input";
import type { FontFamily, KeyDef, KeyStyle, OverlaySettings } from "../lib/schema";
import { lang } from "../lib/i18n";
import { createRenderer } from "./renderer";

export const FONT_STACKS: Record<FontFamily, string> = {
  sans: `"Pretendard Variable", Pretendard, Inter, "Segoe UI Variable Display", "Segoe UI", -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`,
  mono: `"JetBrains Mono", "Cascadia Code", "SF Mono", Consolas, Menlo, "D2Coding", monospace`,
  rounded: `ui-rounded, "SF Pro Rounded", "Nunito", "Varela Round", "Arial Rounded MT Bold", "Segoe UI Variable Display", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`,
  display: `"Bebas Neue", Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", "Segoe UI Black", sans-serif`,
};

/** CSS custom properties for one key style (shared by stage + theme thumbnails). */
export function keyVars(s: KeyStyle): JSX.CSSProperties {
  return {
    "--bg": s.bg,
    "--bd": s.border,
    "--fg": s.text,
    "--bg-on": s.bgOn,
    "--bd-on": s.borderOn,
    "--fg-on": s.textOn,
    "--bw": `${s.borderWidth}px`,
    "--r": `${s.radius}px`,
    "--glow": `${s.glow}px`,
    "--glow-c": s.glowColor,
    "--shadow": `${s.shadow}px`,
    "--press-ms": `${s.pressMs}ms`,
    "--rel-ms": `${s.releaseMs}ms`,
    "--fs": `${s.fontSize}px`,
    "--fw": `${s.fontWeight}`,
    "--ff": FONT_STACKS[s.font],
  } as JSX.CSSProperties;
}

export function KeyCap(props: {
  style: KeyStyle;
  label: string;
  down: boolean;
  count?: number;
  pos?: { left: number; top: number; width: number; height: number };
  class?: string;
}) {
  return (
    <div
      class={`kv-key anim-${props.style.pressAnim} ${props.class ?? ""}`}
      classList={{ on: props.down, gloss: props.style.gloss }}
      style={{
        ...keyVars(props.style),
        ...(props.pos
          ? {
              left: `${props.pos.left}px`,
              top: `${props.pos.top}px`,
              width: `${props.pos.width}px`,
              height: `${props.pos.height}px`,
            }
          : {}),
      }}
    >
      <span class="kv-key-label">{props.label}</span>
      <Show when={props.count !== undefined}>
        <span class="kv-key-count">{props.count}</span>
      </Show>
    </div>
  );
}

export function Counter(props: { engine: InputEngine; overlay: OverlaySettings; rect: { x: number; y: number; w: number; h: number } }) {
  const mode = () => props.overlay.counter;
  return (
    <div
      class="kv-counter"
      style={{
        left: `${props.rect.x}px`,
        top: `${props.rect.y}px`,
        width: `${props.rect.w}px`,
        height: `${props.rect.h}px`,
        color: props.overlay.counterColor,
      }}
    >
      <Show when={mode() === "kps" || mode() === "both"}>
        <span class="kv-counter-item">
          <b>{props.engine.kps()}</b>
          <small>KPS</small>
        </span>
      </Show>
      <Show when={mode() === "total" || mode() === "both"}>
        <span class="kv-counter-item">
          <b>{props.engine.total().toLocaleString()}</b>
          <small>{lang() === "ko" ? "총" : "TOTAL"}</small>
        </span>
      </Show>
    </div>
  );
}

export interface StageProps {
  keys: KeyDef[];
  overlay: OverlaySettings;
  engine: InputEngine;
  fit: Fit;
  resolution: number;
  class?: string;
  style?: JSX.CSSProperties;
}

/** Everything the overlay shows. Coordinates inside are layout px shifted by fit.ox/oy. */
export function Stage(props: StageProps) {
  let back!: HTMLCanvasElement;
  let front!: HTMLCanvasElement;

  onMount(() => {
    const r = createRenderer({
      back,
      front,
      engine: props.engine,
      keys: () => props.keys,
      fit: () => props.fit,
      resolution: () => props.resolution,
    });
    createEffect(() => {
      // redraw when geometry/style or resolution changes
      JSON.stringify(props.keys);
      props.fit.w;
      props.fit.h;
      props.fit.ox;
      props.fit.oy;
      props.resolution;
      r.invalidate();
    });
    onCleanup(r.dispose);
  });

  const ox = () => props.fit.ox;
  const oy = () => props.fit.oy;

  return (
    <div
      class={`kv-stage ${props.class ?? ""}`}
      style={{ width: `${props.fit.w}px`, height: `${props.fit.h}px`, ...props.style }}
    >
      <Show when={props.overlay.panel && props.keys.length > 0}>
        {(_) => {
          const r = () => panelRect(props.keys, props.overlay);
          return (
            <div
              class="kv-panel"
              style={{
                left: `${r().x + ox()}px`,
                top: `${r().y + oy()}px`,
                width: `${r().w}px`,
                height: `${r().h}px`,
                background: props.overlay.panelColor,
                "border-color": props.overlay.panelBorder,
                "border-radius": `${props.overlay.panelRadius}px`,
              }}
            />
          );
        }}
      </Show>
      <canvas ref={back} class="kv-layer" />
      <For each={props.keys}>
        {(k) => (
          <KeyCap
            style={k.style}
            label={k.label}
            down={props.engine.isDown(k.code)}
            count={k.style.showCount ? props.engine.count(k.code) : undefined}
            pos={{ left: k.x + ox(), top: k.y + oy(), width: k.w, height: k.h }}
          />
        )}
      </For>
      <canvas ref={front} class="kv-layer" />
      <Show when={props.overlay.counter !== "off" && props.keys.length > 0}>
        {(_) => {
          const r = () => counterRect(props.keys, props.overlay);
          return (
            <Counter
              engine={props.engine}
              overlay={props.overlay}
              rect={{ x: r().x + ox(), y: r().y + oy(), w: r().w, h: r().h }}
            />
          );
        }}
      </Show>
    </div>
  );
}
