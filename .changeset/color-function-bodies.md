---
'@weasel-js/paint': patch
---

Outside a browser, `parsesAsColor` reads the channels of `hwb()`, `lab()`, `lch()`, and `color()`, and the colors in a `color-mix()`, so `hwb(red)` is refused.

<!-- entry: fix -->
