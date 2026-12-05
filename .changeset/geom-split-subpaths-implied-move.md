---
'@weasel-js/geom': patch
---

`splitSubpaths` and `splitByClosure` give a path's first subpath the `M` it implies when it opens without one, as they did every later one, so it keeps its start when reordered or joined. Adding that `M` no longer spreads the subpath into a call, which threw past the engine's argument limit on a long subpath.

<!-- entry: fix -->
