---
"@weasel-js/core": patch
---

An element from `useDragHandle`'s `createGhost` is centered on the pointer whatever its own styles

The hook sets `position: fixed`, `left: 0`, `top: 0`, and `margin: 0` on it, so a ghost needs only its own look and size.

<!-- entry: fix -->
