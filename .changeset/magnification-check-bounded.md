---
'@weasel-js/core': patch
---

The development warning about an undeclared magnification keeps no record of a container once it stops offending, so resizing one over a long session no longer grows its memory, and a container that offends again is warned about again.

<!-- entry: fix -->
