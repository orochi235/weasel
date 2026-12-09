---
'@weasel-js/geom': patch
---

`pathEndFrame`, `tugPathEnd`, and `extendPathEnd` read an end that repeats its last anchor many times without running out of stack.

<!-- entry: fix -->
