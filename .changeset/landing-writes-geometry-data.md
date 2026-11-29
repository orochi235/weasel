---
'@weasel-js/editing': patch
---

With a `geometryProjection` wired, a move that lands a node somewhere new (a reparent-on-drop, a page drop, a layout drop or exit, or a snap into a container) moves its data-held geometry with its pose, as a plain drag does.

<!-- entry: fix -->
