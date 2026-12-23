---
'@weasel-js/svg': patch
---

A radial gradient under a skew or an uneven scale stays an ellipse in outlined text, imported shapes, and exported leaves.

Such a path carries its transform as `SvgPathNode.frame`, stroked or not.

<!-- entry: fix visual -->
