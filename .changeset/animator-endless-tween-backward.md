---
'@weasel-js/animator': patch
---

A tween with `ms: Infinity` started at its end, as a loop or stagger played backward starts its passes, starts at its start instead: one with a callback no longer sticks with NaN progress, and one on a target no longer throws.

<!-- entry: rank=-5 fix -->
