---
'@weasel-js/svg': patch
---

An imported SVG's `url(#id)` reference to a gradient, pattern, clip path, or marker resolves to the first element holding that id, as a browser does, rather than to a later def that repeats it.

<!-- entry: fix -->
