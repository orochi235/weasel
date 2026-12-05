---
'@weasel-js/geom': patch
---

`tweenPaths` and `prepareTween` match a shape's contours:

- Auto-alignment picks one direction for every contour of the second shape, scored over the whole shape, where it reversed contours one by one and could turn a hole into fill at the tween's end.
- A contour with nothing to match grows from or shrinks to the mean of all its anchors, an open one's last end included, where an open line grew from near its first end.
- `startOffset` turns a closed contour of the second shape when the first's matching contour is open, as it does when both are closed.

<!-- entry: fix -->
