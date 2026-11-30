---
'@weasel-js/devtools': patch
---

The devtools page refuses a `get-trace` or `get-history` cursor that is not a whole number of at least 0, so a panel never reads a slice with a NaN cursor.

<!-- entry: fix -->
