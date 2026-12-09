---
'@weasel-js/core': patch
---

In a scene using `IDENTITY_POSE_COMPOSITION`, a layout, drop, or other move that carries a container's descendants writes every one of them, so a nested container's children move with it.

<!-- entry: fix -->
