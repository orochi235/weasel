---
'@weasel-js/ui': patch
---

A `Slider` thumb dragged off the track calls the latest `onRemoveThumb`, not the one from when the drag began.

<!-- entry: fix -->
