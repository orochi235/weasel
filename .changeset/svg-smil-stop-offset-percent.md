---
'@weasel-js/svg': patch
---

An imported SMIL animation of a gradient stop's `offset` reads percentage values, so `values="0%;100%"` moves the stop from 0 to 1.

<!-- entry: fix -->
