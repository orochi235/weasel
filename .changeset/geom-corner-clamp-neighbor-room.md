---
'@weasel-js/geom': patch
---

A corner beside one already clamped by its other edge cuts into all the room that neighbor leaves, and its frame's `maxTrim` reports that room, rather than both reserving the neighbor's full requested radius.

<!-- entry: fix visual -->
