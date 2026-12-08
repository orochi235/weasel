---
'@weasel-js/routing': patch
---

`useHandleDrag` keeps a stuck sticky handle with its own `scale()` transform steady under a scroll, rather than drifting by the scale's extra.

<!-- entry: fix -->
