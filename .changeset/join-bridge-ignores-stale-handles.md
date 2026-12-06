---
'@weasel-js/geom': patch
---

`joinSubpathEnds` bridges ends apart with a straight segment, as documented, even where an open end still carries a handle pointing past it; with a `tension`, the curve leaves along each path's heading alone.

<!-- entry: fix -->
