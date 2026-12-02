# Profiles

A profile is a complete key viewer: keys, groups, styles and overlay settings. Keep one per game, or one per mood.

## The profile menu

Click the profile name at the top left to open the menu:

- **Switch** to another profile. The overlay follows instantly.
- **New profile** starts from the default 4-key layout.
- **Rename** the profile. Double-clicking the name works too.
- **Duplicate profile** to experiment without losing the original.
- **Import / Export** copies a profile as text, or adds one from text.
- **Language** switches between English and 한국어.
- **Check for updates** also shows the version you're running.
- **Delete profile** (only when you have more than one) asks for a second click to confirm.

Undo history is kept per profile and starts fresh when you switch.

## Import and export

**Import / Export** shows the current profile as JSON:

```json
{
  "keyviewer": 2,
  "profile": {
    "name": "Aurora 7K",
    "keys": [ { "code": "KeyS", "label": "S", "x": 0, "y": 0, "w": 52, "h": 64, "style": { "…": "…" } } ],
    "groups": [],
    "overlay": { "scale": 1, "counter": "both", "…": "…" }
  }
}
```

- **Copy** puts it on the clipboard. Paste it anywhere to back up or share your setup.
- To use someone else's, paste their text into the box and press **Import**. It's added as a **new** profile, so nothing you have is overwritten.
- Imported data is checked and cleaned. Unknown fields are dropped, and missing ones get defaults, so profiles from older or newer versions still load.

Key codes follow the names KeyViewer's input backends use: `KeyA`, `Num1`, `Space`, `ShiftLeft`, `ControlRight`, `Return`, `KpReturn`, `MouseLeft` and so on. The simplest way to get them right is to add keys in the editor and export.

## Where data lives

Profiles and settings are saved locally in KeyViewer's own WebView storage, under the app identifier `com.eunhhu.keyviewer`. Nothing is uploaded. Use **Import / Export** for backups, and to move setups between computers.

## Upgrading from 1.x

On the first launch of 2.x, KeyViewer looks for your 1.x data and converts it into a profile:

- every key, with its position, size, label and colours;
- rain speed, converted from 1.x's px/ms to px/s;
- the overlay position, and whether it was click-through.

The 1.x data is read, never deleted, so you can go back to 1.x if you need to. If there's nothing to migrate, you start with the default layout.
