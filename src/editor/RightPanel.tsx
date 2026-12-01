import { For, Show, createSignal, type JSX } from "solid-js";
import { keyLabel, keyName } from "../lib/keys";
import { lang, t, type I18nKey } from "../lib/i18n";
import { clearAnchor } from "../lib/persist";
import type { BurstFx, Direction, FontFamily, GroupDef, KeyDef, KeyStyle, OverlaySettings, PressAnim } from "../lib/schema";
import { KeyCap } from "../stage/Stage";
import { ColorRow, Icon, IconButton, NumField, Row, Section, Segmented, Select, SliderRow, Switch, Tiles } from "./controls";
import { useEditor } from "./context";

// ───────────────────────── header ─────────────────────────

function Header() {
  const { store, overlayOn, toggleOverlay } = useEditor();
  const locked = () => store.data.settings.clickThrough;
  return (
    <div class="rp-head">
      <button
        class="lock"
        classList={{ unlocked: !locked() }}
        title={locked() ? t("lockedHint") : t("unlockedHint")}
        onClick={() => store.setSettings("clickThrough", !locked())}
      >
        {locked() ? <Icon.lock /> : <Icon.unlock />}
        <span>{locked() ? t("locked") : t("unlocked")}</span>
      </button>
      <button class="btn primary overlay-toggle" classList={{ live: overlayOn() }} onClick={toggleOverlay}>
        <Show when={overlayOn()} fallback={<Icon.play />}>
          <span class="live-dot" />
        </Show>
        {overlayOn() ? t("overlayOff") : t("overlayOn")}
      </button>
    </div>
  );
}

// ───────────────────────── nothing selected: overlay settings ─────────────────────────

function OverlaySettingsPanel() {
  const { store, engine, toast, setSelected } = useEditor();
  const o = () => store.profile().overlay;
  const set = <K extends keyof OverlaySettings>(key: K, v: OverlaySettings[K]) =>
    store.edit((p) => {
      p.overlay[key] = v;
    }, `overlay:${key}`);
  const count = () => store.profile().keys.length;
  return (
    <>
      <Show when={count() > 0}>
        <div class="cta">
          <p>{t("noSelection")}</p>
          <button class="btn primary block" onClick={() => setSelected(new Set(store.profile().keys.map((k) => k.uid)))}>
            {t("decorateAll")}
          </button>
        </div>
      </Show>
      <Section title={t("screenTitle")}>
        <div class="grid2">
          <NumField prefix="%" value={Math.round(o().scale * 100)} min={25} max={400} step={5} title={t("scale")} onInput={(v) => set("scale", v / 100)} />
        </div>
      </Section>
      <Section title={t("panel")} actions={<Switch checked={o().panel} onChange={(v) => set("panel", v)} />}>
        <Show when={o().panel}>
          <ColorRow label={t("panelColor")} value={o().panelColor} onInput={(v) => set("panelColor", v)} />
          <ColorRow label={t("panelBorder")} value={o().panelBorder} onInput={(v) => set("panelBorder", v)} />
          <div class="grid2">
            <NumField prefix={<Icon.fit />} value={o().panelPadding} min={0} max={200} title={t("panelPadding")} onInput={(v) => set("panelPadding", v)} />
            <NumField prefix={<Icon.corner />} value={o().panelRadius} min={0} max={200} title={t("panelRadius")} onInput={(v) => set("panelRadius", v)} />
          </div>
        </Show>
      </Section>
      <Section title={t("counter")}>
        <Segmented
          value={o().counter}
          options={[
            { value: "off", label: t("counterOff") },
            { value: "kps", label: t("counterKps") },
            { value: "total", label: t("counterTotal") },
            { value: "both", label: t("counterBoth") },
          ]}
          onChange={(v) => set("counter", v)}
        />
        <Show when={o().counter !== "off"}>
          <Row label={t("counterPos")}>
            <Segmented
              value={o().counterPos}
              options={[
                { value: "top", icon: <Icon.arrowUp />, title: t("top") },
                { value: "bottom", icon: <Icon.arrowDown />, title: t("bottom") },
              ]}
              onChange={(v) => set("counterPos", v)}
            />
          </Row>
          <ColorRow label={t("counterColor")} value={o().counterColor} onInput={(v) => set("counterColor", v)} />
        </Show>
      </Section>
      <Section title={t("more")}>
        <button class="btn block" onClick={() => engine.resetCounts()}>
          {t("resetCounts")}
        </button>
        <button
          class="btn block"
          onClick={() => {
            clearAnchor();
            toast(t("positionReset"));
          }}
        >
          {t("resetPosition")}
        </button>
      </Section>
    </>
  );
}

// ───────────────────────── selection summary ─────────────────────────

function SelectionHead(props: { k: KeyDef }) {
  const ed = useEditor();
  const n = () => ed.selected().size;
  const scale = () => Math.min(1, 44 / Math.max(props.k.w, props.k.h));
  return (
    <div class="sel-head">
      <div class="sel-thumb">
        <div style={{ transform: `scale(${scale()})` }}>
          <KeyCap
            style={{ ...props.k.style, glow: Math.min(props.k.style.glow, 8), shadow: 0 }}
            label={props.k.label}
            down={ed.engine.isDown(props.k.code)}
            pos={{ left: 0, top: 0, width: props.k.w, height: props.k.h }}
            class="static"
          />
        </div>
      </div>
      <div class="sel-meta">
        <b>
          <Show when={n() === 1} fallback={<>{n()}{t("keysUnit")} {t("keys")}</>}>
            {keyName(props.k.code, lang())}
          </Show>
        </b>
        <small>{n() === 1 ? props.k.code : t("selectedKeys")}</small>
      </div>
      <IconButton title={t("deselect")} onClick={() => ed.setSelected(new Set<string>())}>
        <Icon.x />
      </IconButton>
    </div>
  );
}

// ───────────────────────── design tab ─────────────────────────

function DesignTab(props: { k: KeyDef }) {
  const ed = useEditor();
  const s = () => props.k.style;
  const single = () => ed.selected().size === 1;
  const rebinding = () => {
    const c = ed.capture();
    return c?.mode === "rebind" && c.uid === props.k.uid;
  };
  const setOne = (fn: (k: KeyDef) => void, tag: string) =>
    ed.store.edit((p) => {
      const k = p.keys.find((x) => x.uid === props.k.uid);
      if (k) fn(k);
    }, tag);
  const st = ed.editStyle;
  /** top-left of the selection's bounding box */
  const box = () => {
    const sel = ed.selected();
    const ks = ed.store.profile().keys.filter((k) => sel.has(k.uid));
    return ks.length ? { x: Math.min(...ks.map((k) => k.x)), y: Math.min(...ks.map((k) => k.y)) } : { x: props.k.x, y: props.k.y };
  };
  const moveSel = (axis: "x" | "y", v: number) => {
    const d = v - box()[axis];
    if (!d) return;
    const sel = ed.selected();
    ed.store.edit((p) => {
      for (const k of p.keys) if (sel.has(k.uid)) k[axis] += d;
    }, axis);
  };
  const fonts: { value: FontFamily; label: I18nKey }[] = [
    { value: "rounded", label: "fontRounded" },
    { value: "sans", label: "fontSans" },
    { value: "mono", label: "fontMono" },
    { value: "display", label: "fontDisplay" },
  ];

  return (
    <>
      <Show when={single()}>
        <Section title={t("boundKey")}>
          <div class="bind">
            <span class="bind-key">{keyName(props.k.code, lang())}</span>
            <button
              class="btn"
              classList={{ waiting: rebinding() }}
              onClick={() => ed.setCapture(rebinding() ? null : { mode: "rebind", uid: props.k.uid })}
            >
              {rebinding() ? t("rebindWaiting") : t("rebind")}
            </button>
          </div>
          <Show when={rebinding()}>
            <div class="bind-mouse">
              <For each={["MouseLeft", "MouseRight", "MouseMiddle"] as const}>
                {(code) => (
                  <button
                    class="btn sm"
                    onClick={() => {
                      setOne((k) => {
                        k.code = code;
                        k.label = keyLabel(code);
                      }, "rebind");
                      ed.setCapture(null);
                    }}
                  >
                    {keyName(code, lang())}
                  </button>
                )}
              </For>
            </div>
          </Show>
          <label class="text-field">
            <span>{t("labelText")}</span>
            <input value={props.k.label} onInput={(e) => setOne((k) => (k.label = e.currentTarget.value), "label")} />
          </label>
        </Section>
      </Show>

      <Show when={ed.selected().size >= 2}>
        <GroupSection />
      </Show>

      <Section title={t("layout")}>
        <div class="grid2">
          <NumField prefix="X" value={box().x} title={single() ? "X" : t("groupMoveHint")} onInput={(v) => moveSel("x", v)} />
          <NumField prefix="Y" value={box().y} title={single() ? "Y" : t("groupMoveHint")} onInput={(v) => moveSel("y", v)} />
          <NumField prefix="W" value={props.k.w} min={8} max={2000} onInput={(v) => ed.editTargets((k) => (k.w = v), "w")} />
          <NumField prefix="H" value={props.k.h} min={8} max={2000} onInput={(v) => ed.editTargets((k) => (k.h = v), "h")} />
          <NumField prefix={<Icon.corner />} value={s().radius} min={0} max={200} title={t("radius")} onInput={(v) => st({ radius: v })} />
          <NumField prefix={<Icon.stroke />} value={s().borderWidth} min={0} max={24} title={t("borderWidth")} onInput={(v) => st({ borderWidth: v })} />
        </div>
      </Section>

      <Section title={t("fill")}>
        <ColorRow label={t("idle")} value={s().bg} onInput={(v) => st({ bg: v })} />
        <ColorRow label={t("pressed")} value={s().bgOn} onInput={(v) => st({ bgOn: v })} />
      </Section>

      <Section title={t("border")}>
        <ColorRow label={t("idle")} value={s().border} onInput={(v) => st({ border: v })} />
        <ColorRow label={t("pressed")} value={s().borderOn} onInput={(v) => st({ borderOn: v })} />
      </Section>

      <Section title={t("text")}>
        <div class="grid2">
          <Select value={s().font} options={fonts.map((f) => ({ value: f.value, label: t(f.label) }))} onChange={(v) => st({ font: v })} />
          <Select
            value={String(s().fontWeight)}
            options={[400, 500, 600, 700, 800, 900].map((w) => ({ value: String(w), label: `${w}` }))}
            onChange={(v) => st({ fontWeight: Number(v) })}
          />
          <NumField prefix="Aa" value={s().fontSize} min={6} max={120} title={t("fontSize")} onInput={(v) => st({ fontSize: v })} />
        </div>
        <ColorRow label={t("idle")} value={s().text} onInput={(v) => st({ text: v })} />
        <ColorRow label={t("pressed")} value={s().textOn} onInput={(v) => st({ textOn: v })} />
        <Row label={t("showCount")}>
          <Switch checked={s().showCount} onChange={(v) => st({ showCount: v })} />
        </Row>
      </Section>

      <Section title={t("effects")}>
        <SliderRow label={t("glow")} value={s().glow} min={0} max={60} onInput={(v) => st({ glow: v })} />
        <ColorRow label={t("glowColor")} value={s().glowColor} onInput={(v) => st({ glowColor: v })} />
        <SliderRow label={t("shadow")} value={s().shadow} min={0} max={40} onInput={(v) => st({ shadow: v })} />
        <Row label={t("gloss")}>
          <Switch checked={s().gloss} onChange={(v) => st({ gloss: v })} />
        </Row>
      </Section>

      <Show when={ed.selected().size > 0}>
        <div class="danger-zone">
          <button class="btn" onClick={ed.duplicateSelected}>
            <Icon.copy /> {t("duplicate")}
          </button>
          <button class="btn danger" onClick={ed.removeSelected}>
            <Icon.trash /> {t("remove")}
          </button>
        </div>
      </Show>
    </>
  );
}

function GroupSection() {
  const ed = useEditor();
  /** the group the whole selection belongs to, if it is exactly one group */
  const group = () => {
    const sel = [...ed.selected()];
    const keys = ed.store.profile().keys.filter((k) => sel.includes(k.uid));
    const g = keys[0]?.group;
    if (!g || keys.some((k) => k.group !== g)) return null;
    return ed.store.profile().groups.find((x) => x.id === g) ?? null;
  };
  const editGroup = (id: string, fn: (g: GroupDef) => void, tag: string) =>
    ed.store.edit((p) => {
      const x = p.groups.find((y) => y.id === id);
      if (x) fn(x);
    }, tag);
  return (
    <Section title={t("group")}>
      <Show
        when={group()}
        fallback={
          <div class="btn-row">
            <button class="btn block" onClick={ed.groupSelected}>
              <Icon.group /> {t("groupKeys")} <span class="kbd">Ctrl+G</span>
            </button>
            <button class="btn block" onClick={ed.autoLayoutSelected}>
              <Icon.distH /> {t("autoLayoutAdd")} <span class="kbd">Shift+A</span>
            </button>
          </div>
        }
      >
        {(g) => (
          <>
            <label class="text-field">
              <span>{t("groupName")}</span>
              <input value={g().name} onInput={(e) => editGroup(g().id, (x) => (x.name = e.currentTarget.value), "groupname")} />
            </label>
            <Show
              when={g().layout}
              fallback={
                <div class="btn-row">
                  <button class="btn block" onClick={ed.autoLayoutSelected}>
                    <Icon.distH /> {t("autoLayoutAdd")} <span class="kbd">Shift+A</span>
                  </button>
                  <button class="btn block" onClick={ed.ungroupSelected}>
                    {t("ungroup")} <span class="kbd">Ctrl+Shift+G</span>
                  </button>
                </div>
              }
            >
              {(L) => (
                <div class="autolayout">
                  <div class="al-head">
                    <span>{t("autoLayout")}</span>
                    <IconButton title={t("autoLayoutRemove")} onClick={() => editGroup(g().id, (x) => delete x.layout, "layout")}>
                      <Icon.minus />
                    </IconButton>
                  </div>
                  <div class="al-row">
                    <Segmented
                      value={L().dir}
                      options={[
                        { value: "row", icon: <Icon.arrowRight />, title: t("dirRow") },
                        { value: "col", icon: <Icon.arrowDown />, title: t("dirCol") },
                      ]}
                      onChange={(v) => editGroup(g().id, (x) => x.layout && (x.layout.dir = v), "layout")}
                    />
                    <NumField
                      prefix={L().dir === "row" ? <Icon.distH /> : <Icon.distV />}
                      value={L().gap}
                      min={-200}
                      max={1000}
                      title={t("itemGap")}
                      onInput={(v) => editGroup(g().id, (x) => x.layout && (x.layout.gap = v), "layoutgap")}
                    />
                  </div>
                  <Segmented
                    value={L().align}
                    options={
                      L().dir === "row"
                        ? [
                            { value: "start", icon: <Icon.alignTop />, title: t("alignStart") },
                            { value: "center", icon: <Icon.alignMiddle />, title: t("alignCenter") },
                            { value: "end", icon: <Icon.alignBottom />, title: t("alignEnd") },
                          ]
                        : [
                            { value: "start", icon: <Icon.alignLeft />, title: t("alignStart") },
                            { value: "center", icon: <Icon.alignCenterH />, title: t("alignCenter") },
                            { value: "end", icon: <Icon.alignRight />, title: t("alignEnd") },
                          ]
                    }
                    onChange={(v) => editGroup(g().id, (x) => x.layout && (x.layout.align = v), "layout")}
                  />
                  <p class="hint">{t("autoLayoutHint")}</p>
                  <button class="btn block" onClick={ed.ungroupSelected}>
                    {t("ungroup")} <span class="kbd">Ctrl+Shift+G</span>
                  </button>
                </div>
              )}
            </Show>
          </>
        )}
      </Show>
    </Section>
  );
}

// ───────────────────────── motion tab ─────────────────────────

const ANIMS: { value: PressAnim; label: I18nKey }[] = [
  { value: "none", label: "animNone" },
  { value: "shrink", label: "animShrink" },
  { value: "sink", label: "animSink" },
  { value: "pop", label: "animPop" },
  { value: "bounce", label: "animBounce" },
  { value: "squash", label: "animSquash" },
];

const FXS: { value: BurstFx; label: I18nKey }[] = [
  { value: "none", label: "fxNone" },
  { value: "ring", label: "fxRing" },
  { value: "burst", label: "fxBurst" },
  { value: "flash", label: "fxFlash" },
  { value: "spark", label: "fxSpark" },
];

function AnimDemo(props: { anim: PressAnim; s: KeyStyle }) {
  return <span class={`anim-demo anim-${props.anim}`} style={{ "--demo-bg": props.s.bgOn, "--demo-bd": props.s.borderOn }} />;
}

function FxDemo(props: { fx: BurstFx }) {
  return <span class={`fx-demo fx-${props.fx}`} />;
}

function MotionTab(props: { k: KeyDef }) {
  const { editStyle: st, engine, targets } = useEditor();
  const s = () => props.k.style;
  const tryIt = () => {
    const code = targets()[0]?.code;
    if (!code) return;
    engine.inject(code, true);
    setTimeout(() => engine.inject(code, false), 240);
  };
  const preview = (
    <IconButton title={t("preview")} onClick={tryIt}>
      <Icon.play />
    </IconButton>
  );
  return (
    <>
      <Section title={t("pressAnim")} actions={preview}>
        <Tiles
          columns={3}
          value={s().pressAnim}
          options={ANIMS.map((a) => ({ value: a.value, label: t(a.label), preview: <AnimDemo anim={a.value} s={s()} /> }))}
          onChange={(v) => {
            st({ pressAnim: v });
            tryIt();
          }}
        />
        <SliderRow label={t("pressSpeed")} value={s().pressMs} min={0} max={300} suffix="ms" onInput={(v) => st({ pressMs: v })} />
        <SliderRow label={t("releaseFade")} value={s().releaseMs} min={0} max={1500} step={10} suffix="ms" onInput={(v) => st({ releaseMs: v })} />
      </Section>
      <Section title={t("pressFx")}>
        <Tiles
          columns={5}
          value={s().pressFx}
          options={FXS.map((f) => ({ value: f.value, label: t(f.label), preview: <FxDemo fx={f.value} /> }))}
          onChange={(v) => {
            st({ pressFx: v });
            tryIt();
          }}
        />
      </Section>
      <Section title={t("releaseFx")}>
        <Tiles
          columns={5}
          value={s().releaseFx}
          options={FXS.map((f) => ({ value: f.value, label: t(f.label), preview: <FxDemo fx={f.value} /> }))}
          onChange={(v) => {
            st({ releaseFx: v });
            tryIt();
          }}
        />
        <ColorRow label={t("fxColor")} value={s().fxColor} onInput={(v) => st({ fxColor: v })} />
      </Section>
    </>
  );
}

// ───────────────────────── rain tab ─────────────────────────

function RainTab(props: { k: KeyDef }) {
  const { editStyle: st } = useEditor();
  const s = () => props.k.style;
  const dirs: { value: Direction; icon: () => JSX.Element; label: I18nKey }[] = [
    { value: "up", icon: Icon.arrowUp, label: "top" },
    { value: "down", icon: Icon.arrowDown, label: "bottom" },
    { value: "left", icon: Icon.arrowLeft, label: "dirLeft" },
    { value: "right", icon: Icon.arrowRight, label: "dirRight" },
  ];
  return (
    <>
      <Section title={t("rain")} actions={<Switch checked={s().rain} onChange={(v) => st({ rain: v })} />}>
        <p class="hint">{t("rainDesc")}</p>
      </Section>
      <Show when={s().rain}>
        <Section title={t("direction")}>
          <Segmented value={s().rainDir} options={dirs.map((d) => ({ value: d.value, icon: <d.icon />, title: t(d.label) }))} onChange={(v) => st({ rainDir: v })} />
          <SliderRow label={t("speed")} value={s().rainSpeed} min={50} max={3000} step={10} onInput={(v) => st({ rainSpeed: v })} />
          <SliderRow label={t("length")} value={s().rainLength} min={40} max={1500} step={10} onInput={(v) => st({ rainLength: v })} />
          <SliderRow
            label={t("laneWidth")}
            value={s().rainWidth}
            min={0}
            max={200}
            format={(v) => (v === 0 ? t("auto") : `${v}`)}
            onInput={(v) => st({ rainWidth: v })}
          />
          <SliderRow label={t("gap")} value={s().rainGap} min={0} max={60} onInput={(v) => st({ rainGap: v })} />
        </Section>
        <Section
          title={t("fill")}
          actions={
            <Show when={!s().rainColor2}>
              <IconButton title={t("gradient")} onClick={() => st({ rainColor2: "#7a5cff" })}>
                <Icon.plus />
              </IconButton>
            </Show>
          }
        >
          <ColorRow label={s().rainColor2 ? t("gradientStart") : t("color")} value={s().rainColor} onInput={(v) => st({ rainColor: v })} />
          <Show when={s().rainColor2}>
            <ColorRow label={t("gradientEnd")} value={s().rainColor2} onInput={(v) => st({ rainColor2: v })} onRemove={() => st({ rainColor2: "" })} />
            <Row label={t("colorBy")}>
              <Segmented
                value={s().rainColorBy}
                options={[
                  { value: "travel", label: t("byTravel"), title: t("byTravelHint") },
                  { value: "hold", label: t("byHold"), title: t("byHoldHint") },
                  { value: "age", label: t("byAge"), title: t("byAgeHint") },
                ]}
                onChange={(v) => st({ rainColorBy: v })}
              />
            </Row>
            <Show when={s().rainColorBy === "hold"}>
              <SliderRow label={t("holdFull")} value={s().rainHoldMs} min={50} max={3000} step={10} suffix="ms" onInput={(v) => st({ rainHoldMs: v })} />
            </Show>
          </Show>
          <SliderRow label={t("opacity")} value={Math.round(s().rainOpacity * 100)} min={5} max={100} suffix="%" onInput={(v) => st({ rainOpacity: v / 100 })} />
          <SliderRow label={t("glow")} value={s().rainGlow} min={0} max={40} onInput={(v) => st({ rainGlow: v })} />
          <SliderRow label={t("roundness")} value={s().rainRadius} min={0} max={40} onInput={(v) => st({ rainRadius: v })} />
        </Section>
        <Section
          title={t("rainBorder")}
          actions={
            <Show when={s().rainBorderWidth === 0}>
              <IconButton title={t("rainBorder")} onClick={() => st({ rainBorderWidth: 2 })}>
                <Icon.plus />
              </IconButton>
            </Show>
          }
        >
          <Show when={s().rainBorderWidth > 0}>
            <ColorRow label={t("color")} value={s().rainBorderColor} onInput={(v) => st({ rainBorderColor: v })} onRemove={() => st({ rainBorderWidth: 0 })} />
            <SliderRow label={t("borderWidth")} value={s().rainBorderWidth} min={1} max={12} onInput={(v) => st({ rainBorderWidth: v })} />
          </Show>
        </Section>
        <Section title={t("mask")}>
          <div
            class="mask-demo"
            style={{
              "--fade": `${(1 - s().rainFade) * 100}%`,
              "--fadein": `${s().rainFadeIn * 100}%`,
              "--c1": s().rainColor,
              "--c2": s().rainColor2 || s().rainColor,
            }}
          />
          <SliderRow label={t("fadeOut")} value={Math.round(s().rainFade * 100)} min={0} max={100} suffix="%" onInput={(v) => st({ rainFade: v / 100 })} />
          <SliderRow label={t("fadeIn")} value={Math.round(s().rainFadeIn * 100)} min={0} max={100} suffix="%" onInput={(v) => st({ rainFadeIn: v / 100 })} />
        </Section>
      </Show>
    </>
  );
}

// ───────────────────────── panel ─────────────────────────

type TabId = "design" | "motion" | "rain";
const TABS: { id: TabId; label: I18nKey }[] = [
  { id: "design", label: "tabDesign" },
  { id: "motion", label: "tabMotion" },
  { id: "rain", label: "tabRain" },
];

export function RightPanel() {
  const ed = useEditor();
  const [tab, setTab] = createSignal<TabId>("design");
  const first = () => {
    const sel = ed.selected();
    return sel.size ? ed.store.profile().keys.find((k) => sel.has(k.uid)) : undefined;
  };
  return (
    <aside class="panel rp">
      <Header />
      <Show
        when={first()}
        fallback={
          <div class="scroll">
            <OverlaySettingsPanel />
          </div>
        }
      >
        {(k) => (
          <>
            <SelectionHead k={k()} />
            <nav class="ptabs">
              <For each={TABS}>
                {(tb) => (
                  <button classList={{ on: tab() === tb.id }} onClick={() => setTab(tb.id)}>
                    {t(tb.label)}
                  </button>
                )}
              </For>
            </nav>
            <div class="scroll">
              <Show when={tab() === "design"}>
                <DesignTab k={k()} />
              </Show>
              <Show when={tab() === "motion"}>
                <MotionTab k={k()} />
              </Show>
              <Show when={tab() === "rain"}>
                <RainTab k={k()} />
              </Show>
            </div>
          </>
        )}
      </Show>
    </aside>
  );
}
