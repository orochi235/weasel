---
'@weasel-js/diagram-formats': patch
---

Reading DOT keeps the compass point of an edge end that also names a record port. The center point `c` reads as no port, without a warning.

<!-- entry: fix -->
