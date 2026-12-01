---
'@weasel-js/ui': patch
---

A `Slider` thumb dragged off the track asks the `onRemoveThumb` of the latest render, so a `GradientEditor` stop pressed and dragged off hands the selection to the stop before it.

<!-- entry: fix -->
