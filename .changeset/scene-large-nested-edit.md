---
'@weasel-js/core': patch
---

A scene edit that applies several hundred thousand ops inside another, such as a large `scene.untracked` import inside `scene.batch`, completes instead of failing with a `RangeError` and rolling back.

<!-- entry: fix -->
