---
'@weasel-js/core': patch
---

A render worker's `animator.play(key, params)` sends `params` as they stood at the call, even if the caller edits the object before the next frame

<!-- entry: fix -->
