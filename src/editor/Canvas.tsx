import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount } from "solid-js";
import { computeFit, type Rect } from "../lib/geometry";
import { edgeLines, guidesFor, snapMove, snapValue, union, type Guide } from "../lib/snap";
import { pasteClip, takeClip } from "../lib/clip";
import { t } from "../lib/i18n";
import type { KeyDef } from "../lib/schema";
import { Stage } from "../stage/Stage";
import { Icon, IconButton } from "./controls";
import { useEditor } from "./context";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ZMIN = 0.25;
const ZMAX = 4;

export function Canvas(props: { onAddMouse: (code: string) => void }) {
  const ed = useEditor();
  const { store } = ed;
  let vp!: HTMLDivElement;

  const [zoom, setZoom] = createSignal(1);
  const [pan, setPan] = createSignal({ x: 0, y: 0 });
  const [marquee, setMarquee] = createSignal<Rect | null>(null);
  const [guides, setGuides] = createSignal<Guide[]>([]);
  const [panning, setPanning] = createSignal(false);
  const [spaceHeld, setSpaceHeld] = createSignal(false);
  const [tool, setTool] = createSignal<"move" | "hand">("move");
  const handMode = () => spaceHeld() || tool() === "hand";
  const [dpr, setDpr] = createSignal(window.devicePixelRatio || 1);

  const profile = () => store.profile();
  const keys = () => profile().keys;
  const fit = createMemo(() => computeFit(profile()), undefined, {
    equals: (a, b) => a.w === b.w && a.h === b.h && a.ox === b.ox && a.oy === b.oy,
  });
  const snap = () => store.data.settings.snap;
  const grid = () => store.data.settings.grid;

  const fitView = () => {
    if (!vp) return;
    const r = vp.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const f = fit();
    const z = clamp(Math.min((r.width - 140) / f.w, (r.height - 170) / f.h), ZMIN, 2);
    setZoom(z);
    setPan({ x: r.width / 2 - (-f.ox + f.w / 2) * z, y: r.height / 2 - (-f.oy + f.h / 2) * z + 10 });
  };

  onMount(() => {
    // Fit once the viewport has a real size; afterwards only on explicit requests.
    const once = new ResizeObserver(() => {
      const r = vp.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        fitView();
        once.disconnect();
      }
    });
    once.observe(vp);
    const onDpr = () => setDpr(window.devicePixelRatio || 1);
    window.addEventListener("resize", onDpr);

    const kd = (e: KeyboardEvent) => {
      if (e.code === "Space" && !(e.target instanceof Element && e.target.closest("input, textarea")) && !ed.capture()) {
        setSpaceHeld(true);
        e.preventDefault();
      }
    };
    const ku = (e: KeyboardEvent) => e.code === "Space" && setSpaceHeld(false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    onCleanup(() => {
      window.removeEventListener("resize", onDpr);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    });
  });

  createEffect(on(ed.fitSignal, () => requestAnimationFrame(fitView), { defer: true }));
  createEffect(on(() => store.data.activeId, () => requestAnimationFrame(fitView), { defer: true }));

  const toWorld = (cx: number, cy: number) => {
    const r = vp.getBoundingClientRect();
    return { x: (cx - r.left - pan().x) / zoom(), y: (cy - r.top - pan().y) / zoom() };
  };

  const snapV = (v: number, alt: boolean) => (snap() && !alt ? Math.round(v / grid()) * grid() : Math.round(v));

  const track = (move: (e: PointerEvent) => void, up?: (e: PointerEvent) => void) => {
    const mv = (e: PointerEvent) => move(e);
    const u = (e: PointerEvent) => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", u);
      window.removeEventListener("pointercancel", u);
      up?.(e);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", u);
    window.addEventListener("pointercancel", u);
  };

  const startPan = (e: PointerEvent) => {
    const p0 = pan();
    const sx = e.clientX;
    const sy = e.clientY;
    setPanning(true);
    track(
      (ev) => setPan({ x: p0.x + ev.clientX - sx, y: p0.y + ev.clientY - sy }),
      () => setPanning(false)
    );
  };

  /** Keys a click on `k` should select: its whole group, unless that group was entered (double-click). */
  const clickTargets = (k: KeyDef) =>
    k.group && ed.enteredGroup() !== k.group ? keys().filter((x) => x.group === k.group).map((x) => x.uid) : [k.uid];

  const onKeyDown = (k: KeyDef, e: PointerEvent) => {
    if (e.button === 1 || handMode()) return startPan(e);
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (k.group !== ed.enteredGroup()) ed.setEnteredGroup(null);
    const unit = clickTargets(k);
    const sel = new Set(ed.selected());
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    const has = unit.every((u) => sel.has(u));
    let narrowOnClick = false;
    if (additive) {
      if (has) {
        unit.forEach((u) => sel.delete(u));
        ed.setSelected(sel);
        return;
      }
      unit.forEach((u) => sel.add(u));
      ed.setSelected(sel);
    } else if (!has) {
      ed.setSelected(new Set(unit));
    } else if (sel.size > unit.length) {
      narrowOnClick = true;
    }

    const start = toWorld(e.clientX, e.clientY);
    let moving: ReadonlySet<string> = new Set(ed.selected());
    let origin = new Map<string, { x: number; y: number }>();
    let others: Rect[] = [];
    let box0: Rect = { x: 0, y: 0, w: 0, h: 0 };
    let held = false;

    /** Snapshot positions of what is about to move; pin keys dragged inside auto-layout groups. */
    const prepare = () => {
      const p = profile();
      const movingKeys = p.keys.filter((x) => moving.has(x.uid));
      origin = new Map(movingKeys.map((x) => [x.uid, { x: x.x, y: x.y }]));
      box0 = union(movingKeys.map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h })));
      const uids = new Set<string>();
      const anchors = new Map<string, { x: number; y: number }>();
      for (const g of p.groups) {
        if (!g.layout) continue;
        const members = p.keys.filter((k) => k.group === g.id);
        const mv = members.filter((k) => moving.has(k.uid));
        if (!mv.length || mv.length === members.length) continue;
        mv.forEach((k) => uids.add(k.uid));
        anchors.set(g.id, { x: Math.min(...members.map((k) => k.x)), y: Math.min(...members.map((k) => k.y)) });
      }
      held = uids.size > 0;
      store.setLayoutHold(held ? { uids, anchors } : null);
      // siblings in an auto-layout group shuffle around; don't snap to them
      const shuffling = new Set(p.keys.filter((k) => k.group && anchors.has(k.group)).map((k) => k.uid));
      others = p.keys
        .filter((x) => !moving.has(x.uid) && !shuffling.has(x.uid))
        .map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h }));
    };
    prepare();

    let moved = false;
    track(
      (ev) => {
        const w = toWorld(ev.clientX, ev.clientY);
        const dx0 = w.x - start.x;
        const dy0 = w.y - start.y;
        if (!moved) {
          if (Math.hypot(dx0, dy0) * zoom() < 3) return;
          moved = true;
          if (e.altKey || ev.altKey) {
            // Alt-drag: leave the originals, drag copies (one undo step with the move)
            const clip = takeClip(profile(), moving);
            let fresh: string[] = [];
            store.setLayoutHold("off");
            store.edit((p) => {
              fresh = pasteClip(p, clip, 0, 0);
            }, "drag");
            moving = new Set(fresh);
            ed.setSelected(moving);
            prepare();
          }
        }
        let dx = Math.round(dx0);
        let dy = Math.round(dy0);
        const snapping = snap() && !(ev.ctrlKey || ev.metaKey);
        if (snapping) {
          const m = { ...box0, x: box0.x + dx0, y: box0.y + dy0 };
          const sm = snapMove(m, others, 6 / zoom());
          dx = sm.dx !== null ? Math.round(dx0 + sm.dx) : snapV(box0.x + dx0, false) - box0.x;
          dy = sm.dy !== null ? Math.round(dy0 + sm.dy) : snapV(box0.y + dy0, false) - box0.y;
          setGuides(guidesFor({ ...box0, x: box0.x + dx, y: box0.y + dy }, others));
        } else setGuides([]);
        store.edit((p) => {
          for (const kk of p.keys) {
            const o = origin.get(kk.uid);
            if (o) {
              kk.x = o.x + dx;
              kk.y = o.y + dy;
            }
          }
        }, "drag");
      },
      () => {
        setGuides([]);
        store.setLayoutHold(null);
        // dropped inside an auto-layout group: settle into the slot (same undo step)
        if (moved && held) store.edit(() => {}, "drag");
        if (!moved && narrowOnClick) ed.setSelected(new Set(unit));
      }
    );
  };

  const onKeyDblClick = (k: KeyDef, e: MouseEvent) => {
    e.stopPropagation();
    if (!k.group) return;
    ed.setEnteredGroup(k.group);
    ed.setSelected(new Set([k.uid]));
  };

  /** sx/sy: -1 = left/top edge, 1 = right/bottom edge */
  const onResizeDown = (k: KeyDef, e: PointerEvent, sx: number, sy: number) => {
    e.stopPropagation();
    e.preventDefault();
    const start = toWorld(e.clientX, e.clientY);
    const o = { x: k.x, y: k.y, w: k.w, h: k.h };
    const uid = k.uid;
    const others: Rect[] = keys()
      .filter((x) => x.uid !== uid)
      .map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h }));
    const xs = edgeLines(others, "x");
    const ys = edgeLines(others, "y");
    const widths = others.map((r) => r.w);
    const heights = others.map((r) => r.h);
    track(
      (ev) => {
        const w = toWorld(ev.clientX, ev.clientY);
        const th = 6 / zoom();
        const snapping = snap() && !(ev.ctrlKey || ev.metaKey);
        let nw = o.w + sx * (w.x - start.x);
        let nh = o.h + sy * (w.y - start.y);
        if (snapping) {
          // moving edge → other edges/centres, else size → other sizes, else grid
          const edgeX = sx > 0 ? o.x + nw : o.x + o.w - nw;
          const ex = snapValue(edgeX, xs, th);
          const sw = snapValue(nw, widths, th);
          nw = ex !== null ? (sx > 0 ? ex - o.x : o.x + o.w - ex) : sw ?? snapV(nw, false);
          const edgeY = sy > 0 ? o.y + nh : o.y + o.h - nh;
          const ey = snapValue(edgeY, ys, th);
          const sh = snapValue(nh, heights, th);
          nh = ey !== null ? (sy > 0 ? ey - o.y : o.y + o.h - ey) : sh ?? snapV(nh, false);
        }
        nw = Math.max(16, Math.round(nw));
        nh = Math.max(16, Math.round(nh));
        if (ev.shiftKey) nw = nh = Math.max(nw, nh);
        const r = { x: sx < 0 ? o.x + o.w - nw : o.x, y: sy < 0 ? o.y + o.h - nh : o.y, w: nw, h: nh };
        setGuides(snapping ? guidesFor(r, others).filter((g) => !g.gap) : []);
        store.edit((p) => {
          const kk = p.keys.find((x) => x.uid === uid);
          if (!kk) return;
          Object.assign(kk, r);
        }, "resize");
      },
      () => setGuides([])
    );
  };

  const onBgDown = (e: PointerEvent) => {
    if (e.button === 1 || handMode() || e.button === 2) return startPan(e);
    if (e.button !== 0) return;
    ed.setEnteredGroup(null);
    const base = e.shiftKey || e.ctrlKey || e.metaKey ? new Set(ed.selected()) : new Set<string>();
    ed.setSelected(base);
    const s = toWorld(e.clientX, e.clientY);
    track(
      (ev) => {
        const w = toWorld(ev.clientX, ev.clientY);
        const r = { x: Math.min(s.x, w.x), y: Math.min(s.y, w.y), w: Math.abs(w.x - s.x), h: Math.abs(w.y - s.y) };
        setMarquee(r);
        const hit = new Set(base);
        for (const k of keys()) {
          if (k.x < r.x + r.w && k.x + k.w > r.x && k.y < r.y + r.h && k.y + k.h > r.y) clickTargets(k).forEach((u) => hit.add(u));
        }
        ed.setSelected(hit);
      },
      () => setMarquee(null)
    );
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const r = vp.getBoundingClientRect();
      const cx = e.clientX - r.left;
      const cy = e.clientY - r.top;
      zoomAt(zoom() * Math.exp(-e.deltaY * 0.01), cx, cy);
    } else {
      setPan((p) => ({ x: p.x - (e.shiftKey ? e.deltaY : e.deltaX), y: p.y - (e.shiftKey ? 0 : e.deltaY) }));
    }
  };

  const zoomAt = (nz: number, cx: number, cy: number) => {
    const z = zoom();
    const z2 = clamp(nz, ZMIN, ZMAX);
    setPan((p) => ({ x: cx - (cx - p.x) * (z2 / z), y: cy - (cy - p.y) * (z2 / z) }));
    setZoom(z2);
  };
  const zoomCenter = (factor: number) => {
    const r = vp.getBoundingClientRect();
    zoomAt(zoom() * factor, r.width / 2, r.height / 2);
  };

  // ── align / distribute ──
  const selKeys = () => keys().filter((k) => ed.selected().has(k.uid));
  const align = (mode: "l" | "ch" | "r" | "t" | "cv" | "b" | "dh" | "dv" | "size") => {
    const ks = selKeys();
    if (ks.length < 2) return;
    const x0 = Math.min(...ks.map((k) => k.x));
    const x1 = Math.max(...ks.map((k) => k.x + k.w));
    const y0 = Math.min(...ks.map((k) => k.y));
    const y1 = Math.max(...ks.map((k) => k.y + k.h));
    const sel = ed.selected();
    const sortedX = [...ks].sort((a, b) => a.x - b.x);
    const sortedY = [...ks].sort((a, b) => a.y - b.y);
    const gapX = (x1 - x0 - ks.reduce((s, k) => s + k.w, 0)) / (ks.length - 1);
    const gapY = (y1 - y0 - ks.reduce((s, k) => s + k.h, 0)) / (ks.length - 1);
    const ref = ks[0];
    store.edit((p) => {
      let cx = x0;
      let cy = y0;
      const posX = new Map<string, number>();
      const posY = new Map<string, number>();
      for (const k of sortedX) {
        posX.set(k.uid, Math.round(cx));
        cx += k.w + gapX;
      }
      for (const k of sortedY) {
        posY.set(k.uid, Math.round(cy));
        cy += k.h + gapY;
      }
      for (const k of p.keys) {
        if (!sel.has(k.uid)) continue;
        if (mode === "l") k.x = x0;
        if (mode === "r") k.x = x1 - k.w;
        if (mode === "ch") k.x = Math.round((x0 + x1) / 2 - k.w / 2);
        if (mode === "t") k.y = y0;
        if (mode === "b") k.y = y1 - k.h;
        if (mode === "cv") k.y = Math.round((y0 + y1) / 2 - k.h / 2);
        if (mode === "dh") k.x = posX.get(k.uid)!;
        if (mode === "dv") k.y = posY.get(k.uid)!;
        if (mode === "size") {
          k.w = ref.w;
          k.h = ref.h;
        }
      }
    });
  };

  const single = () => ed.selected().size === 1;
  const adding = () => ed.capture()?.mode === "add";

  const corners: [number, number, string][] = [
    [-1, -1, "nw"],
    [1, -1, "ne"],
    [-1, 1, "sw"],
    [1, 1, "se"],
  ];

  return (
    <main class="canvas">
      <div
        ref={vp}
        class="viewport"
        classList={{ panning: panning(), "hand-mode": handMode() }}
        style={{ "--z": zoom() }}
        onPointerDown={onBgDown}
        onWheel={onWheel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div class="world" style={{ transform: `translate(${pan().x}px, ${pan().y}px) scale(${zoom()})` }}>
          <div
            class="stage-frame"
            style={{ left: `${-fit().ox}px`, top: `${-fit().oy}px`, width: `${fit().w}px`, height: `${fit().h}px` }}
          >
            <span class="frame-label">
              {t("frameName")} <em>{Math.round(fit().w * profile().overlay.scale)} × {Math.round(fit().h * profile().overlay.scale)}</em>
            </span>
          </div>
          <Stage
            keys={keys()}
            overlay={profile().overlay}
            engine={ed.engine}
            fit={fit()}
            resolution={Math.min(4, dpr() * zoom())}
            style={{ position: "absolute", left: `${-fit().ox}px`, top: `${-fit().oy}px` }}
          />
          <For each={keys()}>
            {(k) => (
              <div
                class="hit"
                classList={{ selected: ed.selected().has(k.uid) }}
                style={{ left: `${k.x}px`, top: `${k.y}px`, width: `${k.w}px`, height: `${k.h}px` }}
                onPointerDown={(e) => onKeyDown(k, e)}
                onDblClick={(e) => onKeyDblClick(k, e)}
              >
                <Show when={single() && ed.selected().has(k.uid)}>
                  <For each={corners}>
                    {([sx, sy, c]) => <div class={`handle ${c}`} onPointerDown={(e) => onResizeDown(k, e, sx, sy)} />}
                  </For>
                  <div class="size-pill">
                    {k.w} × {k.h}
                  </div>
                </Show>
              </div>
            )}
          </For>
          <For each={store.profile().groups}>
            {(g) => {
              const members = () => keys().filter((k) => k.group === g.id);
              const box = () => union(members().map((k) => ({ x: k.x, y: k.y, w: k.w, h: k.h })));
              const active = () => members().length > 0 && members().some((k) => ed.selected().has(k.uid));
              return (
                <Show when={active() || ed.enteredGroup() === g.id}>
                  <div
                    class="group-box"
                    classList={{ entered: ed.enteredGroup() === g.id }}
                    style={{ left: `${box().x}px`, top: `${box().y}px`, width: `${box().w}px`, height: `${box().h}px` }}
                  >
                    <span class="group-label">{g.name}</span>
                  </div>
                </Show>
              );
            }}
          </For>
          <For each={guides()}>
            {(g) => (
              <div
                class="guide"
                classList={{ gap: !!g.gap }}
                style={
                  g.axis === "x"
                    ? g.gap
                      ? { left: `${g.from}px`, top: `${g.pos}px`, width: `${g.to - g.from}px`, height: "0px" }
                      : { left: `${g.pos}px`, top: `${g.from}px`, width: "0px", height: `${g.to - g.from}px` }
                    : g.gap
                      ? { left: `${g.pos}px`, top: `${g.from}px`, width: "0px", height: `${g.to - g.from}px` }
                      : { left: `${g.from}px`, top: `${g.pos}px`, width: `${g.to - g.from}px`, height: "0px" }
                }
              >
                <Show when={g.gap}>
                  <span class="guide-gap">{Math.round(g.gap!)}</span>
                </Show>
              </div>
            )}
          </For>
          <Show when={marquee()}>
            {(m) => (
              <div class="marquee" style={{ left: `${m().x}px`, top: `${m().y}px`, width: `${m().w}px`, height: `${m().h}px` }} />
            )}
          </Show>
        </div>

        <Show when={keys().length === 0 && !adding()}>
          <div class="empty">
            <b>{t("emptyTitle")}</b>
            <span>{t("emptyDesc")}</span>
            <button class="btn primary" onPointerDown={(e) => e.stopPropagation()} onClick={() => ed.setCapture({ mode: "add" })}>
              {t("addKey")}
            </button>
          </div>
        </Show>

        <Show when={adding()}>
          <div class="capture" onPointerDown={(e) => e.stopPropagation()}>
            <span class="capture-dot" />
            <div class="capture-text">
              <b>{t("addKeyHint")}</b>
              <span>{t("addKeySub")}</span>
            </div>
            <div class="capture-mouse">
              <button class="btn sm" onClick={() => props.onAddMouse("MouseLeft")}>＋ {t("mouseLeft")}</button>
              <button class="btn sm" onClick={() => props.onAddMouse("MouseRight")}>＋ {t("mouseRight")}</button>
              <button class="btn sm" onClick={() => props.onAddMouse("MouseMiddle")}>＋ {t("mouseMiddle")}</button>
            </div>
            <button class="btn primary sm" onClick={() => ed.setCapture(null)}>
              {t("done")}
            </button>
          </div>
        </Show>

        <div class="canvas-hint">{ed.selected().size ? t("editHint") : t("canvasHint")}</div>
      </div>

      <div class="toolbar" onPointerDown={(e) => e.stopPropagation()}>
        <IconButton title={t("toolMove")} active={tool() === "move" && !adding()} onClick={() => setTool("move")}>
          <Icon.move />
        </IconButton>
        <IconButton title={t("toolHand")} active={tool() === "hand"} onClick={() => setTool("hand")}>
          <Icon.hand />
        </IconButton>
        <IconButton title={t("addKey")} active={adding()} onClick={() => ed.setCapture(adding() ? null : { mode: "add" })}>
          <Icon.keyAdd />
        </IconButton>
        <span class="tb-sep" />
        <IconButton title={t("snap")} active={snap()} onClick={() => store.setSettings("snap", !snap())}>
          <Icon.magnet />
        </IconButton>
        <IconButton title={`${t("undo")} (Ctrl+Z)`} disabled={!store.canUndo()} onClick={store.undo}>
          <Icon.undo />
        </IconButton>
        <IconButton title={`${t("redo")} (Ctrl+Shift+Z)`} disabled={!store.canRedo()} onClick={store.redo}>
          <Icon.redo />
        </IconButton>
        <Show when={ed.selected().size >= 2}>
          <span class="tb-sep" />
          <IconButton title={t("alignLeft")} onClick={() => align("l")}><Icon.alignLeft /></IconButton>
          <IconButton title={t("alignCenterH")} onClick={() => align("ch")}><Icon.alignCenterH /></IconButton>
          <IconButton title={t("alignRight")} onClick={() => align("r")}><Icon.alignRight /></IconButton>
          <IconButton title={t("alignTop")} onClick={() => align("t")}><Icon.alignTop /></IconButton>
          <IconButton title={t("alignMiddle")} onClick={() => align("cv")}><Icon.alignMiddle /></IconButton>
          <IconButton title={t("alignBottom")} onClick={() => align("b")}><Icon.alignBottom /></IconButton>
          <Show when={ed.selected().size >= 3}>
            <IconButton title={t("distributeH")} onClick={() => align("dh")}><Icon.distH /></IconButton>
            <IconButton title={t("distributeV")} onClick={() => align("dv")}><Icon.distV /></IconButton>
          </Show>
          <IconButton title={t("sameSize")} onClick={() => align("size")}><Icon.sameSize /></IconButton>
          <IconButton title={`${t("groupKeys")} (Ctrl+G)`} onClick={ed.groupSelected}><Icon.group /></IconButton>
        </Show>
        <span class="tb-sep" />
        <button class="zoom" title={t("zoomFit")} onClick={fitView}>
          {Math.round(zoom() * 100)}%
        </button>
        <IconButton title={t("zoomOut")} onClick={() => zoomCenter(1 / 1.2)}>
          <Icon.minus />
        </IconButton>
        <IconButton title={t("zoomIn")} onClick={() => zoomCenter(1.2)}>
          <Icon.plus />
        </IconButton>
      </div>
    </main>
  );
}
