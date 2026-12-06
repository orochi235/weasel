---
'@weasel-js/svg': patch
---

An imported SMIL `animateTransform` draws a shape whose own transform is singular, such as `scale(0)`. It still draws nothing at rest.

<!-- entry: fix visual -->
