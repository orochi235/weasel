---
"@weasel-js/react": patch
---

`useCanvasFocus` notices focus lost when its element is hidden, or moved into a shadow root attached after the element was focused.

`getFocused()` is right at once; `focused` follows within a second.

<!-- entry: fix -->
