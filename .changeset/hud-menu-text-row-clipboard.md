---
'@weasel-js/hud': minor
---

Copy, cut, and paste work in a HUD menu's text row, as they do in the DOM menu's field.

A widget's `HudTextInput` can give `selection()` and `cut()`, which the HUD's hidden input reads when the platform copies or cuts; a paste arrives through `insert`.

<!-- entry: fix api -->
