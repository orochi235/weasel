---
'@weasel-js/labkit': patch
---

A loupe's Pixels source shows and picks nothing while its host is flattened by a transform such as `scaleX(0)`, rather than reading a box of infinite size.

<!-- entry: fix -->
