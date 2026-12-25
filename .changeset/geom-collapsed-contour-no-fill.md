---
'@weasel-js/geom': patch
---

A contour that encloses no area, such as a triangle with collinear points or a zero-width spike, adds no fill to hit tests or booleans

A marquee across such a contour no longer counts as a fill hit, and a lasso contains a path whose fill resolves to nothing only when it encloses the path's outline.

<!-- entry: fix -->
