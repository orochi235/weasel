---
'@weasel-js/svg': patch
---

`parseSvg` drops a SMIL animation with a value past the finite range, such as `1e999`, with a warning, rather than animating to infinity.

<!-- entry: fix -->
