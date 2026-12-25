---
'@weasel-js/ui': patch
---

`ShortcutSheet`'s search reads a shortcut's strokes in the order they are pressed, each key spelling apart, and a keymap path by its whole label.

So `R G` no longer finds G then R, `/+?` no longer finds a key spelled either way, and `Zoom View ▸ Cmd+2` and `Ctrl++ ▸ 2` find the rows they name.

<!-- entry: fix -->
