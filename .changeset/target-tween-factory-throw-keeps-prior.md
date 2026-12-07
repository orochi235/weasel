---
'@weasel-js/animator': patch
---

A target tween given a `from` whose `interpolator` factory throws leaves the animation under its `cancelKey` running, as a plain tween does.

<!-- entry: fix -->
