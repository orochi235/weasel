---
'@weasel-js/geom': patch
---

`resolveSnap` ranks target-tier codimension ahead of total codimension, so a fallback pinning more axes no longer displaces a target.

<!-- entry: fix -->
