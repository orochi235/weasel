---
'@weasel-js/animator': patch
---

`useAnimator` makes its color and trim override registries once per mount, rather than building two it throws away on every render.

<!-- entry: rank=-5 fix -->
