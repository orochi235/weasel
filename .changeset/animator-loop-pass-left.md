---
'@weasel-js/animator': patch
---

An `animator.loop` or `tweenLoop` whose pass is canceled, or retired because its `onTick` threw, is now canceled on the next frame, instead of staying active for good with no pass to advance it.

<!-- entry: rank=-5 fix -->
