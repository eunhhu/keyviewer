# The editor

KeyViewer's editor works like a small design tool. The canvas in the middle is a live preview of the overlay. The left panel holds presets and layers, and the right panel edits whatever is selected.

![The editor](assets/editor.png)

## Canvas

| Do this | How |
| --- | --- |
| Pan | Scroll, <kbd>Space</kbd>+drag, middle- or right-drag on empty space, or the **Hand** tool |
| Pan sideways | <kbd>Shift</kbd>+scroll |
| Zoom | <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+scroll, or **−** / **+** in the toolbar |

The dark frame labelled **Overlay W × H** is exactly the area the overlay window will cover, including room for rain and effects.

Press any key while the editor is focused, and the preview reacts just like the overlay.

## Selecting

- **Click** a key to select it. Its settings appear on the right.
- <kbd>Shift</kbd>- or <kbd>Ctrl</kbd>-click to add or remove keys from the selection.
- **Drag on empty canvas** to draw a selection box.
- <kbd>Ctrl</kbd>+<kbd>A</kbd> selects everything. <kbd>Esc</kbd> deselects.
- With nothing selected, the right panel shows overlay settings. **Style all keys** selects every key, so you can restyle them together.

The **Layers** tab on the left lists every key and group. Click a row to select it, and double-click a group to rename it.

## Moving and resizing

- **Drag** selected keys to move them. Arrow keys nudge by 1 px; add <kbd>Shift</kbd> for 10 px.
- Drag a **corner handle** to resize. Hold <kbd>Shift</kbd> to keep the key square.
- Type exact numbers in **Layout** on the right: **X**, **Y**, **W**, **H**, roundness and border width.
  With several keys selected, **X**/**Y** move the whole selection, keeping the keys' relative positions.
- Drag a number field's label left or right to scrub its value.

### Smart snapping

With **Snap** on (the magnet in the toolbar), dragged keys snap to:

- other keys' **edges and centres**, shown as red guide lines;
- **equal spacing**, so the gap to a neighbour matches a gap already used in the row or column (shown as pink gap markers with the distance);
- other keys' **sizes**, while resizing;
- the grid, when nothing else is close.

Hold <kbd>Ctrl</kbd> (<kbd>⌘</kbd>) while dragging to place freely, without snapping.

### Align and distribute

With two or more keys selected, the toolbar shows align left / centre / right, align top / middle / bottom, **distribute horizontally / vertically** and **match size**.

## Adding, changing and removing keys

- **Add keys** (toolbar): press every key you want to add, then press <kbd>Esc</kbd> or **Done**. Keys that are already on the layout are skipped. Mouse buttons are added with the buttons in the banner.
- **Change key** (right panel → Design): press the new key to rebind the selected key. You can also set its **Label** text.
- <kbd>Delete</kbd> / <kbd>Backspace</kbd> removes the selection.

## Duplicate, copy and paste

| | |
| --- | --- |
| <kbd>Ctrl</kbd>+<kbd>D</kbd> | Duplicate the selection, offset slightly |
| <kbd>Alt</kbd>+drag | Leave the originals in place and drag copies (one undo step) |
| <kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>V</kbd> | Copy and paste. Each paste lands a little further along. Works across profiles |
| <kbd>Ctrl</kbd>+<kbd>X</kbd> | Cut. The next paste puts the keys back where they were |

Copying a whole group pastes a new group, with its auto layout. Copying one key out of a group pastes it into that same group.

## Groups

Select two or more keys and press <kbd>Ctrl</kbd>+<kbd>G</kbd>, or **Group keys** in the right panel.

- Clicking any key in a group selects the **whole group**, so it moves as one.
- **Double-click** a key to *enter* the group and select just that key. <kbd>Esc</kbd> or clicking outside leaves it.
- Rename the group in the right panel or in **Layers**.
- <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>G</kbd> ungroups.

## Auto layout

Auto layout keeps a group in a tidy row or column, like Figma's.

![Auto layout](assets/auto-layout.png)

- Select keys and press <kbd>Shift</kbd>+<kbd>A</kbd>, or **Auto layout** in the right panel. Loose keys are grouped first. KeyViewer picks the direction and gap from how the keys are already arranged.
- In the **Auto layout** box:
  - **Direction**: row (→) or column (↓)
  - **Gap between keys**, in pixels
  - **Alignment** across the row or column: start, centre or end, which matters when keys have different sizes
- **Reorder** by double-clicking a key to enter the group and dragging it past its neighbours. The others slide out of the way, and the key drops into its slot when you let go.
- Resize a key, or add a key to the group, and the rest reflow automatically.
- Remove auto layout with **−** in the box. The keys stay where they are.

## Undo

<kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes and <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> (or <kbd>Ctrl</kbd>+<kbd>Y</kbd>) redoes, up to 120 steps per profile. Continuous edits like dragging or scrubbing a slider count as one step. Picking a layout or theme shows an **Undo** button right in the toast.

## All shortcuts

| Action | Shortcut |
| --- | --- |
| Undo / redo | <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>, <kbd>Ctrl</kbd>+<kbd>Y</kbd> |
| Copy / cut / paste | <kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>X</kbd> / <kbd>V</kbd> |
| Duplicate | <kbd>Ctrl</kbd>+<kbd>D</kbd>, <kbd>Alt</kbd>+drag |
| Group / ungroup | <kbd>Ctrl</kbd>+<kbd>G</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>G</kbd> |
| Auto layout | <kbd>Shift</kbd>+<kbd>A</kbd> |
| Select all / deselect, leave group | <kbd>Ctrl</kbd>+<kbd>A</kbd> / <kbd>Esc</kbd> |
| Delete | <kbd>Delete</kbd>, <kbd>Backspace</kbd> |
| Nudge | Arrows, <kbd>Shift</kbd>+arrows |
| No snapping while dragging | hold <kbd>Ctrl</kbd> |
| Square while resizing | hold <kbd>Shift</kbd> |
| Pan | <kbd>Space</kbd>+drag, scroll |
| Zoom | <kbd>Ctrl</kbd>+scroll |

Shortcuts are matched by physical key, so they also work while a Korean (or other) IME is active. On macOS, use <kbd>⌘</kbd> for <kbd>Ctrl</kbd> and <kbd>⌥</kbd> for <kbd>Alt</kbd>.
