---
'@weasel-js/react': patch
---

`useNearViewport` answers `initial` in a server render too, so a tile server-rendered with `initial` false hydrates without a mismatch.

<!-- entry: fix -->
