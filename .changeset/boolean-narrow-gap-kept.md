---
'@weasel-js/geom': patch
---

A path boolean leaves a narrow gap between two outlines open.

It joins two outlines only where rounding their stored coordinates could have parted them, rather than any two within a millionth of the inputs' extent.

<!-- entry: fix visual -->
