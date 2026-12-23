---
"@weasel-js/geom": patch
"@weasel-js/path-tools": patch
---

Dragging an anchor held on two segments keeps it on their crossing, whichever constraint was made first

Where the two do not meet within reach, the anchor stays under the pointer and the segments come to it.

<!-- entry: fix -->
