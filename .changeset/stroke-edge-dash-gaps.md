---
'@weasel-js/stroke': patch
---

`nearestStrokeEdge` finds no edge in a gap between a dashed stroke's dashes, and caps each dash's ends, so the Girth tool grabs only the dashes it sees.

<!-- entry: fix -->
