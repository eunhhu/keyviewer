# Styling

Every key has its own style, so you can make one key stand out or style them all alike. The right panel edits **the selected keys**. Select several keys (or press **Style all keys**) to change them together.

The panel has three tabs: **Design**, **Motion** and **Rain**.

## Themes

The **Assets** tab on the left has 10 themes: Neon Cyan, Cyber Pink, Glass, Minimal, Sunset, Matrix, Retro Arcade, Candy, Aurora and Mono Outline.

- With nothing selected, a theme restyles every key.
- With keys selected, it restyles only those keys.
- Themes change colours, shape, font, motion, effects and the look of the rain. They keep each key's position and size, its text size and press-count setting, and whether it rains, in which direction, how far and how thick.

Every theme pick can be undone from the toast, or with <kbd>Ctrl</kbd>+<kbd>Z</kbd>.

## Design

| Section | Settings |
| --- | --- |
| **Layout** | X, Y, width, height, roundness, border width |
| **Fill** | idle and pressed background colour |
| **Border** | idle and pressed border colour |
| **Text** | font (Clean, Mono, Round, Bold), weight, size, idle and pressed text colour, **Show press count** |
| **Effects** | glow strength and **glow colour**, shadow, gloss |

Every colour has a hex field, an alpha percentage and a palette. Set alpha to 0% to hide a part completely, for example a borderless key.

## Motion

| Section | Settings |
| --- | --- |
| **Press motion** | none, shrink, sink, pop, bounce or squash; **press speed** (ms) and **release trail** (ms) |
| **Press effect** | none, ring, particles, flash or spark, played when the key goes down |
| **Release effect** | the same choices, played when the key comes up |
| | **Effect colour** for both |

Effects are drawn on a layer above the keys and can spill outside them. The overlay frame grows to make room.

## Rain

Rain streams a bar out of the key while it's held, like the notes in a rhythm game, only reversed. Short taps make short notes; long holds make long bars.

![Rain settings](assets/rain.png)

| Section | Settings |
| --- | --- |
| **Rain** | on/off |
| **Direction** | up, down, left or right; **speed** (px/s); **length** (how far bars travel, px); **thickness** (Auto matches the key); **gap from key** |
| **Fill** | **start** colour and an optional **end** colour for a gradient; **colour by**; **opacity**, **glow**, **roundness** |
| **Border** | add a border with its own **colour** and **border width** |
| **Mask** | **tail fade**, where bars fade out at the far end, and **head fade**, where they fade in near the key |

### Colour by

When you set an end colour, **Colour by** decides how notes move from the start colour to the end colour:

- **Distance**: the colour changes along the lane, so notes shift colour as they travel.
- **Hold time**: longer holds use more of the end colour. **Full at** sets the hold time (ms) that reaches the end colour completely. Great for showing long notes.
- **Age**: each whole note changes colour over its lifetime.

The mask preview at the top of the **Mask** section shows the gradient and fades together.

## Overlay-wide settings

Deselect everything to see settings for the whole overlay:

- **Overall size**: scale the whole overlay (25–400%).
- **Background panel**: an optional plate behind the keys with colour, border, padding and corners.
- **Counter**: off, KPS, total or both; above or below the keys; and its colour.
- **More**: **Reset counts** and **Reset overlay position**.

See [The overlay](overlay.md) for moving and locking the overlay itself.
