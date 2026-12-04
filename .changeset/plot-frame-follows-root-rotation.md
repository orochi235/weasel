---
'@weasel-js/plot': patch
---

A plot's handles and value drags now follow its root's rotation and transform. `createPlotFrame`'s default `toPlot` and `fromPlot` map through the root's world box frame rather than only its corner, so on a rotated or scaled plot the handles sit on the marks they move and a drag reads the pointer along the plot's own axes.

<!-- entry: fix -->
