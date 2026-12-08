---
'@weasel-js/ui': patch
---

A toolbar, menu row, or command palette entry with no dep registry in scope asks its action's `enabled` with the same empty deps, point, and view that triggering it uses, so it is grayed out exactly when triggering it would refuse.

<!-- entry: fix -->
