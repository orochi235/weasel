---
'@weasel-js/svg': patch
---

An imported gradient that sets its own `color-interpolation` blends in that space, even where the gradient its `href` names was exported by weasel in another. A `wzl:interpolate` this version does not know leaves the `color-interpolation` beside it in effect.

<!-- entry: fix data -->
