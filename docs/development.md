# Development

KeyViewer is a [Tauri 2](https://tauri.app) app: a small Rust core for global input and windows, and a [SolidJS](https://www.solidjs.com) + TypeScript frontend for the editor and the overlay.

## Quick start

Requirements: [Bun](https://bun.sh), stable [Rust](https://rustup.rs), and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS. On Linux, also install `libevdev-dev libxdo-dev libx11-dev libxi-dev libxtst-dev libudev-dev`.

```bash
bun install
bun tauri dev      # full app with global input and the real overlay window
bun run dev        # editor only, in a browser at http://localhost:1420
bun run typecheck  # tsc --noEmit
bun tauri build    # release bundles for this OS
```

In the browser (`bun run dev`), DOM key and mouse events stand in for global input, and `#/overlay` renders the overlay page. That's enough for almost all UI and renderer work.

## Project layout

```
src-tauri/
  src/lib.rs          app setup, plugins, commands
  src/input.rs        global input: Raw Input (Windows) / rdev (macOS, Linux)
  src/overlay.rs      overlay window: open/close, bounds, click-through
  tauri.conf.json     app, bundle and updater config
src/
  App.tsx             picks Editor or Overlay from the URL hash
  lib/
    schema.ts         data model, defaults, sanitizers, v1 migration helpers
    store.ts          editor state, undo/redo, persistence, sync to the overlay
    persist.ts        localStorage, v1 → v2 migration
    input.ts          input engine: pressed state, counts, KPS, rain notes
    ipc.ts            Tauri commands/events, with browser fallbacks
    geometry.ts       overlay frame, rain lanes, effect margins
    snap.ts           smart snapping and guides
    autolayout.ts     auto layout reflow
    clip.ts           copy/paste/duplicate
    presets.ts        layouts and themes
    updater.ts        update check and install
    i18n.ts           English / Korean strings
  stage/
    Stage.tsx         keycaps, counter, canvas layers, shared by editor and overlay
    renderer.ts       canvas renderer for rain and press/release effects
  overlay/Overlay.tsx overlay window page: placement, move/lock chrome
  editor/             editor UI: canvas, left/right panels, controls
  styles/app.css      design tokens, stage and editor styles
```

## How it fits together

```
 OS input ──► input.rs ──(kv://input {code, down})──► input engine ──► Stage (editor canvas)
                                                         │
 editor store ──(kv://profile {profile, settings})──► overlay window ──► Stage (overlay)
```

- **Input.** On Windows, `input.rs` registers for Raw Input (`WM_INPUT`, `RIDEV_INPUTSINK`) on its own hidden window and re-registers periodically, because the webview runtime registers its own. On macOS and Linux it uses `rdev::listen`. A dispatcher thread turns raw events into `down`/`up` transitions, dropping OS auto-repeat, and emits `kv://input` to every window.
- **One renderer, two windows.** The editor canvas and the overlay both render `<Stage>`. Keycaps are DOM elements styled with CSS variables. Rain and effects are drawn on two canvases behind and in front of them. The render loop only runs while something is animating.
- **State.** The editor owns the data (`store.ts`). Every edit is saved to localStorage (debounced) and broadcast to the overlay as `kv://profile`. Auto layout is applied inside each edit, so the overlay always receives final positions.
- **Overlay placement.** The saved anchor is the screen position, in physical pixels, of the layout's origin. When the frame grows (more keys, longer rain), the window moves so the keys stay put.

## Data model

`schema.ts` is the source of truth. Profiles are versioned (`version: 2`), and everything loaded from disk or imported goes through `sanitize*`, so bad or old data can never crash the app. When you add a field:

1. add it to the interface and the default;
2. sanitize it, with clamps for numbers and allow-lists for enums;
3. if it changes behaviour for existing users, think about migration.

## Releasing

Releases are fully automated by [`.github/workflows/release.yml`](../.github/workflows/release.yml).

1. Bump the version in **all three** files: `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`. Then run `cargo check` so `Cargo.lock` follows.
2. Add a `## [x.y.z] - YYYY-MM-DD` section to `CHANGELOG.md`. It becomes the release notes.
3. Commit, push to `main`, then tag and push the tag:
   ```bash
   git tag v2.1.0
   git push origin v2.1.0
   ```
4. The workflow then:
   1. creates a **draft** release;
   2. builds Windows, macOS (Apple Silicon and Intel) and Linux in parallel and uploads installers, update bundles and their signatures, plus `latest.json`;
   3. **publishes** the release only if every build succeeded.

Apps then find the update through `releases/latest/download/latest.json`.

If a build fails, fix it, move the tag and push again, or run the workflow manually with the tag (*Actions → Release → Run workflow*). It reuses the existing draft.

### Update signing

Update bundles are signed with a minisign key. The **public** key is in `tauri.conf.json` (`plugins.updater.pubkey`). The **private** key and its password live only in the repository secrets:

| Secret | Contents |
| --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | the private key file's contents |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | its password |

Keep an offline backup of the private key. If it's lost, existing installs can't verify new updates. You'd have to ship a new public key, and users would have to reinstall by hand once.

To build signed bundles locally:

```bash
TAURI_SIGNING_PRIVATE_KEY=~/.tauri/keyviewer.key \
TAURI_SIGNING_PRIVATE_KEY_PASSWORD="$(cat ~/.tauri/keyviewer.key.password)" \
bun tauri build
```

## CI

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push and pull request. On Windows, macOS and Linux it typechecks, builds the frontend and compiles the app.
