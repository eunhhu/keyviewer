<div align="center">

<img src="public/icon.png" width="88" alt="KeyViewer icon" />

# KeyViewer

**A keystroke overlay that looks as good as your plays.**<br />
Rain lanes, press effects and a Figma-style editor — a gorgeous key viewer in 30 seconds.

[![Latest release](https://img.shields.io/github/v/release/eunhhu/keyviewer?style=flat-square&color=0d99ff&label=release)](https://github.com/eunhhu/keyviewer/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/eunhhu/keyviewer/total?style=flat-square&color=14ae5c)](https://github.com/eunhhu/keyviewer/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/eunhhu/keyviewer/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/eunhhu/keyviewer/actions/workflows/ci.yml)
[![Platforms](https://img.shields.io/badge/Windows%20·%20macOS%20·%20Linux-2c2c2c?style=flat-square)](#download)
[![License: MIT](https://img.shields.io/badge/license-MIT-2c2c2c?style=flat-square)](LICENSE)

<img src="docs/assets/hero.gif" width="480" alt="KeyViewer overlay: seven keys with glowing rain bars streaming up while keys are held, and a KPS and total counter" />

**[Download](#download)** · **[Getting started](docs/getting-started.md)** · **[Docs](#documentation)** · **[Changelog](CHANGELOG.md)** · **[한국어](README.ko.md)**

</div>

---

## Why KeyViewer?

- **Beautiful in one click.** 9 layouts × 10 themes. Pick, show, lock — done.
- **Rain that tells the story.** Every press streams a bar, and long holds stretch it, so your hand movement stays readable on stream. Bars can be gradients, borders, glows or masks. Their colour can shift with distance, hold time or age.
- **Effects with punch.** Press motions (pop, bounce, squash…), rings, particles, flashes and sparks on press *and* release.
- **Edit like a designer.** A Figma-style canvas with smart guides, equal spacing, groups and **auto layout**. Copy, paste, Alt+drag to duplicate, and full undo.
- **Made for games.** On Windows it reads **Raw Input**, so keys keep registering even when another program's keyboard hook misbehaves. The overlay is transparent, always on top and click-through.
- **Light and native.** Built with [Tauri](https://tauri.app) and Rust, with a canvas renderer that only draws while something moves.
- **Updates itself.** Signed updates straight from GitHub Releases, one click.

## Download

| Platform | Get it |
| --- | --- |
| **Windows** 10 / 11 | [`…_x64-setup.exe`](https://github.com/eunhhu/keyviewer/releases/latest) (or `.msi`) |
| **macOS** Apple Silicon | [`…_aarch64.dmg`](https://github.com/eunhhu/keyviewer/releases/latest) |
| **macOS** Intel | [`…_x64.dmg`](https://github.com/eunhhu/keyviewer/releases/latest) |
| **Linux** | [`.AppImage` / `.deb` / `.rpm`](https://github.com/eunhhu/keyviewer/releases/latest) |

The first launch shows a one-time security prompt on Windows and macOS, because the builds aren't code-signed by a paid certificate yet. [Here's what to click.](docs/getting-started.md#install)

## 30-second setup

1. **Pick a layout and a theme** in the left panel.
2. Press **Show overlay** (top right). It opens in *move mode*, so drag it where you want it.
3. Press **🔒 Lock**. The overlay is now click-through. Go play.

Want more? Click any key on the canvas to restyle just that key, or **Style all keys** to change everything at once.

## A closer look

<table>
  <tr>
    <td width="50%"><img src="docs/assets/editor.png" alt="The editor: layout and theme presets on the left, a live preview with rain in the middle, overlay settings on the right" /></td>
    <td width="50%"><img src="docs/assets/rain.png" alt="Rain settings: direction, speed, length, gradient fill, colour by hold time, border and mask" /></td>
  </tr>
  <tr>
    <td><b>Live preview.</b> Press any key and the canvas reacts exactly like the overlay will.</td>
    <td><b>Rain studio.</b> Direction, speed, length, gradient, colour-by-hold, border, glow and fade masks.</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/auto-layout.png" alt="Seven keys in a group with auto layout: direction, gap and alignment controls in the right panel" /></td>
  </tr>
  <tr>
    <td colspan="2"><b>Groups & auto layout.</b> Press <kbd>Shift</kbd>+<kbd>A</kbd> to line keys up with an even gap, then drag a key to reorder it. The rest move out of the way.</td>
  </tr>
</table>

## Features

<details open>
<summary><b>Keys & input</b></summary>

- Add keys by **pressing them**, or by clicking **Left/Right/Middle click** for mouse buttons.
- Rebind any key in one click (**Change key**), and give it any label.
- Windows: Raw Input backend (keyboard + mouse buttons, numpad Enter, right Shift/Ctrl/Alt, Korean Hangul/Hanja keys). macOS & Linux: [rdev](https://github.com/Narsil/rdev).
- OS key-repeat is filtered out, so a held key is one press.
</details>

<details>
<summary><b>Keycaps</b></summary>

- Fill, border and text colours for idle and pressed states, with alpha.
- Roundness, border width, gloss, shadow and glow (custom glow colour).
- Four font styles, text size and weight, optional per-key press count.
- Press motions: shrink, sink, pop, bounce and squash, with adjustable press speed and release trail.
</details>

<details>
<summary><b>Effects</b></summary>

- Press effect and release effect: ring, particles, flash or spark, in any colour.
- Drawn on a canvas layer above the keys. When nothing moves, nothing is redrawn.
</details>

<details>
<summary><b>Rain</b></summary>

- Four directions; speed, length, thickness (or auto) and gap from the key.
- Solid or gradient fill, opacity, glow and rounded ends.
- **Colour by**: distance travelled, hold time (with a "full at" time) or age.
- **Border** with its own colour and width.
- **Mask**: head and tail fades so bars appear and disappear smoothly.
</details>

<details>
<summary><b>Overlay</b></summary>

- Transparent, borderless, always on top, hidden from the taskbar.
- **Move mode** to drag it, **Locked** to make it click-through.
- Remembers its position (DPI-aware), with overall scale and an optional background panel (colour, border, padding, corners).
- KPS / total counter, above or below the keys.
</details>

<details>
<summary><b>Editor</b></summary>

- Figma UI3-style canvas: zoom, pan, marquee selection and scrubbable number fields.
- Smart snapping: edges, centres, equal gaps and matching sizes, with on-canvas guides. Grid fallback.
- Align, distribute and match size.
- Groups (<kbd>Ctrl</kbd>+<kbd>G</kbd>) and auto layout (<kbd>Shift</kbd>+<kbd>A</kbd>).
- Copy, cut, paste, duplicate, Alt+drag to duplicate, arrow-key nudging and 120-step undo/redo.
- Multiple profiles; import and export as JSON; Korean and English UI.
</details>

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Undo / redo | <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> (or <kbd>Ctrl</kbd>+<kbd>Y</kbd>) |
| Copy / cut / paste | <kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>X</kbd> / <kbd>Ctrl</kbd>+<kbd>V</kbd> |
| Duplicate | <kbd>Ctrl</kbd>+<kbd>D</kbd>, or <kbd>Alt</kbd>+drag |
| Group / ungroup | <kbd>Ctrl</kbd>+<kbd>G</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>G</kbd> |
| Auto layout | <kbd>Shift</kbd>+<kbd>A</kbd> |
| Select all / deselect | <kbd>Ctrl</kbd>+<kbd>A</kbd> / <kbd>Esc</kbd> |
| Delete | <kbd>Delete</kbd> or <kbd>Backspace</kbd> |
| Nudge | Arrow keys (<kbd>Shift</kbd> = 10 px) |
| Skip snapping while dragging | hold <kbd>Ctrl</kbd> |
| Pan / zoom | <kbd>Space</kbd>+drag, scroll / <kbd>Ctrl</kbd>+scroll |

On macOS use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd> and <kbd>⌥</kbd> instead of <kbd>Alt</kbd>.

## Documentation

- [Getting started](docs/getting-started.md): install, first launch, permissions, updates
- [The editor](docs/editor.md): canvas, selection, snapping, groups, auto layout
- [Styling](docs/styling.md): themes, keycaps, motion, effects, rain
- [The overlay](docs/overlay.md): move/lock, position, counter, streaming with OBS
- [Profiles](docs/profiles.md): profiles, import/export, upgrading from 1.x
- [Development](docs/development.md): architecture, building, releasing

## FAQ

**Is this a keylogger?**
No. KeyViewer only tracks which keys are down right now and how many times each was pressed during this session. It never records what you type and never sends input anywhere. The only network request is the update check to GitHub Releases.

**Does it work with fullscreen games?**
Yes, with *borderless* / *windowed fullscreen*. Exclusive fullscreen takes over the screen, so no overlay can draw on top of it.

**Will anti-cheat flag it?**
KeyViewer doesn't touch the game: no injection and no memory reading. On Windows it reads keys through Raw Input, the same documented API games use themselves. Still, every anti-cheat has its own rules. If in doubt, check with the game.

**Where are my settings?**
They're stored locally by the app. To back them up or share them, use **Import / Export** in the profile menu. Details are in [Profiles](docs/profiles.md).

## Build from source

You need [Bun](https://bun.sh), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

```bash
git clone https://github.com/eunhhu/keyviewer.git
cd keyviewer
bun install
bun tauri dev
```

`bun run dev` alone runs the editor in a browser, with DOM key events standing in for global input. That's handy for UI work. See [Development](docs/development.md) for the architecture and release process.

## Contributing

Bug reports, ideas, themes and pull requests are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

If KeyViewer makes your runs look better, a ⭐ helps other players find it.

## License

[MIT](LICENSE) © eunhhu
