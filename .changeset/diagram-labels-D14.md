---
"@weasel-js/diagram": patch
---

A `DiagramView` letting go of a `bitmapSrc` image frees only its texture, so another view showing it, or the same view mounted again, still draws it.

<!-- entry: fix visual -->
