---
'@weasel-js/geom': patch
---

`bendAlongPath` keeps a drawn dot (`M5 5 L5 5`) as a dot, and answers one rather than `null` for a shape of dots alone.

<!-- entry: fix visual -->
