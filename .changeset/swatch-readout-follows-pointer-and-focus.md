---
'@weasel-js/ui': patch
---

A palette's `onHoverChange` reports `null` as soon as the pointer leaves a swatch, even onto a gap in the grid or a ring's band, and reports the swatch focus or the pointer still holds when the other lets go.

<!-- entry: fix -->
