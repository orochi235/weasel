---
'@weasel-js/ui': minor
'@weasel-js/ui-input': minor
---

Under `snap: 'strict'`, a `Slider` thumb reaches the same stops by key as by drag: all those inside its bounds and between its neighbors

The `step` no longer keeps ordered thumbs apart there. Home and End go to the outermost of those stops, which `aria-valuemin` and `aria-valuemax` name. In `@weasel-js/ui-input`, `sliderKey` takes `strict` and `toFraction`, and `reachableStops` answers the stops a thumb can rest on.

<!-- entry: fix api -->
