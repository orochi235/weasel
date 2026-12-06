---
'@weasel-js/editing': patch
---

Dragging a stroked shape's resize handle past its opposite edge keeps the stroke's outer edge under the pointer, rather than overshooting it by the stroke's width.

<!-- entry: fix -->
