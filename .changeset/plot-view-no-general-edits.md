---
'@weasel-js/plot': patch
---

`PlotView` no longer deletes, moves, or pastes its chart's own shapes, so it keeps redrawing from `data` after Delete.

<!-- entry: fix -->
