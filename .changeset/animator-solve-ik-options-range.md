---
'@weasel-js/animator': patch
---

`solveIk` throws a `RangeError` on an `iterations` or `tolerance` that is NaN or negative, or an infinite `iterations`, rather than returning an unsolved pose.

<!-- entry: fix -->
