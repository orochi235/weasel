---
'@weasel-js/animator': patch
---

An animation on a target refuses a sparse array, such as `new Array(2)`, as a `from`, `to`, or `velocity`, as it does any value that is not finite numbers.

<!-- entry: fix -->
