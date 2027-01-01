---
"@weasel-js/core": patch
---

Marker aims receive the same projection space during drawing and hit testing.

Pass a clipped frame to `grabViewMarker` as its sixth argument. The frame previously stored on `AimSpace.visible` now belongs to the grab.

<!-- entry: breaking api -->
