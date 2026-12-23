---
"@weasel-js/kernel3d": patch
---

kernel3d's line pass leaves the stencil's lowest bit clear when it draws opaque lines under a host's own stencil writes.

<!-- entry: fix -->
