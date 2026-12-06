---
'@weasel-js/svg': patch
---

An imported SMIL `animateTransform` on a shape whose own transform is singular, such as `scale(0)`, draws the shape as each sample transforms it, while the shape still draws nothing at rest.

<!-- entry: fix visual -->
