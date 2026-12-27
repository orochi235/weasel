---
'@weasel-js/geom': patch
---

A path boolean leaves a gap between two outlines open wherever their stored coordinates can tell them apart, rather than joining any two within a millionth of the inputs' extent.

<!-- entry: fix visual -->
