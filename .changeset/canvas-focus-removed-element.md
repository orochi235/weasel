---
'@weasel-js/react': patch
---

`useCanvasFocus` reports unfocused once the focused element is removed from the document, as when a keyed canvas is replaced, rather than leaving its replacement marked as focused.

<!-- entry: fix -->
