---
'@weasel-js/export': patch
---

A selection whose drawn box has no width or no height draws nothing, so its export fails with that reason rather than with a PNG size error.

<!-- entry: fix -->
