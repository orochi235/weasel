---
'@weasel-js/animator': patch
---

`Interpolate` and `InterpolatorFactory` say their `t` is the eased progress, which an overshooting easing takes outside 0..1.

<!-- entry: fix -->
