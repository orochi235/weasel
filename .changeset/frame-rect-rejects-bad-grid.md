---
'@weasel-js/renderer': patch
---

`frameRect` throws a `RangeError` for a sprite sheet whose `columns` is not a positive whole number, and for a negative or fractional frame index. It used to return a NaN rect, which drew nothing, or a rect straddling two frames.

<!-- entry: behavior -->
