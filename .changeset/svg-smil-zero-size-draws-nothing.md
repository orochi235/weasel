---
'@weasel-js/svg': patch
---

An imported SMIL animation of a shape's size to zero or below draws nothing there, as SVG does. This covers a `<rect>`'s width or height and a `<circle>`'s or `<ellipse>`'s radius.

<!-- entry: fix visual -->
