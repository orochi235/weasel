---
'@weasel-js/hud': patch
---

A HUD draws an icon's skews, dash offsets, `style` declarations, and nested `<svg>` viewports as `<Icon>` does.

A nested viewport scales its `viewBox` into place, and clips only where its `overflow` hides.

<!-- entry: fix visual -->
