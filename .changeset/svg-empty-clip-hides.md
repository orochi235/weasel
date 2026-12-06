---
'@weasel-js/svg': patch
---

SVG import hides an element whose `<clipPath>` has no geometry, such as an empty path or no shape at all, rather than showing it unclipped.

<!-- entry: fix visual -->
