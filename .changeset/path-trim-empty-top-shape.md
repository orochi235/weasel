---
'@weasel-js/geom': patch
---

`pathTrim` and `pathMerge` return no piece for a topmost shape that encloses nothing, such as a rectangle of zero width.

<!-- entry: fix -->
