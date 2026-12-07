---
'@weasel-js/geom': patch
'@weasel-js/path-tools': patch
---

`joinSubpathEnds`, and Bridge with it, changes nothing when the tension is not a number or would make a handle too long for a finite coordinate.

<!-- entry: fix -->
