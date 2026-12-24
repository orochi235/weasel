---
'@weasel-js/diagram': patch
---

`DiagramView`'s `onEdit` still hears an edit when `onMove` or `onEditContainer` synchronously swaps it for another, and hears nothing once either has closed the view.

<!-- entry: fix -->
