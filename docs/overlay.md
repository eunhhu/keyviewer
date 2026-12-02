# The overlay

The overlay is the window that sits on top of your game. It shows exactly what the editor canvas shows: the same keys, effects and rain.

## Show and hide

Press **Show overlay** at the top right of the editor. Press it again (**Hide overlay**) to close it. Closing the editor quits KeyViewer, overlay included.

The overlay window is transparent, has no border or title bar, stays **always on top** and doesn't appear in the taskbar.

## Move mode and Locked

The overlay is always in one of two modes:

| Mode | What it does | Switch |
| --- | --- | --- |
| **Move mode** | A blue outline appears. Drag the **⠿ Drag to move** handle to reposition the overlay. | the lock button next to **Show overlay** |
| **Locked** | Click-through: the mouse passes straight to the game underneath. Use this while playing. | **🔒 Lock** on the overlay, or the same lock button |

The very first time you show the overlay, it opens in move mode at the bottom centre of your main screen, ready to be dragged into place.

## Position, size and screens

- The overlay **remembers its position**. Hide it, show it again or restart KeyViewer, and it comes back in the same place.
- When the layout grows or shrinks (more keys, longer rain, bigger effects), the overlay resizes **around its keys**, so the keys themselves don't jump.
- Positions are stored in physical pixels together with the display scale, so they survive different DPI settings.
- **Overall size** (right panel, with nothing selected) scales everything.
- **Reset overlay position** (right panel → More) forgets the saved spot. The next time it opens, it appears at the bottom centre.

## Background panel and counter

With nothing selected, the right panel also has:

- **Background panel**: a plate behind the keys (colour, border, padding, corners). Useful for streams where a transparent overlay is hard to read.
- **Counter**: **KPS** (keys per second), **Total** presses, or **Both**, placed above or below the keys in any colour. **Reset counts** sets them back to zero.

## Games

- Use **borderless** or **windowed fullscreen**. Exclusive fullscreen takes over the display, and no overlay can appear on top of it.
- Keys are read globally, so the overlay works no matter which window is focused.
- Windows: KeyViewer reads keys through **Raw Input** on its own hidden window. It keeps working even if another program installs a keyboard hook and fails to pass events on, which used to make key viewers go silent in some games.

## Streaming and recording (OBS)

There are two ways to capture the overlay:

1. **Window Capture** of the window named **KeyViewer Overlay**. Depending on your OBS version and capture method, transparent parts may come out black. If they do, turn on **Background panel** with a solid colour and add a **Color Key** filter in OBS to remove it.
2. **Display Capture** with the overlay placed where you want it on screen. It's captured exactly as you see it.

Lock the overlay before you go live, so stray clicks reach the game rather than the overlay.

## Troubleshooting

**No keys show up.**
- macOS: allow KeyViewer under *Privacy & Security → Accessibility* (and *Input Monitoring*), then restart it. After an update you may need to toggle it off and on again.
- Linux: use an X11 session. Under Wayland, global input depends on the compositor.
- Windows: if a game runs as administrator, Windows may hide its input from non-admin apps. Run KeyViewer as administrator too.

**The overlay is in the way of my mouse.**
It's in move mode. Press **🔒 Lock**.

**The overlay disappeared.**
Press **Reset overlay position**, then **Show overlay**. It appears at the bottom centre of the main screen.
