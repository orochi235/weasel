---
'@weasel-js/ui': patch
---

A `Slider` thumb whose `bounds` reach past `min` or `max` reports the track's ends as its `aria-valuemin` and `aria-valuemax`, where its keys and drags stop, rather than the bounds themselves.

<!-- entry: fix -->
