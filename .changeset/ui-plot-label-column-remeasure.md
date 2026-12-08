---
'@weasel-js/ui': patch
---

`Plot2D` measures its inside y-label column again when the labels' drawn size changes, so a plot revealed from a hidden tab or redrawn at a new font size keeps its labels sharing one right edge.

<!-- entry: fix -->
