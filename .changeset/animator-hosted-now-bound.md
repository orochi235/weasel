---
'@weasel-js/animator': patch
---

`createHostedAnimator` now calls its host's `now` on the host, so a host written as a class whose `now()` reads `this` no longer throws or gives NaN frame times.

<!-- entry: rank=-5 fix -->
