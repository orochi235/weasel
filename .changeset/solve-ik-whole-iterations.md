---
'@weasel-js/animator': patch
---

`solveIk` throws a `RangeError` on an `iterations` that is not a whole number, rather than running more sweeps than it names.

<!-- entry: fix -->
