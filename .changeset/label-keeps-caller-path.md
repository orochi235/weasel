---
'@weasel-js/text': patch
---

`renderLabel` leaves a path the caller is building intact, so a `stroke()` or `fill()` after drawing a label draws the caller's path rather than the label's pill.

<!-- entry: fix visual -->
