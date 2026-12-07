---
'@weasel-js/ui': patch
---

A `ToastRegion` with no container stays in its viewport corner even when its themed app root has a `transform`, `filter`, or `will-change`, by showing in the top layer where the browser supports popovers.

<!-- entry: fix -->
