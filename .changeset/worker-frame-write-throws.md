---
'@weasel-js/core': patch
---

A worker-rendered canvas catches up on scene edits made in a frame where a pose override's `data` function or `alphaFor` threw, by sending the scene whole next frame.

<!-- entry: fix -->
