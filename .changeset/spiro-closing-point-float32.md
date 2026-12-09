---
'@weasel-js/geom': patch
---

`spiroToPath` names a closed contour's closing point for its first anchor whenever the stored path folds the two together, so `spiroContoursOf` reads back a contour whose ends differ by less than float32 can hold.

<!-- entry: fix -->
