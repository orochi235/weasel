---
'@weasel-js/animator': patch
---

No two animators on a page give an animation the same `id`, so a loop pass or stagger item that returns another animator's animation is always refused, never watched as an unrelated animation of its own.

<!-- entry: rank=-5 fix -->
