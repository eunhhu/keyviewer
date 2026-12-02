# Changelog

All notable changes to KeyViewer are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-12-02

KeyViewer 2 is a ground-up rewrite: a new editor, a new renderer, reliable input on Windows and automatic updates.

### Highlights

- **Figma-style editor.** A canvas with a live preview, layers, smart snapping guides, groups and **auto layout**, copy/paste and Alt+drag duplication, and 120-step undo.
- **One-click looks.** 9 layouts (2–8 keys, arrows, WASD + mouse, mouse) and 10 themes.
- **Rain studio.** Gradients, glow, rounded ends, borders, head and tail fade masks, and colour that changes with distance, hold time or age.
- **Press and release effects.** Ring, particles, flash and spark, plus pop, bounce, squash, sink and shrink press motions.
- **Rock-solid input on Windows.** Keys are now read through Raw Input, so they keep registering even when another program's keyboard hook misbehaves. Before, keys could silently stop showing in some games.
- **Auto-update.** Signed updates from GitHub Releases, installed with one click.

### Added

- Add keys by pressing them, and rebind a key with one click. Mouse buttons are supported.
- Per-key styles: idle and pressed fill, border and text colours; roundness, border width, gloss, shadow, glow and glow colour; four font styles; press count.
- Rain direction (up, down, left, right), speed, length, thickness, gap, opacity and glow.
- Overlay background panel, overall scale, and a KPS / total counter above or below the keys.
- Groups (<kbd>Ctrl</kbd>+<kbd>G</kbd>) and auto layout (<kbd>Shift</kbd>+<kbd>A</kbd>) with direction, gap, alignment and drag-to-reorder.
- Copy, cut and paste (<kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>X</kbd>/<kbd>V</kbd>), duplicate (<kbd>Ctrl</kbd>+<kbd>D</kbd>) and <kbd>Alt</kbd>+drag. Hold <kbd>Ctrl</kbd> while dragging to skip snapping.
- X/Y fields move a whole selection or group.
- Multiple profiles with JSON import and export.
- English and Korean UI.
- Shortcuts work while a Korean IME is active.
- Update notice, and **Check for updates** in the profile menu.

### Changed

- The overlay is a separate, transparent, always-on-top window that is click-through when locked, and it remembers its position across DPI settings.
- When the layout grows, the overlay resizes around the keys instead of moving them.
- Closing the editor quits the app.
- Settings use a new versioned format. 1.x settings and the overlay position are migrated automatically on first launch, and the old data is kept.

## [1.0.2] - 2026-05-10

### Fixed

- App icon.

## [1.0.1] - 2026-05-10

### Fixed

- Linux builds (rdev Wayland/X11 features, udev dependencies).
- Releases are published directly instead of as drafts.

## [1.0.0] - 2026-05-10

First public release: key overlay with hold notes, per-key colours, multi-select, snapping and a click-through overlay window.

[2.0.0]: https://github.com/eunhhu/keyviewer/releases/tag/v2.0.0
[1.0.2]: https://github.com/eunhhu/keyviewer/releases/tag/app-v1.0.2
[1.0.1]: https://github.com/eunhhu/keyviewer/tree/v1.0.1
[1.0.0]: https://github.com/eunhhu/keyviewer/tree/v1.0.0
