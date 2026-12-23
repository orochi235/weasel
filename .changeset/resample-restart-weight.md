---
'@weasel-js/geom': patch
---

`resamplePathTracked` gives a subpath that restarts after a `Z` without a moveto the weight of the point it starts on, and blends that weight into the stations after it.

<!-- entry: fix -->
