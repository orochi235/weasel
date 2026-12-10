---
'@weasel-js/labkit': patch
---

`PersistedFloatingPanel` rests in its current `anchor` until it is first dragged, as `FloatingPanel` does, rather than in the corner it mounted with.

<!-- entry: fix -->
