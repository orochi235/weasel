---
'@weasel-js/d3': patch
---

A node an exit callback rebuilds under a bound key is left out of the join's selection, so its transitions no longer animate the replacement.

<!-- entry: fix -->
