---
"@weasel-js/paint": patch
---

`mixRgbaWeighted` leaves a member weighing nothing out of the mix wherever it sits, so it no longer changes the hue a clear member lends a polar mix.

<!-- entry: fix -->
