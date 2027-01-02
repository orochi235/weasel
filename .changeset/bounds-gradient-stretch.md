---
'@weasel-js/renderer': patch
'@weasel-js/core': patch
'@weasel-js/svg': patch
---

A radial or conic gradient in `'bounds'` units stretches with a box that is not square

It draws as SVG's `objectBoundingBox` does: an ellipse that fills the box, where its width and height differ.
For a round one, use `'local'` or `'world'` units.

<!-- entry: rank=5 fix visual -->
