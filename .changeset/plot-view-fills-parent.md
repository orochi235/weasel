---
'@weasel-js/plot': minor
---

`PlotView` fills its parent on any axis whose `width` or `height` is left out, and lays its chart out again whenever that size changes, keeping edits and undo.

The chart is drawn once the view has been measured. Explicit sizes behave as before.

<!-- entry: new api -->
