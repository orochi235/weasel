---
'@weasel-js/ui': patch
---

Switching a `TokenPanel` scale whose steps are all negative, such as `-16, -8, -4`, to a ratio fits the ratio that regenerates them, `0.5`, rather than `1`.

<!-- entry: fix -->
