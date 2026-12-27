---
"@weasel-js/hud": patch
---

`hud.focus` and `hud.moveFocus` answer with the widget that holds focus once every listener is done, and a widget passed over on the way is not told it gained focus.

A Tab onto a widget that gives focus up at once moves on out of the canvas.

<!-- entry: fix -->
