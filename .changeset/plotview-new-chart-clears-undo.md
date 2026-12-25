---
"@weasel-js/plot": patch
---

A `PlotView` handed a different chart through `data` now clears its undo history, so undo can no longer bring back the previous chart over the new one.

A copy equal to what `onChange` reported keeps the history, so a host that echoes each reported spec back keeps undo; one that rewrites the reported spec into a different chart drops it.

<!-- entry: fix behavior -->
