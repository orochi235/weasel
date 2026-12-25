---
'@weasel-js/core': patch
---

Paths that follow a transform land where their nodes do, after a reparent or under an animated group

A follower reads a node dropped into a turned or offset container through its new parent, and a reshaped path under a group whose pose an animation overrides stays put when the animation ends.

<!-- entry: fix -->
