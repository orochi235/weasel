---
'@weasel-js/renderer': patch
---

A paint-kind lookup asks the loader's `has` whether its kind has landed, as `warmPaintKinds` does. A loader keeping its own registry loads exactly when that registry lacks the kind.

<!-- entry: fix -->
