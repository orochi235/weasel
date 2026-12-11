---
'@weasel-js/minimap': patch
---

The minimap's visible-rect indicator keeps its stroke width and dash in CSS pixels on both axes when a custom fit stretches the minimap; `computeIndicatorCommand` given a minimap view now returns a `{ px }` stroke width.

<!-- entry: fix visual -->
