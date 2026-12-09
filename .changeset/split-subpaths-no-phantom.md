---
'@weasel-js/geom': patch
---

`splitSubpaths` and `placeSubpaths` return only real subpaths: an empty path splits into none, and a `Z` before any drawing no longer comes back as a subpath of its own.

<!-- entry: fix -->
