---
'@weasel-js/animator': patch
---

`useAnimator` clears its color and trim overrides on unmount even when canceling an animation throws, so a consumer holding either registry no longer reads stale overrides.

<!-- entry: rank=-5 fix -->
