---
'@weasel-js/core': patch
---

An id read across a `<SceneCanvas worker>` stack answers `null` when a canvas last painted at another size, instead of reporting that canvas's shapes as misses.

<!-- entry: fix -->
