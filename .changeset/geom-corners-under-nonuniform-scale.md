---
'@weasel-js/geom': minor
---

`fitPathToRect` draws a polygon's round and beveled corners as the curves a nonuniform stretch makes of them, so a resized shape keeps its silhouette and its bounds land on the target box.

`transformPath` takes the same as an option, `expandCorners`; without it, corners stay editable specs whose radii scale by the map's mean scale, as before.

<!-- entry: fix api visual -->
