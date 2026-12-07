---
'@weasel-js/ui': patch
---

Switching a `TokenPanel` scale of negative steps such as `-16, -8, -4` to a ratio fits the ratio that regenerates them, `0.5`, not `1`.

<!-- entry: fix -->
