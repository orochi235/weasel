---
'@weasel-js/react': patch
---

`useCanvasFocus` reports its host as focused only when the host itself has focus, not while a child inside it does.

<!-- entry: fix -->
