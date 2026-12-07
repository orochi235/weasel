---
'@weasel-js/animator': patch
---

A target tween whose `interpolate` or `interpolator` returns a value with the wrong count of numbers, or one that is not finite, is retired with an error, rather than showing `NaN` on the target.

<!-- entry: fix -->
