---
'@weasel-js/core': patch
---

`renderSceneToPixels` and `checkPixelRenderRect` throw for a source rect and scale whose output would be wider or taller than a canvas can be sized to, naming the axis.

<!-- entry: fix -->
