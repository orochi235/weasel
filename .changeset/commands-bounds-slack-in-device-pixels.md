---
'@weasel-js/renderer': patch
---

`commandsBounds` grows its box by the cull slack in device pixels at the `scale` it is given, rather than by that many units of the target space. A PDF group rasterized at 2 device pixels per point keeps a 1-pixel margin instead of 2 pixels, and a coarser scale no longer clips the antialiased edge.

<!-- entry: fix -->
