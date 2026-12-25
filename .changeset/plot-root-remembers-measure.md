---
"@weasel-js/plot": patch
---

A chart built with a custom text measure keeps laying out with it when it is edited, resized, dragged or summarized without one being passed again.

A pasted or reloaded chart does not carry it, so pass `measure` to `replacePlotData` there as before.

<!-- entry: fix -->
