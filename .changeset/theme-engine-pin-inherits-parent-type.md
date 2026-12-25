---
'@weasel-js/theme': patch
---

A derived theme's pin that omits its type takes the type of the parent theme's pin it replaces, so `bake` writes a bare easing curve as `cubic-bezier()`.

<!-- entry: fix -->
