---
'@weasel-js/routing': patch
---

A drop whose view closes while its items are still being read runs nowhere, rather than on the root view at the closed view's point.

<!-- entry: fix -->
