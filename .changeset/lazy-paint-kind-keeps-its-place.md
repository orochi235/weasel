---
'@weasel-js/paint-kinds': patch
---

A paint kind loaded on first use, such as the mesh gradient, takes its place in `listPaintKinds()` where its loader was declared, so a kind bar no longer reorders its segments when it lands and the built-ins stay first.

<!-- entry: fix -->
