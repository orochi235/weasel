---
'@weasel-js/geom': patch
'@weasel-js/path-tools': patch
---

A path constraint solved far from the origin keeps being enforced by later edits and is no longer drawn as broken, where the rounding of the path's stored coordinates read as a violation.

`unsatisfiedConstraints` takes `float32: true` to allow each residual the rounding that storing its points as float32, as a path does, can put into it.

<!-- entry: fix api -->
