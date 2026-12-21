---
'@weasel-js/geom': patch
'@weasel-js/core': patch
---

A line started on a path's endpoint snaps onto that path as the pointer moves along it, rather than losing every on-path snap while the endpoint is in reach

`findPathSnaps` offers no target on the query's `origin`.

<!-- entry: fix -->
