---
'@weasel-js/geom': patch
---

`snipPathByPolyline` and the knife cut a path at each of its visits to a bend in the cut, where a path passing through the bend twice was cut only once.

<!-- entry: fix -->
