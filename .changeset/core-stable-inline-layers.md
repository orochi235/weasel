---
'@weasel-js/core': patch
---

`<SceneCanvas>` keeps its overlays and their traced outlines when handed a new `layers` object equal to the last.

<!-- entry: fix perf -->
