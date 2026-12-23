---
"@weasel-js/geom": patch
---

`reachToMeet` meets the end's own segment where it crosses just ahead of the end, however long that segment is, rather than taking the crossing for the end itself.

<!-- entry: fix -->
