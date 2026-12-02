import { For, Show, createSignal, onCleanup, onMount } from "solid-js";
import { unwrap } from "solid-js/store";
import { lang, t } from "../lib/i18n";
import { isMouseCode, keyName } from "../lib/keys";
import { LAYOUTS, THEMES, buildLayout, themeStyle, type LayoutPreset, type ThemePreset } from "../lib/presets";
import { defaultStyle, sanitizeProfile, type KeyDef, type KeyStyle, type Profile } from "../lib/schema";
import { KeyCap } from "../stage/Stage";
import { Icon, IconButton, Section } from "./controls";
import { useEditor } from "./context";

// ───────────────────────── profile menu ─────────────────────────

function ProfileMenu() {
  const ed = useEditor();
  const { store, toast } = ed;
  const [open, setOpen] = createSignal(false);
  const [renaming, setRenaming] = createSignal(false);
  const [io, setIo] = createSignal(false);
  const [armDelete, setArmDelete] = createSignal(false);
  let root!: HTMLDivElement;

  onMount(() => {
    const close = (e: PointerEvent) => {
      if (open() && !root.contains(e.target as Node)) {
        setOpen(false);
        setArmDelete(false);
      }
    };
    document.addEventListener("pointerdown", close, true);
    onCleanup(() => document.removeEventListener("pointerdown", close, true));
  });

  const item = (label: string, fn: () => void, extra?: { danger?: boolean; right?: string }) => (
    <button
      class="menu-item"
      classList={{ danger: extra?.danger }}
      onClick={() => {
        fn();
      }}
    >
      <span>{label}</span>
      <Show when={extra?.right}>
        <span class="menu-meta">{extra!.right}</span>
      </Show>
    </button>
  );

  return (
    <div class="pmenu" ref={root}>
      <Show
        when={!renaming()}
        fallback={
          <input
            class="pmenu-rename"
            value={store.profile().name}
            autofocus
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => setRenaming(false)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === "Escape") && e.currentTarget.blur()}
            onChange={(e) => store.renameProfile(e.currentTarget.value.trim() || store.profile().name)}
          />
        }
      >
        <button class="pmenu-btn" onClick={() => setOpen(!open())} onDblClick={() => setRenaming(true)}>
          <span class="pmenu-name">{store.profile().name}</span>
          <Icon.chevron />
        </button>
      </Show>
      <Show when={open()}>
        <div class="menu">
          <For each={store.data.profiles}>
            {(p) => (
              <button
                class="menu-item"
                classList={{ checked: p.id === store.data.activeId }}
                onClick={() => {
                  store.switchProfile(p.id);
                  setOpen(false);
                }}
              >
                <span class="menu-check">✓</span>
                <span>{p.name}</span>
                <span class="menu-meta">{p.keys.length}</span>
              </button>
            )}
          </For>
          <div class="menu-sep" />
          {item(t("newProfile"), () => {
            store.addProfile(undefined, `${t("newProfile")} ${store.data.profiles.length + 1}`);
            setOpen(false);
          })}
          {item(t("rename"), () => {
            setRenaming(true);
            setOpen(false);
          })}
          {item(t("duplicateProfile"), () => {
            const p = unwrap(store.profile());
            store.addProfile(structuredClone(p), `${p.name} 2`);
            setOpen(false);
          })}
          {item(t("importExport"), () => {
            setIo(true);
            setOpen(false);
          })}
          <div class="menu-sep" />
          {item(
            `${t("language")}: ${lang() === "ko" ? "한국어" : "English"}`,
            () => store.setSettings("lang", lang() === "ko" ? "en" : "ko"),
            { right: lang() === "ko" ? "EN" : "KO" }
          )}
          {item(
            t("checkUpdates"),
            () => {
              ed.checkUpdates();
              setOpen(false);
            },
            { right: ed.version() ? `v${ed.version()}` : undefined }
          )}
          <Show when={store.data.profiles.length > 1}>
            <div class="menu-sep" />
            {item(
              armDelete() ? t("confirmDeleteProfile") : t("deleteProfile"),
              () => {
                // two-step confirm (native confirm() is unreliable inside webviews)
                if (!armDelete()) return setArmDelete(true);
                store.deleteProfile();
                setArmDelete(false);
                setOpen(false);
              },
              { danger: true }
            )}
          </Show>
        </div>
      </Show>
      <Show when={io()}>
        <ImportExport
          onClose={() => setIo(false)}
          onImport={(p) => {
            store.addProfile(p);
            toast(t("imported"));
            setIo(false);
          }}
        />
      </Show>
    </div>
  );
}

function ImportExport(props: { onClose: () => void; onImport: (p: Profile) => void }) {
  const { store, toast } = useEditor();
  const [text, setText] = createSignal(JSON.stringify({ keyviewer: 2, profile: unwrap(store.profile()) }, null, 2));
  let ta!: HTMLTextAreaElement;

  const doImport = () => {
    try {
      const raw = JSON.parse(text());
      const p = raw?.profile ?? raw;
      if (!p || !Array.isArray(p.keys)) throw new Error("no keys");
      props.onImport(sanitizeProfile(p));
    } catch {
      toast(t("importFailed"));
    }
  };

  return (
    <div class="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class="modal">
        <header class="modal-head">
          <h2>{t("importExport")}</h2>
          <IconButton title={t("close")} onClick={props.onClose}>
            <Icon.x />
          </IconButton>
        </header>
        <p class="modal-desc">{t("exportDesc")}</p>
        <textarea ref={ta} class="modal-text" spellcheck={false} value={text()} onInput={(e) => setText(e.currentTarget.value)} />
        <footer class="modal-foot">
          <button
            class="btn"
            onClick={async () => {
              ta.select();
              try {
                await navigator.clipboard.writeText(text());
              } catch {
                document.execCommand("copy");
              }
              toast(t("copied"));
            }}
          >
            {t("copy")}
          </button>
          <button class="btn primary" onClick={doImport}>
            {t("import")}
          </button>
        </footer>
      </div>
    </div>
  );
}

// ───────────────────────── layers ─────────────────────────

function LayerRow(props: { k: KeyDef }) {
  const ed = useEditor();
  const selected = () => ed.selected().has(props.k.uid);
  const click = (e: MouseEvent) => {
    const sel = new Set(ed.selected());
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      sel.has(props.k.uid) ? sel.delete(props.k.uid) : sel.add(props.k.uid);
      ed.setSelected(sel);
    } else ed.setSelected(new Set([props.k.uid]));
  };
  return (
    <div class="layer" classList={{ selected: selected() }} onClick={click}>
      <span class="layer-icon">{isMouseCode(props.k.code) ? <Icon.mouse /> : <Icon.key />}</span>
      <span class="layer-name">{props.k.label || "—"}</span>
      <span class="layer-code">{keyName(props.k.code, lang())}</span>
      <span class="layer-live" classList={{ on: ed.engine.isDown(props.k.code) }} />
      <span class="layer-actions">
        <IconButton
          title={t("duplicate")}
          class="sm"
          onClick={() => {
            ed.setSelected(new Set([props.k.uid]));
            ed.duplicateSelected();
          }}
        >
          <Icon.copy />
        </IconButton>
        <IconButton
          title={t("remove")}
          class="sm"
          onClick={() => {
            ed.setSelected(new Set([props.k.uid]));
            ed.removeSelected();
          }}
        >
          <Icon.trash />
        </IconButton>
      </span>
    </div>
  );
}

function GroupRow(props: { id: string; name: string; members: KeyDef[] }) {
  const ed = useEditor();
  const [open, setOpen] = createSignal(true);
  const [renaming, setRenaming] = createSignal(false);
  const allSelected = () => props.members.every((k) => ed.selected().has(k.uid));
  const live = () => props.members.some((k) => ed.engine.isDown(k.code));
  return (
    <>
      <div
        class="layer group-row"
        classList={{ selected: allSelected() }}
        onClick={(e) => {
          const sel = e.shiftKey || e.ctrlKey || e.metaKey ? new Set(ed.selected()) : new Set<string>();
          props.members.forEach((k) => sel.add(k.uid));
          ed.setEnteredGroup(null);
          ed.setSelected(sel);
        }}
        onDblClick={() => setRenaming(true)}
      >
        <button
          class="caret"
          classList={{ open: open() }}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open());
          }}
        >
          <Icon.chevron />
        </button>
        <span class="layer-icon">
          <Icon.group />
        </span>
        <Show
          when={!renaming()}
          fallback={
            <input
              class="layer-rename"
              value={props.name}
              autofocus
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.stopPropagation()}
              onBlur={() => setRenaming(false)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === "Escape") && e.currentTarget.blur()}
              onChange={(e) =>
                ed.store.edit((p) => {
                  const g = p.groups.find((x) => x.id === props.id);
                  if (g) g.name = e.currentTarget.value.trim() || g.name;
                })
              }
            />
          }
        >
          <span class="layer-name wide">{props.name}</span>
        </Show>
        <span class="layer-code">{props.members.length}</span>
        <span class="layer-live" classList={{ on: live() }} />
      </div>
      <Show when={open()}>
        <div class="group-children">
          <For each={props.members}>{(k) => <LayerRow k={k} />}</For>
        </div>
      </Show>
    </>
  );
}

function Layers() {
  const ed = useEditor();
  const keys = () => ed.store.profile().keys;
  /** Top-level rows in key order: a group appears where its first member is. */
  const rows = () => {
    const out: ({ kind: "key"; k: KeyDef } | { kind: "group"; id: string; name: string; members: KeyDef[] })[] = [];
    const seen = new Set<string>();
    const groups = ed.store.profile().groups;
    for (const k of keys()) {
      if (k.group && groups.some((g) => g.id === k.group)) {
        if (seen.has(k.group)) continue;
        seen.add(k.group);
        const g = groups.find((x) => x.id === k.group)!;
        out.push({ kind: "group", id: g.id, name: g.name, members: keys().filter((x) => x.group === g.id) });
      } else out.push({ kind: "key", k });
    }
    return out;
  };
  return (
    <Section
      title={`${t("keys")} · ${keys().length}`}
      actions={
        <IconButton title={t("addKey")} onClick={() => ed.setCapture({ mode: "add" })}>
          <Icon.plus />
        </IconButton>
      }
    >
      <div class="layers">
        <For each={rows()}>
          {(r) => (r.kind === "key" ? <LayerRow k={r.k} /> : <GroupRow id={r.id} name={r.name} members={r.members} />)}
        </For>
      </div>
      <Show when={keys().length === 0}>
        <button class="btn primary block" onClick={() => ed.setCapture({ mode: "add" })}>
          {t("addKey")}
        </button>
      </Show>
      <Show when={ed.store.profile().groups.length > 0}>
        <p class="hint">{t("groupHint")}</p>
      </Show>
    </Section>
  );
}

// ───────────────────────── assets ─────────────────────────

/** Shared beat so thumbnails animate in sync. */
const [beat, setBeat] = createSignal(0);
let beatUsers = 0;
let beatTimer: number | undefined;
function useBeat() {
  onMount(() => {
    if (beatUsers++ === 0) beatTimer = window.setInterval(() => setBeat((b) => b + 1), 650);
  });
  onCleanup(() => {
    if (--beatUsers === 0) clearInterval(beatTimer);
  });
  return beat;
}

function LayoutCard(props: { preset: LayoutPreset; style: KeyStyle; onPick: () => void }) {
  const keys = () => buildLayout(props.preset, props.style);
  const box = () => {
    const ks = keys();
    return { w: Math.max(...ks.map((k) => k.x + k.w)), h: Math.max(...ks.map((k) => k.y + k.h)) };
  };
  const scale = () => Math.min(92 / box().w, 44 / box().h, 0.55);
  const b = useBeat();
  return (
    <button class="asset" onClick={props.onPick} title={props.preset.hint[lang()]}>
      <div class="asset-thumb">
        <div
          class="mini-stage"
          style={{ width: `${box().w}px`, height: `${box().h}px`, transform: `scale(${scale()}) translate(-50%, -50%)` }}
        >
          <For each={keys()}>
            {(k, i) => (
              <KeyCap
                style={{ ...k.style, glow: 0, shadow: 0 }}
                label={k.label}
                down={b() % keys().length === i()}
                pos={{ left: k.x, top: k.y, width: k.w, height: k.h }}
              />
            )}
          </For>
        </div>
      </div>
      <span class="asset-name">{props.preset.name[lang()]}</span>
    </button>
  );
}

function ThemeCard(props: { theme: ThemePreset; active: boolean; onPick: () => void }) {
  const s = () => ({ ...themeStyle(props.theme), fontSize: 13, shadow: 0 });
  const b = useBeat();
  return (
    <button class="asset" classList={{ active: props.active }} onClick={props.onPick}>
      <div class="asset-thumb theme-thumb">
        <div
          class="theme-bar"
          style={{
            background: `linear-gradient(to top, ${s().rainColor}, ${s().rainColor2 || s().rainColor})`,
            opacity: s().rainOpacity,
            "border-radius": `${Math.min(s().rainRadius, 4)}px`,
          }}
        />
        <div class="theme-keys">
          <For each={["A", "S", "D"]}>
            {(l, i) => (
              <KeyCap style={s()} label={l} down={b() % 3 === i()} pos={{ left: i() * 30, top: 0, width: 26, height: 26 }} />
            )}
          </For>
        </div>
      </div>
      <span class="asset-name">{props.theme.name[lang()]}</span>
    </button>
  );
}

const LAYOUT_FIELDS = ["rain", "rainDir", "rainLength", "rainWidth", "showCount", "fontSize"] as const;

function Assets() {
  const ed = useEditor();
  const { store } = ed;
  const currentStyle = () => store.profile().keys[0]?.style ?? defaultStyle();

  const pickLayout = (preset: LayoutPreset) => {
    const style = structuredClone({ ...unwrap(currentStyle()) });
    store.edit((p) => {
      p.keys = buildLayout(preset, style);
      p.groups = [];
    });
    ed.setSelected(new Set<string>());
    ed.requestFit();
    ed.toast(`${preset.name[lang()]} — ${t("applied")}`, { undo: true });
  };

  const probe = () => {
    const sel = ed.selected();
    const ks = store.profile().keys;
    return (sel.size ? ks.find((k) => sel.has(k.uid)) : ks[0])?.style;
  };
  const isActive = (th: ThemePreset) => {
    const s = probe();
    const ts = themeStyle(th);
    return !!s && s.bg === ts.bg && s.bgOn === ts.bgOn && s.rainColor === ts.rainColor && s.border === ts.border;
  };
  const pickTheme = (th: ThemePreset) => {
    const base = themeStyle(th);
    const all = ed.selected().size === 0;
    ed.editTargets((k) => {
      const keep: Record<string, unknown> = {};
      for (const f of LAYOUT_FIELDS) keep[f] = k.style[f];
      Object.assign(k.style, base, keep);
    }, "theme");
    if (all && th.overlay) store.edit((p) => void Object.assign(p.overlay, th.overlay), "theme");
    ed.toast(`${th.name[lang()]} — ${t("applied")}`, { undo: true });
  };

  return (
    <>
      <Section title={t("layoutsTitle")}>
        <p class="hint">{t("layoutsDesc")}</p>
        <div class="assets">
          <For each={LAYOUTS}>{(p) => <LayoutCard preset={p} style={currentStyle()} onPick={() => pickLayout(p)} />}</For>
        </div>
      </Section>
      <Section title={t("themesTitle")}>
        <p class="hint">{ed.selected().size ? t("themesDescSel") : t("themesDescAll")}</p>
        <div class="assets">
          <For each={THEMES}>{(th) => <ThemeCard theme={th} active={isActive(th)} onPick={() => pickTheme(th)} />}</For>
        </div>
      </Section>
    </>
  );
}

function Welcome() {
  const { store } = useEditor();
  return (
    <Show when={!store.data.settings.onboarded}>
      <div class="tip">
        <div class="tip-head">
          <b>{t("welcomeTitle")}</b>
          <IconButton title={t("gotIt")} class="sm" onClick={() => store.setSettings("onboarded", true)}>
            <Icon.x />
          </IconButton>
        </div>
        <ol>
          <li>{t("welcome1")}</li>
          <li>{t("welcome2")}</li>
          <li>{t("welcome3")}</li>
        </ol>
      </div>
    </Show>
  );
}

export function LeftPanel() {
  const [tab, setTab] = createSignal<"layers" | "assets">("assets");
  return (
    <aside class="panel lp">
      <div class="lp-head">
        <span class="logo" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <ProfileMenu />
      </div>
      <nav class="ptabs">
        <button classList={{ on: tab() === "assets" }} onClick={() => setTab("assets")}>
          {t("tabAssets")}
        </button>
        <button classList={{ on: tab() === "layers" }} onClick={() => setTab("layers")}>
          {t("tabLayers")}
        </button>
      </nav>
      <div class="scroll">
        <Show when={tab() === "layers"} fallback={<Assets />}>
          <Layers />
        </Show>
      </div>
      <Welcome />
    </aside>
  );
}
