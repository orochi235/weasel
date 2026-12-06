---
'@weasel-js/geom': patch
---

`resolveSnap` holds a bounded candidate to its span within the world tolerance, so a long direction vector no longer lets a snap land past the segment's end.

<!-- entry: fix -->
