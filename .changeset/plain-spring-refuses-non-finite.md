---
'@weasel-js/animator': patch
---

A spring, coast, or physics animation that hands values to `onTick` throws when its `from`, `to`, or `velocity`, or a later `setTarget` or `setVelocity`, holds a number that is not finite, as one on a target does, rather than ticking `NaN` for as long as the animator runs.

<!-- entry: fix -->
