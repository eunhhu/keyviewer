/**
 * Figma (UI3)–style property controls: compact 24px rows, filled inputs,
 * scrubbable number labels, swatch+hex+opacity colour rows.
 */
import { For, Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { alphaOf, opaqueHex, parseColor, toHex, withAlpha } from "../lib/color";

export function Section(props: { title?: string; actions?: JSX.Element; children: JSX.Element; flush?: boolean }) {
  return (
    <section class="sec" classList={{ flush: props.flush }}>
      <Show when={props.title || props.actions}>
        <header class="sec-head">
          <h3>{props.title}</h3>
          <div class="sec-actions">{props.actions}</div>
        </header>
      </Show>
      <div class="sec-body">{props.children}</div>
    </section>
  );
}

export function Row(props: { label?: string; children: JSX.Element; hint?: string }) {
  return (
    <div class="prow" title={props.hint}>
      <Show when={props.label}>
        <span class="prow-label">{props.label}</span>
      </Show>
      <div class="prow-ctrl">{props.children}</div>
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fmt = (v: number) => String(+v.toFixed(2));

/** Number input with a draggable prefix (drag left/right to scrub, like Figma). */
export function NumField(props: {
  prefix: JSX.Element;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  title?: string;
  onInput: (v: number) => void;
}) {
  const lo = () => props.min ?? -Infinity;
  const hi = () => props.max ?? Infinity;
  const step = () => props.step ?? 1;
  const commit = (raw: string) => {
    const v = Number(raw);
    if (Number.isFinite(v)) props.onInput(clamp(v, lo(), hi()));
  };
  const scrub = (e: PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX;
    const v0 = props.value;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    document.body.classList.add("scrubbing");
    const move = (ev: PointerEvent) => {
      const mult = ev.shiftKey ? 10 : 1;
      const raw = v0 + Math.round((ev.clientX - x0) / 2) * step() * mult;
      props.onInput(clamp(+raw.toFixed(4), lo(), hi()));
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      document.body.classList.remove("scrubbing");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };
  return (
    <label class="num" title={props.title}>
      <span class="num-pre" onPointerDown={scrub}>
        {props.prefix}
      </span>
      <input
        type="text"
        inputmode="decimal"
        value={fmt(props.value)}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const d = (e.key === "ArrowUp" ? 1 : -1) * step() * (e.shiftKey ? 10 : 1);
            props.onInput(clamp(props.value + d, lo(), hi()));
          }
        }}
        onChange={(e) => commit(e.currentTarget.value)}
      />
      <Show when={props.suffix}>
        <span class="num-suf">{props.suffix}</span>
      </Show>
    </label>
  );
}

/** Label · slider · value — one 28px row. */
export function SliderRow(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  format?: (v: number) => string;
  onInput: (v: number) => void;
}) {
  const pct = () => clamp(((props.value - props.min) / (props.max - props.min)) * 100, 0, 100);
  return (
    <div class="srow">
      <span class="prow-label">{props.label}</span>
      <input
        type="range"
        class="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        style={{ "--pct": `${pct()}%` }}
        onInput={(e) => props.onInput(Number(e.currentTarget.value))}
      />
      <Show
        when={!props.format}
        fallback={<span class="srow-val">{props.format!(props.value)}</span>}
      >
        <input
          class="srow-input"
          type="text"
          value={fmt(props.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          onChange={(e) => {
            const v = Number(e.currentTarget.value);
            if (Number.isFinite(v)) props.onInput(clamp(v, props.min, props.max * 4));
          }}
        />
      </Show>
      <Show when={props.suffix && !props.format}>
        <span class="srow-suf">{props.suffix}</span>
      </Show>
    </div>
  );
}

export function Switch(props: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      class="switch"
      classList={{ on: props.checked }}
      onClick={() => props.onChange(!props.checked)}
    >
      <span class="switch-track">
        <span class="switch-thumb" />
      </span>
      <Show when={props.label}>
        <span class="switch-label">{props.label}</span>
      </Show>
    </button>
  );
}

export function Segmented<T extends string>(props: {
  value: T;
  options: { value: T; label?: string; icon?: JSX.Element; title?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div class="seg">
      <For each={props.options}>
        {(o) => (
          <button
            type="button"
            class="seg-btn"
            classList={{ on: props.value === o.value }}
            title={o.title ?? o.label}
            onClick={() => props.onChange(o.value)}
          >
            {o.icon}
            <Show when={o.label}>
              <span>{o.label}</span>
            </Show>
          </button>
        )}
      </For>
    </div>
  );
}

/** Grid of preview tiles (motion / effect pickers). */
export function Tiles<T extends string>(props: {
  value: T;
  columns: number;
  options: { value: T; label: string; preview?: JSX.Element }[];
  onChange: (v: T) => void;
}) {
  return (
    <div class="tiles" style={{ "grid-template-columns": `repeat(${props.columns}, 1fr)` }}>
      <For each={props.options}>
        {(o) => (
          <button type="button" class="tile" classList={{ on: props.value === o.value }} onClick={() => props.onChange(o.value)}>
            <Show when={o.preview}>
              <span class="tile-prev">{o.preview}</span>
            </Show>
            <span class="tile-label">{o.label}</span>
          </button>
        )}
      </For>
    </div>
  );
}

export function Select<T extends string>(props: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <label class="select">
      <select value={props.value} onChange={(e) => props.onChange(e.currentTarget.value as T)}>
        <For each={props.options}>{(o) => <option value={o.value}>{o.label}</option>}</For>
      </select>
      <Icon.chevron />
    </label>
  );
}

const PALETTE = [
  "#ffffff", "#d9d9d9", "#8c8c8c", "#2c2c2c", "#000000", "#0d99ff", "#2ee6ff",
  "#7a5cff", "#b18cff", "#ff4fd8", "#ff3f6e", "#ff7a45", "#ffb547", "#ffd23f",
  "#21ff7a", "#4dffd2", "#14ae5c", "#ff9cc9", "#a7c7ff", "#f24822", "#9747ff",
];

/** Figma fill row: [swatch][hex][opacity%], popover with palette + picker. */
export function ColorRow(props: {
  label?: string;
  value: string;
  onInput: (v: string) => void;
  onRemove?: () => void;
}) {
  const [open, setOpen] = createSignal(false);
  let root!: HTMLDivElement;

  onMount(() => {
    const close = (e: PointerEvent) => {
      if (open() && !root.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    onCleanup(() => document.removeEventListener("pointerdown", close, true));
  });

  const alpha = () => Math.round(alphaOf(props.value || "#ffffff") * 100);
  const hex = () => opaqueHex(props.value || "#ffffff").slice(1).toUpperCase();

  return (
    <div class="crow" ref={root}>
      <Show when={props.label}>
        <span class="prow-label crow-label">{props.label}</span>
      </Show>
      <div class="crow-field">
        <button type="button" class="swatch" onClick={() => setOpen(!open())}>
          <span style={{ background: props.value || "transparent" }} />
        </button>
        <input
          class="crow-hex"
          value={hex()}
          spellcheck={false}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          onChange={(e) => {
            const raw = e.currentTarget.value.trim();
            const c = parseColor(raw.startsWith("#") || raw.startsWith("rgb") ? raw : `#${raw}`);
            if (c) props.onInput(withAlpha(toHex(c), alpha() / 100));
            else e.currentTarget.value = hex();
          }}
        />
        <input
          class="crow-alpha"
          value={`${alpha()}%`}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          onChange={(e) => {
            const v = parseFloat(e.currentTarget.value);
            if (Number.isFinite(v)) props.onInput(withAlpha(props.value || "#ffffff", clamp(v, 0, 100) / 100));
            else e.currentTarget.value = `${alpha()}%`;
          }}
        />
      </div>
      <Show when={props.onRemove}>
        <button type="button" class="icon-btn sm" title="Remove" onClick={props.onRemove}>
          <Icon.minus />
        </button>
      </Show>
      <Show when={open()}>
        <div class="popover">
          <div class="palette">
            <For each={PALETTE}>
              {(c) => (
                <button
                  type="button"
                  class="palette-dot"
                  classList={{ on: opaqueHex(props.value || "") === c }}
                  style={{ background: c }}
                  onClick={() => props.onInput(withAlpha(c, alpha() / 100 || 1))}
                />
              )}
            </For>
          </div>
          <label class="picker-btn">
            <input
              type="color"
              value={opaqueHex(props.value || "#ffffff")}
              onInput={(e) => props.onInput(withAlpha(e.currentTarget.value, alpha() / 100))}
            />
            <span class="picker-rainbow" />
            <span>Custom…</span>
          </label>
          <SliderRow
            label="Opacity"
            value={alpha()}
            min={0}
            max={100}
            suffix="%"
            onInput={(v) => props.onInput(withAlpha(props.value || "#ffffff", v / 100))}
          />
        </div>
      </Show>
    </div>
  );
}

export function IconButton(props: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: JSX.Element;
  class?: string;
}) {
  return (
    <button
      type="button"
      class={`icon-btn ${props.class ?? ""}`}
      classList={{ active: props.active }}
      title={props.title}
      aria-label={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

/** Minimal 16px stroke icon set. */
export const Icon = {
  undo: () => <svg viewBox="0 0 16 16"><path d="M5.5 4 2.5 7l3 3" /><path d="M2.5 7h7a4 4 0 0 1 0 8H8" /></svg>,
  redo: () => <svg viewBox="0 0 16 16"><path d="m10.5 4 3 3-3 3" /><path d="M13.5 7h-7a4 4 0 0 0 0 8H8" /></svg>,
  plus: () => <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>,
  minus: () => <svg viewBox="0 0 16 16"><path d="M3.5 8h9" /></svg>,
  move: () => <svg viewBox="0 0 16 16"><path d="M3.5 2.5 12 8.2l-3.8.8-1.9 3.5z" fill="currentColor" stroke-width="1.2" /></svg>,
  hand: () => (
    <svg viewBox="0 0 16 16"><path d="M5.5 8V3.8a1 1 0 0 1 2 0V7M7.5 7V3a1 1 0 0 1 2 0v4M9.5 7V3.8a1 1 0 0 1 2 0V9.5c0 2.5-1.6 4-3.8 4-1.6 0-2.6-.7-3.5-2L2.6 9.1a1 1 0 0 1 1.6-1.2l1.3 1.6" /></svg>
  ),
  keyAdd: () => <svg viewBox="0 0 16 16"><rect x="2" y="4" width="12" height="9" rx="2" /><path d="M8 6.5v4M6 8.5h4" /></svg>,
  magnet: () => <svg viewBox="0 0 16 16"><path d="M4 2.5v5.5a4 4 0 0 0 8 0V2.5" /><path d="M4 5h2.5M9.5 5H12" /></svg>,
  lock: () => <svg viewBox="0 0 16 16"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>,
  unlock: () => <svg viewBox="0 0 16 16"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 4.8-1" /></svg>,
  play: () => <svg viewBox="0 0 16 16"><path d="M5 3.5v9l7-4.5z" fill="currentColor" stroke-width="1" /></svg>,
  copy: () => <svg viewBox="0 0 16 16"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" /></svg>,
  trash: () => <svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9" /></svg>,
  key: () => <svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="11" rx="2.5" /><path d="M5.5 10.5h5" /></svg>,
  mouse: () => <svg viewBox="0 0 16 16"><rect x="4" y="2" width="8" height="12" rx="4" /><path d="M8 2v4.5" /></svg>,
  chevron: () => <svg viewBox="0 0 16 16"><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /></svg>,
  x: () => <svg viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8" /></svg>,
  fit: () => <svg viewBox="0 0 16 16"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" /></svg>,
  corner: () => <svg viewBox="0 0 16 16"><path d="M3 13V8a5 5 0 0 1 5-5h5" /></svg>,
  stroke: () => <svg viewBox="0 0 16 16"><path d="M2.5 4h11M2.5 8h11" stroke-width="1" /><path d="M2.5 12.5h11" stroke-width="2.4" /></svg>,
  alignLeft: () => <svg viewBox="0 0 16 16"><path d="M2.5 2v12" /><rect x="5" y="4" width="8" height="2.5" rx=".8" /><rect x="5" y="9.5" width="5" height="2.5" rx=".8" /></svg>,
  alignCenterH: () => <svg viewBox="0 0 16 16"><path d="M8 2v12" /><rect x="3" y="4" width="10" height="2.5" rx=".8" /><rect x="4.5" y="9.5" width="7" height="2.5" rx=".8" /></svg>,
  alignRight: () => <svg viewBox="0 0 16 16"><path d="M13.5 2v12" /><rect x="3" y="4" width="8" height="2.5" rx=".8" /><rect x="6" y="9.5" width="5" height="2.5" rx=".8" /></svg>,
  alignTop: () => <svg viewBox="0 0 16 16"><path d="M2 2.5h12" /><rect x="4" y="5" width="2.5" height="8" rx=".8" /><rect x="9.5" y="5" width="2.5" height="5" rx=".8" /></svg>,
  alignMiddle: () => <svg viewBox="0 0 16 16"><path d="M2 8h12" /><rect x="4" y="3" width="2.5" height="10" rx=".8" /><rect x="9.5" y="4.5" width="2.5" height="7" rx=".8" /></svg>,
  alignBottom: () => <svg viewBox="0 0 16 16"><path d="M2 13.5h12" /><rect x="4" y="3" width="2.5" height="8" rx=".8" /><rect x="9.5" y="6" width="2.5" height="5" rx=".8" /></svg>,
  distH: () => <svg viewBox="0 0 16 16"><path d="M2.5 2v12M13.5 2v12" /><rect x="6.5" y="4.5" width="3" height="7" rx=".8" /></svg>,
  distV: () => <svg viewBox="0 0 16 16"><path d="M2 2.5h12M2 13.5h12" /><rect x="4.5" y="6.5" width="7" height="3" rx=".8" /></svg>,
  sameSize: () => <svg viewBox="0 0 16 16"><rect x="2.5" y="4" width="4.5" height="8" rx="1" /><rect x="9" y="4" width="4.5" height="8" rx="1" /></svg>,
  arrowUp: () => <svg viewBox="0 0 16 16"><path d="M8 13V3M4 7l4-4 4 4" /></svg>,
  arrowDown: () => <svg viewBox="0 0 16 16"><path d="M8 3v10M4 9l4 4 4-4" /></svg>,
  arrowLeft: () => <svg viewBox="0 0 16 16"><path d="M13 8H3M7 4 3 8l4 4" /></svg>,
  arrowRight: () => <svg viewBox="0 0 16 16"><path d="M3 8h10M9 4l4 4-4 4" /></svg>,
  globe: () => <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" /><path d="M2.5 8h11M8 2.5c1.7 1.8 1.7 9.2 0 11M8 2.5c-1.7 1.8-1.7 9.2 0 11" /></svg>,
  grid: () => <svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" /><rect x="9" y="2.5" width="4.5" height="4.5" rx="1" /><rect x="2.5" y="9" width="4.5" height="4.5" rx="1" /><rect x="9" y="9" width="4.5" height="4.5" rx="1" /></svg>,
  group: () => <svg viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="2" stroke-dasharray="2 2" /><rect x="5" y="5" width="6" height="6" rx="1" /></svg>,
  folder: () => <svg viewBox="0 0 16 16"><path d="M2.5 4.5a1 1 0 0 1 1-1h3l1.5 1.5h4.5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z" /></svg>,
  eye: () => <svg viewBox="0 0 16 16"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" /><circle cx="8" cy="8" r="2" /></svg>,
};
