---
'@weasel-js/geom': patch
---

`simplifyPath` and `warpPath` keep a smooth run smooth where a tight bend makes the refit split it at its first sample.

<!-- entry: fix -->
