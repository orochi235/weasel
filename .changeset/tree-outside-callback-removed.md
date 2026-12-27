---
'@weasel-js/ui': patch
---

A `Tree` that loses its `onDragOutside` during a drag calls it once more with `null`, so what it marked can clear.

<!-- entry: fix -->
