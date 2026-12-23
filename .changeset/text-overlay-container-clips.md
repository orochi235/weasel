---
'@weasel-js/text-tools': patch
'@weasel-js/text-dom': minor
---

Editing text inside a clipping container no longer shows the part of the text the container cuts, and text on a parallax layer is edited where it is drawn.

In `useTextEdit`, `getClipRect` is passed the id being edited, and the rect it answers may carry a CSS `clipPath`.

<!-- entry: fix visual api -->
