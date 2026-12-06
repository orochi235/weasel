---
'@weasel-js/react': patch
---

`watchElementMove` starts reporting an element that opens from `scale(0)` once the transform gives it an area, instead of never.

<!-- entry: fix -->
