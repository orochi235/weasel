---
'@weasel-js/svg': patch
---

SVG import warns and leaves an element unclipped when its `<clipPath>` holds a `<use>` or `<text>`, rather than clipping to part of the outline.

<!-- entry: fix -->
