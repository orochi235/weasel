---
'@weasel-js/geom': patch
---

`splitSubpaths` and `placeSubpaths` return only real subpaths.

An empty path splits into none, and a `Z` before any drawing is no longer a subpath of its own.

<!-- entry: fix -->
