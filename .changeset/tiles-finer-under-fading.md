---
'@weasel-js/tiles': patch
---

`TilePyramid` keeps drawing finer tiles that had already faded in while a coarser stand-in above them fades in, rather than hiding them behind it.

<!-- entry: fix visual -->
