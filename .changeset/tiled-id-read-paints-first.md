---
"@weasel-js/core": patch
---

An id read or `pickAt` on a canvas with tiled layers, made after an edit and before the next frame, answers for what is on the canvas: it paints the edit first, or answers `null` when it cannot paint now

<!-- entry: fix -->
