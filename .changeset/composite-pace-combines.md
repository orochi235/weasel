---
'@weasel-js/animator': patch
---

An item of a stagger or a pass of a loop plays at its own time scale times the composite's, and stays paused through the composite's `resume` where it was paused itself

A paused stagger or loop holds its items still without pausing them, so their own `isPaused()` and `timeScale()`, and their rows in `animator.live()`, say only what was set on them.

<!-- entry: fix behavior -->
