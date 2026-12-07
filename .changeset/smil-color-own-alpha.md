---
'@weasel-js/svg': patch
---

`svgClipBinder` paints an animated `fill` or `stroke` at each sampled color's own alpha, not the first color's as well.

An animation from `rgba(255,0,0,0.5)` to blue ends opaque.

`SvgAnimatedFrom`'s `fill` and `stroke` entries now carry `alpha`, their color's own.

<!-- entry: fix visual -->
