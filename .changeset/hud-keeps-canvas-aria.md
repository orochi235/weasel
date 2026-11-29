---
'@weasel-js/hud': patch
---

A HUD on a canvas that sets its own `aria-owns` or `aria-activedescendant` keeps those values, adding its own while a widget with an accessible tree is focused.

<!-- entry: fix -->
