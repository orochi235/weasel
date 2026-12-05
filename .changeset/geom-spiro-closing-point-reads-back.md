---
'@weasel-js/geom': patch
'@weasel-js/path-tools': patch
---

A closed spiro contour whose last point lands on its first now reads back with `spiroContoursOf`: `spiroToPath` folds that point's anchor into the first, as `pathToAnchors` reads it, and names the first anchor for it in `at`. `spiroContoursOf` returns null for an index that is not a whole number, where it threw. Inserting a spiro point on such a contour's last span puts it before the repeated point.

<!-- entry: fix -->
