---
'@weasel-js/svg': patch
---

An animated fill or stroke color on a group reaches the skewed or unevenly scaled paths in it that take the group's paint.

Each such path stated its own copy of the paint, which covered the animation. It now states only the stroke width, dash, and markers that its transform changes, so an animated stroke width on the group still does not reach it.

<!-- entry: fix visual -->
