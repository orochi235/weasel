---
'@weasel-js/diagram': patch
---

`applyDiagramEdit` and `applyNodeResizes` with `pin: false` unpin what the edit moved, even when an earlier edit had pinned it.

<!-- entry: fix -->
