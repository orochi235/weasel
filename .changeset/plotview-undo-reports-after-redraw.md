---
"@weasel-js/plot": patch
---

`PlotView` reports an undo or redo to `onChange` only after redrawing it for the current size and theme, so the handler reads the scene as it shows, and a chart it passes back synchronously is the one that stays.

<!-- entry: fix -->
