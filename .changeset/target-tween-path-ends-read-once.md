---
'@weasel-js/animator': patch
---

A target tween reads its path's start, and its end when it starts there, once, before it takes the target, so a path that throws on a later read is retired without leaving the target owned.

<!-- entry: fix -->
