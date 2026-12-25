---
'@weasel-js/editing': patch
---

A resize under `clampMinSize` no longer jumps a node that starts smaller than the minimum up to it: that axis is held to the size the node started at, and an axis that starts flat still opens to the minimum.

<!-- entry: fix -->
