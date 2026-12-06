---
'@weasel-js/editing': patch
---

A resize constraint's `onMove` is proposed a pose carrying the rotation and transform of the box being resized, like `ctx.origin`, including after an earlier constraint rewrote it.

<!-- entry: fix -->
