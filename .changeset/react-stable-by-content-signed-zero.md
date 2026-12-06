---
'@weasel-js/react': patch
---

`useStableByContent` hands back `-0` after `0` when its comparator tells them apart, such as `Object.is`.

<!-- entry: fix -->
