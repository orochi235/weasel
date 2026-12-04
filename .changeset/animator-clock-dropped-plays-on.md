---
'@weasel-js/animator': patch
---

Dropping `useAnimator`'s `clock` option while animations run hands them to its own frame loop, rather than leaving them standing still until another animation starts.

<!-- entry: rank=-5 fix -->
