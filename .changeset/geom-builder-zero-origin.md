---
'@weasel-js/geom': patch
---

`PathBuilder.setOrigin(0, 0)` counts as setting an origin, so `autoOrigin` no longer picks another one at `build`.

<!-- entry: fix -->
