---
'@weasel-js/editing': patch
---

A Boolean operation counting strokes with `strokes: 'include'` leaves out a shape that paints nothing, such as one with no fill and no stroke or a zero-width stroke, instead of cutting or uniting its whole interior.

<!-- entry: fix -->
