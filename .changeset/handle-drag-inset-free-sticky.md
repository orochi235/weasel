---
'@weasel-js/routing': patch
---

`useHandleDrag` keeps a handle inside a stuck toolbar steady under a scroll when a sticky wrapper with no inset sits between them, and counts every sticky ancestor in one scroller.

<!-- entry: fix -->
