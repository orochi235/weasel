---
"@weasel-js/core": major
---

Canvas coordinate overrides require an inverse so menus and gesture reasons follow custom mappings.

When passing `clientToWorld` to a canvas, also supply `worldToClient` to map the same world points back to client coordinates. Return `null` for points with no client position.

<!-- entry: breaking api -->
