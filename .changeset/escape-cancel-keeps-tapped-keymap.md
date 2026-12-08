---
'@weasel-js/routing': minor
---

An Escape that cancels a gesture in flight leaves a tapped keymap open, so a second Escape closes it.

`KeymapStack` gains `spent()`, which the dispatcher calls when a gesture takes a keystroke ahead of the keymaps: the keystroke is spent and no level closes.

<!-- entry: fix api -->
