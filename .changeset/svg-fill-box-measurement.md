---
'@weasel-js/svg': patch
---

A `transform-box: fill-box` or `stroke-box` in an imported SVG is measured from what is drawn: a `<symbol>`'s content, no deeper than the drawing goes, and with a warning where text is in it.

<!-- entry: fix visual -->
