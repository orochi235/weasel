---
'@weasel-js/core': patch
---

A child that leaves a container and joins it again in one edit reaches the arrival handler in the order it rejoined, after the children that arrived meanwhile.

<!-- entry: fix -->
