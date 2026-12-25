---
'@weasel-js/hud': minor
---

A widget hears whether a pointer press focused it, and a HUD list no longer scrolls the row being pressed out from under the pointer.

`onFocusChange`'s `how` carries `pointer: true` for a press, and `hud.focus` takes `{ pointer: true }` to say the same.

<!-- entry: fix api -->
