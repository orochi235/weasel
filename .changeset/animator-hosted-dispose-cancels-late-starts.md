---
'@weasel-js/animator': patch
---

A disposed `createHostedAnimator` now cancels an animation started after `dispose()`, or by an observer of the cancels `dispose()` reports, instead of leaving it active with no frame to run it.

<!-- entry: rank=-5 fix -->
