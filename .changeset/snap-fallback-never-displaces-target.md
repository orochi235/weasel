---
'@weasel-js/geom': patch
---

`resolveSnap` ranks target-tier codimension ahead of total codimension, so a fallback that pins more axes no longer displaces a target in reach.

<!-- entry: fix -->
