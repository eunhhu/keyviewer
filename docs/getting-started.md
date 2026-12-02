# Getting started

This page covers installing KeyViewer, the one-time prompts on first launch, and how updates work.

## Install

Download the file for your system from the [latest release](https://github.com/eunhhu/keyviewer/releases/latest).

### Windows 10 / 11

1. Run `keyviewer_<version>_x64-setup.exe`. The `.msi` works too, if you prefer it.
2. If **Windows protected your PC** appears, click **More info → Run anyway**.
   The installer isn't signed with a paid code-signing certificate yet, so SmartScreen doesn't recognise it.
3. KeyViewer starts from the Start menu like any other app.

Windows 10 needs the Microsoft Edge **WebView2** runtime. The installer downloads it if it's missing. Windows 11 already has it.

### macOS (Apple Silicon and Intel)

1. Open the `.dmg` that matches your Mac (`aarch64` for Apple Silicon, `x64` for Intel) and drag **keyviewer** into **Applications**.
2. On first launch macOS says it can't verify the developer. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**.
3. To see your keys, KeyViewer needs permission to observe input. When asked, allow it under
   **System Settings → Privacy & Security → Accessibility** (and **Input Monitoring**, if KeyViewer is listed there).
   Then quit and reopen KeyViewer.

> The macOS builds are ad-hoc signed, not notarised. macOS may ask you to re-allow the permission after an update. If keys stop showing after an update, toggle KeyViewer off and on again in those settings.

### Linux

- **AppImage**: `chmod +x keyviewer_*.AppImage`, then run it. This is the format that can update itself.
- **Debian/Ubuntu**: `sudo apt install ./keyviewer_*_amd64.deb`
- **Fedora/openSUSE**: `sudo dnf install ./keyviewer-*.x86_64.rpm`

Global key capture uses X11. On Wayland, how much KeyViewer can see depends on your compositor, and many only expose keys to the focused app. If keys don't show, try an X11 session.

## First launch

The editor opens with a 4-key layout and a welcome card.

1. **Pick a layout** in the left panel's **Assets** tab: 2–8 keys, arrows, WASD + mouse or mouse only.
2. **Pick a theme** below it. Themes apply to every key, or only to the selected keys if you've selected some.
3. **Press keys.** The canvas preview reacts instantly, exactly like the overlay will.
4. Press **Show overlay** at the top right. The first time, it opens in **move mode** at the bottom centre of your screen. Drag it where you want it.
5. Press **🔒 Lock**, on the overlay or next to **Show overlay**. The overlay becomes click-through, so it never steals your clicks in game.

That's a complete setup. To fine-tune, see [The editor](editor.md) and [Styling](styling.md).

### Wrong keys?

- To **add** keys, press **Add keys** in the bottom toolbar, then press every key you want. Press **Esc** or **Done** to stop. Mouse buttons have their own buttons in that banner.
- To **change** a key, select it, then in **Design** press **Change key** and press the new key.

## Updates

KeyViewer 2 and later update themselves:

- A few seconds after start-up, KeyViewer quietly checks GitHub Releases.
- If there's a new version, a small **New version vX.Y.Z** card appears at the bottom left. Press **Update now**, and KeyViewer downloads it, installs it and restarts.
- To check by hand, open the profile menu (top left) and choose **Check for updates**. The menu also shows your current version.

Every update is signed. KeyViewer refuses any package whose signature doesn't match the key built into the app.

On Windows, updating runs the installer in passive mode: a small progress window, no questions. On Linux, only the AppImage can update itself. For `.deb`/`.rpm`, install the new package from the release page.

## Upgrading from 1.x

Install 2.x over your current version. Your 1.x layout, colours and overlay position are migrated automatically on first launch, and the old data is left untouched. See [Profiles → Upgrading from 1.x](profiles.md#upgrading-from-1x).

Version 1.x had no updater, so this one upgrade is manual. From here on it's one click.

## Uninstall

- **Windows**: *Settings → Apps → keyviewer → Uninstall*.
- **macOS**: drag **keyviewer** from Applications to the Trash.
- **Linux**: delete the AppImage, or remove the package with your package manager.
