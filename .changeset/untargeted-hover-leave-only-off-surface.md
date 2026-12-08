---
'@weasel-js/routing': patch
---

A hover-leave binding with no `target` no longer runs as the pointer moves from one view into another on a canvas. It runs when the pointer leaves the canvas, and a binding with a `target` still runs as the pointer crosses out of what it targets.

<!-- entry: fix -->
