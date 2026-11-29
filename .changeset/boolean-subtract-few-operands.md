---
'@weasel-js/core': patch
---

`booleanOfPaths('subtract', …)` gives back a lone operand, and the empty result for none, rather than throwing on an empty list.

<!-- entry: fix -->
