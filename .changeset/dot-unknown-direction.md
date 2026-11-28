---
'@weasel-js/diagram-formats': patch
---

Writing DOT for a page whose direction is not one a diagram knows writes no `rankdir`, rather than `rankdir=undefined` or a function's source.

<!-- entry: fix -->
