---
'@weasel-js/svg': minor
---

A SMIL `fill-opacity` or `stroke-opacity` animation that starts at 0 keeps a translucent color's own alpha, rather than ending fully opaque.

`SvgAnimatedFrom`'s `fill-opacity` and `stroke-opacity` entries carry `alpha`, the color's own, and a draft's `fade.unfaded` paints are without the animated opacity.

<!-- entry: fix visual api -->
