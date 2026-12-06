---
'@weasel-js/quantity': patch
---

A value whose display kind is not registered shows, speaks, and reads as a default `decimal`, keeping only its `infinity` and `tones`, so a missing kind's own options (`places: 'auto'`) no longer make `present`, `partsOf`, or `parseAs` throw.

<!-- entry: fix -->
