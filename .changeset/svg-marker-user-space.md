---
'@weasel-js/svg': patch
---

An imported `markerUnits="userSpaceOnUse"` marker is a sized reference, so its head keeps its size when the line's width changes or is pinned to the screen.

An entry of `ParseResult.markers` read from one is in the marker's own user units, so using it on another stroke takes the reference's `size` too.

<!-- entry: fix visual data -->
