---
'@weasel-js/paint': patch
---

Outside a browser, `parsesAsColor` checks what a color function holds, so `hwb(red)` is refused.

This covers `hwb()`, `lab()`, `lch()`, `color()`, and `color-mix()`.

<!-- entry: fix -->
