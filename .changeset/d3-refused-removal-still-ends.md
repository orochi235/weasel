---
'@weasel-js/d3': patch
---

A d3 transition's `.remove()` that the scene refuses, as on a locked layer, leaves the node and logs an error, and the transition still ends.

<!-- entry: fix -->
