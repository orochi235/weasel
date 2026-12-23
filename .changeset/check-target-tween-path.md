---
'@weasel-js/animator': patch
---

`checkTargetTween` refuses an unknown `easing`, and a path that fails at its start, as `tween` does. `checkTargetSpring` checks `velocity` too.

<!-- entry: fix -->
