---
'@weasel-js/ui': patch
---

A BandEditor given `onInput` (or `onRangeInput`, for a range end) draws its `value` (or `min` and `max`) during a drag, as the edit protocol says, so a caller that clamps or declines a preview sees what it kept; one without them still draws the drag itself.

<!-- entry: fix -->
