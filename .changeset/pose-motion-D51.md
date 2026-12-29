---
"@weasel-js/core": patch
"@weasel-js/geom": minor
---

Path pose animations carry polygon corner radii through the motion, including moves between sharp and rounded corners.

`cornersByAnchor` provides a corner reader that counts a shared closing corner once.

<!-- entry: api fix visual -->
