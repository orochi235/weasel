---
"@weasel-js/geom": patch
---

`findPathSnaps` reads a custom `PathSnapIndex`'s targets once per kind, so an index that lists them afresh each call answers from one list.

<!-- entry: fix -->
