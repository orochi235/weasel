---
'@weasel-js/geom': patch
---

`splitByClosure` puts a `Z` that closes no subpath on neither side, where a path holding only one came back as a closed path of a lone `Z`.

<!-- entry: fix -->
