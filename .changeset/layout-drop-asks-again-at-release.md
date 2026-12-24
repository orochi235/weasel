---
'@weasel-js/editing': patch
---

A layout drop asks its container again when the pointer is released, so a container locked, hidden, or moved since the last pointer move no longer throws or misplaces the shape: a drop it no longer takes goes home.

<!-- entry: fix -->
