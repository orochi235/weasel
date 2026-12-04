---
'@weasel-js/plot': patch
---

`PlotView` keeps its drag editing across renders when `measure` is passed inline, rather than rebuilding and re-registering it on every render, mid-drag included.

<!-- entry: fix -->
