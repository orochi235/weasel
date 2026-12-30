---
"@weasel-js/core": minor
"@weasel-js/diagram": patch
---

Custom paint that grows as the view zooms stays visible in large scenes.

Declare `boundsShrinkWithZoom` on a bounds provider only when its box at one scale encloses its paint at every larger scale. Other scale-dependent bounds use the exact view scale for culling.

<!-- entry: api fix visual -->
