---
'@weasel-js/geom': minor
'@weasel-js/path-tools': patch
---

A path constraint solved far from the origin stays enforced and is no longer drawn as broken.

`unsatisfiedConstraints` takes `float32: true` to allow each residual the rounding that storing its points as float32, as a path does, can put into it.

<!-- entry: fix api -->
