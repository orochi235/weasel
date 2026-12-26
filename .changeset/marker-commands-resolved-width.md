---
'@weasel-js/renderer': patch
'@weasel-js/stroke': patch
---

A marker's `path` reads the resolved `stroke.width` when the stroke omits its own.

`markerDrawCommands` and `placedMarkerCommands` draw no head on a stroke with no width, one sized on its own included.

<!-- entry: fix visual -->
