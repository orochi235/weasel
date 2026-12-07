---
'@weasel-js/ui': patch
---

On a curved `SegmentedBar` too long for its run, a drag that starts on a segment of a sweeping bar sweeps without scrolling the row, and a drag inside an `after` slot is left to the slot's control; the wheel and focus still scroll the row.

<!-- entry: fix -->
