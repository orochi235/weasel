---
'@weasel-js/svg': patch
---

`serializeSvg` never gives a gradient, pattern, clip, or marker an id a kept metadata element already has.

<!-- entry: fix data -->
