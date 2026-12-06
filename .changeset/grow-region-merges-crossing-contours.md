---
'@weasel-js/geom': patch
---

`growRegion` grows a path whose contours cross or overlap, such as a bow tie, away from each part's own fill instead of shrinking a lobe; a path with no crossings costs only the search for them.

<!-- entry: fix visual -->
