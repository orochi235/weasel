---
"@weasel-js/core": patch
---

A zoom gesture from a view a fit left past its zoom limit never zooms the other way: a wheel, pinch, or Cmd+-
zoom out below the least scale holds the scale, and a zoom in rises from it without a jump.

The kit's `viewport.zoom` and `viewport.touchZoom` measure their limits from the view each zoom starts from,
widened to take in the scale it already has; above the most scale the same holds the other way round.

<!-- entry: fix -->
