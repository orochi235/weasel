---
'@weasel-js/svg': patch
---

`svgClipBinder` paints an animated `fill` or `stroke` at each sampled color's own alpha under the shape's fill or stroke opacity, rather than under the first color's alpha as well, so `rgba(255,0,0,0.5)` to blue ends opaque.

`SvgAnimatedFrom`'s `fill` and `stroke` entries now carry `alpha`, their color's own.

<!-- entry: fix visual -->
