---
'@weasel-js/renderer': patch
---

A paint-kind lookup asks the loader's `has` whether its kind has landed, as `warmPaintKinds` does, so a loader keeping its own registry loads when that registry lacks the kind and not otherwise.

<!-- entry: fix -->
