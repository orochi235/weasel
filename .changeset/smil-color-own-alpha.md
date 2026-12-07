---
'@weasel-js/svg': patch
---

`svgClipBinder` paints an animated `fill` or `stroke` at each sampled color's own alpha under the shape's fill or stroke opacity, rather than under the first color's alpha as well, so `rgba(255,0,0,0.5)` to blue ends opaque.

<!-- entry: fix visual -->
