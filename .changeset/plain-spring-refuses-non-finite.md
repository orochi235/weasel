---
'@weasel-js/animator': patch
---

A spring or coast that hands values to `onTick` throws on a `NaN` or infinite `from`, `to`, or `velocity`, as one on a target does.

The same holds for `setTarget` and `setVelocity`.

<!-- entry: fix -->
